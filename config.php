<?php
// ===== Pengaturan =====
// Simpan kredensial asli di config.local.php (salin dari config.local.php.contoh) supaya tidak ikut tertimpa saat update.
if (is_file(__DIR__ . '/config.local.php'))
  require __DIR__ . '/config.local.php';
defined('DB_DRIVER') || define('DB_DRIVER', 'mysql'); // 'mysql' atau 'sqlsrv' (Microsoft SQL Server)
defined('DB_HOST') || define('DB_HOST', 'localhost'); // contoh SQL Server: 'localhost\\SQLEXPRESS'
defined('DB_NAME') || define('DB_NAME', 'dokumen_pengadaan');
defined('DB_USER') || define('DB_USER', 'root'); // GANTI: gunakan user khusus aplikasi (lihat buat_user_db.sql)
defined('DB_PASS') || define('DB_PASS', '');     // GANTI: jangan biarkan kosong di server sungguhan
defined('MAX_MB') || define('MAX_MB', 10);
defined('ADMIN_LIHAT_RAHASIA') || define('ADMIN_LIHAT_RAHASIA', false); // true: admin dapat melihat semua dokumen rahasia. false: hanya pembuatnya.
defined('SESI_MENIT') || define('SESI_MENIT', 30);                      // sesi berakhir bila tidak ada aktivitas selama N menit
defined('MIGRASI_OTOMATIS') || define('MIGRASI_OTOMATIS', true);        // true: kolom/tabel baru dibuat otomatis. Setelah database lengkap, ubah ke false dan cabut hak ALTER dari user DB.
defined('NAMA_INSTANSI') || define('NAMA_INSTANSI', 'PT Karya Utama');   // dipakai pada kop Lembar Disposisi
defined('ALAMAT_INSTANSI') || define('ALAMAT_INSTANSI', 'Jl. Perintis Kemerdekaan No.5, Makassar');
defined('TELP_INSTANSI') || define('TELP_INSTANSI', '411 (1524)');   // tampil di kop surat (menu Buat Surat)
defined('EMAIL_INSTANSI') || define('EMAIL_INSTANSI', 'ptkaryautama@gmail.com');
defined('PROXY_TERPERCAYA') || define('PROXY_TERPERCAYA', []);  // daftar IP proxy/Cloudflare yang boleh dipercaya untuk header X-Forwarded-For, contoh: ['127.0.0.1']
defined('URL_PUBLIK') || define('URL_PUBLIK', '');             // alamat dasar aplikasi untuk QR verifikasi surat, contoh: 'https://surat.perusahaan.co.id/e-surat' (kosong = dibaca otomatis dari alamat yang dibuka)
// Notifikasi email (SMTP) dan WhatsApp (gateway HTTP, mis. Fonnte). Kosongkan untuk menonaktifkan.
defined('SMTP_HOST') || define('SMTP_HOST', '');
defined('SMTP_PORT') || define('SMTP_PORT', 587);
defined('SMTP_AMAN') || define('SMTP_AMAN', 'tls');            // 'tls' (STARTTLS, port 587), 'ssl' (port 465), atau '' (tanpa enkripsi)
defined('SMTP_USER') || define('SMTP_USER', '');
defined('SMTP_PASS') || define('SMTP_PASS', '');
defined('SMTP_DARI') || define('SMTP_DARI', '');
defined('SMTP_NAMA') || define('SMTP_NAMA', 'E-Surat');
defined('WA_URL') || define('WA_URL', '');                     // contoh Fonnte: https://api.fonnte.com/send
defined('WA_TOKEN') || define('WA_TOKEN', '');
// OCR untuk PDF hasil scan (butuh ocrmypdf + tesseract terpasang di server)
defined('OCR_AKTIF') || define('OCR_AKTIF', false);
defined('OCR_PERINTAH') || define('OCR_PERINTAH', 'ocrmypdf');
defined('OCR_BAHASA') || define('OCR_BAHASA', 'ind+eng');
defined('OCR_MAKS_MB') || define('OCR_MAKS_MB', 8);
const UPLOAD_DIR = __DIR__ . '/uploads/';
// folder uploads dibuat otomatis (dan dikunci) jika belum ada
if (!is_dir(UPLOAD_DIR)) {
  @mkdir(UPLOAD_DIR, 0775, true);
  @file_put_contents(UPLOAD_DIR . '.htaccess', "Require all denied\n");
}
date_default_timezone_set('Asia/Makassar');
$HTTPS = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
// Header keamanan dasar untuk semua respons PHP (CSP halaman HTML diatur di .htaccess)
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: SAMEORIGIN');
header('Referrer-Policy: same-origin');
header('Permissions-Policy: camera=(), microphone=(), geolocation=()');
if ($HTTPS)
  header('Strict-Transport-Security: max-age=15552000');
ini_set('session.use_strict_mode', '1');
session_set_cookie_params(['httponly' => true, 'samesite' => 'Lax', 'secure' => $HTTPS]);
session_start();
if (!empty($_SESSION['uid'])) {
  if (time() - ($_SESSION['last'] ?? time()) > SESI_MENIT * 60) {
    $_SESSION = [];
    session_destroy();
    session_start();
  } else
    $_SESSION['last'] = time();
}

function out($d, $c = 200)
{
  http_response_code($c);
  header('Content-Type: application/json; charset=utf-8');
  echo json_encode($d, JSON_UNESCAPED_UNICODE);
  exit;
}
function fail($m, $c = 200)
{
  out(['ok' => false, 'error' => $m], $c);
}
try {
  $dsn = DB_DRIVER === 'sqlsrv'
    ? 'sqlsrv:Server=' . DB_HOST . ';Database=' . DB_NAME . ';TrustServerCertificate=1'
    : 'mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=utf8mb4';
  $pdo = new PDO($dsn, DB_USER, DB_PASS, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
} catch (Throwable $e) {
  fail('Koneksi database gagal. Periksa config.php dan driver PDO.', 500);
}
// Migrasi otomatis (tanpa phpMyAdmin): kolom, tabel, dan indeks baru dibuat bila belum ada (sekali per sesi)
function ensureCol($pdo, $col, $mysqlDef, $mssqlDef, $tbl = 'dokumen')
{
  $has = DB_DRIVER === 'sqlsrv'
    ? (int) $pdo->query("SELECT COUNT(*) FROM sys.columns WHERE object_id=OBJECT_ID('$tbl') AND name='$col'")->fetchColumn() > 0
    : (bool) $pdo->query("SHOW COLUMNS FROM $tbl LIKE '$col'")->fetch();
  if (!$has)
    $pdo->exec("ALTER TABLE $tbl ADD $col " . (DB_DRIVER === 'sqlsrv' ? $mssqlDef : $mysqlDef));
  return !$has; // true = kolom baru saja dibuat
}
function ensureTable($pdo, $name, $mysqlSql, $mssqlSql)
{
  if (DB_DRIVER === 'sqlsrv')
    $pdo->exec("IF OBJECT_ID('$name') IS NULL $mssqlSql");
  else
    $pdo->exec($mysqlSql);
}
function ensureIndex($pdo, $name, $cols, $tbl = 'dokumen')
{
  $has = DB_DRIVER === 'sqlsrv'
    ? (int) $pdo->query("SELECT COUNT(*) FROM sys.indexes WHERE name='$name' AND object_id=OBJECT_ID('$tbl')")->fetchColumn() > 0
    : (bool) $pdo->query("SHOW INDEX FROM $tbl WHERE Key_name='$name'")->fetch();
  if (!$has)
    $pdo->exec("CREATE INDEX $name ON $tbl($cols)");
}
if (MIGRASI_OTOMATIS && ($_SESSION['mig'] ?? 0) < 12) {
  $langkah = [
    function () use ($pdo) {
      ensureCol($pdo, 'jenis_surat', "VARCHAR(10) NOT NULL DEFAULT 'masuk'", "NVARCHAR(10) NOT NULL DEFAULT 'masuk'"); },
    function () use ($pdo) {
      ensureCol($pdo, 'kerahasiaan', "VARCHAR(10) NOT NULL DEFAULT 'biasa'", "NVARCHAR(10) NOT NULL DEFAULT 'biasa'"); },
    function () use ($pdo) {
      if (ensureCol($pdo, 'tgl_surat', 'DATE NULL', 'DATE NULL')) // dokumen lama: tanggal surat = tanggal upload
        $pdo->exec(DB_DRIVER === 'sqlsrv' ? 'UPDATE dokumen SET tgl_surat=CAST(created_at AS DATE)' : 'UPDATE dokumen SET tgl_surat=DATE(created_at)');
    },
    function () use ($pdo) {
      ensureCol($pdo, 'dibaca', 'TINYINT NOT NULL DEFAULT 1', 'TINYINT NOT NULL DEFAULT 1'); },
    function () use ($pdo) {
      ensureCol($pdo, 'gagal', 'INT NOT NULL DEFAULT 0', 'INT NOT NULL DEFAULT 0', 'users'); },
    function () use ($pdo) {
      ensureCol($pdo, 'kunci_sampai', 'DATETIME NULL', 'DATETIME NULL', 'users'); },
    function () use ($pdo) {
      ensureTable(
        $pdo,
        'log_aktivitas',
        'CREATE TABLE IF NOT EXISTS log_aktivitas(id INT AUTO_INCREMENT PRIMARY KEY, waktu DATETIME NOT NULL, user_id INT NULL, nama_user VARCHAR(100) NULL, aksi VARCHAR(40) NOT NULL, keterangan VARCHAR(255) NULL)',
        'CREATE TABLE log_aktivitas(id INT IDENTITY(1,1) PRIMARY KEY, waktu DATETIME NOT NULL, user_id INT NULL, nama_user NVARCHAR(100) NULL, aksi NVARCHAR(40) NOT NULL, keterangan NVARCHAR(255) NULL)'
      );
    },
    function () use ($pdo) {
      ensureTable(
        $pdo,
        'disposisi',
        "CREATE TABLE IF NOT EXISTS disposisi(id INT AUTO_INCREMENT PRIMARY KEY, dokumen_id INT NOT NULL, dari_id INT NULL, ke_id INT NOT NULL, catatan VARCHAR(255) NULL, status VARCHAR(10) NOT NULL DEFAULT 'baru', created_at DATETIME NOT NULL)",
        "CREATE TABLE disposisi(id INT IDENTITY(1,1) PRIMARY KEY, dokumen_id INT NOT NULL, dari_id INT NULL, ke_id INT NOT NULL, catatan NVARCHAR(255) NULL, status NVARCHAR(10) NOT NULL DEFAULT 'baru', created_at DATETIME NOT NULL)"
      );
    },
    // Disposisi lengkap (2026-11-27): banyak penerima (satu baris per penerima, dikelompokkan lewat grup), instruksi, sifat, batas waktu, laporan tindak lanjut
    function () use ($pdo) {
      ensureCol($pdo, 'grup', 'INT NULL', 'INT NULL', 'disposisi'); },
    function () use ($pdo) {
      ensureCol($pdo, 'instruksi', 'TEXT NULL', 'NVARCHAR(MAX) NULL', 'disposisi'); },
    function () use ($pdo) {
      ensureCol($pdo, 'sifat', "VARCHAR(15) NOT NULL DEFAULT 'biasa'", "NVARCHAR(15) NOT NULL DEFAULT 'biasa'", 'disposisi'); },
    function () use ($pdo) {
      ensureCol($pdo, 'batas_waktu', 'DATE NULL', 'DATE NULL', 'disposisi'); },
    function () use ($pdo) {
      ensureCol($pdo, 'tanggapan', 'VARCHAR(255) NULL', 'NVARCHAR(255) NULL', 'disposisi'); },
    function () use ($pdo) {
      ensureCol($pdo, 'dibaca_pada', 'DATETIME NULL', 'DATETIME NULL', 'disposisi'); },
    function () use ($pdo) {
      ensureCol($pdo, 'selesai_pada', 'DATETIME NULL', 'DATETIME NULL', 'disposisi'); },
    function () use ($pdo) {
      ensureIndex($pdo, 'idx_disposisi_dokumen', 'dokumen_id', 'disposisi'); },
    function () use ($pdo) {
      ensureIndex($pdo, 'idx_disposisi_ke', 'ke_id', 'disposisi'); },
    function () use ($pdo) {
      ensureIndex($pdo, 'idx_dokumen_nomor', 'nomor'); },
    function () use ($pdo) {
      ensureIndex($pdo, 'idx_dokumen_tgl_surat', 'tgl_surat'); },
    function () use ($pdo) {
      ensureIndex($pdo, 'idx_dokumen_jenis', 'jenis_surat'); },
    // Arsip (2026-12-01): dokumen yang dipindahkan ke arsip beserta lokasi simpan dan masa retensi. Satu dokumen hanya bisa diarsipkan satu kali.
    function () use ($pdo) {
      ensureTable(
        $pdo,
        'arsip',
        'CREATE TABLE IF NOT EXISTS arsip(id INT AUTO_INCREMENT PRIMARY KEY, dokumen_id INT NOT NULL, lokasi VARCHAR(100) NULL, retensi INT NULL, keterangan VARCHAR(255) NULL, diarsipkan_oleh INT NULL, created_at DATETIME NOT NULL, UNIQUE KEY uq_arsip_dokumen(dokumen_id))',
        'CREATE TABLE arsip(id INT IDENTITY(1,1) PRIMARY KEY, dokumen_id INT NOT NULL UNIQUE, lokasi NVARCHAR(100) NULL, retensi INT NULL, keterangan NVARCHAR(255) NULL, diarsipkan_oleh INT NULL, created_at DATETIME NOT NULL)'
      );
    },
    // ===== Versi 2026-12-02: keamanan, agenda surat, revisi, tempat sampah, indeks isi PDF =====
    function () use ($pdo) { // wajib ganti password (akun yang masih memakai password bawaan langsung ditandai)
      if (ensureCol($pdo, 'wajib_ganti', 'TINYINT NOT NULL DEFAULT 0', 'TINYINT NOT NULL DEFAULT 0', 'users'))
        foreach ($pdo->query('SELECT id,password_hash FROM users')->fetchAll() as $x)
          if (password_verify('admin123', $x['password_hash']))
            $pdo->prepare('UPDATE users SET wajib_ganti=1 WHERE id=?')->execute([(int) $x['id']]);
    },
    function () use ($pdo) {
      ensureCol($pdo, 'asal_tujuan', 'VARCHAR(150) NULL', 'NVARCHAR(150) NULL'); },
    function () use ($pdo) {
      ensureCol($pdo, 'lampiran', 'VARCHAR(100) NULL', 'NVARCHAR(100) NULL'); },
    function () use ($pdo) {
      if (ensureCol($pdo, 'tgl_terima', 'DATE NULL', 'DATE NULL'))
        $pdo->exec(DB_DRIVER === 'sqlsrv' ? "UPDATE dokumen SET tgl_terima=CAST(created_at AS DATE) WHERE jenis_surat='masuk'" : "UPDATE dokumen SET tgl_terima=DATE(created_at) WHERE jenis_surat='masuk'"); },
    function () use ($pdo) { // nomor agenda: M-0001/2026 (masuk) dan K-0001/2026 (keluar), urut per jenis dan tahun pencatatan
      if (!ensureCol($pdo, 'no_agenda', 'VARCHAR(20) NULL', 'NVARCHAR(20) NULL'))
        return;
      $cnt = [];
      $up = $pdo->prepare('UPDATE dokumen SET no_agenda=? WHERE id=?');
      foreach ($pdo->query('SELECT id,jenis_surat,created_at FROM dokumen ORDER BY id')->fetchAll() as $r) {
        $p = $r['jenis_surat'] === 'keluar' ? 'K' : 'M';
        $th = substr((string) $r['created_at'], 0, 4);
        $cnt[$p . $th] = ($cnt[$p . $th] ?? 0) + 1;
        $up->execute([sprintf('%s-%04d/%s', $p, $cnt[$p . $th], $th), (int) $r['id']]);
      }
    },
    function () use ($pdo) {
      ensureCol($pdo, 'dihapus_pada', 'DATETIME NULL', 'DATETIME NULL'); },
    function () use ($pdo) {
      ensureCol($pdo, 'dihapus_oleh', 'INT NULL', 'INT NULL'); },
    function () use ($pdo) {
      ensureCol($pdo, 'isi_teks', 'MEDIUMTEXT NULL', 'NVARCHAR(MAX) NULL'); },
    function () use ($pdo) {
      ensureTable(
        $pdo,
        'revisi_dokumen',
        'CREATE TABLE IF NOT EXISTS revisi_dokumen(id INT AUTO_INCREMENT PRIMARY KEY, dokumen_id INT NOT NULL, nomor_revisi INT NOT NULL, nama_file VARCHAR(255) NOT NULL, diganti_oleh INT NULL, created_at DATETIME NOT NULL)',
        'CREATE TABLE revisi_dokumen(id INT IDENTITY(1,1) PRIMARY KEY, dokumen_id INT NOT NULL, nomor_revisi INT NOT NULL, nama_file NVARCHAR(255) NOT NULL, diganti_oleh INT NULL, created_at DATETIME NOT NULL)'
      );
    },
    function () use ($pdo) {
      ensureTable(
        $pdo,
        'login_percobaan',
        'CREATE TABLE IF NOT EXISTS login_percobaan(id INT AUTO_INCREMENT PRIMARY KEY, ip VARCHAR(45) NOT NULL, waktu DATETIME NOT NULL)',
        'CREATE TABLE login_percobaan(id INT IDENTITY(1,1) PRIMARY KEY, ip NVARCHAR(45) NOT NULL, waktu DATETIME NOT NULL)'
      );
    },
    function () use ($pdo) {
      ensureIndex($pdo, 'idx_revisi_dokumen', 'dokumen_id', 'revisi_dokumen'); },
    function () use ($pdo) {
      ensureIndex($pdo, 'idx_login_ip', 'ip', 'login_percobaan'); },
    function () use ($pdo) {
      ensureIndex($pdo, 'idx_dokumen_dihapus', 'dihapus_pada'); },
    // Status pengiriman surat keluar (2026-12-03)
    function () use ($pdo) {
      ensureCol($pdo, 'status_kirim', "VARCHAR(10) NOT NULL DEFAULT 'belum'", "NVARCHAR(10) NOT NULL DEFAULT 'belum'"); },
    function () use ($pdo) {
      ensureCol($pdo, 'tgl_kirim', 'DATE NULL', 'DATE NULL'); },
    function () use ($pdo) {
      ensureCol($pdo, 'ket_kirim', 'VARCHAR(150) NULL', 'NVARCHAR(150) NULL'); },
    // Tanda tangan (QR) otomatis saat surat keluar disetujui (2026-12-09)
    function () use ($pdo) {
      ensureCol($pdo, 'data_surat', 'MEDIUMTEXT NULL', 'NVARCHAR(MAX) NULL'); },
    function () use ($pdo) {
      ensureCol($pdo, 'file_tanpa_ttd', 'VARCHAR(255) NULL', 'NVARCHAR(255) NULL'); },
    // Hapus permanen yang masih dapat dipulihkan super admin (2026-12-09)
    function () use ($pdo) {
      ensureCol($pdo, 'dihapus_permanen', 'DATETIME NULL', 'DATETIME NULL'); },
    // ===== Versi 2026-12-10 =====
    function () use ($pdo) { ensureCol($pdo, 'sesi_versi', 'INT NOT NULL DEFAULT 0', 'INT NOT NULL DEFAULT 0', 'users'); },
    function () use ($pdo) { ensureCol($pdo, 'email', 'VARCHAR(100) NULL', 'NVARCHAR(100) NULL', 'users'); },
    function () use ($pdo) { ensureCol($pdo, 'no_wa', 'VARCHAR(20) NULL', 'NVARCHAR(20) NULL', 'users'); },
    function () use ($pdo) { ensureCol($pdo, 'foto', 'VARCHAR(80) NULL', 'NVARCHAR(80) NULL', 'users'); }, // foto profil (2026-12-11)
    function () use ($pdo) { ensureCol($pdo, 'totp_rahasia', 'VARCHAR(64) NULL', 'NVARCHAR(64) NULL', 'users'); },
    function () use ($pdo) { ensureCol($pdo, 'totp_aktif', 'TINYINT NOT NULL DEFAULT 0', 'TINYINT NOT NULL DEFAULT 0', 'users'); },
    function () use ($pdo) { ensureCol($pdo, 'username', 'VARCHAR(50) NULL', 'NVARCHAR(50) NULL', 'login_percobaan'); },
    function () use ($pdo) { ensureCol($pdo, 'diputuskan_pada', 'DATETIME NULL', 'DATETIME NULL'); },
    function () use ($pdo) { ensureCol($pdo, 'induk_id', 'INT NULL', 'INT NULL', 'disposisi'); },
    function () use ($pdo) { ensureCol($pdo, 'ingat_pada', 'DATE NULL', 'DATE NULL', 'disposisi'); },
    function () use ($pdo) { ensureCol($pdo, 'eskalasi_pada', 'DATETIME NULL', 'DATETIME NULL', 'disposisi'); },
    function () use ($pdo) { ensureCol($pdo, 'kode_klasifikasi', 'VARCHAR(30) NULL', 'NVARCHAR(30) NULL', 'arsip'); },
    function () use ($pdo) { ensureCol($pdo, 'dimusnahkan_pada', 'DATE NULL', 'DATE NULL', 'arsip'); },
    function () use ($pdo) { ensureCol($pdo, 'ba_pemusnahan', 'VARCHAR(60) NULL', 'NVARCHAR(60) NULL', 'arsip'); },
    function () use ($pdo) { ensureCol($pdo, 'templat', 'TEXT NULL', 'NVARCHAR(MAX) NULL', 'kategori'); },
    function () use ($pdo) { ensureCol($pdo, 'balasan_untuk', 'INT NULL', 'INT NULL'); },
    function () use ($pdo) { ensureCol($pdo, 'kode', 'VARCHAR(10) NULL', 'NVARCHAR(10) NULL', 'kategori'); },
    function () use ($pdo) { ensureCol($pdo, 'hash_prev', 'VARCHAR(64) NULL', 'NVARCHAR(64) NULL', 'log_aktivitas'); },
    function () use ($pdo) { ensureCol($pdo, 'hash', 'VARCHAR(64) NULL', 'NVARCHAR(64) NULL', 'log_aktivitas'); },
    function () use ($pdo) {
      ensureTable($pdo, 'penomoran',
        'CREATE TABLE IF NOT EXISTS penomoran(kunci VARCHAR(40) NOT NULL PRIMARY KEY, nilai INT NOT NULL DEFAULT 0) ENGINE=InnoDB',
        'CREATE TABLE penomoran(kunci NVARCHAR(40) NOT NULL PRIMARY KEY, nilai INT NOT NULL DEFAULT 0)');
    },
    function () use ($pdo) { // baris kunci tulis (serialisasi penomoran dan rantai log)
      foreach (['simpan', 'log'] as $k)
        $pdo->exec(DB_DRIVER === 'sqlsrv'
          ? "IF NOT EXISTS (SELECT 1 FROM penomoran WHERE kunci='$k') INSERT INTO penomoran(kunci,nilai) VALUES('$k',0)"
          : "INSERT IGNORE INTO penomoran(kunci,nilai) VALUES('$k',0)");
    },
    function () use ($pdo) {
      ensureTable($pdo, 'verifikasi_surat',
        'CREATE TABLE IF NOT EXISTS verifikasi_surat(id INT AUTO_INCREMENT PRIMARY KEY, kode VARCHAR(20) NOT NULL UNIQUE, dokumen_id INT NOT NULL, penyetuju_id INT NULL, penyetuju VARCHAR(100) NULL, penandatangan VARCHAR(100) NULL, jabatan VARCHAR(100) NULL, nomor VARCHAR(50) NULL, hash_file VARCHAR(64) NULL, peringatan VARCHAR(200) NULL, dibuat DATETIME NOT NULL, disahkan_pada DATETIME NULL, dicabut_pada DATETIME NULL, KEY idx_verif_dok (dokumen_id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4',
        'CREATE TABLE verifikasi_surat(id INT IDENTITY(1,1) PRIMARY KEY, kode NVARCHAR(20) NOT NULL UNIQUE, dokumen_id INT NOT NULL, penyetuju_id INT NULL, penyetuju NVARCHAR(100) NULL, penandatangan NVARCHAR(100) NULL, jabatan NVARCHAR(100) NULL, nomor NVARCHAR(50) NULL, hash_file NVARCHAR(64) NULL, peringatan NVARCHAR(200) NULL, dibuat DATETIME NOT NULL, disahkan_pada DATETIME NULL, dicabut_pada DATETIME NULL)');
    },
    function () use ($pdo) {
      ensureTable($pdo, 'lampiran_surat',
        'CREATE TABLE IF NOT EXISTS lampiran_surat(id INT AUTO_INCREMENT PRIMARY KEY, dokumen_id INT NOT NULL, nama_asli VARCHAR(150) NOT NULL, nama_file VARCHAR(255) NOT NULL, ukuran INT NOT NULL DEFAULT 0, oleh INT NULL, created_at DATETIME NOT NULL, KEY idx_lamp_dok (dokumen_id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4',
        'CREATE TABLE lampiran_surat(id INT IDENTITY(1,1) PRIMARY KEY, dokumen_id INT NOT NULL, nama_asli NVARCHAR(150) NOT NULL, nama_file NVARCHAR(255) NOT NULL, ukuran INT NOT NULL DEFAULT 0, oleh INT NULL, created_at DATETIME NOT NULL)');
    },
    function () use ($pdo) {
      ensureTable($pdo, 'lampiran_disposisi',
        'CREATE TABLE IF NOT EXISTS lampiran_disposisi(id INT AUTO_INCREMENT PRIMARY KEY, disposisi_id INT NOT NULL, nama_asli VARCHAR(150) NOT NULL, nama_file VARCHAR(255) NOT NULL, ukuran INT NOT NULL DEFAULT 0, created_at DATETIME NOT NULL, KEY idx_lampd_disp (disposisi_id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4',
        'CREATE TABLE lampiran_disposisi(id INT IDENTITY(1,1) PRIMARY KEY, disposisi_id INT NOT NULL, nama_asli NVARCHAR(150) NOT NULL, nama_file NVARCHAR(255) NOT NULL, ukuran INT NOT NULL DEFAULT 0, created_at DATETIME NOT NULL)');
    },
    function () use ($pdo) {
      ensureTable($pdo, 'notif_antrian',
        'CREATE TABLE IF NOT EXISTS notif_antrian(id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, judul VARCHAR(150) NOT NULL, pesan VARCHAR(500) NOT NULL, dibuat DATETIME NOT NULL, terkirim DATETIME NULL, percobaan INT NOT NULL DEFAULT 0, galat VARCHAR(200) NULL, KEY idx_notif_kirim (terkirim)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4',
        'CREATE TABLE notif_antrian(id INT IDENTITY(1,1) PRIMARY KEY, user_id INT NOT NULL, judul NVARCHAR(150) NOT NULL, pesan NVARCHAR(500) NOT NULL, dibuat DATETIME NOT NULL, terkirim DATETIME NULL, percobaan INT NOT NULL DEFAULT 0, galat NVARCHAR(200) NULL)');
    },
    function () use ($pdo) { // nomor agenda tidak boleh kembar (MySQL/MariaDB; gagal diam-diam bila data lama masih ada yang kembar)
      if (DB_DRIVER !== 'sqlsrv') {
        $has = (bool) $pdo->query("SHOW INDEX FROM dokumen WHERE Key_name='uq_dokumen_agenda'")->fetch();
        if (!$has)
          $pdo->exec('CREATE UNIQUE INDEX uq_dokumen_agenda ON dokumen(no_agenda)');
      }
    },
    function () use ($pdo) { // Jadwal retensi arsip (2026-12-10): masa aktif, masa inaktif, dan nasib akhir per kode klasifikasi
      ensureTable($pdo, 'jadwal_retensi',
        'CREATE TABLE IF NOT EXISTS jadwal_retensi(id INT AUTO_INCREMENT PRIMARY KEY, kode VARCHAR(30) NOT NULL UNIQUE, nama VARCHAR(150) NOT NULL, aktif_th INT NOT NULL DEFAULT 0, inaktif_th INT NOT NULL DEFAULT 0, nasib VARCHAR(10) NOT NULL DEFAULT \'musnah\', keterangan VARCHAR(255) NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4',
        'CREATE TABLE jadwal_retensi(id INT IDENTITY(1,1) PRIMARY KEY, kode NVARCHAR(30) NOT NULL UNIQUE, nama NVARCHAR(150) NOT NULL, aktif_th INT NOT NULL DEFAULT 0, inaktif_th INT NOT NULL DEFAULT 0, nasib NVARCHAR(10) NOT NULL DEFAULT \'musnah\', keterangan NVARCHAR(255) NULL)');
    },
  ];
  $semua = true;
  foreach ($langkah as $f) {
    try {
      $f();
    } catch (Throwable $e) {
      $semua = false;
    }
  }
  if ($semua)
    $_SESSION['mig'] = 12; // bila ada langkah gagal (mis. tabel belum dibuat), dicoba lagi pada permintaan berikutnya
}
function q($sql, $p = [])
{
  global $pdo;
  $s = $pdo->prepare($sql);
  $s->execute($p);
  return $s;
}
require __DIR__ . '/lib_fitur.php';
