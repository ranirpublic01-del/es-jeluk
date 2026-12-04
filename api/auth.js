// POST /api/auth  { action: 'register' | 'login', username, password, invite? }
const L = require('./_lib');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Metode tidak diizinkan' });
  try {
    const b = L.bodyOf(req);
    const action = b.action;
    const user = String(b.username || '').trim().toLowerCase();
    const pw = String(b.password || '');
    if (!L.okUser(user)) return res.status(400).json({ error: 'Nama pengguna 3-20 karakter: huruf kecil, angka, atau garis bawah.' });
    if (pw.length < 6 || pw.length > 100) return res.status(400).json({ error: 'Kata sandi minimal 6 karakter.' });
    if (!(await L.rateLimit('rl:a:' + L.ipOf(req), 30, 600))) return res.status(429).json({ error: 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.' });

    if (action === 'register') {
      const inv = process.env.INVITE_CODE;
      if (inv && String(b.invite || '') !== inv) return res.status(403).json({ error: 'Kode undangan salah.' });
      const salt = L.crypto.randomBytes(16).toString('base64');
      const hash = await L.hashPw(pw, salt);
      const ok = await L.redis('SET', 'u:' + user, JSON.stringify({ salt, hash, created: Date.now() }), 'NX');
      if (ok !== 'OK') return res.status(409).json({ error: 'Nama pengguna sudah dipakai.' });
      return res.status(200).json({ token: L.sign(user), username: user });
    }

    if (action === 'login') {
      if (!(await L.rateLimit('rl:u:' + user, 8, 600))) return res.status(429).json({ error: 'Terlalu banyak percobaan untuk akun ini. Coba lagi nanti.' });
      const raw = await L.redis('GET', 'u:' + user);
      const rec = raw ? JSON.parse(raw) : { salt: 'x', hash: '' };
      const h = Buffer.from(await L.hashPw(pw, rec.salt));
      const want = Buffer.from(rec.hash || '');
      const good = raw && h.length === want.length && L.crypto.timingSafeEqual(h, want);
      if (!good) return res.status(401).json({ error: 'Nama pengguna atau kata sandi salah.' });
      return res.status(200).json({ token: L.sign(user), username: user });
    }

    return res.status(400).json({ error: 'Aksi tidak dikenal' });
  } catch (e) {
    console.error('auth error', e && e.message);
    return res.status(500).json({ error: 'Kesalahan server' });
  }
};
