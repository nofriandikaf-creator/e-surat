<?php
// ============================================================
// Pustaka fitur tambahan (versi 2026-12-10). Dimuat oleh config.php, jadi tersedia
// untuk api.php, verifikasi.php, dan cron_pengingat.php. Hanya bergantung pada q() dan $pdo.
// ============================================================

// ---- Kunci tulis (cegah nomor kembar saat dua orang menyimpan bersamaan) ----
// Panggil di dalam transaksi: baris kunci dikunci sampai COMMIT/ROLLBACK.
function kunciBaris($k)
{
  global $pdo;
  $sql = DB_DRIVER === 'sqlsrv'
    ? "SELECT nilai FROM penomoran WITH (UPDLOCK, ROWLOCK) WHERE kunci=?"
    : "SELECT nilai FROM penomoran WHERE kunci=? FOR UPDATE";
  $st = $pdo->prepare($sql);
  $st->execute([$k]);
  $st->fetchColumn();
  $st->closeCursor();
}

// ---- Alamat IP klien (header proxy hanya dipercaya dari PROXY_TERPERCAYA) ----
function ipKlien()
{
  $ip = (string) ($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0');
  $xff = (string) ($_SERVER['HTTP_X_FORWARDED_FOR'] ?? '');
  if ($xff !== '' && in_array($ip, (array) PROXY_TERPERCAYA, true)) {
    $daftar = array_map('trim', explode(',', $xff));
    for ($i = count($daftar) - 1; $i >= 0; $i--) { // dari kanan: lewati proxy tepercaya, ambil klien pertama yang bukan proxy
      if (!filter_var($daftar[$i], FILTER_VALIDATE_IP))
        break;
      if (!in_array($daftar[$i], (array) PROXY_TERPERCAYA, true)) {
        $ip = $daftar[$i];
        break;
      }
      $ip = $daftar[$i];
    }
  }
  return substr($ip, 0, 45);
}

// ---- Log aktivitas dengan rantai hash (deteksi penghapusan/pengubahan baris log) ----
function logHash($prev, $waktu, $uid, $nama, $aksi, $ket)
{
  return hash('sha256', $prev . '|' . $waktu . '|' . (string) $uid . '|' . $nama . '|' . $aksi . '|' . $ket);
}
function logTulis($uid, $nama, $aksi, $ket)
{
  global $pdo;
  $waktu = date('Y-m-d H:i:s');
  $nama = mb_substr((string) $nama, 0, 100);
  $aksi = mb_substr((string) $aksi, 0, 40);
  $ket = mb_substr((string) $ket, 0, 255);
  $milik = !$pdo->inTransaction();
  try {
    if ($milik)
      $pdo->beginTransaction();
    kunciBaris('log');
    $prev = (string) q('SELECT hash FROM log_aktivitas WHERE id=(SELECT MAX(id) FROM log_aktivitas)')->fetchColumn();
    $h = logHash($prev, $waktu, $uid === null ? '' : $uid, $nama, $aksi, $ket);
    q('INSERT INTO log_aktivitas(waktu,user_id,nama_user,aksi,keterangan,hash_prev,hash) VALUES(?,?,?,?,?,?,?)', [$waktu, $uid, $nama, $aksi, $ket, $prev, $h]);
    if ($milik)
      $pdo->commit();
  } catch (Throwable $e) {
    if ($milik && $pdo->inTransaction())
      $pdo->rollBack();
    try { // cadangan: tetap catat tanpa hash agar kejadian tidak hilang
      q('INSERT INTO log_aktivitas(waktu,user_id,nama_user,aksi,keterangan) VALUES(?,?,?,?,?)', [$waktu, $uid, $nama, $aksi, $ket]);
    } catch (Throwable $e2) {
    }
  }
}
// Periksa seluruh rantai log. Hasil: baris pertama yang tidak cocok (atau null bila utuh)
function logPeriksa()
{
  $prev = '';
  $mulai = false;
  $n = 0;
  $anomali = 0;
  $rusak = null;
  $stm = q('SELECT id,waktu,user_id,nama_user,aksi,keterangan,hash_prev,hash FROM log_aktivitas ORDER BY id');
  while ($r = $stm->fetch()) {
    $n++;
    if ($r['hash'] === null || $r['hash'] === '') {
      if ($mulai)
        $anomali++; // baris tanpa hash setelah rantai dimulai (disisipkan di luar aplikasi atau jalur cadangan)
      continue;
    }
    $mulai = true;
    $ok = (string) $r['hash_prev'] === $prev
      && hash_equals(logHash((string) $r['hash_prev'], substr((string) $r['waktu'], 0, 19), $r['user_id'] === null ? '' : $r['user_id'], (string) $r['nama_user'], (string) $r['aksi'], (string) $r['keterangan']), (string) $r['hash']);
    if (!$ok) {
      $rusak = (int) $r['id'];
      break;
    }
    $prev = (string) $r['hash'];
  }
  return ['diperiksa' => $n, 'rusak' => $rusak, 'anomali' => $anomali];
}

// ---- TOTP (2FA, RFC 6238) tanpa pustaka luar ----
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function b32enc($bin)
{
  $bits = '';
  foreach (str_split($bin) as $c)
    $bits .= str_pad(decbin(ord($c)), 8, '0', STR_PAD_LEFT);
  $o = '';
  foreach (str_split($bits, 5) as $ch)
    $o .= B32[bindec(str_pad($ch, 5, '0', STR_PAD_RIGHT))];
  return $o;
}
function b32dec($s)
{
  $s = strtoupper(preg_replace('/[^A-Za-z2-7]/', '', (string) $s));
  if ($s === '')
    return '';
  $bits = '';
  foreach (str_split($s) as $c)
    $bits .= str_pad(decbin(strpos(B32, $c)), 5, '0', STR_PAD_LEFT);
  $o = '';
  foreach (str_split($bits, 8) as $ch)
    if (strlen($ch) === 8)
      $o .= chr(bindec($ch));
  return $o;
}
function totpKode($rahasia, $langkah)
{
  $h = hash_hmac('sha1', pack('N*', 0, $langkah), b32dec($rahasia), true);
  $o = ord($h[19]) & 15;
  $v = ((ord($h[$o]) & 0x7f) << 24) | (ord($h[$o + 1]) << 16) | (ord($h[$o + 2]) << 8) | ord($h[$o + 3]);
  return str_pad((string) ($v % 1000000), 6, '0', STR_PAD_LEFT);
}
function totpCek($rahasia, $kode)
{
  $kode = preg_replace('/\D/', '', (string) $kode);
  if ($rahasia === '' || $rahasia === null || strlen($kode) !== 6)
    return false;
  $t = intdiv(time(), 30);
  for ($i = -1; $i <= 1; $i++)
    if (hash_equals(totpKode($rahasia, $t + $i), $kode))
      return true;
  return false;
}
function totpBaru()
{
  return b32enc(random_bytes(20));
}

// ---- Kode & alamat verifikasi surat ----
function kodeVerif()
{
  $a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  $k = '';
  for ($i = 0; $i < 12; $i++)
    $k .= $a[random_int(0, 31)];
  return $k;
}
function urlPublik()
{
  if (URL_PUBLIK !== '')
    return rtrim(URL_PUBLIK, '/');
  $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https' && in_array($_SERVER['REMOTE_ADDR'] ?? '', (array) PROXY_TERPERCAYA, true));
  $host = preg_replace('/[^A-Za-z0-9.\-:\[\]]/', '', (string) ($_SERVER['HTTP_HOST'] ?? 'localhost'));
  $dir = rtrim(str_replace('\\', '/', dirname((string) ($_SERVER['SCRIPT_NAME'] ?? '/'))), '/');
  return ($https ? 'https' : 'http') . '://' . $host . $dir;
}
function urlLokal($u)
{ // alamat yang tidak bisa dibuka dari luar (QR akan tidak berguna bagi penerima surat)
  $h = (string) parse_url($u, PHP_URL_HOST);
  return $h === 'localhost' || preg_match('/^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/', $h) === 1 || strpos($h, '.') === false;
}

// ---- Notifikasi: antrian + pengiriman email (SMTP) / WhatsApp ----
function notifAktif()
{
  return SMTP_HOST !== '' || WA_URL !== '';
}
function antriNotif($userIds, $judul, $pesan)
{ // masuk antrian saja (cepat); dikirim oleh cron_pengingat.php
  if (!notifAktif())
    return;
  try {
    $ids = array_values(array_unique(array_filter(array_map('intval', (array) $userIds), fn($x) => $x > 0)));
    foreach ($ids as $id) {
      $u = q('SELECT email,no_wa FROM users WHERE id=? AND aktif=1', [$id])->fetch();
      if (!$u || (trim((string) $u['email']) === '' && trim((string) $u['no_wa']) === ''))
        continue;
      q('INSERT INTO notif_antrian(user_id,judul,pesan,dibuat) VALUES(?,?,?,?)', [$id, mb_substr((string) $judul, 0, 150), mb_substr((string) $pesan, 0, 500), date('Y-m-d H:i:s')]);
    }
  } catch (Throwable $e) { /* gagal mengantri tidak boleh menggagalkan aksi utama */
  }
}
function bersihHeader($t)
{
  return trim(preg_replace('/[\r\n]+/', ' ', (string) $t));
}
function smtpKirim($ke, $subjek, $teks, $lampiran = null)
{ // $ke: array alamat email; $lampiran: ['nama'=>..., 'isi'=>biner, 'mime'=>...] (opsional)
  if (SMTP_HOST === '')
    throw new Exception('SMTP belum diatur di config.local.php.');
  $ke = array_values(array_filter(array_map('trim', (array) $ke), fn($a) => filter_var($a, FILTER_VALIDATE_EMAIL)));
  if (!$ke)
    throw new Exception('Alamat email tujuan tidak valid.');
  $remote = (SMTP_AMAN === 'ssl' ? 'ssl://' : 'tcp://') . SMTP_HOST . ':' . (int) SMTP_PORT;
  $fp = @stream_socket_client($remote, $en, $es, 8, STREAM_CLIENT_CONNECT);
  if (!$fp)
    throw new Exception('Koneksi SMTP gagal: ' . $es);
  stream_set_timeout($fp, 10);
  $baca = function () use ($fp) {
    $r = '';
    while (($l = fgets($fp, 515)) !== false) {
      $r .= $l;
      if (strlen($l) < 4 || $l[3] === ' ')
        break;
    }
    return $r;
  };
  $cmd = function ($c, $ok) use ($fp, $baca) {
    if ($c !== null)
      fwrite($fp, $c . "\r\n");
    $r = $baca();
    if (!preg_match('/^(' . $ok . ')/', $r))
      throw new Exception('SMTP: ' . trim(substr($r, 0, 150)));
  };
  try {
    $cmd(null, '220');
    $nm = preg_replace('/[^A-Za-z0-9.\-]/', '', (string) ($_SERVER['SERVER_NAME'] ?? 'localhost')) ?: 'localhost';
    $cmd('EHLO ' . $nm, '250');
    if (SMTP_AMAN === 'tls') {
      $cmd('STARTTLS', '220');
      if (!stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLS_CLIENT))
        throw new Exception('SMTP: gagal mengaktifkan TLS.');
      $cmd('EHLO ' . $nm, '250');
    }
    if (SMTP_USER !== '') {
      $cmd('AUTH LOGIN', '334');
      $cmd(base64_encode(SMTP_USER), '334');
      $cmd(base64_encode(SMTP_PASS), '235');
    }
    $dari = SMTP_DARI !== '' ? SMTP_DARI : SMTP_USER;
    $cmd('MAIL FROM:<' . bersihHeader($dari) . '>', '250');
    foreach ($ke as $a)
      $cmd('RCPT TO:<' . $a . '>', '25[01]');
    $cmd('DATA', '354');
    $b = 'b' . bin2hex(random_bytes(8));
    $h = 'From: =?UTF-8?B?' . base64_encode(SMTP_NAMA) . '?= <' . bersihHeader($dari) . ">\r\n"
      . 'To: ' . implode(', ', $ke) . "\r\n"
      . 'Subject: =?UTF-8?B?' . base64_encode(bersihHeader($subjek)) . "?=\r\n"
      . 'Date: ' . date('r') . "\r\nMIME-Version: 1.0\r\n";
    $badan = chunk_split(base64_encode((string) $teks));
    if ($lampiran) {
      $h .= 'Content-Type: multipart/mixed; boundary="' . $b . "\"\r\n\r\n";
      $m = '--' . $b . "\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . $badan
        . '--' . $b . "\r\nContent-Type: " . bersihHeader($lampiran['mime'] ?? 'application/octet-stream') . '; name="' . bersihHeader($lampiran['nama']) . "\"\r\n"
        . "Content-Transfer-Encoding: base64\r\nContent-Disposition: attachment; filename=\"" . bersihHeader($lampiran['nama']) . "\"\r\n\r\n"
        . chunk_split(base64_encode($lampiran['isi'])) . '--' . $b . "--\r\n";
    } else {
      $h .= "Content-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n";
      $m = $badan;
    }
    fwrite($fp, $h . $m . "\r\n.\r\n");
    $cmd(null, '250');
    @fwrite($fp, "QUIT\r\n");
  } finally {
    @fclose($fp);
  }
}
function waKirim($no, $pesan)
{
  if (WA_URL === '')
    throw new Exception('Gateway WhatsApp belum diatur di config.local.php.');
  $no = preg_replace('/\D/', '', (string) $no);
  if ($no === '')
    throw new Exception('Nomor WhatsApp kosong.');
  if ($no[0] === '0')
    $no = '62' . substr($no, 1);
  $ctx = stream_context_create(['http' => [
    'method' => 'POST',
    'header' => "Authorization: " . bersihHeader(WA_TOKEN) . "\r\nContent-Type: application/x-www-form-urlencoded\r\n",
    'content' => http_build_query(['target' => $no, 'message' => $pesan]),
    'timeout' => 10,
    'ignore_errors' => true,
  ]]);
  $r = @file_get_contents(WA_URL, false, $ctx);
  if ($r === false)
    throw new Exception('Gateway WhatsApp tidak dapat dihubungi.');
}
function prosesAntrianNotif($maks = 40)
{ // dipanggil oleh cron_pengingat.php; mengembalikan jumlah terkirim
  $kirim = 0;
  $rows = q('SELECT id,user_id,judul,pesan,percobaan FROM notif_antrian WHERE terkirim IS NULL AND percobaan<3 ORDER BY id')->fetchAll();
  foreach (array_slice($rows, 0, $maks) as $n) {
    $u = q('SELECT nama,email,no_wa FROM users WHERE id=? AND aktif=1', [(int) $n['user_id']])->fetch();
    $galat = '';
    $ok = false;
    if ($u) {
      $teks = "Yth. " . $u['nama'] . ",\n\n" . $n['pesan'] . "\n\n-- " . (defined('NAMA_INSTANSI') ? NAMA_INSTANSI : 'E-Surat');
      if (SMTP_HOST !== '' && trim((string) $u['email']) !== '') {
        try {
          smtpKirim([$u['email']], $n['judul'], $teks);
          $ok = true;
        } catch (Throwable $e) {
          $galat .= 'Email: ' . $e->getMessage() . ' ';
        }
      }
      if (WA_URL !== '' && trim((string) $u['no_wa']) !== '') {
        try {
          waKirim($u['no_wa'], '*' . $n['judul'] . "*\n" . $n['pesan']);
          $ok = true;
        } catch (Throwable $e) {
          $galat .= 'WA: ' . $e->getMessage() . ' ';
        }
      }
    } else
      $galat = 'Akun tidak aktif.';
    if ($ok) {
      q('UPDATE notif_antrian SET terkirim=?,galat=NULL WHERE id=?', [date('Y-m-d H:i:s'), (int) $n['id']]);
      $kirim++;
    } else
      q('UPDATE notif_antrian SET percobaan=percobaan+1,galat=? WHERE id=?', [mb_substr(trim($galat) ?: 'Tidak ada kanal tujuan.', 0, 200), (int) $n['id']]);
  }
  return $kirim;
}

// ---- OCR untuk PDF hasil scan (opsional; butuh ocrmypdf) ----
function fungsiShellAda()
{
  return function_exists('shell_exec') && !in_array('shell_exec', array_map('trim', explode(',', (string) ini_get('disable_functions'))), true);
}
function ocrTeks($file)
{
  if (!OCR_AKTIF || !fungsiShellAda() || !is_file($file) || filesize($file) > OCR_MAKS_MB * 1048576)
    return '';
  $base = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'ocr_' . bin2hex(random_bytes(6));
  $txt = $base . '.txt';
  $pdf = $base . '.pdf';
  @shell_exec(OCR_PERINTAH . ' --skip-text -l ' . escapeshellarg(OCR_BAHASA) . ' --sidecar ' . escapeshellarg($txt) . ' ' . escapeshellarg($file) . ' ' . escapeshellarg($pdf) . ' 2>&1');
  $t = is_file($txt) ? (string) @file_get_contents($txt) : '';
  @unlink($txt);
  @unlink($pdf);
  return $t;
}

// ---- Lampiran tambahan (surat dan laporan disposisi) ----
const LAMPIRAN_JENIS = [
  'pdf' => ['application/pdf'],
  'jpg' => ['image/jpeg'],
  'jpeg' => ['image/jpeg'],
  'png' => ['image/png'],
  'docx' => ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/zip', 'application/octet-stream'],
  'xlsx' => ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/zip', 'application/octet-stream'],
];
const LAMPIRAN_TIPE = [
  'pdf' => 'application/pdf', 'jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'png' => 'image/png',
  'docx' => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'xlsx' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
];
// Validasi berkas unggahan lampiran; kembalikan [namaTersimpan, namaAsli] atau panggil fail()
function simpanLampiranUnggahan($f)
{
  if (!$f || $f['error'] === UPLOAD_ERR_NO_FILE)
    fail('Pilih file lampiran.');
  if ($f['error'] !== UPLOAD_ERR_OK)
    fail('Upload gagal (cek upload_max_filesize di php.ini).');
  if ($f['size'] > MAX_MB * 1048576)
    fail('Ukuran maksimal ' . MAX_MB . ' MB.');
  $ext = strtolower(pathinfo((string) $f['name'], PATHINFO_EXTENSION));
  if (!isset(LAMPIRAN_JENIS[$ext]))
    fail('Jenis file tidak diizinkan. Gunakan PDF, JPG, PNG, DOCX, atau XLSX.');
  $mime = (new finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']);
  if (!in_array($mime, LAMPIRAN_JENIS[$ext], true))
    fail('Isi file tidak sesuai dengan ekstensinya.');
  $kepala = (string) file_get_contents($f['tmp_name'], false, null, 0, 5);
  if ($ext === 'pdf' && $kepala !== '%PDF-')
    fail('File PDF tidak valid.');
  if (($ext === 'docx' || $ext === 'xlsx') && substr($kepala, 0, 2) !== 'PK')
    fail('File Office tidak valid.');
  $nama = bin2hex(random_bytes(16)) . '.' . $ext;
  if (!move_uploaded_file($f['tmp_name'], UPLOAD_DIR . $nama))
    fail('Gagal menyimpan file ke folder uploads. Periksa izin folder.', 500);
  $asli = mb_substr(preg_replace('/[\x00-\x1F\x7F\/\\\\]+/u', '_', (string) $f['name']), 0, 150);
  return [$nama, $asli, (int) $f['size']];
}
function kirimBerkasLampiran($nama, $asli)
{
  $p = UPLOAD_DIR . basename($nama);
  if (!is_file($p)) {
    http_response_code(404);
    exit('File tidak ditemukan');
  }
  $ext = strtolower(pathinfo($nama, PATHINFO_EXTENSION));
  header('Content-Type: ' . (LAMPIRAN_TIPE[$ext] ?? 'application/octet-stream'));
  header('Content-Disposition: attachment; filename="' . preg_replace('/[^\w.\-]+/', '_', $asli) . '"');
  header('Content-Length: ' . filesize($p));
  readfile($p);
  exit;
}

// ---- Jadwal retensi arsip ----
function daftarRetensi()
{
  try {
    return array_map(fn($r) => [
      'id' => (int) $r['id'],
      'kode' => (string) $r['kode'],
      'nama' => (string) $r['nama'],
      'aktif' => (int) $r['aktif_th'],
      'inaktif' => (int) $r['inaktif_th'],
      'nasib' => $r['nasib'] === 'permanen' ? 'permanen' : 'musnah',
      'ket' => (string) ($r['keterangan'] ?? ''),
    ], q('SELECT id,kode,nama,aktif_th,inaktif_th,nasib,keterangan FROM jadwal_retensi ORDER BY kode')->fetchAll());
  } catch (Throwable $e) {
    return []; // tabel belum dibuat (migrasi belum berjalan): halaman Retensi tetap terbuka dengan jadwal kosong
  }
}
function retensiDariJadwal($kode)
{
  try {
    $r = q('SELECT aktif_th,inaktif_th FROM jadwal_retensi WHERE kode=?', [$kode])->fetch();
    return $r ? (int) $r['aktif_th'] + (int) $r['inaktif_th'] : null;
  } catch (Throwable $e) {
    return null;
  }
}

// ---- Unduhan Excel (.xlsx) generik: judul, baris keterangan, header berwarna, data, dan catatan akhir ----
function kirimXlsx($namaSheet, $judul, $sub, $head, $rows, $lebar, $namaFile, $catatan = '')
{
  if (!class_exists('ZipArchive'))
    fail('Ekstensi PHP zip belum aktif. Aktifkan extension=zip di php.ini lalu restart Apache.', 500);
  $xml = '<' . '?xml version="1.0" encoding="UTF-8" standalone="yes"?' . '>';
  $x = fn($v) => htmlspecialchars((string) $v, ENT_XML1 | ENT_QUOTES, 'UTF-8');
  $cell = fn($rw, $c, $v, $s = 0) => '<c r="' . chr(65 + $c) . $rw . '" t="inlineStr"' . ($s ? ' s="' . $s . '"' : '') . '><is><t xml:space="preserve">' . $x($v) . '</t></is></c>';
  $body = '<row r="1">' . $cell(1, 0, $judul, 2) . '</row><row r="2">' . $cell(2, 0, $sub) . '</row><row r="4">';
  foreach ($head as $c => $h)
    $body .= $cell(4, $c, $h, 1);
  $body .= '</row>';
  $rw = 4;
  foreach ($rows as $vals) {
    $rw++;
    $body .= '<row r="' . $rw . '">';
    foreach ($vals as $c => $v)
      $body .= $cell($rw, $c, $v);
    $body .= '</row>';
  }
  if ($catatan !== '') {
    $rw += 2;
    $body .= '<row r="' . $rw . '">' . $cell($rw, 0, $catatan, 2) . '</row>';
  }
  $cols = '';
  foreach ($lebar as $i => $wd)
    $cols .= '<col min="' . ($i + 1) . '" max="' . ($i + 1) . '" width="' . $wd . '" customWidth="1"/>';
  $sheet = $xml . '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>' . $cols . '</cols><sheetData>' . $body . '</sheetData></worksheet>';
  $tmp = tempnam(sys_get_temp_dir(), 'xls');
  $z = new ZipArchive();
  if ($z->open($tmp, ZipArchive::OVERWRITE) !== true)
    fail('Gagal membuat file Excel.', 500);
  $z->addFromString('[Content_Types].xml', $xml . '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>');
  $z->addFromString('_rels/.rels', $xml . '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
  $z->addFromString('xl/workbook.xml', $xml . '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="' . $x($namaSheet) . '" sheetId="1" r:id="rId1"/></sheets></workbook>');
  $z->addFromString('xl/_rels/workbook.xml.rels', $xml . '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
  $z->addFromString('xl/styles.xml', $xml . '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="14"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF8B2F9C"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>');
  $z->addFromString('xl/worksheets/sheet1.xml', $sheet);
  $z->close();
  header('Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  header('Content-Disposition: attachment; filename="' . $namaFile . '"');
  header('Content-Length: ' . filesize($tmp));
  readfile($tmp);
  @unlink($tmp);
  exit;
}

// ---- Status retensi satu arsip (sama dengan perhitungan di halaman Retensi Arsip) ----
// $peta: kode klasifikasi (huruf kecil) => ['nama','aktif','inaktif','nasib']
function statusRetensiArsip($r, $peta)
{
  $kode = strtolower((string) ($r['kode_klasifikasi'] ?? ''));
  $j = $kode !== '' ? ($peta[$kode] ?? null) : null;
  if (!empty($r['dimusnahkan_pada']))
    return ['selesai', 'Sudah dimusnahkan', null, null, $j, ''];
  try {
    $b = new DateTime(!empty($r['tgl_surat']) ? substr((string) $r['tgl_surat'], 0, 10) : substr((string) $r['created_at'], 0, 10));
    $hari = new DateTime('today');
  } catch (Throwable $e) {
    return ['none', 'Belum diklasifikasi', null, null, $j, ''];
  }
  $ak = null;
  if ($j) {
    $ak = (clone $b)->modify('+' . $j['aktif'] . ' years');
    $ik = (clone $b)->modify('+' . ($j['aktif'] + $j['inaktif']) . ' years');
  } elseif ($r['retensi'] !== null && (int) $r['retensi'] > 0)
    $ik = (clone $b)->modify('+' . (int) $r['retensi'] . ' years');
  else
    return ['none', 'Belum diklasifikasi', null, null, $j, ''];
  if ($ak && $hari < $ak)
    return ['aktif', 'Aktif', $ak, $ik, $j, ''];
  if ($hari < $ik)
    return [$j ? 'inaktif' : 'aktif', $j ? 'Inaktif' : 'Aktif', $ak, $ik, $j, ''];
  return ['tempo', 'Jatuh tempo', $ak, $ik, $j, $j ? ($j['nasib'] === 'permanen' ? 'Serahkan ke arsip statis' : 'Siap dimusnahkan') : 'Tinjau: perpanjang / musnahkan'];
}
