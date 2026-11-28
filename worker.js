// worker.js — Ebook Studio control API (accounts, free trial, subscriptions, covers).
// Static files are served by the assets binding. Only /api/* runs this code.

const DAY = 86400000;
const TRIAL_MS = 12 * 3600000;

const enc = new TextEncoder();

function hex(buf) {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function unhex(s) {
  const out = new Uint8Array(s.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(s.substr(i * 2, 2), 16);
  return out;
}
async function sha256(text) {
  return hex(await crypto.subtle.digest('SHA-256', enc.encode(text)));
}
async function hashPassword(password, saltHex) {
  const salt = saltHex ? unhex(saltHex) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 100000 }, key, 256);
  return hex(salt) + ':' + hex(bits);
}
async function checkPassword(password, stored) {
  if (!stored || stored.indexOf(':') < 0) return false;
  const again = await hashPassword(password, stored.split(':')[0]);
  if (again.length !== stored.length) return false;
  let diff = 0;
  for (let i = 0; i < again.length; i++) diff |= again.charCodeAt(i) ^ stored.charCodeAt(i);
  return diff === 0;
}
function newToken() {
  return hex(crypto.getRandomValues(new Uint8Array(32)));
}

function json(data, status) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}
function fail(status, code, message) {
  return json({ ok: false, code, error: message }, status);
}

async function body(request) {
  try {
    const data = await request.json();
    return data && typeof data === 'object' ? data : {};
  } catch (e) {
    return {};
  }
}

function clean(value, max) {
  return String(value == null ? '' : value).trim().slice(0, max || 200);
}

async function throttled(env, key) {
  const now = Date.now();
  const row = await env.DB.prepare('SELECT count, started FROM throttle WHERE k = ?').bind(key).first();
  if (!row) return false;
  if (now - row.started > 15 * 60000) return false;
  return row.count >= 8;
}
async function noteFailure(env, key) {
  const now = Date.now();
  const row = await env.DB.prepare('SELECT count, started FROM throttle WHERE k = ?').bind(key).first();
  if (!row || now - row.started > 15 * 60000) {
    await env.DB.prepare('INSERT OR REPLACE INTO throttle (k, count, started) VALUES (?, 1, ?)').bind(key, now).run();
  } else {
    await env.DB.prepare('UPDATE throttle SET count = count + 1 WHERE k = ?').bind(key).run();
  }
}
async function clearFailures(env, key) {
  await env.DB.prepare('DELETE FROM throttle WHERE k = ?').bind(key).run();
}

async function createSession(env, kind, refId) {
  const token = newToken();
  const now = Date.now();
  await env.DB.prepare('INSERT INTO sessions (token_hash, kind, ref_id, expires) VALUES (?, ?, ?, ?)')
    .bind(await sha256(token), kind, refId, now + 30 * DAY).run();
  await env.DB.prepare('DELETE FROM sessions WHERE expires < ?').bind(now).run();
  return token;
}
async function sessionOf(env, request, kind) {
  const header = request.headers.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return null;
  const row = await env.DB.prepare('SELECT kind, ref_id, expires FROM sessions WHERE token_hash = ?')
    .bind(await sha256(token)).first();
  if (!row || row.kind !== kind || row.expires < Date.now()) return null;
  return { ref: row.ref_id, tokenHash: await sha256(token) };
}

function statusOf(user, now) {
  const trialEnd = user.created_at + TRIAL_MS;
  const subEnd = user.sub_end || 0;
  const accessUntil = Math.max(trialEnd, subEnd);
  let status = 'expired';
  if (user.suspended) status = 'suspended';
  else if (subEnd > now) status = 'active';
  else if (trialEnd > now) status = 'trial';
  return { status, trialEnd, subEnd, accessUntil: user.suspended ? 0 : accessUntil, now };
}

async function publicInfo(env) {
  const methods = await env.DB.prepare('SELECT id, name, number, note FROM payment_methods WHERE active = 1 ORDER BY sort, id').all();
  const contacts = await env.DB.prepare('SELECT id, label, number FROM contact_numbers WHERE active = 1 ORDER BY sort, id').all();
  const plans = await env.DB.prepare('SELECT id, name, days, price FROM plans WHERE active = 1 ORDER BY sort, days').all();
  return { methods: methods.results, contacts: contacts.results, plans: plans.results };
}

function validEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 120;
}

async function handleUser(env, request, path, ip) {
  const method = request.method;

  if (path === '/api/public' && method === 'GET') {
    return json(Object.assign({ ok: true }, await publicInfo(env)));
  }

  if (path === '/api/signup' && method === 'POST') {
    const data = await body(request);
    const email = clean(data.email, 120).toLowerCase();
    const password = String(data.password || '');
    if (!validEmail(email)) return fail(400, 'bad_email', 'الإيميل مش مظبوط');
    if (password.length < 6 || password.length > 100) return fail(400, 'bad_password', 'الباسورد لازم يكون 6 حروف على الأقل');
    const key = 'signup:' + ip;
    if (await throttled(env, key)) return fail(429, 'slow_down', 'محاولات كتير. جربي كمان شوية');
    const exists = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
    if (exists) return fail(409, 'exists', 'الإيميل ده مسجل قبل كده. سجلي دخول');
    await noteFailure(env, key);
    const now = Date.now();
    const hash = await hashPassword(password);
    const res = await env.DB.prepare('INSERT INTO users (email, pass, created_at, sub_end, suspended) VALUES (?, ?, ?, 0, 0)')
      .bind(email, hash, now).run();
    const id = res.meta.last_row_id;
    const token = await createSession(env, 'user', id);
    const user = { id, email, created_at: now, sub_end: 0, suspended: 0 };
    return json({ ok: true, token, email, me: statusOf(user, now) });
  }

  if (path === '/api/login' && method === 'POST') {
    const data = await body(request);
    const email = clean(data.email, 120).toLowerCase();
    const password = String(data.password || '');
    const key = 'login:' + email + ':' + ip;
    if (await throttled(env, key)) return fail(429, 'slow_down', 'محاولات كتير. جربي كمان 15 دقيقة');
    const user = await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(email).first();
    if (!user || !(await checkPassword(password, user.pass))) {
      await noteFailure(env, key);
      return fail(401, 'bad_login', 'الإيميل أو الباسورد غلط');
    }
    await clearFailures(env, key);
    const token = await createSession(env, 'user', user.id);
    return json({ ok: true, token, email: user.email, me: statusOf(user, Date.now()) });
  }

  const session = await sessionOf(env, request, 'user');
  if (!session) return fail(401, 'auth', 'سجلي دخول الأول');
  const user = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(session.ref).first();
  if (!user) return fail(401, 'auth', 'سجلي دخول الأول');

  if (path === '/api/logout' && method === 'POST') {
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(session.tokenHash).run();
    return json({ ok: true });
  }

  if (path === '/api/me' && method === 'GET') {
    const pending = await env.DB.prepare("SELECT id FROM requests WHERE user_id = ? AND status = 'pending'").bind(user.id).first();
    return json({ ok: true, email: user.email, pending: !!pending, me: statusOf(user, Date.now()) });
  }

  if (path === '/api/pay-request' && method === 'POST') {
    const data = await body(request);
    const planId = parseInt(data.plan_id, 10);
    const plan = await env.DB.prepare('SELECT id, name, days, price FROM plans WHERE id = ? AND active = 1').bind(planId).first();
    if (!plan) return fail(400, 'bad_plan', 'اختاري باقة');
    const pending = await env.DB.prepare("SELECT COUNT(*) AS n FROM requests WHERE user_id = ? AND status = 'pending'").bind(user.id).first();
    if (pending.n >= 3) return fail(429, 'too_many', 'عندك طلبات معلقة كتير. استني التأكيد');
    const methodName = clean(data.method, 80);
    const payer = clean(data.payer, 80);
    const contact = clean(data.contact, 120);
    const ref = clean(data.reference, 120);
    if (!payer) return fail(400, 'bad_payer', 'اكتبي اسمك');
    if (!contact) return fail(400, 'bad_contact', 'اكتبي رقم تواصل');
    await env.DB.prepare(
      "INSERT INTO requests (user_id, plan_id, plan_name, days, price, method, payer, contact, reference, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)"
    ).bind(user.id, plan.id, plan.name, plan.days, plan.price, methodName, payer, contact, ref, Date.now()).run();
    return json({ ok: true });
  }

  const st = statusOf(user, Date.now());
  if (path === '/api/covers' && method === 'GET') {
    if (st.status !== 'trial' && st.status !== 'active') return fail(403, 'locked', 'الاشتراك منتهي');
    const rows = await env.DB.prepare('SELECT id, title FROM covers WHERE active = 1 ORDER BY sort, id').all();
    return json({ ok: true, covers: rows.results });
  }
  const coverImg = path.match(/^\/api\/cover-image\/(\d+)$/);
  if (coverImg && method === 'GET') {
    if (st.status !== 'trial' && st.status !== 'active') return fail(403, 'locked', 'الاشتراك منتهي');
    const row = await env.DB.prepare('SELECT url FROM covers WHERE id = ? AND active = 1').bind(parseInt(coverImg[1], 10)).first();
    if (!row) return fail(404, 'none', 'الغلاف مش موجود');
    let upstream;
    try {
      upstream = await fetch(row.url, { headers: { accept: 'image/*' }, redirect: 'follow' });
    } catch (e) {
      return fail(502, 'fetch', 'مقدرتش أحمّل صورة الغلاف');
    }
    const type = upstream.headers.get('content-type') || '';
    if (!upstream.ok || !type.startsWith('image/')) return fail(502, 'fetch', 'رابط الغلاف مش صورة');
    const buf = await upstream.arrayBuffer();
    if (buf.byteLength > 8 * 1024 * 1024) return fail(413, 'big', 'الصورة كبيرة');
    return new Response(buf, { headers: { 'content-type': type, 'cache-control': 'private, max-age=3600' } });
  }

  return fail(404, 'none', 'مش موجود');
}

async function handleAdmin(env, request, path, ip) {
  const method = request.method;

  if (path === '/api/admin/state' && method === 'GET') {
    const row = await env.DB.prepare('SELECT COUNT(*) AS n FROM admins').first();
    return json({ ok: true, setup: row.n === 0 });
  }

  if (path === '/api/admin/setup' && method === 'POST') {
    const row = await env.DB.prepare('SELECT COUNT(*) AS n FROM admins').first();
    if (row.n > 0) return fail(403, 'done', 'الكنترول متظبط قبل كده');
    const data = await body(request);
    const username = clean(data.username, 40).toLowerCase();
    const password = String(data.password || '');
    if (username.length < 3) return fail(400, 'bad_user', 'اسم المستخدم 3 حروف على الأقل');
    if (password.length < 10) return fail(400, 'bad_password', 'الباسورد لازم 10 حروف على الأقل');
    const res = await env.DB.prepare('INSERT INTO admins (username, pass) VALUES (?, ?)')
      .bind(username, await hashPassword(password)).run();
    const token = await createSession(env, 'admin', res.meta.last_row_id);
    return json({ ok: true, token });
  }

  if (path === '/api/admin/login' && method === 'POST') {
    const data = await body(request);
    const username = clean(data.username, 40).toLowerCase();
    const key = 'admin:' + ip;
    if (await throttled(env, key)) return fail(429, 'slow_down', 'محاولات كتير. جربي كمان 15 دقيقة');
    const admin = await env.DB.prepare('SELECT * FROM admins WHERE username = ?').bind(username).first();
    if (!admin || !(await checkPassword(String(data.password || ''), admin.pass))) {
      await noteFailure(env, key);
      return fail(401, 'bad_login', 'اسم المستخدم أو الباسورد غلط');
    }
    await clearFailures(env, key);
    return json({ ok: true, token: await createSession(env, 'admin', admin.id) });
  }

  const session = await sessionOf(env, request, 'admin');
  if (!session) return fail(401, 'auth', 'سجلي دخول الكنترول');
  const db = env.DB;

  if (path === '/api/admin/logout' && method === 'POST') {
    await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(session.tokenHash).run();
    return json({ ok: true });
  }

  if (path === '/api/admin/password' && method === 'POST') {
    const data = await body(request);
    const admin = await db.prepare('SELECT * FROM admins WHERE id = ?').bind(session.ref).first();
    if (!admin || !(await checkPassword(String(data.current || ''), admin.pass))) return fail(401, 'bad_login', 'الباسورد الحالي غلط');
    const next = String(data.next || '');
    if (next.length < 10) return fail(400, 'bad_password', 'الباسورد الجديد 10 حروف على الأقل');
    const username = clean(data.username, 40).toLowerCase() || admin.username;
    if (username.length < 3) return fail(400, 'bad_user', 'اسم المستخدم 3 حروف على الأقل');
    await db.prepare('UPDATE admins SET username = ?, pass = ? WHERE id = ?').bind(username, await hashPassword(next), admin.id).run();
    await db.prepare("DELETE FROM sessions WHERE kind = 'admin' AND token_hash != ?").bind(session.tokenHash).run();
    return json({ ok: true });
  }

  if (path === '/api/admin/overview' && method === 'GET') {
    const now = Date.now();
    const requests = await db.prepare(
      "SELECT r.id, r.plan_name, r.days, r.price, r.method, r.payer, r.contact, r.reference, r.created_at, u.email FROM requests r JOIN users u ON u.id = r.user_id WHERE r.status = 'pending' ORDER BY r.id DESC LIMIT 100"
    ).all();
    const users = await db.prepare('SELECT id, email, created_at, sub_end, suspended FROM users ORDER BY id DESC LIMIT 300').all();
    const list = users.results.map((u) => Object.assign({}, u, { status: statusOf(u, now).status }));
    const methods = await db.prepare('SELECT * FROM payment_methods ORDER BY sort, id').all();
    const contacts = await db.prepare('SELECT * FROM contact_numbers ORDER BY sort, id').all();
    const plans = await db.prepare('SELECT * FROM plans ORDER BY sort, days').all();
    const covers = await db.prepare('SELECT * FROM covers ORDER BY sort, id').all();
    return json({ ok: true, now, requests: requests.results, users: list, methods: methods.results, contacts: contacts.results, plans: plans.results, covers: covers.results });
  }

  let m = path.match(/^\/api\/admin\/request\/(\d+)\/(approve|reject)$/);
  if (m && method === 'POST') {
    const id = parseInt(m[1], 10);
    const req = await db.prepare("SELECT * FROM requests WHERE id = ? AND status = 'pending'").bind(id).first();
    if (!req) return fail(404, 'none', 'الطلب مش موجود أو اتعامل معاه');
    const now = Date.now();
    if (m[2] === 'reject') {
      await db.prepare("UPDATE requests SET status = 'rejected', decided_at = ? WHERE id = ?").bind(now, id).run();
      return json({ ok: true });
    }
    const data = await body(request);
    let days = parseInt(data.days, 10);
    if (!(days > 0)) days = req.days;
    if (days > 3660) return fail(400, 'bad_days', 'المدة كبيرة');
    const user = await db.prepare('SELECT sub_end FROM users WHERE id = ?').bind(req.user_id).first();
    const base = Math.max(now, user ? user.sub_end : 0);
    await db.batch([
      db.prepare('UPDATE users SET sub_end = ? WHERE id = ?').bind(base + days * DAY, req.user_id),
      db.prepare("UPDATE requests SET status = 'approved', decided_at = ?, days = ? WHERE id = ?").bind(now, days, id),
    ]);
    return json({ ok: true });
  }

  m = path.match(/^\/api\/admin\/user\/(\d+)\/(extend|suspend|unsuspend|delete)$/);
  if (m && method === 'POST') {
    const id = parseInt(m[1], 10);
    const user = await db.prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
    if (!user) return fail(404, 'none', 'المستخدم مش موجود');
    if (m[2] === 'extend') {
      const data = await body(request);
      const days = parseInt(data.days, 10);
      if (!(days > 0) || days > 3660) return fail(400, 'bad_days', 'اكتبي عدد أيام صحيح');
      const base = Math.max(Date.now(), user.sub_end || 0);
      await db.prepare('UPDATE users SET sub_end = ? WHERE id = ?').bind(base + days * DAY, id).run();
    } else if (m[2] === 'suspend' || m[2] === 'unsuspend') {
      await db.prepare('UPDATE users SET suspended = ? WHERE id = ?').bind(m[2] === 'suspend' ? 1 : 0, id).run();
      if (m[2] === 'suspend') await db.prepare("DELETE FROM sessions WHERE kind = 'user' AND ref_id = ?").bind(id).run();
    } else {
      await db.batch([
        db.prepare("DELETE FROM sessions WHERE kind = 'user' AND ref_id = ?").bind(id),
        db.prepare('DELETE FROM requests WHERE user_id = ?').bind(id),
        db.prepare('DELETE FROM users WHERE id = ?').bind(id),
      ]);
    }
    return json({ ok: true });
  }

  const tables = {
    methods: { table: 'payment_methods', fields: { name: 80, number: 120, note: 300 } },
    contacts: { table: 'contact_numbers', fields: { label: 80, number: 60 } },
    plans: { table: 'plans', fields: { name: 80, price: 40 }, ints: ['days'] },
    covers: { table: 'covers', fields: { title: 80, url: 800 } },
  };
  m = path.match(/^\/api\/admin\/(methods|contacts|plans|covers)(?:\/(\d+)(?:\/(delete))?)?$/);
  if (m && method === 'POST') {
    const def = tables[m[1]];
    const data = await body(request);
    const cols = [];
    const vals = [];
    for (const f of Object.keys(def.fields)) {
      cols.push(f);
      vals.push(clean(data[f], def.fields[f]));
    }
    for (const f of def.ints || []) {
      const n = parseInt(data[f], 10);
      if (!(n > 0) || n > 3660) return fail(400, 'bad_days', 'اكتبي عدد أيام صحيح');
      cols.push(f);
      vals.push(n);
    }
    cols.push('active');
    vals.push(data.active === 0 || data.active === false ? 0 : 1);
    cols.push('sort');
    vals.push(parseInt(data.sort, 10) || 0);
    if (m[1] === 'covers') {
      if (!/^https?:\/\//i.test(String(vals[1]))) return fail(400, 'bad_url', 'الرابط لازم يبدأ بـ https://');
    }
    if (m[1] === 'methods' && !vals[0]) return fail(400, 'bad_name', 'اكتبي اسم طريقة الدفع');
    if (m[1] === 'contacts' && !vals[1]) return fail(400, 'bad_number', 'اكتبي الرقم');
    if (m[1] === 'plans' && !vals[0]) return fail(400, 'bad_name', 'اكتبي اسم الباقة');
    if (m[2] && m[3] === 'delete') {
      await db.prepare('DELETE FROM ' + def.table + ' WHERE id = ?').bind(parseInt(m[2], 10)).run();
    } else if (m[2]) {
      const sets = cols.map((c) => c + ' = ?').join(', ');
      await db.prepare('UPDATE ' + def.table + ' SET ' + sets + ' WHERE id = ?').bind(...vals, parseInt(m[2], 10)).run();
    } else {
      const marks = cols.map(() => '?').join(', ');
      await db.prepare('INSERT INTO ' + def.table + ' (' + cols.join(', ') + ') VALUES (' + marks + ')').bind(...vals).run();
    }
    return json({ ok: true });
  }

  return fail(404, 'none', 'مش موجود');
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    if (!path.startsWith('/api/')) return env.ASSETS.fetch(request);
    if (!env.DB) return fail(503, 'nodb', 'قاعدة بيانات الكنترول لسه متوصلتش');
    const ip = request.headers.get('cf-connecting-ip') || 'unknown';
    try {
      if (path.startsWith('/api/admin/')) return await handleAdmin(env, request, path, ip);
      return await handleUser(env, request, path, ip);
    } catch (e) {
      return fail(500, 'server', 'حصل خطأ في السيرفر. جربي تاني');
    }
  },
};
