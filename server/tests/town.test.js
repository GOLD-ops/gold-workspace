// Run with node --test server/tests/town.test.js. No production database or outbound mail.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const express = require('express');

test('楠栖镇跨页面流程', async t => {
  const root = path.resolve(__dirname, '..');
  const dir = fs.mkdtempSync(path.join(__dirname, 'fixture-'));
  // The app locates its SQLite file, uploads and .env relative to the modules.
  function copyModules(subdir) {
    fs.mkdirSync(path.join(dir, subdir), { recursive: true });
    for (const file of fs.readdirSync(path.join(root, subdir), { withFileTypes: true })) {
      const rel = path.join(subdir, file.name);
      if (file.isDirectory() && (subdir || file.name === 'routes')) copyModules(rel);
      if (file.isFile() && file.name.endsWith('.js')) {
        fs.copyFileSync(path.join(root, rel), path.join(dir, rel));
      }
    }
  }
  copyModules('');
  const db = require(path.join(dir,'db'));
  const auth = require(path.join(dir,'auth'));
  const mailer = require(path.join(dir,'mailer'));
  const app = express();
  app.use(express.json());
  for (const name of ['auth','town','recruitment','roomie','literature','shops']) {
    const route = require(path.join(dir,'routes',name));
    app.use('/'+name, ...(name === 'roomie' ? [auth.requireAuth] : []), route);
  }
  const server = app.listen(0,'127.0.0.1');
  // The isolated server and test client share an event loop. Creating several
  // fixtures synchronously should not expire an idle connection on a busy CI host.
  server.keepAliveTimeout = 60_000;
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    db.close();
    fs.rmSync(dir, { recursive:true, force:true });
  });
  await new Promise(resolve => server.once('listening',resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  const email = 'resident@example.test';
  const guest = 'test-browser-space';
  const account = auth.createUser('cloud','test-only',false,email);
  const token = auth.createSession(account);
  const second = auth.createSession(auth.createUser('leaf','test-only',false,'leaf@example.test'));
  async function request(url, body, who = token, method = body ? 'POST' : 'GET', status) {
    const headers = who ? { Authorization: 'Bearer ' + who } : { 'X-Space-Token':guest };
    const form = body instanceof FormData;
    if (!form) headers['Content-Type'] = 'application/json';
    const response = await fetch(base+url, {method,headers,body: form ? body : JSON.stringify(body)});
    const data = await response.json();
    if (status) assert.equal(response.status,status,url);
    else assert.ok(response.ok,url+' '+(data.error || response.status));
    return data;
  }

  await t.test('验证码失败不生效，成功后按 30 秒重发，登录码只用一次', async () => {
    const send = status => request('/auth/send-code',{email,purpose:'login'},null,'POST',status);
    mailer.sendCodeMail = async () => ({ok:false});
    await send(503);
    let code;
    mailer.sendCodeMail = async (_,title,value) => { code=value; return {ok:true}; };
    assert.equal((await send(200)).retryAfter,30);
    await send(429);
    db.prepare('UPDATE email_codes SET created_at = ?').run(new Date(Date.now()-30000).toISOString());
    await send(200);
    await request('/recruitment/companies',{name:'临时草稿'},null);
    await request('/auth/login-code',{email,code,guest_token:guest},null);
    await request('/auth/login-code',{email,code},null,'POST',400);
    const companies = who => request('/recruitment/companies',undefined,who);
    assert.ok((await companies(token)).some(c => c.name==='临时草稿'));
    assert.ok(!(await companies(null)).some(c => c.name==='临时草稿'));
  });
  await t.test('历史注册邀请开关不再生效，新居民仍需验证邮箱', async () => {
    db.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('invite_required','1')").run();
    let code;
    const address = 'new@example.test';
    mailer.sendCodeMail = async (_,title,value) => { code=value; return {ok:true}; };
    await request('/auth/send-code',{email:address,purpose:'register'},null);
    const body = {email:address,password:'test-only',townName:'晴天',avatar:'girl'};
    await request('/auth/register',body,null,'POST',400);
    const registered = await request('/auth/register',{...body,code},null);
    assert.equal(registered.user.townName,'晴天');
    assert.ok(!registered.user.is_admin);
    assert.equal((await request('/recruitment/settings')).invite_required,undefined);
  });
  await t.test('居民同步只返回最新位置，修改昵称即时生效', async () => {
    await request('/town/profile',{avatar:'boy',townName:'山风'});
    await request('/town/presence',{tab:'a',cells:[7834,7835]});
    const state = await request('/town/presence',{tab:'b',cells:[7849]},second);
    assert.deepEqual(state.others,[{id:account,name:'山风',avatar:'boy',cells:[7835]}]);
  });
  await t.test('切换街区只同步同场景位置，名册及在线人数仍覆盖全镇', async () => {
    const visit = (area, cell, who = token, status = 200) =>
      request('/town/presence', {tab:who === token ? 'a' : 'b',area,cells:[cell]},who,'POST',status);
    await visit('street',1786);
    const town = await visit(undefined,7849,second);
    assert.equal(town.online,2);
    assert.deepEqual(town.others,[]);
    assert.deepEqual(town.away,[{id:account,name:'山风'}]);
    const street = await visit('street',6540,second);
    assert.deepEqual(street.others,[{id:account,name:'山风',avatar:'boy',cells:[1786]}]);
    assert.deepEqual(street.away,[]);
    await visit('plaza',5650);
    assert.deepEqual((await visit('market',5650,second)).others,[]);
    for (const [area,cell] of [['town',1786],['unknown',7835],['street',10000],['market',-1],['plaza',2.5]]) {
      await visit(area,cell,token,400);
    }
    assert.deepEqual((await visit('plaza',7341,second)).others[0].cells,[5650]);
    await visit('world',11001);
    const shared = await visit('world',4952,second);
    assert.deepEqual(shared.others[0].cells,[11001]);
    await visit('world',153*95,token,400);
    assert.equal((await request('/town/count',undefined,null)).online,2);
  });
  await t.test('小镇榜按游戏独立计分，游客只读，同分并列，保留个人最佳', async () => {
    const start = (id,who=token) => request('/town/games/'+id+'/start',{},who);
    const turn = (id,run,answer,who=token,status=200) => request('/town/games/'+id+'/turn',
      {session:run.session,round:run.round,answer},who,'POST',status);
    await request('/town/games/boat/start',{},null,'POST',401);
    await request('/town/games/numbers',undefined,token,'GET',404);
    const a = await start('boat');
    assert.equal(a.cards.length,4);
    const b = await start('boat',second);
    await new Promise(resolve=>setTimeout(resolve,530));
    const result = await turn('boat',a,[...a.cards].reverse());
    assert.equal(result.score,4);
    assert.equal(result.next.cards.length,5);
    await turn('boat',b,[...b.cards].reverse(),second);
    await turn('boat',a,[...a.cards].reverse(),token,409);
    await turn('boat',result.next,[],token,400);
    const board = await request('/town/games/boat',undefined,null);
    assert.deepEqual(board.top.map(r=>r.rank),[1,1]);
    assert.ok(!board.me && board.top.every(r=>!r.mine && !r.email && !r.id));
    const clock = Date.now;
    try {
      for (const [who,n] of [[token,3000],[second,3030],[token,3100]]) {
        const run = await start('tea',who);
        const now = clock();
        Date.now = () => now+10000;
        await turn('tea',run,[n,n,n],who);
        Date.now = clock;
      }
    } finally { Date.now = clock; }
    const tea = await request('/town/games/tea',undefined,second);
    assert.deepEqual(tea.top.map(r=>r.score),[0,30]);
    assert.equal(tea.me.rank,2);
    assert.deepEqual(tea.top.filter(row=>row.mine), [tea.me]);
    assert.deepEqual(await request('/town/games'),{boat:4,tea:0});
    db.transaction(() => {
      for (let i=0;i<12;i++) {
        db.prepare('INSERT INTO town_best VALUES (?,?,?,?)').run('boat',
          auth.createUser('player'+i,'test',false,'resident'+i+'@example.test'),i+6,Date.now());
      }
    })();
    const ranks = await request('/town/games/boat');
    assert.equal(ranks.top.length,10);
    assert.equal(ranks.me.rank,13);
    assert.ok(ranks.me.mine && !ranks.top.some(row=>row.mine));
    assert.equal(ranks.me.name,'山风');
  });
  await require('./shops')({ t, db, auth, request, token, second });

  function captureMail(t) {
    const mailbox = [];
    t.mock.method(require('nodemailer'), 'createTransport', () => ({
      sendMail: async mail => { mailbox.push(mail); },
    }));
    for (const [key, value] of Object.entries({SMTP_HOST:'127.0.0.1', SMTP_USER:'sender@example.test', SMTP_PASS:'fixture'})) {
      const previous = process.env[key];
      process.env[key] = value;
      t.after(() => {
        if (previous === undefined) delete process.env[key];
        else process.env[key] = previous;
      });
    }
    return mailbox;
  }
  function assertReminderLink(mail, tool, path) {
    const url = 'https://goldsm.site/tools/' + path;
    assert.ok(mail.html.includes('href="' + url + '"'));
    assert.ok(mail.text.split('\n').includes('回' + tool + ' ' + url));
  }
  await t.test('求职提醒只发注册邮箱，日程与跟进分别开关、记录且不重复发信', async t => {
    const mailbox = captureMail(t);
    const endpoint = '/recruitment/settings';
    const save = (data, status = 200) => request(endpoint, data, token, 'PUT', status);
    db.prepare('UPDATE users SET reminder_email = ? WHERE id = ?').run('legacy@example.test', account);
    assert.equal((await request(endpoint)).email, email);
    const override = {email:'other@example.test', reminder_email:'old@example.test'};
    const setting = await save({...override, silence_enabled:'0', remind_enabled:'0'});
    assert.equal(setting.email, email);
    assert.equal(auth.userById(account).email, email);
    assert.equal(auth.userById(account).reminder_email, 'legacy@example.test');
    await save({remind_time:'25:00'}, 400);
    await save({silence_days:'-2'}, 400);
    await request(endpoint+'/test-mail', override, null, 'POST', 400);
    await request(endpoint+'/test-mail', override);
    assert.equal(mailbox.length, 1);
    assert.match(mailbox[0].subject, /测试来信/);

    const co = await request('/recruitment/companies',{name:'青山 & 白云'});
    const date = new Date().getFullYear()+2+'-03-20';
    const job = await request('/recruitment/applications',{
      company_id:co.id, position:'交互设计师', requirements:'<作品集>',
      milestones:[{name:'面试', date:date+'T14:30'}],
    });
    const check = () => mailer.checkReminders(account);
    const history = () => request(endpoint+'/reminders');
    const schedule = () => db.prepare("SELECT * FROM reminders WHERE application_id = ? AND kind = 'milestone'").get(job.id);
    assert.equal(schedule(), undefined);
    await save({remind_enabled:'1', remind_value:'1', remind_unit:'day', remind_time:'00:00'});
    const midnight = new Date(date+'T00:00:00');
    midnight.setDate(midnight.getDate()-1);
    assert.equal(schedule().remind_at, midnight.toISOString());
    await save({remind_enabled:'0'});
    assert.equal(schedule(), undefined);
    await save({remind_enabled:'1', remind_unit:'hour', remind_value:'2'});
    assert.equal(schedule().remind_at, new Date(date+'T12:30').toISOString());
    db.prepare("UPDATE reminders SET remind_at = '2000-01-01' WHERE application_id = ?").run(job.id);
    db.prepare('UPDATE applications SET updated_at = ? WHERE id = ?').run(new Date(Date.now()-8*86400000).toISOString(), job.id);
    assert.equal((await check()).sent, 1);
    assert.equal(schedule().sent, 1);
    assert.match(mailbox[1].html, /14:30/);
    assert.match(mailbox[1].html, /&lt;作品集&gt;/);
    assert.match(mailbox[1].html, /青山 &amp; 白云/);
    await save({silence_enabled:'1', silence_days:'7', remind_value:'3'});
    assert.equal(schedule().sent, 1);
    assert.equal((await check()).sent, 1);
    assert.equal((await check()).sent, 0);
    assert.match(mailbox[2].subject, /投递跟进/);
    assert.equal(mailbox.length, 3);
    for (const mail of mailbox) {
      assertReminderLink(mail, '求职事务所', 'recruitment');
      assert.equal(mail.to, email);
      assert.equal(mail.from.name, '楠栖镇');
      assert.match(mail.subject, /【求职事务所】/);
      assert.match(mail.html, /楠栖镇 · 求职事务所/);
      assert.match(mail.text, /求职事务所/);
      assert.doesNotMatch(mail.html, /<作品集>/);
      assert.doesNotMatch(mail.html + mail.text + mail.subject, /GOLD Workspace|秋招追踪/);
    }
    const records = (await history()).filter(r=>r.company===co.name);
    assert.deepEqual(records.map(r=>r.kind), ['silence','milestone']);
    assert.ok(records.every(r=>r.sent && !('email' in r)));
    assert.deepEqual(await request(endpoint+'/reminders',undefined,second), []);
    await save({silence_enabled:'0'});
  });
  await t.test('求职投递、节点、笔记与统计互通', async () => {
    const company = await request('/recruitment/companies',{name:'楠栖设计'});
    const job = await request('/recruitment/applications',{company_id:company.id,position:'设计师'});
    const url = '/recruitment/applications/'+job.id;
    const detail = await request(url+'/milestones',{name:'面试',date:'2030-03-01'});
    assert.equal(detail.status,'面试');
    await request('/recruitment/notes/applications/'+job.id+'/notes',{milestone_id:detail.milestones[0].id,title:'准备',content:'作品集'});
    assert.equal((await request(url)).milestones[0].notes.length,1);
    await request(url+'/status',{status:'Offer'},token,'PATCH');
    assert.ok((await request('/recruitment/stats')).offers>=1);
  });
  await t.test('两个居民合租，接收公约提醒，确认公约，分摊到分，登记物品和值日', async t => {
    const mailbox = captureMail(t);
    const room = await request('/roomie/rooms',{name:'梧桐小筑'});
    await request('/roomie/rooms/join',{invite_code:room.invite_code},second);
    const members = await request('/roomie/roommates');
    const participants = members.map(m=>m.id);
    assert.equal(participants.length,2);
    const rule = await request('/roomie/rules',{title:'小屋公约',content:'随手关灯'});
    await request('/roomie/email-preferences',{rules:true},second,'PUT');
    assert.equal((await mailer.checkReminders(auth.userByToken(second).id)).sent,1);
    assert.equal(mailbox.length,1);
    assertReminderLink(mailbox[0], '暖灯合租屋', 'roomie');
    await request('/roomie/rules/'+rule.id+'/vote',{decision:'agree'},second);
    assert.equal((await request('/roomie/rules')).active.length,1);
    const cost = await request('/roomie/expenses',{amount:1001,title:'水费',payer_id:participants[0],participants});
    assert.equal(cost.shares.reduce((n,s)=>n+s.share_cents,0),1001);
    const item = await request('/roomie/items',{name:'纸巾',quantity:5,unit:'卷',low_threshold:1,target_quantity:8});
    assert.ok(item.id);
    const chore = await request('/roomie/chores',{title:'扫地',assignment_mode:'fair'});
    assert.ok(participants.includes(chore.assignee_id));
  });
  await t.test('文献设置保留密钥，文本上传、分析和导出不调用真实 AI', async () => {
    const cfg = {ai_api_key:'demo-key-only',ai_provider:'custom',ai_base_url:'https://example.test'};
    const endpoint = '/literature/settings';
    const masked = await request(endpoint,cfg,token,'PUT');
    assert.notEqual(masked.ai_api_key,cfg.ai_api_key);
    await request(endpoint,{...masked,ai_model:'sample'},token,'PUT');
    assert.equal(db.prepare('SELECT ai_api_key FROM literature_ai_config').get().ai_api_key,cfg.ai_api_key);
    const fields = await request('/literature/fields');
    const custom = {field_key:'notes',label:'个人备注',type:'text',enabled:false};
    await request('/literature/fields',{fields:[...fields,custom]},token,'PUT');
    await request('/literature/fields',{fields:[]},token,'PUT',400);
    assert.equal((await request('/literature/fields')).at(-1).label,custom.label);
    const form = new FormData();
    form.append('files', new Blob(['This is a sample paper describing methods and a conclusion.']), 'paper.txt');
    const paper = (await request('/literature/papers/upload',form)).papers[0];
    const list = await request('/literature/papers');
    assert.equal(list[0].text_status,'text');
    const oldFetch = global.fetch;
    let analyses = 0;
    global.fetch = async (url,opts) => {
      if (String(url).startsWith(base+'/')) return oldFetch(url,opts);
      analyses++;
      return Response.json({choices:[{message:{content:'{"title":"样本文献"}'}}]});
    };
    try {
      for (let i=0;i<2;i++) {
        const started = await request('/literature/analysis/start',{paper_ids:[paper.id,paper.id]});
        assert.equal(started.queued,1);
        const stats = await request('/literature/analysis/status');
        assert.equal(stats.total,1);
        assert.equal(stats.done,1);
      }
      assert.equal(analyses,2);
      const exported = await request('/literature/export?format=json');
      assert.ok(JSON.stringify(exported).includes('样本文献'));
      let resolveAi;
      global.fetch = (url,opts) => String(url).startsWith(base+'/')
        ? oldFetch(url,opts) : new Promise(resolve => { resolveAi = resolve; });
      await request('/literature/analysis/start',{paper_ids:[paper.id]});
      await request('/literature/papers/'+paper.id+'/analyses',{values:{title:'手工校对标题'}},token,'PUT');
      resolveAi(Response.json({choices:[{message:{content:'{"title":"过时的分析"}'}}]}));
      const detail = await request('/literature/papers/'+paper.id);
      assert.equal(detail.analyses.find(a=>a.field_key==='title').value,'手工校对标题');
    } finally { global.fetch = oldFetch; }
  });
});
