// GET /api/data  -> simpanan milik pengguna yang login
// PUT /api/data  { data, ver, force? } -> simpan (hanya milik sendiri)
const L = require('./_lib');
const MIN_GAP = Number(process.env.SAVE_MIN_MS || 1500); // jarak minimum antar penyimpanan (ms)

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  let user;
  try { user = L.verify(String(req.headers.authorization || '').replace(/^Bearer\s+/i, '')); }
  catch (e) { console.error('verify error', e && e.message); return res.status(500).json({ error: 'Kesalahan server' }); }
  if (!user) return res.status(401).json({ error: 'Sesi berakhir. Masuk lagi.' });

  try {
    if (req.method === 'GET') {
      const raw = await L.redis('GET', 'd:' + user);
      return res.status(200).json(raw ? JSON.parse(raw) : { data: {}, updated: 0 });
    }

    if (req.method === 'PUT') {
      const b = L.bodyOf(req);
      const ver = Number(b.ver) || 0;
      if (!b.data || typeof b.data !== 'object' || Array.isArray(b.data)) return res.status(400).json({ error: 'Data tidak valid' });
      const clean = {};
      let size = 0;
      for (const k of Object.keys(b.data)) {
        if (!/^lapak-[a-z0-9-]{1,30}$/.test(k)) continue; // hanya kunci milik game
        const v = String(b.data[k]);
        size += v.length;
        clean[k] = v;
      }
      if (size > 300000) return res.status(413).json({ error: 'Simpanan terlalu besar' });

      const raw = await L.redis('GET', 'd:' + user);
      const cur = raw ? JSON.parse(raw) : { updated: 0 };
      if (!b.force && cur.updated > ver) return res.status(409).json({ error: 'Konflik', server: cur });
      if (!b.force && Date.now() - cur.updated < MIN_GAP) return res.status(429).json({ error: 'Terlalu cepat' });
      const updated = Date.now();
      await L.redis('SET', 'd:' + user, JSON.stringify({ data: clean, updated }));
      return res.status(200).json({ updated });
    }

    return res.status(405).json({ error: 'Metode tidak diizinkan' });
  } catch (e) {
    console.error('data error', e && e.message);
    return res.status(500).json({ error: 'Kesalahan server' });
  }
};
