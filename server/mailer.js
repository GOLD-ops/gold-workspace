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

const DEFAULT_SILENCE_DAYS = 14;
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
  // 接收邮箱：网页设置保存的优先，未设置时回退到环境变量 MAIL_TO
  s.email = s.email || process.env.MAIL_TO || '';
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

async function sendMail(to, subject, html, { sender = 'GOLD Workspace', text, attachments } = {}) {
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
function sendCodeMail(to, title, code, minutes, sample = false) {
  const note = sample ? '这是样式预览，示例数字无法登录。' : `验证码在 ${minutes} 分钟内有效，请勿转发。`;
  const subject = `【楠栖镇】${title}${sample ? '（测试）' : ''}`;
  const html = `
    <div lang="zh-CN" style="padding:28px 12px 34px;background:#e6f4ef;font-family:'Microsoft YaHei','PingFang SC',sans-serif;color:#452b39">
      <div style="max-width:440px;margin:auto;text-align:center;background:#fff8e5;border:3px solid #492b39;border-radius:6px;box-shadow:0 5px #492b39">
        <div style="border:4px solid #edb570;padding:0 16px 22px">
          <div style="height:7px;background:repeating-linear-gradient(115deg,#c55b48 0 12px,#fff8e5 12px 21px,#43968c 21px 33px,#fff8e5 33px 42px);margin:9px 0 22px"></div>
          ${letter ? '<img src="cid:letter@nanqi" alt="" width="84" height="56" style="display:block;margin:0 auto;border:0">' : ''}
          <div style="color:#9a492c;font-size:14px;letter-spacing:3px;font-weight:bold;margin:10px 0 4px">✦ 楠栖镇 ✦</div>
          <h1 style="font-size:23px;line-height:1.5;margin:0 0 16px;letter-spacing:2px">${title}</h1>
          <div style="max-width:310px;margin:0 auto 18px;border:2px solid #562f34;border-radius:5px;background:#ffda75;box-shadow:0 3px #734131;padding:5px">
            <div dir="ltr" style="padding:12px 0 12px 6px;border:1px dashed #b57132;color:#452b39;letter-spacing:6px;font:bold 34px/1.2 Consolas,monospace;white-space:nowrap">${code}</div>
          </div>
          <p style="font-size:14px;line-height:1.7;margin:0 0 18px">${note}</p>
          <p style="padding-top:15px;border-top:1px dashed #d5ad7c;color:#806051;font-size:12px;line-height:1.7;margin:0">如果你没有申请验证码，可以忽略这封信。</p>
        </div>
      </div>
    </div>`;
  return sendMail(to, subject, html, {
    sender: '楠栖镇',
    text: `${subject} ${code}\n${note}\n如果你没有申请验证码，可以忽略这封信。`,
    attachments: letter ? [{ filename: 'letter.png', content: letter, cid: 'letter@nanqi' }] : undefined,
  });
}

// 邮件外壳：统一的页头与内边距，所有模板复用
// logo 直接内嵌为 base64，避免 QQ 邮箱默认拦截外链图片导致不显示
let LOGO_URL = 'http://goldsm.site/logo-preview.png';
try {
  const logoPath = path.join(__dirname, '..', 'client', 'public', 'logo-preview.png');
  if (fs.existsSync(logoPath)) {
    LOGO_URL = 'data:image/png;base64,' + fs.readFileSync(logoPath).toString('base64');
  }
} catch {
  // 读取失败时回退到外链
}
function mailShell(bodyHtml) {
  return `
    <div style="font-family:-apple-system,'Segoe UI','Microsoft YaHei',sans-serif;background:#f2f4f8;padding:28px 16px">
      <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e6eaf0">
        <div style="padding:18px 28px 14px;border-bottom:1px solid #eef1f6">
          <img src="${LOGO_URL}" width="26" height="26" alt="GOLD" style="border:0;vertical-align:middle;border-radius:6px" />
          <span style="vertical-align:middle;margin-left:8px;font-size:13px;font-weight:600;color:#6b7280;letter-spacing:0.5px">GOLD Workspace</span>
        </div>
        <div style="padding:24px 28px 22px">${bodyHtml}</div>
      </div>
    </div>`;
}

function mailTemplate(title, lines) {
  const items = (lines || [])
    .map(
      (l) =>
        `<tr>
          <td style="padding:8px 0;width:84px;color:#9aa3b2;font-size:14px;line-height:1.6;vertical-align:top">${l[0]}</td>
          <td style="padding:8px 0;color:#374151;font-size:16px;line-height:1.6;vertical-align:top;word-break:break-word">${l[1]}</td>
        </tr>`
    )
    .join('');
  return mailShell(
    `<div style="font-size:16px;font-weight:700;color:#1b2333;margin-bottom:14px">${title}</div>
     <table cellpadding="0" cellspacing="0" style="border-collapse:collapse">${items}</table>
     <p style="color:#a8b0bd;font-size:12px;margin:20px 0 0;border-top:1px solid #eef1f6;padding-top:14px">本邮件由「GOLD Workspace」自动发送，请勿直接回复。</p>`
  );
}

const SITE_URL = 'http://goldsm.site/tools/recruitment';

function fmtDateTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

// 面试类节点：一面/二面/三面/群面/AI面/初面/终面/HR面 等
function isInterviewNode(name) {
  return String(name || '').toLowerCase().includes('面');
}

function adviceForMilestone(name = '') {
  const n = String(name || '').toLowerCase();
  if (n.includes('笔试') || n.includes('机试') || n.includes('测评')) {
    return [
      '提前检查电脑、摄像头与网络，确保笔试环境稳定',
      '做一次限时模拟，熟悉题型与时间分配',
      '复习岗位相关的核心基础知识，保持手感',
    ];
  }
  if (isInterviewNode(n)) {
    return [
      '重新阅读该岗位的职位描述，梳理与岗位匹配的经历',
      '准备自我介绍与高频问题（项目深挖、优缺点、职业规划等）',
      '提前测试音视频设备，找一个安静、网络稳定的环境',
    ];
  }
  if (n.includes('offer')) {
    return [
      '仔细确认薪资、福利、工作地点与入职时间等关键信息',
      '准备入职所需材料（证件、学历证明、体检等）',
    ];
  }
  return ['登录追踪器查看该投递的最新进展', '根据节点类型提前做好相应准备'];
}

function buildGreeting(company, position, milestoneName, timeLabel) {
  const pos = position ? `「${position}」` : '';
  const name = milestoneName || '节点';
  const n = String(name).toLowerCase();
  const when = timeLabel ? `（${timeLabel}）` : '';
  if (n.includes('offer')) {
    return `你好，${company}${pos}的 Offer 已到，请及时查看确认～`;
  }
  if (n.includes('笔试') || n.includes('机试') || n.includes('测评')) {
    return `你好，${company}${pos}的${name}将在 ${timeLabel} 开始，请提前做好准备～`;
  }
  if (isInterviewNode(n)) {
    return `你好，${company}${pos}的${name}即将到来${when}，请提前做好准备～`;
  }
  return `你好，${company}${pos}的「${name}」即将到来${when}，请提前做好准备～`;
}

function sectionTitle(label) {
  return `<div style="font-size:13px;font-weight:700;color:#1b2333;border-left:3px solid #3d6ee0;padding-left:8px;line-height:1.3">${label}</div>`;
}

function richMailTemplate({ headline = '', rows = [], advice = [], requirements = '', progress = [], buttonText = '', buttonUrl = '' }) {
  const rowsHtml = rows
    .map(
      (l) =>
        `<tr>
          <td style="padding:7px 0;width:72px;color:#9aa3b2;font-size:13px;line-height:1.6;vertical-align:top">${l[0]}</td>
          <td style="padding:7px 0;color:#374151;font-size:14px;line-height:1.6;vertical-align:top;word-break:break-word">${l[1]}</td>
        </tr>`
    )
    .join('');
  const heroHtml = `
    ${headline ? `<div style="font-size:18px;font-weight:700;color:#1b2333;letter-spacing:-0.2px">${headline}</div>` : ''}
    ${rowsHtml ? `<table cellpadding="0" cellspacing="0" style="margin-top:12px;border-collapse:collapse">${rowsHtml}</table>` : ''}
  `;
  const adviceHtml = advice.length
    ? `<div style="margin-top:24px">${sectionTitle('准备建议')}
        <ul style="margin:12px 0 0;padding-left:18px">${advice
          .map(
            (a) =>
              `<li style="margin:6px 0;color:#4a5568;font-size:13.5px;line-height:1.7">${a}</li>`
          )
          .join('')}</ul></div>`
    : '';
  const reqHtml = requirements
    ? `<div style="margin-top:24px">${sectionTitle('职位描述')}
        <div style="margin-top:12px;color:#4a5568;font-size:13.5px;line-height:1.8;white-space:pre-wrap;word-break:break-word">${requirements}</div></div>`
    : '';
  const progHtml = progress.length
    ? `<div style="margin-top:24px">${sectionTitle('当前进展')}
        <div style="margin-top:12px;color:#374151;font-size:13.5px;line-height:1.8">${progress.join(
          ' <span style="color:#c0c7d1;padding:0 2px">→</span> '
        )}</div></div>`
    : '';
  const btnHtml =
    buttonText && buttonUrl
      ? `<div style="margin:26px 0 6px;text-align:center"><a href="${buttonUrl}" style="display:inline-block;background:#3d6ee0;color:#ffffff;text-decoration:none;padding:11px 30px;border-radius:8px;font-size:14px;font-weight:600">${buttonText}</a></div>`
      : '';
  return mailShell(
    `${heroHtml}
     ${adviceHtml}
     ${reqHtml}
     ${progHtml}
     ${btnHtml}
     <p style="color:#a8b0bd;font-size:12px;margin:22px 0 0;border-top:1px solid #eef1f6;padding-top:14px;text-align:center">本邮件由「GOLD Workspace」自动发送。</p>`
  );
}

// ===== 合租生活管家：邮件提醒（成员各自开关，每天最多一封） =====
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

  const transport = await createTransport();
  if (!transport) return { sent: 0, skipped: true, reason: '发信账号未配置' };

  try {
    await sendMail(
      u.email,
      `【合租管家】${member.room_name} 待办提醒（${todos.length} 项）`,
      richMailTemplate({
        headline: `${member.room_name} · 待办提醒`,
        rows: todos,
        buttonText: '打开合租生活管家',
        buttonUrl: SITE_URL.replace('/tools/recruitment', '/tools/roomie'),
      })
    );
    db.prepare('UPDATE roomie_roommates SET email_last_sent = ? WHERE id = ?').run(today, member.id);
    return { sent: 1 };
  } catch (error) {
    reminderFailed(u.id, '合租提醒发送失败', error);
    return { sent: 0 };
  }
}

async function checkForUser(u) {
  const to = u.reminder_email ?? u.email;
  if (!to) return { sent: 0, skipped: true, reason: '未填写接收邮箱' };
  const transport = await createTransport();
  if (!transport) return { sent: 0, skipped: true, reason: '发信账号未配置' };

  let sent = 0;
  const now = new Date().toISOString();

  // 1) 节点定时提醒（到点未发送）
  const due = db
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
      const md = r.milestone_date || '';
      const timeLabel = md ? fmtDateTime(md.includes('T') ? md : `${md}T09:00:00`) : '—';
      const milestones = db
        .prepare(
          `SELECT name, date FROM milestones WHERE application_id = ?
           ORDER BY (date IS NULL OR date = '') ASC, date ASC, id ASC`
        )
        .all(r.application_id);
      const progress = milestones.map(
        (m) => m.name + (m.date ? `(${fmtDateTime(m.date).slice(5, 10)})` : '')
      );
      await sendMail(
        to,
        `【秋招追踪】${r.company} · ${r.milestone_name || '节点'}提醒`,
        richMailTemplate({
          headline: [r.company, r.position].filter(Boolean).join(' · '),
          rows: [
            ['时间', timeLabel],
            ['当前阶段', r.app_status || '—'],
          ],
          advice: adviceForMilestone(r.milestone_name),
          requirements: r.requirements || '',
          progress,
          buttonText: '查看详情',
          buttonUrl: SITE_URL,
        })
      );
      db.prepare("UPDATE reminders SET sent = 1, last_error = '' WHERE id = ?").run(r.id);
      sent++;
    } catch (err) {
      reminderFailed(u.id, '阶段提醒发送失败', err);
      db.prepare('UPDATE reminders SET last_error = ? WHERE id = ?').run(
        '邮件发送失败，将稍后重试',
        r.id
      );
      if (remindersPaused(u.id)) return { sent };
    }
  }

  // 2) 沉默提醒：活跃状态但超过 N 天无进展（0 表示关闭）
  const silenceSwitch =
    String(
      u.silence_enabled === undefined || u.silence_enabled === null ? 1 : u.silence_enabled
    ) !== '0';
  const silenceEnabled =
    silenceSwitch &&
    u.silence_days !== undefined &&
    String(u.silence_days).trim() !== '' &&
    Number(u.silence_days) > 0;
  if (silenceEnabled) {
    const silenceDays = Number(u.silence_days);
    const cutoff = new Date(Date.now() - silenceDays * 86400000).toISOString();
    const quiet = db
      .prepare(
        `SELECT a.id, c.name AS company, a.position, a.status, a.updated_at FROM applications a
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
        const milestones = db
          .prepare(
            `SELECT name, date FROM milestones WHERE application_id = ?
             ORDER BY (date IS NULL OR date = '') ASC, date ASC, id ASC`
          )
          .all(c.id);
        const progress = milestones.map(
          (m) => m.name + (m.date ? `(${fmtDateTime(m.date).slice(5, 10)})` : '')
        );
        await sendMail(
          to,
          `【秋招追踪】${c.company} 已 ${silenceDays} 天没有进展`,
          richMailTemplate({
            headline: c.company,
            rows: [
              ['当前阶段', c.status || '—'],
              ['最后更新', c.updated_at ? fmtDateTime(c.updated_at) : '—'],
            ],
            advice: [
              '主动联系 HR 或内推人，了解最新进展',
              '登录追踪器更新节点状态，避免机会流失',
            ],
            progress,
            buttonText: '查看详情',
            buttonUrl: SITE_URL,
          })
        );
        db.prepare(
          `INSERT INTO reminders (application_id, user_id, email, remind_at, sent, kind, created_at)
           VALUES (?, ?, ?, ?, 1, 'silence', ?)`
        ).run(c.id, u.id, to, now, now);
        sent++;
      } catch (err) {
        reminderFailed(u.id, '沉默提醒发送失败', err);
      }
      // 积压时每位用户每轮最多处理一条沉默提醒，避免恢复后集中发信。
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
  mailTemplate,
  richMailTemplate,
  adviceForMilestone,
  buildGreeting,
  fmtDateTime,
  DEFAULT_SILENCE_DAYS,
};
