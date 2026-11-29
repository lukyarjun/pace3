# Pace3 — Running Tracker by Ir III Runners

Netlify (hosting + Functions + Blobs) + Strava. Kode lama (Liga Lari) dipakai ulang: data pelari yang sudah tersambung tetap terbaca (store Blobs tetap "liga-lari").

## Env var Netlify
- `STRAVA_CLIENT_ID`, `STRAVA_CLIENT_SECRET`, `SEASON_START`, `SEASON_NAME` (mis. `Pace3`), `MAX_ATHLETES` — seperti sebelumnya
- `ADMIN_PASSWORD` — sandi admin/coach (pilih yang kuat). Deploy ulang setelah diisi.

## Menu harian (Coach)
Ikon gembok → masuk dengan `ADMIN_PASSWORD` → buka nama pelari → isi tiap hari: jenis latihan (Easy Run, Tempo Run, Interval, Long Run, Recovery Run, Fartlek, Hill Repeat, Progression Run, Race Pace, Cross Training, Strength, Rest), km, target pace (m:dd), dan catatan. Bisa untuk minggu ini dan minggu depan (ada tombol "Salin dari minggu ini").
Target mingguan TIDAK diisi manual: otomatis = jumlah km semua hari. Ringkasan catatan per hari tampil di bawah tiap pelari.
Weekly Tracker menampilkan menu & sesi harian (rencana vs aktual Strava) di atas, lalu total mileage vs target mingguan di bawahnya.

## Foto
`public/img/kipchoge.jpg` dipakai hanya di animasi pembuka (diwarnai hitam-oranye). Beranda memakai animasi pelari.

## API
`/api/login`, `/api/callback` (set sesi Strava), `/api/me`, `/api/leaderboard`, `/api/chat` (nama dari sesi Strava), `/api/admin/login` (POST), `/api/plan` (POST, admin).

## Obrol
Tombol "Obrol" mengambang di semua halaman. Nama pengirim otomatis = nama Strava, diambil dari sesi yang dibuat saat pelari menyambungkan Strava (cookie bertanda tangan, 90 hari). Pelari yang tersambung sebelum update ini perlu menekan "Sambungkan Strava" sekali lagi supaya bisa mengirim pesan; tanpa itu mereka tetap bisa membaca.

## Aplikasi (PWA)
Situs bisa dipasang sebagai aplikasi di HP dan desktop (manifest + service worker + ikon di `public/icons`). Hanya berfungsi di alamat https (Netlify). Tombol ikon unduh di header muncul otomatis di Chrome/Edge/Android; di iPhone: Safari → Bagikan → Tambah ke Layar Utama. Setelah mengubah `index.html`, aplikasi mengambil versi baru saat dibuka dengan internet (naikkan `V` di `public/sw.js` bila perlu memaksa pembersihan cache).
