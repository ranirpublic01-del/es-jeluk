// Pustaka bersama untuk fungsi serverless (diawali "_" supaya tidak jadi endpoint).
const crypto = require('crypto');

const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

// Satu perintah Redis lewat REST (Upstash / Vercel Marketplace).
async function redis(...cmd) {
  if (!REDIS_URL || !REDIS_TOKEN) throw new Error('Database belum dikonfigurasi');
  const r = await fetch(REDIS_URL, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + REDIS_TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmd),
  });
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  return j.result;
}

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 16) throw new Error('AUTH_SECRET belum diatur (min. 16 karakter)');
  return s;
}

const b64u = (x) => Buffer.from(x).toString('base64url');

function sign(user, days = 30) {
  const p = b64u(JSON.stringify({ u: user, e: Date.now() + days * 864e5 }));
  const s = crypto.createHmac('sha256', secret()).update(p).digest('base64url');
  return p + '.' + s;
}

function verify(tok) {
  if (!tok || typeof tok !== 'string') return null;
  const [p, s] = tok.split('.');
  if (!p || !s) return null;
  const want = crypto.createHmac('sha256', secret()).update(p).digest('base64url');
  const a = Buffer.from(s), b = Buffer.from(want);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const o = JSON.parse(Buffer.from(p, 'base64url').toString());
    return o.e > Date.now() ? o.u : null;
  } catch { return null; }
}

const hashPw = (pw, salt) => new Promise((res, rej) =>
  crypto.scrypt(pw, salt, 32, { N: 16384, r: 8, p: 1 }, (e, k) => (e ? rej(e) : res(k.toString('base64')))));

// Pembatas laju sederhana: maks `max` panggilan per `sec` detik untuk `key`.
async function rateLimit(key, max, sec) {
  const n = await redis('INCR', key);
  if (n === 1) await redis('EXPIRE', key, sec);
  return n <= max;
}

const ipOf = (req) => String((req.headers && req.headers['x-forwarded-for']) || (req.socket && req.socket.remoteAddress) || '?').split(',')[0].trim();

function bodyOf(req) {
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } }
  return b && typeof b === 'object' ? b : {};
}

const okUser = (u) => typeof u === 'string' && /^[a-z0-9_]{3,20}$/.test(u);

module.exports = { redis, sign, verify, hashPw, rateLimit, ipOf, bodyOf, okUser, crypto };
