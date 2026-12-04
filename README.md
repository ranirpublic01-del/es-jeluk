# Lapak Es Lemon di Vercel (dengan profil dan simpanan di server)

Game berjalan 100% di browser pemain. Server hanya dipakai untuk **masuk/daftar** dan
**menyimpan progres per profil**, jadi bebannya sangat kecil.

```
index.html          game + layar masuk (sudah jadi)
api/auth.js         POST /api/auth  -> daftar / masuk (kata sandi di-hash dengan scrypt)
api/data.js         GET/PUT /api/data -> simpanan milik pemain yang sedang masuk
api/_lib.js         pustaka bersama (Redis, token, pembatas laju)
src/                sumber game.html dan loader.js (untuk membuat ulang index.html)
build_index.py      python build_index.py  -> membuat ulang index.html
```

## Cara deploy

1. **Unggah ke GitHub**: buat repo baru, lalu unggah seluruh isi folder ini.
2. **Vercel**: https://vercel.com/new -> Import repo tadi -> Framework: *Other* -> Deploy.
3. **Database**: di proyek Vercel buka tab **Storage** -> *Create Database* / *Browse Marketplace*
   -> pilih **Upstash (Redis)** -> hubungkan ke proyek. Vercel otomatis menambahkan variabel
   `KV_REST_API_URL` dan `KV_REST_API_TOKEN` (atau `UPSTASH_REDIS_REST_URL` / `..._TOKEN`).
   Kode ini membaca kedua nama itu.
4. **Rahasia**: di *Settings -> Environment Variables* tambahkan:
   - `AUTH_SECRET` = teks acak panjang (min. 16 karakter), misalnya hasil `openssl rand -base64 32`.
   - `INVITE_CODE` (opsional) = kode undangan. Jika diisi, hanya orang yang tahu kode ini
     yang bisa membuat profil baru. Cocok kalau game hanya untuk teman.
5. **Deploy ulang** (tab Deployments -> Redeploy) supaya variabel terbaca. Selesai.

Uji di komputer sendiri: `npm i -g vercel`, lalu `vercel dev` (butuh variabel yang sama,
bisa ditarik dengan `vercel env pull`).

## Cara kerja profil

- Tiap pemain punya **nama pengguna + kata sandi**. Progres, rekor, dan pengaturan suara
  tersimpan di server di bawah nama itu. Pemain lain tidak bisa membaca atau mengubahnya.
- Tidak ada daftar pemain atau papan peringkat publik. Server hanya mengembalikan data milik
  akun yang sedang masuk.
- Kata sandi disimpan sebagai hash scrypt dengan salt acak, bukan teks asli.
- Sesi berupa token bertanda tangan (berlaku 30 hari) yang disimpan di browser.
- Percobaan masuk dibatasi (per alamat IP dan per akun) untuk mencegah tebak-tebakan sandi.
- Simpanan otomatis tersinkron sekitar 8 detik setelah ada perubahan, dan saat tab ditutup.
- Kalau profil dibuka di dua perangkat, game menanyakan versi mana yang dipakai (hindari
  menimpa progres yang lebih baru).
- Tombol **Main sebagai tamu** menyimpan progres hanya di perangkat itu (tanpa server).
- Pemain yang punya simpanan lokal akan ditawari memindahkannya ke profil baru.

## Beban dan batas

Setiap penyimpanan memakai 2 perintah Redis dan 1 pemanggilan fungsi. Dengan jeda 8 detik,
satu pemain aktif paling banyak sekitar 450 penyimpanan per jam (biasanya jauh lebih sedikit,
karena hanya menyimpan saat ada perubahan). Periksa batas gratis terbaru di halaman harga
Vercel dan Upstash, karena bisa berubah. Paket Hobby Vercel ditujukan untuk pemakaian
pribadi non-komersial.

## Mengelola data

- Lihat atau hapus pengguna lewat konsol Upstash (Data Browser): kunci `u:<nama>` (akun) dan
  `d:<nama>` (simpanan). Hapus keduanya untuk menghapus akun.
- Untuk memperbarui game: ganti `src/game.html`, jalankan `python build_index.py`, lalu commit.
