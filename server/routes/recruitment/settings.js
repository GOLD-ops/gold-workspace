const express = require('express');
const db = require('../../db');
const mailer = require('../../mailer');
const auth = require('../../auth');
const applications = require('./applications');

const router = express.Router();

const SECRET_KEYS = ['ai_api_key'];
const SCHEDULE_KEYS = ['remind_enabled', 'remind_value', 'remind_unit', 'remind_time'];
const USER_KEYS = [...SCHEDULE_KEYS, 'silence_days', 'silence_enabled'];

function mask(value) {
  if (!value) return '';
  if (value.length <= 6) return '******';
  return `${value.slice(0, 2)}****${value.slice(-2)}`;
}

function readGlobalSettings(masked = true) {
  const s = mailer.getSettings();
  const out = {
    ai_provider: s.ai_provider || 'deepseek',
    ai_base_url: s.ai_base_url || '',
    ai_model: s.ai_model || '',
    ai_api_key: s.ai_api_key || '',
  };
  if (masked && out.ai_api_key) out.ai_api_key = mask(out.ai_api_key);
  return out;
}

// 收件人只取注册邮箱，旧客户端提交的其他地址也不会生效。
function readUserSettings(userId) {
  const u = auth.userById(userId);
  const days = Number(u?.silence_days ?? 14);
  return {
    email: u?.email || '',
    silence_days: days > 0 ? String(days) : '14',
    silence_enabled: days > 0 ? String(u?.silence_enabled ?? 1) : '0',
    remind_enabled: String(u?.remind_enabled ?? 1),
    remind_value: u?.remind_value || '1',
    remind_unit: u?.remind_unit || 'day',
    remind_time: u?.remind_time || '08:00',
  };
}

function readSpaceAiConfig(spaceId, masked = true) {
  const row = db
    .prepare('SELECT * FROM recruitment_ai_config WHERE space_id = ?')
    .get(spaceId);
  const out = {
    ai_provider: (row && row.ai_provider) || 'deepseek',
    ai_base_url: (row && row.ai_base_url) || '',
    ai_model: (row && row.ai_model) || '',
    ai_api_key: (row && row.ai_api_key) || '',
  };
  if (masked && out.ai_api_key) out.ai_api_key = mask(out.ai_api_key);
  return out;
}

function upsertSpaceAiConfig(spaceId, patch) {
  const current = readSpaceAiConfig(spaceId, false);
  const next = { ...current };
  for (const key of ['ai_provider', 'ai_base_url', 'ai_model', 'ai_api_key']) {
    if (patch[key] === undefined) continue;
    let v = String(patch[key]);
    if (key === 'ai_api_key' && (!v || v.includes('****'))) v = current.ai_api_key || '';
    next[key] = v;
  }
  db.prepare(
    `INSERT INTO recruitment_ai_config (space_id, ai_provider, ai_base_url, ai_model, ai_api_key, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(space_id) DO UPDATE SET
       ai_provider = excluded.ai_provider,
       ai_base_url = excluded.ai_base_url,
       ai_model = excluded.ai_model,
       ai_api_key = excluded.ai_api_key,
       updated_at = excluded.updated_at`
  ).run(
    spaceId,
    next.ai_provider,
    next.ai_base_url,
    next.ai_model,
    next.ai_api_key,
    new Date().toISOString()
  );
}

router.get('/', (req, res) => {
  const uid = req.user ? req.user.id : null;
  const out = {
    ...readUserSettings(uid),
    ...readSpaceAiConfig(req.spaceId, true),
  };
  const g = readGlobalSettings(true);
  if (req.user && req.user.is_admin) {
    Object.assign(out, g);
  }
  res.json(out);
});

router.put('/', (req, res) => {
  const body = req.body || {};

  // 用户级设置：所有人可修改自己的
  const userPatch = {};
  for (const key of USER_KEYS) {
    if (body[key] !== undefined) userPatch[key] = String(body[key]);
  }
  if (Object.keys(userPatch).length && req.user) {
    for (const key of ['remind_enabled', 'silence_enabled']) {
      if (key in userPatch && !['0', '1'].includes(userPatch[key])) {
        return res.status(400).json({ error: '请选择是否开启提醒' });
      }
    }
    for (const key of ['remind_value', 'silence_days']) {
      if (key in userPatch && !/^[1-9]\d{0,3}$/.test(userPatch[key])) {
        return res.status(400).json({ error: '请输入 1 到 9999 之间的整数' });
      }
    }
    if ('remind_unit' in userPatch && !['day', 'hour'].includes(userPatch.remind_unit)) {
      return res.status(400).json({ error: '请选择天或小时' });
    }
    if ('remind_time' in userPatch && !/^([01]\d|2[0-3]):[0-5]\d$/.test(userPatch.remind_time)) {
      return res.status(400).json({ error: '请选择有效的提醒时间' });
    }
    const sets = Object.keys(userPatch)
      .map((k) => `${k} = ?`)
      .join(', ');
    const vals = Object.keys(userPatch).map((k) => userPatch[k]);
    db.prepare(`UPDATE users SET ${sets} WHERE id = ?`).run(...vals, req.user.id);
    // 只重排未发出的日程，避免修改跟进周期时重复寄信。
    if (SCHEDULE_KEYS.some(k => k in userPatch && userPatch[k] !== String(req.user[k]))) {
      const spaces = db.prepare('SELECT id FROM spaces WHERE user_id = ?').all(req.user.id);
      const waiting = db.prepare(
        `SELECT m.* FROM milestones m JOIN applications a ON a.id = m.application_id
         WHERE a.space_id = ? AND m.result = 'waiting'
           AND NOT EXISTS (SELECT 1 FROM reminders r WHERE r.milestone_id = m.id AND r.sent = 1)`
      );
      for (const sp of spaces) {
        for (const m of waiting.all(sp.id)) {
          applications.syncReminderForMilestone(
            m.id,
            m.application_id,
            sp.id,
            m.date,
            'waiting'
          );
        }
      }
    }
  }

  // AI 配置：管理员保存全局（供未配置的空间回退），其他用户保存到自己的空间
  const adminPatch = {};
  for (const key of ['ai_provider', 'ai_base_url', 'ai_model', 'ai_api_key']) {
    if (body[key] !== undefined) adminPatch[key] = String(body[key]);
  }
  if (Object.keys(adminPatch).length && req.user && req.user.is_admin) {
    const current = readGlobalSettings(false);
    for (const [key, value] of Object.entries(adminPatch)) {
      let v = value;
      if (SECRET_KEYS.includes(key)) {
        if (v === '' || String(v).includes('****')) v = current[key] || '';
      }
      db.prepare(
        `INSERT INTO settings (key, value) VALUES (?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value`
      ).run(key, v);
    }
  } else if (Object.keys(adminPatch).length) {
    upsertSpaceAiConfig(req.spaceId, adminPatch);
  }

  const uid = req.user ? req.user.id : null;
  const out = {
    ...readUserSettings(uid),
    ...readSpaceAiConfig(req.spaceId, true),
  };
  if (req.user && req.user.is_admin) {
    Object.assign(out, readGlobalSettings(true));
  }
  res.json(out);
});

router.post('/test-mail', async (req, res) => {
  if (!req.user) return res.status(400).json({ error: '游客请先登录后使用邮件提醒' });
  if (!req.user.email) return res.status(400).json({ error: '当前账号没有注册邮箱' });
  try {
    const r = await mailer.sendTestMail(req.user.email);
    if (r.skipped) return res.status(400).json({ error: r.reason || '发信账号未配置' });
    res.json({ ok: true });
  } catch (err) {
    console.error('[mail] 测试邮件发送失败', err.code, err.responseCode);
    res.status(503).json({ error: '邮件服务暂时不可用，请稍后再试。' });
  }
});

router.post('/mail-check', async (req, res) => {
  if (!req.user) return res.status(400).json({ error: '游客请先登录后使用邮件提醒' });
  try {
    const r = await mailer.checkReminders(req.user.id);
    res.json(r);
  } catch (err) {
    console.error('[mail] 检查提醒失败', err.code, err.responseCode);
    res.status(500).json({ error: '暂时无法检查提醒，请稍后再试。' });
  }
});

router.get('/reminders', (req, res) => {
  const rows = db
    .prepare(
      `SELECT r.id, r.sent, r.remind_at, r.kind, r.last_error,
              c.name AS company, a.position, m.name AS milestone_name
       FROM reminders r
       JOIN applications a ON a.id = r.application_id
       JOIN companies c ON c.id = a.company_id
       LEFT JOIN milestones m ON m.id = r.milestone_id
       WHERE a.space_id = ?
       ORDER BY r.created_at DESC, r.id DESC
       LIMIT 100`
    )
    .all(req.spaceId);
  res.json(rows);
});

module.exports = router;
