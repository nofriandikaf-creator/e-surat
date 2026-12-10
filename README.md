# E-Surat - Sistem Informasi Persuratan PT Karya Utama

Pengelolaan surat masuk, surat keluar, disposisi, dan arsip digital (HTML, CSS, JavaScript, PHP, MySQL; dijalankan dengan VS Code dan XAMPP). Nama database tetap `dokumen_pengadaan` agar database lama tidak perlu dipindah.

Folder datar: halaman HTML, `style.css`, `app-1-dasar.js` ... `app-9-mulai.js` (kode antarmuka, dimuat berurutan), `api.php`, `config.php`, `database_*.sql`, `backup.bat`.

## Pasang (XAMPP)
1. Salin folder ke `C:\xampp\htdocs\NAMA-FOLDER`, Start Apache dan MySQL. Pastikan `mod_headers` aktif (bawaan XAMPP) agar `.htaccess` berlaku.
2. **Instalasi baru**: `"C:\xampp\mysql\bin\mysql.exe" -u root < database_mysql.sql`. **Database lama**: jalankan `migrasi_2026-12-02_mysql.sql` (MariaDB) atau biarkan migrasi otomatis bekerja.
3. **Buat user database khusus** (jangan pakai root): ubah password di `buat_user_db.sql`, jalankan sebagai root. Salin `config.local.php.contoh` menjadi `config.local.php`, isi `DB_USER`, `DB_PASS`, `NAMA_INSTANSI`, `ALAMAT_INSTANSI`.
4. Buka `http://localhost/NAMA-FOLDER/login.html` (akun awal: superadmin / admin123). **Sistem langsung memaksa ganti password** pada login pertama.
5. Setelah database lengkap, set `MIGRASI_OTOMATIS` = `false` di `config.local.php` dan cabut hak `CREATE, ALTER, INDEX` user aplikasi (perintahnya ada di `buat_user_db.sql`).

## Peran
- **Super admin**: menu *Pantau Disposisi* (hanya lihat: seluruh disposisi, progres, dan laporan penerima; tidak bisa membuat/menindaklanjuti/membatalkan), kelola akun/role/kategori, hapus dokumen (belum disetujui), log aktivitas lengkap, Tempat Sampah (pulihkan / hapus permanen).
- **Admin**: upload/edit dokumen, Rekap Surat (Excel), disposisi yang diterima. Dapat melihat dokumen rahasia (atur di `ADMIN_LIHAT_RAHASIA`, `config.php`).
- **Manajer**: setujui/tolak/batal setuju di menu Dokumen (tombol pintas "Menunggu persetujuan", juga dari jendela pratinjau PDF), disposisi surat (masuk maupun keluar, selain draft), Rekap Surat.
- **Karyawan**: lihat dokumen, upload dan edit dokumennya sendiri, disposisi yang diterima, Akun Saya.

## Keamanan
Dokumen *rahasia* terlihat oleh pembuatnya, penerima disposisi, manajer, super admin, dan admin (bila `ADMIN_LIHAT_RAHASIA = true`). Login terkunci 5 menit setelah 5 kali salah per akun, dan dibatasi 15 percobaan gagal per 5 menit per alamat IP; sesi berakhir setelah 30 menit tidak aktif; semua permintaan tulis memakai token CSRF. Password minimal 8 karakter (huruf + angka); akun baru, akun yang passwordnya direset, dan akun yang masih memakai password lemah/bawaan **wajib ganti password** sebelum bisa memakai aplikasi. `.htaccess` memblokir akses browser ke `*.sql`, `*.bat`, `*.md`, `config*.php` dan memasang header keamanan (CSP, nosniff, X-Frame-Options); cookie sesi memakai flag `secure` otomatis bila diakses lewat HTTPS.

## Cadangan
Salin `backup.config.bat.contoh` menjadi `backup.config.bat` (isi user `esurat_backup`), lalu klik ganda `backup.bat` atau jadwalkan:
`schtasks /create /tn "Backup E-Surat" /tr "C:\xampp\htdocs\NAMA-FOLDER\backup.bat" /sc daily /st 20:00`.
Skrip memeriksa hasil dump dan menulis `backup.log`. Pemulihan: `restore.bat "FOLDER-CADANGAN"`. Uji pemulihan secara berkala dan simpan salinan di disk lain.

## Fitur tambahan (versi 2026-11-19)
- Lonceng notifikasi di header: klik lonceng, lalu klik notifikasi untuk menuju menu terkait (Dokumen, Disposisi).
- Nomor surat otomatis `001/PO-IM/X/2026`: 001 = urut (surat keluar: melanjutkan nomor terbesar yang sudah diinput (termasuk draft) pada tahun yang sama; surat masuk: urut per bulan), PO = kode kategori (inisial nama kategori), IM = kode perusahaan yang dibaca dari kop surat PDF (surat masuk dan keluar; bisa diketik manual bila PDF hasil scan), X = bulan, 2026 = tahun. Nomor wajib lengkap agar surat bisa disimpan.
- Rekap Surat, Dokumen, dan Log Aktivitas memakai halaman (pagination).
- Dokumen berstatus draft hanya dapat dilihat dan diubah oleh pembuatnya; super admin tetap dapat melihat seluruh surat.

## Disposisi lengkap (versi 2026-11-27)
- **Manajer** membuat disposisi dari tombol *Disposisi* di menu Dokumen (atau jendela pratinjau PDF): pilih **satu atau beberapa penerima** (admin/karyawan), **instruksi** (Untuk diketahui, ditindaklanjuti, diverifikasi kelengkapan dokumen, dikoordinasikan dengan vendor/pemasok, dibuatkan konsep balasan, diproses pengadaannya, diarsipkan, dst.), **sifat** (Biasa / Segera / Sangat Segera), **batas waktu**, dan catatan. Berlaku untuk surat masuk dan surat keluar; dokumen draft belum bisa didisposisikan.
- Setiap penerima punya status sendiri: **Baru -> Dibaca (otomatis saat PDF dibuka) -> Diproses -> Selesai**. Untuk Selesai, penerima wajib menulis laporan tindak lanjut.
- Manajer memantau progres tiap penerima dalam satu kartu, dan dapat **membatalkan** disposisi yang belum selesai (akses khusus ke dokumen rahasia ikut dicabut).
- Penerima disposisi otomatis dapat melihat dokumen *rahasia* tersebut selama disposisinya tidak dibatalkan.
- Lonceng: penerima mendapat notifikasi disposisi baru (ikon berbeda untuk Segera/Sangat Segera); manajer mendapat notifikasi saat penerima menyelesaikan disposisi.
- Kolom baru tabel `disposisi` (grup, instruksi, sifat, batas_waktu, tanggapan, dibaca_pada, selesai_pada) dibuat otomatis saat pertama kali dibuka; disposisi lama tetap terbaca.

## Menu Arsip dan pemisahan Surat Masuk / Surat Keluar (versi 2026-12-01)
- Sidebar: grup bertingkat **Surat** (Surat Masuk, Surat Keluar) dan satu menu **Arsip** (tanpa submenu; ada filter jenis surat). Surat Masuk/Keluar menggantikan menu Dokumen (halaman `surat-masuk.html`, `surat-keluar.html`). Halaman `dokumen.html` (semua dokumen) tetap ada untuk pencarian di header dan notifikasi.
- Menu **Arsip** (`arsip.html`) menampilkan arsip surat masuk dan keluar dengan filter jenis.
- **Admin** mengarsipkan dokumen, mengubah lokasi simpan / masa retensi / keterangan, dan mengeluarkan dokumen dari arsip. **Karyawan, manajer, dan super admin** hanya dapat melihat dan membuka PDF. Hak akses dijaga di `api.php` (`arsipsimpan`, `arsiphapus`).
- Arsip mengikuti aturan visibilitas dokumen (draft dan dokumen rahasia milik orang lain tidak tampil). Tabel `arsip` dibuat otomatis saat pertama dibuka.

## Versi 2026-12-02 (penyempurnaan)
- **Data surat lengkap (buku agenda)**: asal surat (masuk) / tujuan surat (keluar), lampiran, tanggal diterima, dan **No. Agenda otomatis** (M-0001/2026 untuk masuk, K-0001/2026 untuk keluar, urut per jenis dan tahun). Semuanya tampil di daftar dokumen dan Rekap Excel.
- **Lembar disposisi cetak** (A4, siap simpan PDF): tombol *Cetak lembar* pada kartu disposisi. Kop memakai `NAMA_INSTANSI` dan `ALAMAT_INSTANSI`.
- **Audit log lengkap**: login/logout, login gagal (dengan IP), upload, edit, setujui/tolak/batal setuju, disposisi (buat, proses, selesai, batal), cetak disposisi, arsip, hapus/pulihkan/hapus permanen, serta tambah/ubah/hapus/nonaktifkan akun dan ganti password. Super admin dapat memfilter log.
- **Riwayat revisi**: mengganti file PDF tidak lagi menghapus file lama; versi lama dapat dibuka dari jendela pratinjau (pilihan "Versi lama ke-N").
- **Tempat Sampah**: hapus dokumen = soft delete; super admin dapat memulihkan atau menghapus permanen (beserta file, revisi, disposisi, arsip).
- **Pencarian**: filter rentang tanggal surat, dan pencarian **isi teks PDF** (nomor, judul, asal/tujuan, keterangan, isi PDF). Dokumen lama diindeks lewat tombol *Indeks sekarang* di menu Log Aktivitas. PDF hasil scan (gambar) tidak punya teks sehingga isinya tidak bisa dicari (butuh OCR).
- **Pengingat disposisi terlambat** di lonceng notifikasi (penerima dan manajer pembuat disposisi).
- Migrasi: `database_*.sql` kini berisi skema lengkap, tersedia `migrasi_2026-12-02_mysql.sql`, `buat_user_db.sql`, dan `perbaikan_data_contoh.sql` (opsional, perapian data uji).

## Versi 2026-12-03
- **Cetak buku agenda** (tombol di Rekap Surat, memakai filter yang aktif): lembar A4 landscape berkop `NAMA_INSTANSI`, dipisah per jenis (masuk/keluar), dengan nomor agenda, asal/tujuan, perihal, lampiran, dan kolom tanda tangan. Draft tidak dimasukkan. Tabel Rekap juga menampilkan kolom Asal/Tujuan.
- **Pengingat retensi arsip**: di menu Arsip tampil daftar arsip yang masa retensinya (tanggal diarsipkan + retensi tahun) sudah lewat.
- Kategori bawaan diganti ke jenis surat umum; untuk database lama jalankan `kategori_surat.sql` (menambah tanpa menghapus kategori lama). `NAMA_INSTANSI` bawaan: PT Karya Utama.
- **Status pengiriman surat keluar**: admin mencatat belum dikirim / dikirim / diterima tujuan (tanggal, keterangan/resi) pada surat keluar yang sudah disetujui; tercatat di log. Kolom baru dibuat otomatis, atau jalankan `migrasi_2026-12-03_mysql.sql`.
- **Hapus disposisi**: manajer pembuat disposisi dapat menghapus permanen disposisi (seluruh penerima, status apa pun) lewat tombol 🗑 Hapus pada kartu disposisi; tercatat di log aktivitas. Surat aslinya tidak terhapus.
- Folder `uploads/` berisi PDF dokumen yang sudah ada; jangan diubah namanya.

## Keterbatasan yang diketahui
- Daftar dokumen masih dimuat sekaligus ke browser (tanpa pagination di sisi server). Nyaman sampai kira-kira beberapa ribu dokumen; di atas itu perlu perombakan alur data.
- (Diperbarui di versi 2026-12-10) Notifikasi email/WhatsApp kini tersedia bila SMTP/gateway diatur. Tanda tangan digital kriptografis (sertifikat) tetap belum ada; yang ada: QR unik + halaman verifikasi + hash berkas.

## Versi 2026-12-09: tanda tangan QR otomatis dan hak hapus
- **Hapus dokumen** (belum disetujui): super admin semua dokumen; admin semua dokumen kecuali draft dan dokumen rahasia milik orang lain; karyawan hanya dokumen buatannya sendiri. Dokumen disetujui harus dibatalkan persetujuannya dulu. Menu **Tempat Sampah** kini tersedia untuk admin dan karyawan (sebatas hak hapusnya). Hapus permanen tidak benar-benar menghapus data: dokumen hilang dari daftar pengguna tetapi super admin dapat memulihkannya dari bagian *Dihapus permanen*.
- Saat manajer menekan **Setujui** pada surat keluar yang dibuat lewat menu **Buat Surat**, PDF dibuat ulang otomatis dengan QR di atas nama penandatangan (sejak versi 2026-12-10 QR-nya unik per surat, bukan lagi gambar `ttd-nofri.jpg`). **Batal setuju** mengembalikan PDF tanpa tanda tangan. Surat masuk dan PDF yang diunggah manual tidak diubah.
- Kolom baru `data_surat` dan `file_tanpa_ttd` pada tabel `dokumen` dibuat otomatis (logout lalu login ulang) atau jalankan `migrasi_2026-12-09_mysql.sql`. Surat keluar lama yang dibuat sebelum versi ini tidak punya data surat, jadi disetujui tanpa QR.
- Kop surat membaca alamat, telp, dan email dari `config.local.php`.

## Versi 2026-12-10: keamanan, verifikasi QR, notifikasi, dan alur kerja

**Cara memasang pembaruan:** timpa semua file, lalu logout dan login ulang (migrasi otomatis menambah kolom/tabel baru; bila `MIGRASI_OTOMATIS=false`, jalankan `migrasi_2026-12-10_mysql.sql`). File `ttd-nofri.jpg` sudah dihapus dan tidak dipakai lagi.

### Tanda tangan QR yang dapat diverifikasi
- Setiap persetujuan surat dari menu Buat Surat menerbitkan **kode verifikasi unik** (12 karakter acak). QR di PDF berisi alamat `verifikasi.php?k=KODE`, bukan gambar tetap.
- Halaman `verifikasi.php` (publik, tanpa login) menampilkan status VALID / TIDAK BERLAKU / BERKAS BERUBAH, nomor, perihal (disembunyikan untuk surat rahasia), penandatangan, waktu persetujuan, dan sidik jari SHA-256 berkas. Penerima juga bisa memilih PDF di perangkatnya untuk mencocokkan sidik jari (berkas tidak diunggah).
- **Batal setuju mencabut kode** sehingga QR lama menjadi tidak berlaku. Penandatangan dan jabatan dibaca dari data surat, bukan dari gambar tetap.
- **Wajib:** isi `URL_PUBLIK` di `config.local.php` dengan alamat yang bisa dibuka dari luar kantor (mis. `https://surat.perusahaan.co.id/e-surat`). Bila aplikasi diakses lewat `localhost`/IP kantor, aplikasi memberi peringatan karena QR tidak bisa dipindai penerima surat.
- Surat yang sudah disetujui sebelum versi ini masih memakai QR lama; setujui ulang (Batal setuju lalu Setujui) bila ingin QR baru.
- Batas yang masih ada: PDF tetap dibuat di browser manajer dari data surat yang tersimpan di server. Server mencatat hash berkas, menolak persetujuan tanpa kode yang diterbitkannya, dan mencatat peringatan bila nomor surat tidak ada di teks PDF, tetapi belum membuat ulang PDF sendiri (butuh pustaka PDF sisi server).

### Integritas data dan keamanan
- Nomor agenda dan nomor surat keluar dijaga **kunci tulis + transaksi** serta indeks unik `no_agenda` (dua orang menyimpan bersamaan tidak lagi menghasilkan nomor kembar).
- **Hapus akun** yang punya riwayat (dokumen, disposisi, log) kini hanya **menonaktifkan** akun, sehingga jejak audit tetap utuh.
- **Log aktivitas berantai hash**: menu Log Aktivitas punya tombol "Periksa sekarang" untuk mendeteksi baris log yang dihapus/diubah. `perketat_hak_db.sql` (opsional) membuat user aplikasi hanya bisa menambah log.
- **Verifikasi 2 langkah (TOTP)** per akun (Akun Saya), kompatibel Google/Microsoft Authenticator. Super admin dapat mereset 2FA pengguna di Kelola User.
- Ganti password / ubah peran / reset oleh admin **mencabut sesi lama** akun tersebut.
- Penguncian login dibuat per akun+IP (dan batas lebih tinggi per akun), sehingga akun tidak bisa dikunci terus-menerus oleh orang dari jaringan lain. Isi `PROXY_TERPERCAYA` bila di belakang proxy/Cloudflare.
- `tambah_foreign_key.sql` (opsional) memasang kunci asing setelah data yatim dibersihkan.

### Notifikasi, pengingat, dan eskalasi
- Isi email/WhatsApp di **Akun Saya**; isi `SMTP_*` dan/atau `WA_*` di `config.local.php` (lihat `config.local.php.contoh`). Super admin bisa mengirim notifikasi uji dari Akun Saya.
- Kejadian yang memicu pesan: surat diajukan (ke manajer), disposisi baru/diteruskan, surat disetujui/ditolak, disposisi selesai.
- **Pengingat batas waktu dan eskalasi terlambat** (sekali ke pemberi disposisi) dijalankan `cron_pengingat.php`. Jadwalkan `jalankan_pengingat.bat` tiap 15 menit: `schtasks /create /tn "Pengingat E-Surat" /tr "\"C:\xampp\htdocs\e-surat\jalankan_pengingat.bat\"" /sc minute /mo 15`.

### Alur kerja
- **Disposisi lanjutan**: penerima (admin/karyawan) dapat meneruskan ke rekan; pemberi tetap melihat jejaknya. Laporan tindak lanjut boleh membawa **lampiran** (maks. 5 file).
- **Lampiran tambahan** pada surat (PDF, JPG, PNG, DOCX, XLSX; maks. 10 per surat) di jendela pratinjau.
- **Foto dari HP** (JPG/PNG) di form unggah otomatis diubah menjadi PDF.
- **OCR** PDF hasil scan (opsional): pasang `ocrmypdf` dan set `OCR_AKTIF=true`, lalu klik "Indeks sekarang" di Log Aktivitas untuk dokumen lama.
- **Buat Surat**: kolom Tembusan. (Templat isi per kategori dihapus pada 2026-12-10.)
- **Kirim email** dari kotak Status pengiriman (PDF terlampir) untuk surat keluar yang sudah disetujui.
- **Arsip**: kode klasifikasi, cetak **Berita Acara Pemusnahan**, dan pencatatan pemusnahan (dokumen masuk Tempat Sampah).
- **Laporan Kinerja** (manajer dan super admin): waktu keputusan persetujuan dan ketepatan waktu disposisi per penerima.
- `backup.bat` dapat menyalin cadangan ke lokasi kedua (`DEST2`).

### Belum dikerjakan (perlu keputusan atau pustaka tambahan)
- Persetujuan berjenjang / Plt / beberapa penandatangan (perlu aturan organisasi yang jelas).
- Pagination dan pencarian di sisi server: endpoint `data` masih memuat semua dokumen sekaligus.
- Pemecahan `api.php`/`app.js` menjadi modul sepenuhnya; fitur baru ditaruh di `lib_fitur.php`, `fitur.php`, dan `qr.js` agar file lama tidak makin besar.
- Reset password mandiri lewat email (sementara tetap oleh super admin).
- Pembuatan PDF di sisi server dan pengujian otomatis PHP.


## Versi 2026-12-10 (pembaruan editor surat dan kode)
- **Buat Surat**: pratinjau langsung di samping form (layar lebar), Enter melanjutkan nomor daftar otomatis. Menu bantu format (`1. Daftar`, `- Daftar`, `Keterangan :`, `Urutkan nomor`) dan contoh isi dihapus pada 2026-12-10.
- **Draft otomatis**: isi form disimpan di browser (localStorage) tiap Anda mengetik dan dipulihkan saat halaman dibuka lagi; hilang setelah surat disimpan.
- **PDF surat panjang**: halaman lanjutan memuat "Lanjutan surat Nomor: ..." di atas dan "Halaman i dari n" di bawah (surat satu halaman tidak diberi nomor).
- **Daftar dokumen per halaman dari server**: Surat Masuk / Surat Keluar / Dokumen memakai `api.php?a=daftar` (filter, urutan, dan potongan halaman dikerjakan database). Catatan: dashboard, disposisi, rekap, dan agenda masih memakai `a=data` yang memuat semua dokumen; bila surat sudah puluhan ribu, tahap berikutnya adalah membuat endpoint ringkasan untuk halaman-halaman itu.
- **Dashboard**: kartu *Disposisi Terlambat*, serta *Surat Masuk Belum Didisposisi* (manajer/super admin) atau *Surat Keluar Belum Dikirim* (admin).
- **Kode dipecah**: `app.js` menjadi `app-1-dasar.js` sampai `app-9-mulai.js` (urutan pemuatan di setiap HTML harus tetap). Jalankan `naikkan_versi.bat` setiap mengubah JS/CSS.
- **Hosting**: lihat `PANDUAN-HOSTING.md`; `backup.sh` untuk Linux; blok HTTPS siap diaktifkan di `.htaccess`.


## Pembaca PDF (2026-12-10)
- Upload surat masuk membaca kop surat dan teks isi PDF di browser memakai **pdf.js** (`pdf.min.js`, `pdf.worker.min.js`, `pembaca-pdf.js`): memakai posisi dan ukuran huruf, jadi tidak bergantung pada pdftotext di server (XAMPP/Windows).
- Bila PDF berupa scan (tanpa teks), pembacaan jatuh ke server (pdftotext/OCR bila aktif); kalau tetap gagal, nama perusahaan diketik manual.
- Tombol *Buat nomor otomatis* pada form Upload dihapus; nomor surat masuk diisi manual sesuai surat pengirim. Surat keluar tetap punya tombol di menu Buat Surat.

## Pratinjau Buat Surat akurat (2026-12-10)
- Pratinjau langsung kini berupa PDF asli (sama dengan hasil akhir) yang dirender per halaman dengan pdf.js, termasuk pemisah halaman, "Halaman i dari n", daftar, dan tabel Keterangan.
- Pemenggalan baris memakai metrik resmi Times (tanpa kerning), tidak lagi bergantung pada font komputer, sehingga sama di semua perangkat dan di penampil PDF.
- Tombol Pratinjau membuka PDF asli di tab baru. Bila pdf.js gagal dimuat, pratinjau HTML lama dipakai sebagai cadangan.
- Folder `standard_fonts/` dipakai pdf.js agar huruf Times pada pratinjau tampil benar.

## Tambahan 2026-12-10 (lanjutan)
- Upload surat masuk: selain kop, pembaca PDF mengisi **nomor surat, tanggal surat, perihal, dan asal surat** yang masih kosong (tidak menimpa isian yang sudah diketik). Pembacaan memakai `pembaca-pdf.js`.
- Halaman **Bantuan** (`bantuan.html`, menu paling bawah): tugas per peran, alur surat masuk/keluar, verifikasi QR, dan pertanyaan umum.

## Retensi Arsip (menu Kearsipan > Arsip Digital > Retensi Arsip)

- **Jadwal retensi** (master): kode klasifikasi, masa aktif (tahun), masa inaktif (tahun), dan nasib akhir (musnah atau permanen/arsip statis). Dikelola **admin dan super admin**; peran lain hanya melihat. Tombol *Muat contoh jadwal* mengisi enam baris contoh bila jadwal masih kosong; angkanya WAJIB disesuaikan dengan jadwal retensi arsip perusahaan atau pedoman ANRI.
- **Status arsip** dihitung dari tanggal surat: Aktif, Inaktif, Jatuh tempo (siap dimusnahkan atau diserahkan ke arsip statis), Sudah dimusnahkan, atau Belum diklasifikasi. Penghubungnya adalah *kode klasifikasi* pada data arsip (admin mengisinya lewat Daftar Arsip atau tombol *Atur klasifikasi*).
- Saat mengarsipkan dengan kode klasifikasi yang terdaftar dan masa retensi dikosongkan, masa retensi arsip terisi otomatis (aktif + inaktif).
- Arsip tanpa jadwal tetapi punya masa retensi manual tetap dihitung (tanggal surat + masa retensi).
- Tabel baru `jadwal_retensi` dibuat otomatis oleh migrasi (logout lalu login ulang). Migrasi manual: `migrasi_retensi_mysql.sql`.
- Catatan: pemusnahan di menu Arsip (Berita Acara) masih menghitung dari tanggal diarsipkan, sedangkan menu Retensi menghitung dari tanggal surat.

### Menu Arsip, Excel, cetak, dan kolom pilihan yang bisa diketik

- Menu **Arsip Digital** berisi: Daftar Arsip, Arsip Surat Masuk, Arsip Surat Keluar, Retensi Arsip, dan Jatuh Tempo Retensi.
- Halaman **Daftar Arsip** (termasuk Arsip Surat Masuk/Keluar) dan **Retensi Arsip** punya tombol **Download Excel (.xlsx)** dan **Cetak / Simpan PDF** yang mengikuti filter di halaman. Excel dibuat di server (`api.php?a=arsipxlsx`), butuh ekstensi PHP `zip` seperti Rekap dan Buku Agenda.
- Kolom **Kategori** dan **Dokumen yang akan diarsipkan** kini bisa diketik untuk mencari (cocok sebagian kata, panah atas/bawah + Enter, Esc untuk menutup). Untuk filter, kosongkan kolom lalu klik di luar agar kembali ke "Semua".

## Pencarian langsung (versi 2026-12-10p)
- Kolom cari pada form filter (Surat Masuk/Keluar, Dokumen, Disposisi, Arsip, Retensi, Log Aktivitas) kini **langsung menyaring saat diketik** (jeda singkat agar server tidak dibebani). Pilihan status/jenis/kategori dan tanggal (termasuk Rekap dan Buku Agenda) juga langsung diterapkan saat diubah. **Tombol Filter / Cari / Terapkan tetap ada** dan tetap berfungsi (juga dengan Enter).
- Kotak cari di header: di halaman daftar surat langsung menyaring daftar; di halaman lain menampilkan saran hasil (maks. 6, bisa dipilih dengan panah + Enter, Esc untuk menutup), dengan tautan "Lihat semua hasil".
- Kursor dan teks yang sedang diketik dipertahankan saat tampilan digambar ulang; jawaban server yang datang terlambat tidak menimpa hasil yang lebih baru.
- Untuk menambah pencarian langsung pada form lain, cukup beri atribut `data-live` pada `<form>` (gunakan `data-live="server"` bila datanya diambil dari server).

## Versi 2026-12-11: tema Biru Segar, animasi, dan foto profil
- Tema baru dan animasi ada di akhir `style.css` (blok "Biru Segar"); lonceng bergoyang bila ada notifikasi baru.
- **Foto profil**: menu Akun Saya, tombol *Tambah foto* / *Ganti foto* / *Hapus foto*. Foto dipotong persegi dan dikecilkan (320 px) di browser, disimpan di `uploads/foto/` (tidak bisa dibuka langsung; hanya lewat `api.php?a=foto` untuk pengguna yang sudah login), lalu tampil di header dan daftar Kelola User. Kolom `users.foto` dibuat otomatis (logout lalu login ulang) atau jalankan `migrasi_2026-12-11_mysql.sql`.
- **Animasi loading**: motor freestyle (lompat dari tanjakan, backflip) membawa surat; markup di `LOADER_HTML` (`app-1-dasar.js`), gaya di akhir `style.css`. Loader tampil setelah login, saat logout, dan bila proses lambat (>0,7 dtk); pindah menu tidak menampilkannya. Lama minimal setelah login diatur `LOAD_MIN` (1400 ms) di `app-1-dasar.js`.
