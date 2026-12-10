# Memasang E-Surat di server sungguhan (hosting / VPS / server kantor)

XAMPP cocok untuk uji coba di satu komputer. Untuk dipakai banyak pengguna, pasang di server yang menyala terus, memakai HTTPS, dan punya cadangan terjadwal.

## 1. Pilih tempat
- **Hosting PHP (cPanel)**: PHP 8.1+ dan MySQL/MariaDB, ada SSL gratis (Let's Encrypt). Paling mudah.
- **VPS** (Ubuntu): pasang `apache2 php php-mysql php-mbstring php-curl php-xml mariadb-server`, aktifkan `a2enmod headers rewrite`.
- **Server kantor**: sama seperti VPS; akses lewat alamat internal atau domain.

## 2. Pasang aplikasi
1. Unggah seluruh isi folder `e-surat` ke folder web (contoh `public_html/e-surat`).
2. Buat database dan user khusus (jangan `root`): ubah password di `buat_user_db.sql`, jalankan lewat phpMyAdmin atau `mysql < buat_user_db.sql`.
3. Impor skema: `database_mysql.sql` (instalasi baru) atau jalankan `migrasi_*.sql` bila memperbarui.
4. Salin `config.local.php.contoh` menjadi `config.local.php`, isi `DB_HOST`, `DB_USER`, `DB_PASS`, nama dan alamat perusahaan, dan `URL_PUBLIK` (contoh `https://surat.perusahaan.co.id/e-surat`) agar QR verifikasi surat menunjuk ke alamat yang benar.
5. Buka `login.html`, masuk sebagai `superadmin` / `admin123`, lalu langsung ganti password (sistem memaksa).
6. Setelah database lengkap, set `MIGRASI_OTOMATIS` = `false` dan jalankan `perketat_hak_db.sql`.

## 3. Aktifkan HTTPS
1. Pasang sertifikat SSL (cPanel: *SSL/TLS Status*; VPS: `certbot --apache`).
2. Di `.htaccess`, hapus tanda `#` pada blok "HTTPS" di bagian bawah agar semua akses dialihkan ke `https://`.
3. Cookie sesi otomatis memakai flag `secure` bila diakses lewat HTTPS.

## 4. Cadangan terjadwal
- **Windows**: `backup.bat` (lihat README), jadwalkan dengan Task Scheduler.
- **Linux / hosting**: `backup.sh`. Isi variabel di dalamnya (atau buat `backup.config.sh`), lalu tambahkan ke cron:
  `0 20 * * * /bin/bash /var/www/e-surat/backup.sh`
  Di cPanel: menu *Cron Jobs*.
- Isi `DEST2` agar ada **salinan kedua di tempat lain** (disk eksternal, server lain, folder yang disinkronkan). Cadangan yang hanya ada di satu disk bukan cadangan.
- **Uji pemulihan** minimal sebulan sekali di komputer percobaan (`restore.bat`, atau `mysql < database.sql`).

## 5. Pengingat disposisi
Jadwalkan `cron_pengingat.php` tiap 15 menit:
`*/15 * * * * php /var/www/e-surat/cron_pengingat.php`
(Windows: `jalankan_pengingat.bat`.)

## 6. Setiap kali mengubah file JS/CSS
Jalankan `naikkan_versi.bat` (Windows). Di Linux:
`sed -i -E "s/\?v=[0-9a-z]+/?v=$(date +%Y%m%d%H%M)/g" *.html`
Ini mencegah browser pengguna memakai salinan lama.

## 7. Daftar periksa sebelum dipakai
- [ ] Password `superadmin` sudah diganti, akun karyawan dibuat satu per orang
- [ ] HTTPS aktif dan alamat `http://` dialihkan
- [ ] `config.local.php` terisi, `MIGRASI_OTOMATIS=false`
- [ ] Cadangan harian berjalan dan salinan kedua terisi
- [ ] Pemulihan sudah diuji sekali
