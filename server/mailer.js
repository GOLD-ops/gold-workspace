const dns = require('dns');

// 本机 DNS 指向本地代理（127.0.0.1）时，Node 内置解析可能超时，
// 补充公共 DNS 兜底。必须在 require('nodemailer') 之前执行，
// 因为 nodemailer 加载时会创建自己的 DNS 解析器并捕获默认服务器。
try {
  const servers = dns.getServers();
  if (servers.length === 1 && servers[0] === '127.0.0.1') {
    dns.setServers(['223.5.5.5', '119.29.29.29', '127.0.0.1']);
  }
} catch {
  // 忽略 DNS 配置失败
}

const nodemailer = require('nodemailer');
const fs = require('fs');
const path = require('path');
const net = require('net');
const db = require('./db');

let schedulerTimer = null;
let authRetryAt = 0;
const AUTH_BACKOFF_MS = 30 * 60 * 1000;
const authPaused = () => Date.now() < authRetryAt;
const reminderRetryAt = new Map();

function reminderFailed(userId, kind, err) {
  console.error('[mailer]', kind, err.code, err.responseCode || '');
  if (err.code === 'EMESSAGE' || err.code === 'EENVELOPE') {
    // 单个收件人的提醒被拒，不影响验证码和其他收件人。
    reminderRetryAt.set(userId, Date.now() + 30 * 60 * 1000);
  }
}
function remindersPaused(userId) {
  if (authPaused() || reminderRetryAt.get(userId) > Date.now()) return true;
  reminderRetryAt.delete(userId);
  return false;
}

// 可选加载 .env（避免额外依赖）：环境变量优先，网页不再暴露 SMTP 配置
try {
  const envPath = path.join(__dirname, '.env');
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (m && process.env[m[1]] === undefined) {
        process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
      }
    }
  }
} catch {
  // 忽略 .env 读取错误
}

function getSettings() {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const s = {};
  for (const r of rows) s[r.key] = r.value;
  // 发信账号：仅由服务器端配置（环境变量 / .env），不暴露给网页
  s.smtp_host = process.env.SMTP_HOST || s.smtp_host || '';
  s.smtp_port = process.env.SMTP_PORT || s.smtp_port || '';
  s.smtp_secure = process.env.SMTP_SECURE || s.smtp_secure || '';
  s.smtp_user = process.env.SMTP_USER || s.smtp_user || '';
  s.smtp_pass = process.env.SMTP_PASS || s.smtp_pass || '';
  return s;
}

function resolveHostAddress(host) {
  return new Promise((resolve) => {
    if (net.isIP(host)) return resolve(null);
    dns.lookup(host, { all: true }, (err, addresses) => {
      if (err || !addresses || !addresses.length) return resolve(null);
      const v4 = addresses.find((a) => a.family === 4);
      const chosen = v4 || addresses[0];
      resolve(chosen ? chosen.address : null);
    });
  });
}

async function createTransport() {
  const s = getSettings();
  if (!s.smtp_host || !s.smtp_user || !s.smtp_pass) return null;
  const port = Number(s.smtp_port) || 465;
  const secure =
    s.smtp_secure === 'ssl' || (s.smtp_secure !== 'none' && port === 465);
  const opts = {
    host: s.smtp_host,
    port,
    secure,
    auth: { user: s.smtp_user, pass: s.smtp_pass },
  };
  // 用系统解析把域名解析为 IP 后交给 nodemailer，规避部分环境下
  // Node 内置解析器（c-ares / dns.Resolver）不可用导致连接超时；
  // TLS 通过 servername 保持域名 SNI 与证书校验
  const ip = await resolveHostAddress(s.smtp_host);
  if (ip) {
    opts.host = ip;
    opts.tls = { servername: s.smtp_host };
  }
  return nodemailer.createTransport(opts);
}

async function sendMail(to, subject, html, { sender = '楠栖镇', text, attachments } = {}) {
  if (authPaused()) throw Object.assign(new Error('邮件服务暂时不可用'), { code: 'EAUTHPAUSED' });
  const s = getSettings();
  const transport = await createTransport();
  if (!to || !transport) {
    return { ok: false, skipped: true, reason: '未配置邮箱或 SMTP' };
  }
  try {
    await transport.sendMail({
      from: { name: sender, address: s.smtp_user },
      to,
      subject,
      html,
      text,
      attachments,
    });
  } catch (error) {
    // 所有提醒和验证码共用同一个发件账号，认证失败时一起退避。
    if (error.code === 'EAUTH' || error.responseCode === 535) {
      authRetryAt = Date.now() + AUTH_BACKOFF_MS;
      console.error('[mailer] SMTP 认证失败，暂停发件 30 分钟', error.responseCode);
    }
    throw error;
  }
  return { ok: true };
}

const letterFile = path.join(__dirname, '..', 'client', 'public', 'town-letter.png');
const letter = fs.existsSync(letterFile) ? fs.readFileSync(letterFile) : null;
function escapeHtml(value) {
  const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value).replace(/[&<>"']/g, char => entities[char]);
}

// 与验证码共用小镇信纸。图片随信附带，纯文本客户端也能读到时间、详情和入口。
function sendLetter(to, { subject, heading, title, body, footer, text, width = 496 }) {
  const html = `
    <div lang="zh-CN" style="padding:28px 12px 34px;background:#e6f4ef;font-family:'Microsoft YaHei','PingFang SC',sans-serif;color:#452b39">
      <div style="max-width:${width}px;margin:auto;text-align:center;background:#fff8e5;border:3px solid #492b39;border-radius:6px;box-shadow:0 5px #492b39">
        <div style="border:4px solid #edb570;padding:0 16px 22px;overflow-wrap:anywhere">
          <div style="height:7px;background-color:#edb570;background-image:repeating-linear-gradient(115deg,#c55b48 0 12px,#fff8e5 12px 21px,#43968c 21px 33px,#fff8e5 33px 42px);margin:9px 0 20px"></div>
          ${letter ? '<img src="cid:letter@nanqi" alt="" width="84" height="56" style="display:block;margin:0 auto;border:0">' : ''}
          <div style="color:#9a492c;font-size:14px;letter-spacing:2px;font-weight:bold;margin:10px 0 4px">✦ ${escapeHtml(heading)} ✦</div>
          <h1 style="font-size:22px;line-height:1.5;margin:0 0 14px;letter-spacing:1px">${escapeHtml(title)}</h1>
          ${body}
          <p style="padding-top:15px;border-top:1px dashed #d5ad7c;color:#806051;font-size:12px;line-height:1.7;margin:0">${escapeHtml(footer)}</p>
        </div>
      </div>
    </div>`;
  return sendMail(to, subject.replace(/[\r\n]+/g, ' '), html, {
    text: [text, footer].join('\n\n'),
    attachments: letter ? [{ filename: 'letter.png', content: letter, cid: 'letter@nanqi' }] : undefined,
  });
}

function sendCodeMail(to, title, code, minutes, sample = false) {
  const note = sample ? '这是样式预览，示例数字无法登录。' : `验证码在 ${minutes} 分钟内有效，请勿转发。`;
  const subject = `【楠栖镇】${title}${sample ? '（测试）' : ''}`;
  return sendLetter(to, {
    subject, heading: '楠栖镇', title, width: 440,
    body: `<div style="max-width:310px;margin:0 auto 18px;border:2px solid #562f34;border-radius:5px;background:#ffda75;box-shadow:0 3px #734131;padding:5px">
            <div dir="ltr" style="padding:12px 0 12px 6px;border:1px dashed #b57132;color:#452b39;letter-spacing:6px;font:bold 34px/1.2 Consolas,monospace;white-space:nowrap">${escapeHtml(code)}</div>
          </div>
          <p style="font-size:14px;line-height:1.7;margin:0 0 18px">${escapeHtml(note)}</p>`,
    text: `${subject} ${code}\n${note}`,
    footer: '如果你没有申请验证码，可以忽略这封信。',
  });
}

function fmtDateTime(iso) {
  if (!iso || /^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function sendReminder(to, { tool = '求职事务所', subject, title, note, rows, details = [] }) {
  const button = '回' + tool;
  const url = 'https://goldsm.site/tools/' + (tool === '暖灯合租屋' ? 'roomie' : 'recruitment');
  const items = rows.filter(([, value]) => value);
  const sections = details.filter(([, value]) => value);
  const body = `
    <p style="margin:0 0 18px;font-size:14px;line-height:1.8;color:#684639">${escapeHtml(note)}</p>
    <div style="border:1px solid #dfb579;border-radius:5px;background:#fffdf4;padding:6px 14px;text-align:left">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;table-layout:fixed">
        ${items.map(([key,value]) => `<tr>
          <td width="74" style="padding:7px 0;vertical-align:top;color:#805b3c;font-size:13px;line-height:22px">${escapeHtml(key)}</td>
          <td style="padding:7px 0;vertical-align:top;color:#215f53;font-size:14px;font-weight:bold;line-height:22px;word-break:break-word">${escapeHtml(value)}</td>
        </tr>`).join('')}
      </table>
    </div>
    ${sections.map(([key, value]) => `<div style="margin:16px 2px 0;text-align:left;font-size:14px;line-height:1.8">
      <strong style="color:#884725">✦ ${escapeHtml(key)}</strong>
      <div style="white-space:pre-wrap;word-break:break-word">${escapeHtml(value)}</div>
    </div>`).join('')}
    <div style="margin:22px 0">
      <a href="${url}" style="display:inline-block;background:#ffd66a;padding:10px 26px;text-decoration:none;color:#452b39;font-size:15px;font-weight:bold;border:2px solid #492b39;border-radius:5px;box-shadow:0 3px #492b39">${button}</a>
    </div>`;
  const text = [title, note, ...[...items, ...sections].map(row => row.join('　')), button + ' ' + url].join('\n');
  return sendLetter(to, {
    subject: `【${tool}】${subject}`, heading: `楠栖镇 · ${tool}`, title, body, text,
    footer: `这封信寄往你的注册邮箱。可在${tool}的「设置」里调整提醒。`,
  });
}

function sendTestMail(to) {
  return sendReminder(to, {
    subject: '测试来信', title: '信箱接通啦',
    note: '收到这封测试信，就说明邮箱可以正常收信了。开启的求职提醒也会寄到这里。',
    rows: [['寄出时间', fmtDateTime(new Date())]],
  });
}

function preparation(name) {
  if (/笔试|机试|测评/.test(name)) return '记得确认考试入口和截止时间，提前试试设备和网络。';
  if (/面/.test(name)) return '挑一段和岗位最相关的经历，想想你做了什么，又带来了哪些变化。祝面试顺利！';
  if (/offer/i.test(name)) return '记得核对薪资、工作地点、入职时间和答复期限。';
  return '日程快到了，记得提前确认时间和地点，备好需要的材料。';
}

function progressOf(applicationId) {
  return db.prepare(
    `SELECT name, date FROM milestones WHERE application_id = ?
     ORDER BY (date IS NULL OR date = '') ASC, date ASC, id ASC`
  ).all(applicationId).map(m => m.name + (m.date ? `（${fmtDateTime(m.date).slice(5, 10)}）` : '')).join(' → ');
}

// ===== 暖灯合租屋：邮件提醒（成员各自开关，每天最多一封） =====
function roomieDateOffset(days) {
  const d = new Date();
  d.setDate(d.getDate() + Number(days || 0));
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

async function checkRoomieForUser(u) {
  if (!u || !u.email) return { sent: 0 };
  const member = db
    .prepare(
      `SELECT m.*, r.name AS room_name
       FROM roomie_roommates m
       JOIN roomie_rooms r ON r.space_id = m.space_id
       WHERE m.user_id = ? AND m.moved_out_at = ''
       LIMIT 1`
    )
    .get(u.id);
  if (!member) return { sent: 0 };

  const wantsRule = !!member.email_rule;
  const wantsChore = !!member.email_chore;
  const wantsItem = !!member.email_item;
  const wantsSettlement = !!member.email_settlement;
  if (!wantsRule && !wantsChore && !wantsItem && !wantsSettlement) return { sent: 0 };

  const today = roomieDateOffset(0);
  if (member.email_last_sent === today) return { sent: 0 };

  const todos = [];

  if (wantsRule) {
    const rules = db
      .prepare("SELECT * FROM roomie_rules WHERE space_id = ? AND status = 'pending'")
      .all(member.space_id);
    for (const rule of rules) {
      let voters = [];
      try {
        voters = JSON.parse(rule.voter_snapshot || '[]').map(Number);
      } catch {
        voters = [];
      }
      if (!voters.includes(Number(member.id))) continue;
      const voted = db
        .prepare('SELECT 1 FROM roomie_rule_votes WHERE rule_id = ? AND member_id = ?')
        .get(rule.id, member.id);
      if (!voted) todos.push(['公约', `待确认：${rule.title}`]);
    }
  }

  if (wantsChore) {
    const chores = db
      .prepare(
        `SELECT * FROM roomie_chores WHERE space_id = ? AND done = 0 AND due_date <> ''
         AND due_date <= ? AND (assignee_id = ? OR assignee_id IS NULL)
         ORDER BY due_date LIMIT 20`
      )
      .all(member.space_id, roomieDateOffset(1), member.id);
    for (const chore of chores) {
      const label = Number(chore.assignee_id) === Number(member.id) ? '待完成' : '待认领';
      todos.push(['值日', `${label}：${chore.title}（${chore.due_date}）`]);
    }
  }

  if (wantsItem) {
    const items = db
      .prepare(
        `SELECT * FROM roomie_items WHERE space_id = ? AND archived_at = ''
         AND low_threshold > 0 AND quantity <= low_threshold LIMIT 20`
      )
      .all(member.space_id);
    for (const item of items) {
      if (item.current_purchaser_id && Number(item.current_purchaser_id) !== Number(member.id)) continue;
      todos.push(['物品', `待补货：${item.name}（余 ${item.quantity}${item.unit || ''}）`]);
    }
  }

  if (wantsSettlement) {
    const transfers = db
      .prepare(
        `SELECT * FROM roomie_settlement_transfers WHERE space_id = ?
         AND status IN ('pending', 'paid') AND (from_member_id = ? OR to_member_id = ?) LIMIT 20`
      )
      .all(member.space_id, member.id, member.id);
    for (const t of transfers) {
      if (Number(t.from_member_id) === Number(member.id) && t.status === 'pending') {
        todos.push(['费用', `待转账 ¥${(t.amount / 100).toFixed(2)}`]);
      }
      if (Number(t.to_member_id) === Number(member.id) && t.status === 'paid') {
        todos.push(['费用', `待确认收款 ¥${(t.amount / 100).toFixed(2)}`]);
      }
    }
  }

  if (!todos.length) return { sent: 0 };

  try {
    const result = await sendReminder(u.email, {
      tool: '暖灯合租屋',
      subject: `${member.room_name} · ${todos.length} 项待办`,
      title: member.room_name,
      note: `小屋的留言板上有 ${todos.length} 件事等你处理，方便时回来看看吧。`,
      rows: todos,
    });
    if (!result.ok) return { sent: 0, ...result };
    db.prepare('UPDATE roomie_roommates SET email_last_sent = ? WHERE id = ?').run(today, member.id);
    return { sent: 1 };
  } catch (error) {
    reminderFailed(u.id, '合租提醒发送失败', error);
    return { sent: 0 };
  }
}

async function checkForUser(u) {
  const to = u.email;
  if (!to) return { sent: 0, skipped: true, reason: '当前账号没有注册邮箱' };
  let sent = 0;
  const now = new Date().toISOString();

  // 1) 节点定时提醒（到点未发送）
  const due = String(u.remind_enabled) === '0' ? [] : db
    .prepare(
      `SELECT r.id, r.remind_at, r.application_id, c.name AS company, a.position, a.requirements,
              a.status AS app_status, m.id AS milestone_id, m.name AS milestone_name,
              m.date AS milestone_date, m.result AS milestone_result
       FROM reminders r
       JOIN applications a ON a.id = r.application_id
       JOIN companies c ON c.id = a.company_id
       LEFT JOIN milestones m ON m.id = r.milestone_id
       WHERE r.user_id = ? AND r.sent = 0 AND r.remind_at <> '' AND r.remind_at <= ?`
    )
    .all(u.id, now);

  const nowMs = Date.now();
  for (const r of due) {
    // 节点已删除、结果已不是“待进行”，或节点时间已过但状态未更新时，静默跳过，不再发送
    let expired = false;
    const md = r.milestone_date || '';
    if (md) {
      const dt = new Date(md.includes('T') ? md : `${md}T23:59:59`);
      if (!Number.isNaN(dt.getTime()) && dt.getTime() < nowMs) expired = true;
    }
    if (!r.milestone_id || (r.milestone_result && r.milestone_result !== 'waiting') || expired) {
      // 过期或已失效的提醒不再保留记录，避免出现在“最近提醒记录”中
      db.prepare('DELETE FROM reminders WHERE id = ?').run(r.id);
      continue;
    }
    try {
      const event = r.milestone_name || '求职日程';
      const result = await sendReminder(to, {
        subject: `${r.company} · ${event}提醒`,
        title: `${r.company} · ${event}`,
        note: preparation(event),
        rows: [['日程时间', fmtDateTime(md)], ['应聘岗位', r.position], ['当前阶段', r.app_status]],
        details: [['求职进度', progressOf(r.application_id)], ['岗位要求', r.requirements]],
      });
      if (!result.ok) return { sent, ...result };
      db.prepare("UPDATE reminders SET sent = 1, last_error = '' WHERE id = ?").run(r.id);
      sent++;
    } catch (err) {
      reminderFailed(u.id, '日程提醒发送失败', err);
      db.prepare('UPDATE reminders SET last_error = ? WHERE id = ?').run(
        '邮件发送失败，将稍后重试',
        r.id
      );
      if (remindersPaused(u.id)) return { sent };
    }
  }

  // 2) 投递跟进按记录最后更新时间计算，兼容旧账户用 0 天关闭提醒。
  const silenceDays = Number(u.silence_days);
  if (String(u.silence_enabled) !== '0' && silenceDays > 0) {
    const cutoff = new Date(Date.now() - silenceDays * 86400000).toISOString();
    const quiet = db
      .prepare(
        `SELECT a.id, a.space_id, c.name AS company, a.position, a.status, a.updated_at FROM applications a
         JOIN companies c ON c.id = a.company_id
         JOIN spaces sp ON sp.id = a.space_id
         WHERE sp.user_id = ? AND a.status IN ('已投递', '笔试', '面试') AND a.updated_at < ?`
      )
      .all(u.id, cutoff);

    for (const c of quiet) {
      const recent = db
        .prepare(
          `SELECT COUNT(*) AS n FROM reminders WHERE application_id = ? AND kind = 'silence' AND created_at > ?`
        )
        .get(c.id, cutoff).n;
      if (recent > 0) continue;
      try {
        const result = await sendReminder(to, {
          subject: `${c.company} · 投递跟进`,
          title: `「${c.company}」有回音了吗？`,
          note: `这份申请已超过 ${silenceDays} 天没更新。还在等消息的话，可以问问招聘方下一步的安排。`,
          rows: [['应聘岗位', c.position], ['当前阶段', c.status], ['上次更新', fmtDateTime(c.updated_at)]],
          details: [['求职进度', progressOf(c.id)]],
        });
        if (!result.ok) return { sent, ...result };
        db.prepare(
          `INSERT INTO reminders (application_id, user_id, space_id, email, remind_at, sent, kind, created_at)
           VALUES (?, ?, ?, ?, ?, 1, 'silence', ?)`
        ).run(c.id, u.id, c.space_id, to, now, now);
        sent++;
      } catch (err) {
        reminderFailed(u.id, '投递跟进发送失败', err);
      }
      // 积压时每位用户每轮最多处理一条投递跟进，避免恢复后集中发信。
      break;
    }
  }

  return { sent };
}

async function checkReminders(userId) {
  if (authPaused()) return { sent: 0, skipped: true, reason: '邮件服务暂时不可用' };
  if (userId) {
    if (remindersPaused(userId)) return { sent: 0, skipped: true, reason: '提醒邮件稍后重试' };
    const u = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    if (!u) return { sent: 0 };
    const job = await checkForUser(u);
    if (remindersPaused(u.id)) return job;
    const roomie = await checkRoomieForUser(u);
    return { sent: job.sent + roomie.sent };
  }
  const users = db.prepare('SELECT * FROM users').all();
  let sent = 0;
  for (const u of users) {
    if (authPaused()) break;
    if (remindersPaused(u.id)) continue;
    sent += (await checkForUser(u)).sent;
    if (remindersPaused(u.id)) continue;
    sent += (await checkRoomieForUser(u)).sent;
  }
  return { sent };
}

function startMailScheduler() {
  if (schedulerTimer) return;
  async function run() {
    try {
      await checkReminders();
    } catch (err) {
      console.error('[mailer] 调度失败:', err.code);
    } finally {
      schedulerTimer = setTimeout(run, 60000);
    }
  }
  schedulerTimer = setTimeout(run, 5000);
}

module.exports = {
  getSettings,
  sendMail,
  sendCodeMail,
  checkReminders,
  startMailScheduler,
  sendTestMail,
};
