<?php
require 'config.php';
function cur()
{
  static $u = false;
  if ($u !== false)
    return $u;
  $u = null;
  if (!empty($_SESSION['uid']))
    $u = q('SELECT * FROM users WHERE id=? AND aktif=1', [$_SESSION['uid']])->fetch() ?: null;
  if ($u && (int) ($_SESSION['sv'] ?? 0) !== (int) ($u['sesi_versi'] ?? 0)) { // password/peran diubah: sesi lama dicabut
    $_SESSION = [];
    $u = null;
  }
  return $u;
}
function need($roles = [])
{
  global $a;
  $u = cur();
  if (!$u)
    fail('Belum login.', 401);
  if (!empty($u['wajib_ganti']) && !in_array((string) ($a ?? ''), ['data', 'saveakun', 'logout', 'foto'], true))
    fail('Anda wajib mengganti password terlebih dahulu (menu Akun Saya).', 403);
  if ($roles && !in_array($u['role'], $roles, true))
    fail('Akses ditolak.', 403);
  return $u;
}
function used($n, $ex = 0)
{
  return (int) q('SELECT COUNT(*) FROM users WHERE username=? AND id<>?', [$n, $ex])->fetchColumn() > 0;
}
function pw($p)
{
  if (strlen($p) < 8)
    fail('Password minimal 8 karakter.');
  if (!preg_match('/[A-Za-z]/', $p) || !preg_match('/\d/', $p))
    fail('Password harus mengandung huruf dan angka.');
  if (in_array(strtolower($p), ['admin123', 'password1', 'password123', '12345678', 'qwerty123', 'abc12345'], true))
    fail('Password terlalu mudah ditebak. Gunakan kombinasi lain.');
  return password_hash($p, PASSWORD_DEFAULT);
}

// ---- Disposisi ----
const SIFAT_DISP = ['biasa' => 'Biasa', 'segera' => 'Segera', 'sangat_segera' => 'Sangat Segera'];
const INSTRUKSI_DISP = [
  'Untuk diketahui',
  'Untuk dipelajari',
  'Untuk ditindaklanjuti',
  'Untuk diverifikasi kelengkapan dokumen',
  'Untuk dikoordinasikan dengan vendor / pemasok',
  'Untuk dibuatkan konsep balasan',
  'Untuk diproses pengadaannya',
  'Untuk diarsipkan',
];
function visDok($u)
{ // draft: hanya terlihat oleh pembuatnya (kecuali super admin yang melihat semua). Kerahasiaan: dokumen "rahasia" untuk pembuat, penerima disposisi, manajer, super admin, dan (bila ADMIN_LIHAT_RAHASIA) semua admin
  $id = (int) $u['id'];
  if ($u['role'] === 'superadmin')
    return ['d.dihapus_pada IS NULL', []]; // super admin melihat seluruh surat aktif (termasuk draft dan rahasia); yang di tempat sampah disembunyikan
  $dr = "d.dihapus_pada IS NULL AND (d.status<>'draft' OR d.dibuat_oleh=?)";
  if ($u['role'] === 'manajer' || (ADMIN_LIHAT_RAHASIA && $u['role'] === 'admin'))
    return [$dr, [$id]];
  return [$dr . " AND (d.kerahasiaan<>'rahasia' OR d.dibuat_oleh=? OR EXISTS(SELECT 1 FROM disposisi dp WHERE dp.dokumen_id=d.id AND dp.ke_id=? AND dp.status<>'batal'))", [$id, $id, $id]];
}
function docsVisible($u)
{
  [$vs, $vp] = visDok($u);
  return q('SELECT d.balasan_untuk,d.id,d.nomor,d.judul,d.kategori_id,d.keterangan,d.status,d.catatan,d.jenis_surat,d.kerahasiaan,d.tgl_surat,d.dibaca,d.dibuat_oleh,d.created_at,d.asal_tujuan,d.lampiran,d.tgl_terima,d.no_agenda,d.status_kirim,d.tgl_kirim,d.ket_kirim FROM dokumen d WHERE ' . $vs . ' ORDER BY d.id', $vp)->fetchAll();
}
// Log aktivitas (audit trail): login/logout, upload, edit, persetujuan, disposisi, arsip, hapus/pulihkan, pengelolaan akun, dll.
function logAktNama($aksi, $ket, $nama)
{ // untuk kejadian tanpa sesi (mis. login gagal)
  logTulis(null, $nama, $aksi, $ket);
}
// Nomor agenda otomatis: M-0001/2026 (surat masuk) atau K-0001/2026 (surat keluar); urut per jenis dan tahun pencatatan
function noAgendaBaru($jn)
{
  $p = $jn === 'keluar' ? 'K' : 'M';
  $th = date('Y');
  $mx = 0;
  foreach (q('SELECT no_agenda FROM dokumen WHERE no_agenda LIKE ?', [$p . '-%/' . $th])->fetchAll() as $r)
    if (preg_match('/^' . $p . '-(\d+)\//', (string) $r['no_agenda'], $m))
      $mx = max($mx, (int) $m[1]);
  return sprintf('%s-%04d/%s', $p, $mx + 1, $th);
}
// Teks seluruh halaman PDF untuk pencarian isi dokumen (disimpan di kolom isi_teks)
function indeksPdf($nama)
{
  try {
    $t = (string) pdfTeks(UPLOAD_DIR . $nama, 0);
    if (trim($t) === '') // PDF hasil scan: coba OCR bila diaktifkan (OCR_AKTIF)
      $t = ocrTeks(UPLOAD_DIR . $nama);
    $t = (string) @iconv('UTF-8', 'UTF-8//IGNORE', $t);
    $t = trim((string) preg_replace('/\s+/u', ' ', $t));
    return $t === '' ? ' ' : mb_substr($t, 0, 60000);
  } catch (Throwable $e) {
    return ' ';
  }
}
function logAkt($aksi, $ket = '', $u = null)
{ // dicatat berantai hash (lihat logTulis di lib_fitur.php); gagal mencatat tidak boleh menggagalkan aksi utama
  try {
    $u = $u ?: cur();
    if (!$u)
      return;
    logTulis($u['id'], $u['nama'], $aksi, $ket);
  } catch (Throwable $e) {
  }
}

// ---- Nomor surat: wajib lengkap (contoh 001/SK/XI/2026 atau 045/PBJ/DIR/11/2026) ----
function bulanNo($s)
{ // "XI" / "11" / "011" -> 11, selain itu 0
  $rom = ['I' => 1, 'II' => 2, 'III' => 3, 'IV' => 4, 'V' => 5, 'VI' => 6, 'VII' => 7, 'VIII' => 8, 'IX' => 9, 'X' => 10, 'XI' => 11, 'XII' => 12];
  $s = strtoupper(trim($s));
  if (isset($rom[$s]))
    return $rom[$s];
  return (preg_match('/^\d{1,2}$/', $s) && (int) $s >= 1 && (int) $s <= 12) ? (int) $s : 0;
}
function cekNomorLengkap($nomor, $tg, $jenis)
{ // kembalikan pesan kesalahan, atau '' bila nomor lengkap
  $nomor = trim($nomor);
  if ($nomor === '')
    return 'Nomor dokumen wajib diisi.';
  if (mb_strlen($nomor) > 50)
    return 'Nomor dokumen maksimal 50 karakter.';
  $seg = array_map('trim', explode('/', $nomor));
  $fmt = ' Format lengkap: NOMOR URUT/KODE/BULAN/TAHUN, contoh 001/PO-IM/X/2026.';
  if (count($seg) < 4 || in_array('', $seg, true))
    return 'Nomor dokumen belum lengkap: harus terdiri dari minimal 4 bagian dipisah "/".' . $fmt;
  if (!preg_match('/^\d+[A-Za-z]?$/', $seg[0]))
    return 'Bagian pertama nomor harus berupa nomor urut (angka).' . $fmt;
  $th = $seg[count($seg) - 1];
  if (!preg_match('/^(19|20)\d{2}$/', $th))
    return 'Bagian terakhir nomor harus berupa tahun 4 digit.' . $fmt;
  $bl = bulanNo($seg[count($seg) - 2]);
  if (!$bl)
    return 'Bagian sebelum tahun harus berupa bulan (angka romawi I-XII atau angka 1-12).' . $fmt;
  if ($jenis === 'keluar' && preg_match('/^\d{4}-\d{2}-\d{2}$/', $tg) && ($bl !== (int) substr($tg, 5, 2) || (int) $th !== (int) substr($tg, 0, 4)))
    return 'Bulan dan tahun pada nomor surat keluar harus sesuai Tanggal Surat (' . substr($tg, 5, 2) . '/' . substr($tg, 0, 4) . ').';
  return '';
}
// Kode klasifikasi isian admin: huruf besar, angka, dan titik saja ("/" dan "-" adalah pemisah nomor surat)
function cekKodeKategori($kode)
{
  $kode = mb_strtoupper(trim((string) $kode));
  if ($kode !== '' && !preg_match('/^[A-Z0-9.]{1,10}$/', $kode))
    fail('Kode klasifikasi maksimal 10 karakter: huruf, angka, atau titik.');
  return $kode === '' ? null : $kode;
}
// Kode kategori untuk nomor otomatis: kode isian admin bila ada; bila kosong, inisial tiap kata nama kategori (Form Permintaan Barang -> FPB); satu kata -> 3 huruf pertama
function kodeKategori($nama, $kode = '')
{
  if (trim((string) $kode) !== '')
    return trim((string) $kode);
  $w = preg_split('/[^\p{L}\p{N}]+/u', trim((string) $nama), -1, PREG_SPLIT_NO_EMPTY);
  $w = array_values(array_filter($w, fn($x) => !in_array(mb_strtolower($x), ['dan', 'atau', 'of', 'the', 'untuk', 'dari', 'yang'], true)));
  if (count($w) > 1)
    return mb_strtoupper(implode('', array_map(fn($x) => mb_substr($x, 0, 1), $w)));
  return mb_strtoupper(mb_substr($w[0] ?? 'DOK', 0, 3));
}

// Kode perusahaan untuk nomor surat: singkatan huruf kapital (IM) dipakai apa adanya; nama lengkap -> inisial tiap kata tanpa PT/CV/UD dst. (PT Indo Makmur -> IM)
function kodePerusahaan($nama)
{
  $nama = trim((string) $nama);
  if (preg_match('/^[A-Za-z0-9]{2,8}$/', $nama) && $nama === strtoupper($nama))
    return $nama;
  $w = preg_split('/[^\p{L}\p{N}]+/u', $nama, -1, PREG_SPLIT_NO_EMPTY);
  $w = array_values(array_filter($w, fn($x) => !in_array(mb_strtolower($x), ['pt', 'cv', 'ud', 'pd', 'tbk', 'persero', 'perum', 'firma', 'dan', 'atau', 'the', 'of', 'untuk'], true)));
  if (!$w)
    return '';
  if (count($w) === 1)
    return mb_strtoupper(mb_substr($w[0], 0, 3));
  return mb_substr(mb_strtoupper(implode('', array_map(fn($x) => mb_substr($x, 0, 1), $w))), 0, 8);
}
// ---- Membaca teks PDF (pdftotext bila ada, bila tidak parser PHP sederhana) ----
// Bungkus pembaca teks: PDF hasil scan (tanpa teks) dibaca dengan OCR bila Tesseract + pdftoppm terpasang
function pdfTeks($file, $maxHal = 1)
{
  $t = (string) pdfTeksDasar($file, $maxHal);
  if (strlen(preg_replace('/[^A-Za-z0-9]/', '', $t)) >= 20 || !function_exists('shell_exec'))
    return $t;
  $nul = PHP_OS_FAMILY === 'Windows' ? '2>NUL' : '2>/dev/null';
  $ppm = defined('PDFTOPPM') ? PDFTOPPM : 'pdftoppm';
  $tes = defined('TESSERACT') ? TESSERACT : 'tesseract';
  $awal = tempnam(sys_get_temp_dir(), 'ocr');
  @set_time_limit(120);
  @shell_exec(escapeshellarg($ppm) . ' -r 200 -png -l ' . ($maxHal > 0 ? (int) $maxHal : 3) . ' ' . escapeshellarg($file) . ' ' . escapeshellarg($awal) . ' ' . $nul);
  $hasil = '';
  foreach ((array) glob($awal . '-*.png') as $png) {
    $hasil .= (string) @shell_exec(escapeshellarg($tes) . ' ' . escapeshellarg($png) . ' stdout -l ind+eng ' . $nul) . "\n";
    @unlink($png);
  }
  @unlink($awal);
  return trim($hasil) !== '' ? $hasil : $t;
}
function pdfTeksDasar($file, $maxHal = 1)
{ // $maxHal = 0 -> semua halaman
  if (function_exists('shell_exec') && !in_array('shell_exec', array_map('trim', explode(',', (string) ini_get('disable_functions'))), true)) {
    $t = @shell_exec('pdftotext ' . ($maxHal > 0 ? '-l ' . (int) $maxHal . ' ' : '') . '-layout ' . escapeshellarg($file) . ' - 2>/dev/null');
    if (is_string($t) && trim($t) !== '')
      return $t;
  }
  $raw = (string) @file_get_contents($file, false, null, 0, 6 * 1048576);
  $out = '';
  if (preg_match_all('/stream\r?\n(.*?)\r?\nendstream/s', $raw, $m)) {
    foreach (array_slice($m[1], 0, 60) as $s) {
      $x = @gzuncompress($s);
      if ($x === false)
        $x = @gzinflate(substr($s, 2));
      if ($x === false)
        $x = $s;
      if (strpos($x, 'BT') === false)
        continue;
      if (preg_match_all('/\[((?:[^\]\\\\]|\\\\.)*)\]\s*TJ|\(((?:[^()\\\\]|\\\\.)*)\)\s*Tj|(ET|T\*|Td|TD)/s', $x, $mm, PREG_SET_ORDER)) {
        foreach ($mm as $o) {
          if (!empty($o[3])) {
            $out .= "\n";
            continue;
          }
          $str = $o[1] !== '' ? $o[1] : ($o[2] ?? '');
          if ($o[1] !== '') {
            preg_match_all('/\(((?:[^()\\\\]|\\\\.)*)\)|(-?\d+(?:\.\d+)?)/s', $str, $parts, PREG_SET_ORDER);
            $str = '';
            foreach ($parts as $pt)
              $str .= ($pt[1] ?? '') !== '' ? $pt[1] : ((float) ($pt[2] ?? 0) < -200 ? ' ' : '');
          }
          $out .= preg_replace_callback('/\\\\(\d{1,3}|.)/s', fn($c) => ctype_digit($c[1]) ? chr(octdec($c[1]) & 255) : ['n' => "\n", 'r' => '', 't' => ' '][$c[1]] ?? $c[1], $str);
        }
      }
    }
  }
  return $out;
}
function cariKop($t)
{ // nama perusahaan dari kop (bagian paling atas surat, sebelum Nomor/Perihal/Kepada)
  $lines = [];
  foreach (preg_split('/\n/', str_replace("\r", '', $t)) as $ln) {
    $ln = trim(preg_replace('/\s+/', ' ', $ln));
    if ($ln === '')
      continue;
    if (preg_match('/^(nomor|no\.?|perihal|hal|lampiran|lamp|kepada|yth|tanggal|tgl)\b/i', $ln))
      break;
    $lines[] = $ln;
    if (count($lines) >= 12)
      break;
  }
  $org = '/\b(PT|CV|UD|PD|Tbk|Yayasan|Koperasi|Dinas|Badan|Kementerian|Universitas|Perum|Firma|Toko|Bank|Persero)\b\.?/i';
  $skip = '/(jl\.|jalan|telp|tel\.|fax|email|e-mail|www\.|http|@|kode pos|\b\d{5}\b)/i';
  foreach ($lines as $ln)
    if (preg_match($org, $ln) && !preg_match($skip, $ln))
      return mb_substr($ln, 0, 100);
  foreach ($lines as $ln)
    if (preg_match_all('/\p{L}/u', $ln) >= 3 && !preg_match($skip, $ln))
      return mb_substr($ln, 0, 100);
  return '';
}

$a = $_GET['a'] ?? '';
if ($a === 'foto') { // tampilkan foto profil (hanya untuk yang sudah login)
  need();
  $fr = q('SELECT foto FROM users WHERE id=?', [(int) ($_GET['id'] ?? 0)])->fetch();
  $fp = ($fr && !empty($fr['foto'])) ? UPLOAD_DIR . 'foto/' . basename($fr['foto']) : '';
  if ($fp === '' || !is_file($fp)) {
    http_response_code(404);
    exit;
  }
  header('Content-Type: image/jpeg');
  header('X-Content-Type-Options: nosniff');
  header('Cache-Control: private, max-age=86400');
  readfile($fp);
  exit;
}
if ($a === 'view') { // tampilkan PDF (hanya untuk yang sudah login)
  $uu = need();
  [$vs, $vp] = visDok($uu);
  $vid = (int) ($_GET['id'] ?? 0);
  $d = q('SELECT d.nama_file,d.judul FROM dokumen d WHERE d.id=? AND ' . $vs, array_merge([$vid], $vp))->fetch();
  if ($d && (int) ($_GET['rev'] ?? 0)) { // versi lama (riwayat revisi)
    $rv = q('SELECT nama_file FROM revisi_dokumen WHERE id=? AND dokumen_id=?', [(int) $_GET['rev'], $vid])->fetch();
    $d = $rv ? ['nama_file' => $rv['nama_file'], 'judul' => $d['judul'] . '_revisi'] : null;
  }
  $p = $d ? UPLOAD_DIR . $d['nama_file'] : '';
  if (!$d || !is_file($p)) {
    http_response_code(404);
    exit('File tidak ditemukan');
  }
  header('Content-Type: application/pdf');
  header('Content-Disposition: inline; filename="' . preg_replace('/[^\w\-]+/', '_', $d['judul']) . '.pdf"');
  readfile($p);
  exit;
}
if ($a === 'agenda') { // unduh Buku Agenda surat masuk / keluar (format buku agenda umum) sebagai Excel .xlsx — admin & manajer
  $u = need(['admin', 'manajer']);
  if (!class_exists('ZipArchive'))
    fail('Ekstensi PHP zip belum aktif. Aktifkan extension=zip di php.ini lalu restart Apache.', 500);
  $kel = (($_GET['jenis'] ?? '') === 'keluar');
  $tg = $kel ? 'COALESCE(d.tgl_kirim,d.tgl_surat)' : 'COALESCE(d.tgl_terima,d.tgl_surat)';
  $w = ["d.status<>'draft'", $kel ? "d.jenis_surat='keluar'" : "d.jenis_surat<>'keluar'"];
  $p = [];
  foreach (['dari' => '>=', 'sampai' => '<='] as $k => $op) {
    $v = $_GET[$k] ?? '';
    if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $v)) {
      $w[] = "$tg $op ?";
      $p[] = $v;
    }
  }
  [$vs, $vp] = visDok($u);
  $w[] = $vs;
  $p = array_merge($p, $vp);
  $rows = q("SELECT d.id,d.nomor,d.judul,d.keterangan,d.tgl_surat,$tg AS tgl_agenda,d.asal_tujuan FROM dokumen d WHERE " . implode(' AND ', $w) . " ORDER BY $tg, d.id", $p)->fetchAll();
  $xml = '<' . '?xml version="1.0" encoding="UTF-8" standalone="yes"?' . '>';
  $x = fn($v) => htmlspecialchars((string) $v, ENT_XML1 | ENT_QUOTES, 'UTF-8');
  $fmt = fn($d) => $d ? date('d/m/Y', strtotime((string) $d)) : '-';
  $pihak = function ($s) { // [nama, alamat]
    $s = trim((string) $s);
    $m = preg_split('/\r?\n/', $s);
    if (count($m) > 1)
      return [trim($m[0]), trim(implode(' ', array_slice($m, 1)))];
    $m = preg_split('/\s*[,\x{2013}-]\s*(?=Jl\.?\s|Jalan\s)/iu', $s, 2);
    return [trim($m[0] ?? ''), trim($m[1] ?? '')];
  };
  $kode = function ($s) use ($pihak) {
    $n = preg_replace('/^((pt|cv|ud|pd|toko|firma|koperasi|yayasan|dinas|bank)\.?\s+)+/i', '', $pihak($s)[0]);
    $n = preg_replace('/[^A-Za-z0-9]/', '', $n);
    return $n === '' ? '-' : strtoupper(substr($n, 0, 2));
  };
  $str = fn($r, $c, $v, $s) => '<c r="' . $c . $r . '" s="' . $s . '" t="inlineStr"><is><t xml:space="preserve">' . $x($v) . '</t></is></c>';
  $blank = fn($r, $c, $s) => '<c r="' . $c . $r . '" s="' . $s . '"/>';
  $cols = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  $wd = [5, 15, 26, 14, 34, 30, 55, 12];
  $lines = function ($t, $w) { $n = 0; foreach (preg_split('/\n/', (string) $t) as $l) $n += max(1, (int) ceil(mb_strlen($l) * 1.15 / $w)); return $n; };
  $per = '';
  if (!empty($_GET['dari']) || !empty($_GET['sampai']))
    $per = 'Periode ' . (preg_match('/^\d{4}-\d{2}-\d{2}$/', $_GET['dari'] ?? '') ? $fmt($_GET['dari']) : '...') . ' s.d. ' . (preg_match('/^\d{4}-\d{2}-\d{2}$/', $_GET['sampai'] ?? '') ? $fmt($_GET['sampai']) : '...');
  $body = '<row r="1" ht="26" customHeight="1">' . $str(1, 'A', 'BUKU AGENDA SURAT ' . ($kel ? 'KELUAR' : 'MASUK'), 1) . '</row>';
  $body .= '<row r="2">' . ($per !== '' ? $str(2, 'A', $per, 6) : '') . '</row>';
  $body .= '<row r="4" ht="21" customHeight="1">' . $str(4, 'A', 'No', 2) . $str(4, 'B', $kel ? 'Tanggal Kirim' : 'Tanggal Terima', 2) . $str(4, 'C', 'Surat', 2) . $blank(4, 'D', 2)
    . $str(4, 'E', $kel ? 'Kepada' : 'Pengirim', 2) . $str(4, 'F', 'Perihal', 2) . $str(4, 'G', 'Isi Ringkasan', 2) . $str(4, 'H', 'Kode Arsip', 2) . '</row>';
  $body .= '<row r="5" ht="21" customHeight="1">' . $blank(5, 'A', 2) . $blank(5, 'B', 2) . $str(5, 'C', 'Nomor', 2) . $str(5, 'D', 'Tanggal', 2)
    . $blank(5, 'E', 2) . $blank(5, 'F', 2) . $blank(5, 'G', 2) . $blank(5, 'H', 2) . '</row>';
  $rw = 5;
  $links = [];
  foreach ($rows as $i => $d) {
    $rw++;
    [$nm, $al] = $pihak($d['asal_tujuan']);
    $pt = $nm === '' ? '-' : $nm . ($al !== '' ? "\n" . $al : '');
    $ht = max(32, 15.5 * max($lines($pt, 34), $lines($d['judul'], 30), $lines($d['keterangan'] ?? '', 55), $lines($d['nomor'], 26)) + 4);
    $body .= '<row r="' . $rw . '" ht="' . $ht . '" customHeight="1">'
      . '<c r="A' . $rw . '" s="3"><v>' . ($i + 1) . '</v></c>'
      . $str($rw, 'B', $fmt($d['tgl_agenda']), 3) . $str($rw, 'C', $d['nomor'], 3) . $str($rw, 'D', $fmt($d['tgl_surat']), 3)
      . $str($rw, 'E', $pt, 3) . $str($rw, 'F', $d['judul'], 3) . $str($rw, 'G', $d['keterangan'] ?? '', 4)
      . $str($rw, 'H', $kode($d['asal_tujuan']), 5) . '</row>';
    $links[] = ['H' . $rw, (int) $d['id']];
  }
  $rw += 2;
  $body .= '<row r="' . $rw . '">' . $str($rw, 'A', 'Dicetak ' . date('d/m/Y H:i') . ' oleh ' . $u['nama'] . ' | Jumlah surat: ' . count($rows), 7) . '</row>';
  $colx = '';
  foreach ($wd as $i => $c)
    $colx .= '<col min="' . ($i + 1) . '" max="' . ($i + 1) . '" width="' . $c . '" customWidth="1"/>';
  $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off');
  $base = ($https ? 'https' : 'http') . '://' . ($_SERVER['HTTP_HOST'] ?? 'localhost') . rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/')), '/') . '/api.php?a=view&id=';
  $hl = '';
  $rel = $xml . '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">';
  foreach ($links as $i => [$ref, $id]) {
    $hl .= '<hyperlink ref="' . $ref . '" r:id="rId' . ($i + 1) . '"/>';
    $rel .= '<Relationship Id="rId' . ($i + 1) . '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="' . $x($base . $id) . '" TargetMode="External"/>';
  }
  $rel .= '</Relationships>';
  $merge = ['A1:H1', 'A2:H2', 'A4:A5', 'B4:B5', 'C4:D4', 'E4:E5', 'F4:F5', 'G4:G5', 'H4:H5'];
  $mx = '<mergeCells count="' . count($merge) . '">';
  foreach ($merge as $m)
    $mx .= '<mergeCell ref="' . $m . '"/>';
  $mx .= '</mergeCells>';
  $sheet = $xml . '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>'
    . '<sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="5" topLeftCell="A6" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>' . $colx . '</cols><sheetData>' . $body . '</sheetData>' . $mx
    . ($hl !== '' ? '<hyperlinks>' . $hl . '</hyperlinks>' : '') . '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>';
  $tmp = tempnam(sys_get_temp_dir(), 'agd');
  $z = new ZipArchive();
  if ($z->open($tmp, ZipArchive::OVERWRITE) !== true)
    fail('Gagal membuat file Excel.', 500);
  $z->addFromString('[Content_Types].xml', $xml . '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>');
  $z->addFromString('_rels/.rels', $xml . '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
  $z->addFromString('xl/workbook.xml', $xml . '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Agenda Surat ' . ($kel ? 'Keluar' : 'Masuk') . '" sheetId="1" r:id="rId1"/></sheets></workbook>');
  $z->addFromString('xl/_rels/workbook.xml.rels', $xml . '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
  if ($hl !== '')
    $z->addFromString('xl/worksheets/_rels/sheet1.xml.rels', $rel);
  $f = '<name val="Times New Roman"/>';
  $z->addFromString('xl/styles.xml', $xml . '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
    . '<fonts count="5"><font><sz val="11"/>' . $f . '</font><font><b/><sz val="12"/>' . $f . '</font><font><b/><sz val="11"/>' . $f . '</font><font><u/><sz val="11"/><color rgb="FF0563C1"/>' . $f . '</font><font><i/><sz val="10"/>' . $f . '</font></fonts>'
    . '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFC6E0B4"/><bgColor indexed="64"/></patternFill></fill></fills>'
    . '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color auto="1"/></left><right style="thin"><color auto="1"/></right><top style="thin"><color auto="1"/></top><bottom style="thin"><color auto="1"/></bottom><diagonal/></border></borders>'
    . '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
    . '<cellXfs count="8">'
    . '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
    . '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'
    . '<xf numFmtId="0" fontId="2" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>'
    . '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>'
    . '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>'
    . '<xf numFmtId="0" fontId="3" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'
    . '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="center"/></xf>'
    . '<xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1"/>'
    . '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>');
  $z->addFromString('xl/worksheets/sheet1.xml', $sheet);
  $z->close();
  header('Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  header('Content-Disposition: attachment; filename="buku-agenda-surat-' . ($kel ? 'keluar' : 'masuk') . '-' . date('Y-m-d') . '.xlsx"');
  header('Content-Length: ' . filesize($tmp));
  readfile($tmp);
  @unlink($tmp);
  exit;
}
if ($a === 'arsipxlsx') { // unduh daftar arsip / status retensi (Excel .xlsx); hanya arsip yang boleh dilihat peran yang login
  $u = need();
  [$vs, $vp] = visDok($u);
  $w = [$vs];
  $p = $vp;
  $jn = $_GET['jenis'] ?? '';
  if (in_array($jn, ['masuk', 'keluar'], true)) {
    $w[] = 'd.jenis_surat=?';
    $p[] = $jn;
  }
  if (!empty($_GET['kategori'])) {
    $w[] = 'd.kategori_id=?';
    $p[] = (int) $_GET['kategori'];
  }
  $qs = trim((string) ($_GET['q'] ?? ''));
  if ($qs !== '') {
    $w[] = '(d.nomor LIKE ? OR d.judul LIKE ? OR a.kode_klasifikasi LIKE ? OR a.lokasi LIKE ? OR a.keterangan LIKE ?)';
    for ($i = 0; $i < 5; $i++)
      $p[] = '%' . $qs . '%';
  }
  $stf = $_GET['status'] ?? '';
  $mode = ($_GET['mode'] ?? '') === 'retensi' ? 'retensi' : 'arsip';
  $peta = [];
  foreach (daftarRetensi() as $j)
    $peta[strtolower($j['kode'])] = $j;
  $fmt = fn($d) => $d ? (is_object($d) ? $d->format('d/m/Y') : date('d/m/Y', strtotime((string) $d))) : '-';
  $data = [];
  foreach (q('SELECT a.*, d.nomor, d.judul, d.jenis_surat, d.tgl_surat, k.nama AS kat, us.nama AS oleh FROM arsip a JOIN dokumen d ON d.id=a.dokumen_id JOIN kategori k ON k.id=d.kategori_id LEFT JOIN users us ON us.id=a.diarsipkan_oleh WHERE ' . implode(' AND ', $w) . ' ORDER BY a.id DESC', $p)->fetchAll() as $r) {
    $s = statusRetensiArsip($r, $peta);
    if (in_array($stf, ['aktif', 'inaktif', 'tempo', 'selesai', 'none'], true) && $s[0] !== $stf)
      continue;
    $data[] = [$r, $s];
  }
  if ($mode === 'retensi')
    usort($data, fn($x, $y) => ($x[1][3] ? $x[1][3]->getTimestamp() : PHP_INT_MAX) <=> ($y[1][3] ? $y[1][3]->getTimestamp() : PHP_INT_MAX));
  $rows = [];
  foreach ($data as $i => [$r, $s])
    $rows[] = [
      $i + 1,
      $r['nomor'],
      $r['judul'],
      $r['jenis_surat'] === 'keluar' ? 'Surat Keluar' : 'Surat Masuk',
      $r['kat'],
      $fmt($r['tgl_surat']),
      (string) ($r['kode_klasifikasi'] ?? '') !== '' ? $r['kode_klasifikasi'] : '-',
      $s[4] ? $s[4]['nama'] : '-',
      (string) ($r['lokasi'] ?? '') !== '' ? $r['lokasi'] : '-',
      $fmt($s[2]),
      $fmt($s[3]),
      $s[1],
      $s[5] !== '' ? $s[5] : '-',
      $fmt($r['created_at']),
      $r['oleh'] ?? '-',
      $r['keterangan'] ?? '',
    ];
  $judul = $mode === 'retensi' ? 'STATUS RETENSI ARSIP' : 'DAFTAR ARSIP' . ($jn === 'masuk' ? ' SURAT MASUK' : ($jn === 'keluar' ? ' SURAT KELUAR' : ''));
  kirimXlsx(
    $mode === 'retensi' ? 'Retensi Arsip' : 'Daftar Arsip',
    $judul,
    (defined('NAMA_INSTANSI') ? NAMA_INSTANSI . ' | ' : '') . 'Dibuat pada ' . date('d/m/Y H:i') . ' oleh ' . $u['nama'],
    ['No', 'Nomor Surat', 'Perihal / Judul', 'Jenis Surat', 'Kategori', 'Tanggal Surat', 'Kode Klasifikasi', 'Klasifikasi', 'Lokasi Simpan', 'Masa Aktif s.d.', 'Retensi Berakhir', 'Status', 'Tindak Lanjut', 'Tanggal Diarsipkan', 'Diarsipkan Oleh', 'Keterangan'],
    $rows,
    [5, 24, 40, 14, 20, 14, 16, 28, 22, 14, 14, 18, 26, 16, 20, 36],
    ($mode === 'retensi' ? 'status-retensi-arsip-' : 'daftar-arsip-') . date('Y-m-d') . '.xlsx',
    'Total: ' . count($rows) . ' arsip'
  );
}
if ($a === 'rekap') { // unduh rekap surat masuk (diterima) dan keluar (dibuat) sebagai Excel .xlsx — admin & manajer
  $u = need(['admin', 'manajer']);
  if (!class_exists('ZipArchive'))
    fail('Ekstensi PHP zip belum aktif. Aktifkan extension=zip di php.ini lalu restart Apache.', 500);
  $w = [];
  $p = [];
  $jn = $_GET['jenis'] ?? '';
  if (in_array($jn, ['masuk', 'keluar'], true)) {
    $w[] = 'd.jenis_surat=?';
    $p[] = $jn;
  }
  if (!empty($_GET['kategori'])) {
    $w[] = 'd.kategori_id=?';
    $p[] = (int) $_GET['kategori'];
  }
  $st = $_GET['status'] ?? '';
  if (in_array($st, ['draft', 'diajukan', 'disetujui', 'ditolak'], true)) {
    $w[] = 'd.status=?';
    $p[] = $st;
  }
  foreach (['dari' => '>=', 'sampai' => '<='] as $k => $op) {
    $v = $_GET[$k] ?? '';
    if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $v)) {
      $w[] = "d.tgl_surat $op ?";
      $p[] = $v;
    }
  }
  [$vs, $vp] = visDok($u);
  $w[] = $vs;
  $p = array_merge($p, $vp);
  $rows = q('SELECT d.nomor,d.judul,d.jenis_surat,k.nama AS kat,d.tgl_surat,d.created_at,d.kerahasiaan,d.status,us.nama AS pembuat,d.keterangan,d.no_agenda,d.asal_tujuan,d.lampiran,d.tgl_terima
             FROM dokumen d JOIN kategori k ON k.id=d.kategori_id LEFT JOIN users us ON us.id=d.dibuat_oleh'
    . ($w ? ' WHERE ' . implode(' AND ', $w) : '') . ' ORDER BY d.tgl_surat, d.id', $p)->fetchAll();
  $xml = '<' . '?xml version="1.0" encoding="UTF-8" standalone="yes"?' . '>';
  $x = fn($v) => htmlspecialchars((string) $v, ENT_XML1 | ENT_QUOTES, 'UTF-8');
  $cell = fn($rw, $c, $v, $s = 0) => '<c r="' . chr(65 + $c) . $rw . '" t="inlineStr"' . ($s ? ' s="' . $s . '"' : '') . '><is><t xml:space="preserve">' . $x($v) . '</t></is></c>';
  $fmt = fn($d) => $d ? date('d/m/Y', strtotime((string) $d)) : '-';
  $body = '<row r="1">' . $cell(1, 0, 'REKAP SURAT MASUK DAN KELUAR', 2) . '</row>';
  $body .= '<row r="2">' . $cell(2, 0, 'Dibuat pada ' . date('d/m/Y H:i') . ' oleh ' . $u['nama']) . '</row>';
  $head = ['No', 'No. Agenda', 'Nomor Surat', 'Perihal / Judul', 'Jenis Surat', 'Asal / Tujuan', 'Kategori', 'Tanggal Surat', 'Tanggal Terima', 'Lampiran', 'Tanggal Upload', 'Kerahasiaan', 'Status', 'Pembuat', 'Keterangan'];
  $body .= '<row r="4">';
  foreach ($head as $c => $h)
    $body .= $cell(4, $c, $h, 1);
  $body .= '</row>';
  $rw = 4;
  $nm = 0;
  $nk = 0;
  foreach ($rows as $i => $d) {
    $rw++;
    if ($d['jenis_surat'] === 'keluar')
      $nk++;
    else
      $nm++;
    $vals = [
      $i + 1,
      $d['no_agenda'] ?? '',
      $d['nomor'],
      $d['judul'],
      $d['jenis_surat'] === 'keluar' ? 'Surat Keluar' : 'Surat Masuk',
      $d['asal_tujuan'] ?? '',
      $d['kat'],
      $fmt($d['tgl_surat']),
      $d['jenis_surat'] === 'keluar' ? '-' : $fmt($d['tgl_terima'] ?? null),
      ($d['lampiran'] ?? '') !== '' ? $d['lampiran'] : '-',
      $fmt($d['created_at']),
      ucfirst($d['kerahasiaan'] ?? 'biasa'),
      ucfirst($d['status']),
      $d['pembuat'] ?? '(akun dihapus)',
      $d['keterangan'] ?? ''
    ];
    $body .= '<row r="' . $rw . '">';
    foreach ($vals as $c => $v)
      $body .= $cell($rw, $c, $v);
    $body .= '</row>';
  }
  $rw += 2;
  $body .= '<row r="' . $rw . '">' . $cell($rw, 0, "Total surat masuk (diterima): $nm   |   Total surat keluar (dibuat): $nk   |   Seluruhnya: " . count($rows), 2) . '</row>';
  $cols = '';
  foreach ([5, 14, 22, 40, 14, 28, 22, 14, 14, 16, 15, 13, 12, 20, 40] as $i => $wd)
    $cols .= '<col min="' . ($i + 1) . '" max="' . ($i + 1) . '" width="' . $wd . '" customWidth="1"/>';
  $sheet = $xml . '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>' . $cols . '</cols><sheetData>' . $body . '</sheetData></worksheet>';
  $tmp = tempnam(sys_get_temp_dir(), 'rkp');
  $z = new ZipArchive();
  if ($z->open($tmp, ZipArchive::OVERWRITE) !== true)
    fail('Gagal membuat file Excel.', 500);
  $z->addFromString('[Content_Types].xml', $xml . '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>');
  $z->addFromString('_rels/.rels', $xml . '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
  $z->addFromString('xl/workbook.xml', $xml . '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Rekap Surat" sheetId="1" r:id="rId1"/></sheets></workbook>');
  $z->addFromString('xl/_rels/workbook.xml.rels', $xml . '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
  $z->addFromString('xl/styles.xml', $xml . '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="14"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF8B2F9C"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>');
  $z->addFromString('xl/worksheets/sheet1.xml', $sheet);
  $z->close();
  header('Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  header('Content-Disposition: attachment; filename="rekap-surat-' . date('Y-m-d') . '.xlsx"');
  header('Content-Length: ' . filesize($tmp));
  readfile($tmp);
  @unlink($tmp);
  exit;
}
if ($_SERVER['REQUEST_METHOD'] !== 'GET' && $a !== 'login') { // CSRF: setiap permintaan tulis wajib membawa token sesi
  $tk = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
  if (empty($_SESSION['csrf']) || !hash_equals($_SESSION['csrf'], $tk))
    fail('Sesi tidak valid atau sudah berakhir. Muat ulang halaman lalu coba lagi.', 403);
}

if ($a === 'revisi') { // daftar riwayat revisi file sebuah dokumen
  try {
    $uu = need();
    [$vs, $vp] = visDok($uu);
    $rid = (int) ($_GET['id'] ?? 0);
    if (!q('SELECT d.id FROM dokumen d WHERE d.id=? AND ' . $vs, array_merge([$rid], $vp))->fetch())
      fail('Dokumen tidak ditemukan.', 404);
    $rows = q('SELECT r.id,r.nomor_revisi,r.created_at,us.nama AS oleh FROM revisi_dokumen r LEFT JOIN users us ON us.id=r.diganti_oleh WHERE r.dokumen_id=? ORDER BY r.id DESC', [$rid])->fetchAll();
    out(['ok' => true, 'revisi' => array_map(fn($r) => ['id' => (int) $r['id'], 'no' => (int) $r['nomor_revisi'], 'tgl' => strtotime((string) $r['created_at']) * 1000, 'oleh' => $r['oleh']], $rows)]);
  } catch (Throwable $e) {
    fail('Terjadi kesalahan server.', 500);
  }
}
if ($a === 'cari') { // pencarian nomor, judul, asal/tujuan, keterangan, dan isi teks PDF (hanya dokumen yang boleh dilihat pengguna)
  try {
    $uu = need();
    $k = trim(str_replace(['%', '_'], '', (string) ($_GET['q'] ?? '')));
    if (mb_strlen($k) < 3)
      out(['ok' => true, 'ids' => []]);
    [$vs, $vp] = visDok($uu);
    $like = '%' . $k . '%';
    $rows = q('SELECT d.id FROM dokumen d WHERE ' . $vs . ' AND (d.nomor LIKE ? OR d.judul LIKE ? OR d.asal_tujuan LIKE ? OR d.keterangan LIKE ? OR d.isi_teks LIKE ?) ORDER BY d.id DESC', array_merge($vp, [$like, $like, $like, $like, $like]))->fetchAll();
    out(['ok' => true, 'ids' => array_map(fn($r) => (int) $r['id'], array_slice($rows, 0, 500))]);
  } catch (Throwable $e) {
    fail('Terjadi kesalahan server.', 500);
  }
}
if ($a === 'cetakdisp') { // lembar disposisi siap cetak (A4); id = salah satu baris disposisi dalam kelompok yang dimaksud
  try {
    $uu = need();
    $pid = (int) ($_GET['id'] ?? 0);
    $p0 = q('SELECT * FROM disposisi WHERE id=?', [$pid])->fetch();
    $dk = null;
    if ($p0) {
      [$vs, $vp] = visDok($uu);
      $dk = q('SELECT d.* FROM dokumen d WHERE d.id=? AND ' . $vs, array_merge([(int) $p0['dokumen_id']], $vp))->fetch();
    }
    if (!$p0 || !$dk) {
      http_response_code(404);
      exit('Disposisi tidak ditemukan');
    }
    $g = (int) ($p0['grup'] ?: $p0['id']);
    $rows = q('SELECT p.*, b.nama AS ke, a.nama AS dari FROM disposisi p LEFT JOIN users b ON b.id=p.ke_id LEFT JOIN users a ON a.id=p.dari_id WHERE p.dokumen_id=? AND (p.grup=? OR p.id=?) ORDER BY p.id', [(int) $p0['dokumen_id'], $g, $g])->fetchAll();
    if (in_array($uu['role'], ['admin', 'karyawan'], true) && !in_array((int) $uu['id'], array_map(fn($r) => (int) $r['ke_id'], $rows), true)) {
      http_response_code(403);
      exit('Akses ditolak');
    }
    $h = fn($v) => htmlspecialchars((string) $v, ENT_QUOTES, 'UTF-8');
    $tg = fn($v) => empty($v) ? '-' : date('d/m/Y', strtotime((string) $v));
    $kat = q('SELECT nama FROM kategori WHERE id=?', [(int) $dk['kategori_id']])->fetchColumn();
    $r0 = $rows[0];
    $ins = json_decode((string) ($r0['instruksi'] ?? ''), true) ?: [];
    $jn = ($dk['jenis_surat'] ?? 'masuk') === 'keluar' ? 'Surat Keluar' : 'Surat Masuk';
    $asalLbl = ($dk['jenis_surat'] ?? 'masuk') === 'keluar' ? 'Tujuan Surat' : 'Asal Surat';
    $b = '<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Lembar Disposisi - ' . $h($dk['nomor']) . '</title><style>
      @page{size:A4;margin:14mm}*{box-sizing:border-box}body{font:13px/1.45 "Times New Roman",serif;color:#000;margin:0;padding:18px}
      .kop{text-align:center;border-bottom:3px double #000;padding-bottom:8px;margin-bottom:10px}.kop b{font-size:18px;display:block}.kop small{font-size:12px}
      h2{text-align:center;margin:8px 0 12px;font-size:16px;letter-spacing:2px;text-decoration:underline}
      table{width:100%;border-collapse:collapse;margin-bottom:10px}td,th{border:1px solid #000;padding:5px 7px;vertical-align:top;text-align:left}
      th{background:#eee;width:30%}.ck{columns:2;border:1px solid #000;padding:6px 10px;margin-bottom:10px}.ck div{margin:2px 0}
      .ttd{display:flex;justify-content:flex-end;margin-top:14px}.ttd>div{width:230px;text-align:center}.ttd .sp{height:64px}
      .ft{margin-top:14px;font-size:11px;color:#444}.bar{margin-bottom:12px;text-align:right}.bar button{padding:7px 16px;font-size:14px;cursor:pointer}
      @media print{.bar{display:none}body{padding:0}}</style></head><body>
      <div class="bar"><button onclick="window.print()">Cetak / Simpan PDF</button></div>
      <div class="kop"><b>' . $h(NAMA_INSTANSI) . '</b><small>' . $h(ALAMAT_INSTANSI) . '</small><small>' . $h(trim((TELP_INSTANSI !== '' ? 'Telp. ' . TELP_INSTANSI : '') . (EMAIL_INSTANSI !== '' ? (TELP_INSTANSI !== '' ? ', ' : '') . 'Email: ' . EMAIL_INSTANSI : ''))) . '</small></div>
      <h2>LEMBAR DISPOSISI</h2>
      <table><tr><th>No. Agenda</th><td>' . $h($dk['no_agenda'] ?? '-') . '</td></tr>
      <tr><th>Nomor Surat</th><td>' . $h($dk['nomor']) . '</td></tr>
      <tr><th>Jenis / Kategori</th><td>' . $h($jn) . ' / ' . $h($kat) . '</td></tr>
      <tr><th>Tanggal Surat</th><td>' . $tg($dk['tgl_surat']) . (($dk['jenis_surat'] ?? 'masuk') === 'masuk' ? ' &nbsp;|&nbsp; Diterima: ' . $tg($dk['tgl_terima'] ?? null) : '') . '</td></tr>
      <tr><th>' . $asalLbl . '</th><td>' . $h($dk['asal_tujuan'] ?? '-') . '</td></tr>
      <tr><th>Perihal</th><td>' . $h($dk['judul']) . '</td></tr>
      <tr><th>Lampiran</th><td>' . $h(($dk['lampiran'] ?? '') !== '' ? $dk['lampiran'] : '-') . '</td></tr>
      <tr><th>Kerahasiaan / Sifat</th><td>' . $h(ucfirst((string) ($dk['kerahasiaan'] ?? 'biasa'))) . ' / ' . $h(SIFAT_DISP[$r0['sifat'] ?? 'biasa'] ?? 'Biasa') . '</td></tr>
      <tr><th>Batas Waktu</th><td>' . $tg($r0['batas_waktu'] ?? null) . '</td></tr></table>
      <b>Instruksi:</b><div class="ck">';
    foreach (INSTRUKSI_DISP as $i)
      $b .= '<div>' . (in_array($i, $ins, true) ? '&#9745;' : '&#9744;') . ' ' . $h($i) . '</div>';
    $b .= '</div><b>Diteruskan kepada:</b><table><tr><th style="width:28%">Nama</th><th style="width:16%">Status</th><th>Tanggapan / Laporan tindak lanjut</th></tr>';
    $stl = ['baru' => 'Baru', 'dibaca' => 'Dibaca', 'diproses' => 'Diproses', 'selesai' => 'Selesai', 'batal' => 'Dibatalkan'];
    foreach ($rows as $r)
      $b .= '<tr><td>' . $h($r['ke'] ?? '(akun dihapus)') . '</td><td>' . $h($stl[$r['status']] ?? $r['status']) . '</td><td>' . $h($r['tanggapan'] ?? '') . '</td></tr>';
    $b .= '</table><b>Catatan / arahan:</b><table><tr><td style="height:46px">' . $h($r0['catatan'] ?? '') . '</td></tr></table>
      <div class="ttd"><div>' . $tg($r0['created_at']) . '<br>Pemberi disposisi,<div class="sp"></div><b><u>' . $h($r0['dari'] ?? '(akun dihapus)') . '</u></b></div></div>
      <div class="ft">Dicetak oleh ' . $h($uu['nama']) . ' pada ' . date('d/m/Y H:i') . ' &middot; Dokumen dihasilkan oleh sistem E-Surat.</div></body></html>';
    logAkt('Cetak disposisi', 'No. ' . $dk['nomor'], $uu);
    header('Content-Type: text/html; charset=utf-8');
    echo $b;
    exit;
  } catch (Throwable $e) {
    http_response_code(500);
    exit('Terjadi kesalahan server.');
  }
}
$in = json_decode(file_get_contents('php://input'), true) ?: [];
$s = fn($k) => trim((string) ($in[$k] ?? ''));
// hak mengelola tempat sampah: super admin semua; karyawan hanya dokumen buatannya; admin semua kecuali draft/rahasia milik orang lain
function bolehKelolaSampah($u, $d)
{
  if ($u['role'] === 'superadmin')
    return true;
  $milik = (int) ($d['dibuat_oleh'] ?? 0) === (int) $u['id'];
  if ($u['role'] === 'karyawan')
    return $milik;
  return $u['role'] === 'admin' && ($milik || (($d['status'] ?? '') !== 'draft' && ($d['kerahasiaan'] ?? '') !== 'rahasia'));
}
// ubah baris tabel dokumen menjadi bentuk yang dipakai aplikasi (dipakai 'data' dan 'daftar')
function petaDokumen(array $rows): array
{
      $ln = []; // jumlah lampiran tambahan per dokumen, dan kode verifikasi tanda tangan yang masih berlaku
      foreach (q('SELECT dokumen_id, COUNT(*) AS n FROM lampiran_surat GROUP BY dokumen_id')->fetchAll() as $rr)
        $ln[(int) $rr['dokumen_id']] = (int) $rr['n'];
      $vk = [];
      foreach (q('SELECT dokumen_id,kode FROM verifikasi_surat WHERE hash_file IS NOT NULL AND dicabut_pada IS NULL ORDER BY id')->fetchAll() as $rr)
        $vk[(int) $rr['dokumen_id']] = $rr['kode'];
      $rv = [];
      foreach (q('SELECT dokumen_id, COUNT(*) AS n FROM revisi_dokumen GROUP BY dokumen_id')->fetchAll() as $rr)
        $rv[(int) $rr['dokumen_id']] = (int) $rr['n'];
  return array_map(
        fn($d) => [
          'id' => (int) $d['id'],
          'nomor' => $d['nomor'],
          'judul' => $d['judul'],
          'kategori_id' => (int) $d['kategori_id'],
          'balasan_untuk' => (int) ($d['balasan_untuk'] ?? 0),
          'keterangan' => $d['keterangan'],
          'status' => $d['status'],
          'catatan' => $d['catatan'],
          'jenis' => $d['jenis_surat'] ?? 'masuk',
          'kerahasiaan' => $d['kerahasiaan'] ?? 'biasa',
          'tgl_surat' => empty($d['tgl_surat']) ? null : substr((string) $d['tgl_surat'], 0, 10),
          'asal_tujuan' => $d['asal_tujuan'] ?? '',
          'lampiran' => $d['lampiran'] ?? '',
          'tgl_terima' => empty($d['tgl_terima']) ? null : substr((string) $d['tgl_terima'], 0, 10),
          'no_agenda' => $d['no_agenda'] ?? '',
          'status_kirim' => $d['status_kirim'] ?? 'belum',
          'tgl_kirim' => empty($d['tgl_kirim']) ? null : substr((string) $d['tgl_kirim'], 0, 10),
          'ket_kirim' => $d['ket_kirim'] ?? '',
          'rev' => $rv[(int) $d['id']] ?? 0,
          'lamp_n' => $ln[(int) $d['id']] ?? 0,
          'verif' => $vk[(int) $d['id']] ?? '',
          'dibaca' => (int) ($d['dibaca'] ?? 1) === 1,
          'dibuat' => $d['dibuat_oleh'] === null ? null : (int) $d['dibuat_oleh'],
          'tgl' => strtotime($d['created_at']) * 1000
        ],
        $rows
      );
}
try {
  switch ($a) {

    case 'daftar': // daftar dokumen per halaman, disaring dan diurutkan di server (visibilitas sama dengan 'data')
      $u = need();
      [$vs, $vp] = visDok($u);
      $w = [$vs];
      $pa = $vp;
      $jn = (string) ($_GET['jn'] ?? '');
      if (in_array($jn, ['masuk', 'keluar'], true)) {
        $w[] = 'd.jenis_surat=?';
        $pa[] = $jn;
      }
      $st = (string) ($_GET['st'] ?? '');
      if (in_array($st, ['draft', 'diajukan', 'disetujui', 'ditolak'], true)) {
        $w[] = 'd.status=?';
        $pa[] = $st;
      }
      if ((int) ($_GET['kt'] ?? 0) > 0) {
        $w[] = 'd.kategori_id=?';
        $pa[] = (int) $_GET['kt'];
      }
      foreach (['dari' => 'd.tgl_surat>=?', 'sampai' => 'd.tgl_surat<=?'] as $k => $sq)
        if (preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) ($_GET[$k] ?? ''))) {
          $w[] = $sq;
          $pa[] = $_GET[$k];
        }
      $k = trim(str_replace(['%', '_'], '', (string) ($_GET['q'] ?? '')));
      if ($k !== '') {
        $lk = '%' . $k . '%';
        $cq = 'd.nomor LIKE ? OR d.judul LIKE ? OR d.asal_tujuan LIKE ? OR d.keterangan LIKE ? OR d.no_agenda LIKE ?';
        $pq = [$lk, $lk, $lk, $lk, $lk];
        if (mb_strlen($k) >= 3) { // juga cari isi teks PDF
          $cq .= ' OR d.isi_teks LIKE ?';
          $pq[] = $lk;
        }
        $w[] = '(' . $cq . ')';
        $pa = array_merge($pa, $pq);
      }
      $kol = ['nomor' => 'd.nomor', 'judul' => 'd.judul', 'tgl_surat' => 'd.tgl_surat', 'tgl' => 'd.created_at', 'status' => 'd.status', 'id' => 'd.id'];
      $ob = $kol[(string) ($_GET['sort'] ?? '')] ?? 'd.id';
      $dir = (($_GET['dir'] ?? '') === 'asc') ? 'ASC' : 'DESC';
      $per = min(100, max(5, (int) ($_GET['per'] ?? 10)));
      $tot = (int) q('SELECT COUNT(*) FROM dokumen d WHERE ' . implode(' AND ', $w), $pa)->fetchColumn();
      $hal = max(1, min((int) ($_GET['page'] ?? 1), max(1, (int) ceil($tot / $per))));
      $rows = q('SELECT d.balasan_untuk,d.id,d.nomor,d.judul,d.kategori_id,d.keterangan,d.status,d.catatan,d.jenis_surat,d.kerahasiaan,d.tgl_surat,d.dibaca,d.dibuat_oleh,d.created_at,d.asal_tujuan,d.lampiran,d.tgl_terima,d.no_agenda,d.status_kirim,d.tgl_kirim,d.ket_kirim FROM dokumen d WHERE ' . implode(' AND ', $w) . ' ORDER BY ' . $ob . ' ' . $dir . ', d.id DESC LIMIT ' . $per . ' OFFSET ' . (($hal - 1) * $per), $pa)->fetchAll();
      out(['ok' => true, 'total' => $tot, 'page' => $hal, 'per' => $per, 'dokumen' => petaDokumen($rows)]);
      break;

    case 'login':
      if (!(int) q('SELECT COUNT(*) FROM users')->fetchColumn()) // akun awal: superadmin / admin123 (wajib diganti saat login pertama)
        q('INSERT INTO users(nama,username,password_hash,role,aktif,wajib_ganti) VALUES(?,?,?,?,1,1)', ['Super Admin', 'superadmin', password_hash('admin123', PASSWORD_DEFAULT), 'superadmin']);
      // pembatasan percobaan login: per IP, per akun+IP, dan per akun dari semua IP
      // (akun tidak bisa dikunci terus-menerus oleh orang dari jaringan lain)
      $ip = ipKlien();
      $un = mb_substr($s('username'), 0, 50);
      $nowS = date('Y-m-d H:i:s');
      q('DELETE FROM login_percobaan WHERE waktu<?', [date('Y-m-d H:i:s', time() - 900)]);
      $hitung = fn($sql, $p) => (int) q($sql, $p)->fetchColumn();
      if ($hitung('SELECT COUNT(*) FROM login_percobaan WHERE ip=? AND waktu>=?', [$ip, date('Y-m-d H:i:s', time() - 300)]) >= 15)
        fail('Terlalu banyak percobaan login dari jaringan Anda. Coba lagi beberapa menit lagi.', 429);
      if (
        $hitung('SELECT COUNT(*) FROM login_percobaan WHERE ip=? AND username=? AND waktu>=?', [$ip, $un, date('Y-m-d H:i:s', time() - 300)]) >= 5
        || $hitung('SELECT COUNT(*) FROM login_percobaan WHERE username=? AND waktu>=?', [$un, date('Y-m-d H:i:s', time() - 900)]) >= 20
      )
        fail('Terlalu banyak percobaan gagal untuk akun ini. Coba lagi sekitar 5 menit lagi.', 429);
      $u = q('SELECT * FROM users WHERE username=? AND aktif=1', [$un])->fetch();
      if (!$u || !password_verify((string) ($in['password'] ?? ''), $u['password_hash'])) {
        q('INSERT INTO login_percobaan(ip,waktu,username) VALUES(?,?,?)', [$ip, $nowS, $un]);
        logAktNama('Login gagal', 'Username "' . mb_substr($s('username'), 0, 50) . '" dari IP ' . $ip, $u ? $u['nama'] : '-');
        fail('Username/password salah atau akun nonaktif.');
      }
      if (!empty($u['totp_aktif'])) { // verifikasi 2 langkah (aplikasi autentikator)
        $kd = preg_replace('/\D/', '', (string) ($in['kode'] ?? ''));
        if ($kd === '')
          out(['ok' => false, 'perlu_2fa' => true, 'error' => 'Masukkan kode 6 digit dari aplikasi autentikator Anda.']);
        if (!totpCek((string) $u['totp_rahasia'], $kd)) {
          q('INSERT INTO login_percobaan(ip,waktu,username) VALUES(?,?,?)', [$ip, $nowS, $un]);
          logAktNama('Login gagal', 'Kode 2FA salah, username "' . mb_substr($s('username'), 0, 50) . '" dari IP ' . $ip, $u['nama']);
          fail('Kode verifikasi salah atau kedaluwarsa.');
        }
      }
      q('DELETE FROM login_percobaan WHERE ip=? AND username=?', [$ip, $un]);
      $pl = (string) ($in['password'] ?? ''); // password lemah / bawaan -> wajib diganti
      if (strlen($pl) < 8 || !preg_match('/[A-Za-z]/', $pl) || !preg_match('/\d/', $pl) || in_array(strtolower($pl), ['admin123', 'password123', '12345678'], true))
        q('UPDATE users SET wajib_ganti=1 WHERE id=?', [$u['id']]);
      session_regenerate_id(true);
      $_SESSION['uid'] = (int) $u['id'];
      $_SESSION['sv'] = (int) ($u['sesi_versi'] ?? 0);
      $_SESSION['csrf'] = bin2hex(random_bytes(16));
      $_SESSION['last'] = time();
      logAkt('Login', '', $u);
      out(['ok' => true]);

    case 'logout':
      logAkt('Logout', '');
      session_destroy();
      out(['ok' => true]);

    case 'data':
      $u = need();
      $me = (int) $u['id'];
      if (empty($_SESSION['csrf']))
        $_SESSION['csrf'] = bin2hex(random_bytes(16));
      $us = array_map(function ($x) use ($u, $me) {
        $x['id'] = (int) $x['id'];
        $x['aktif'] = (int) $x['aktif'] === 1;
        $x['totp_aktif'] = (int) ($x['totp_aktif'] ?? 0) === 1;
        $x['foto'] = (string) ($x['foto'] ?? '');
        return ($u['role'] !== 'superadmin' && $x['id'] !== $me) ? ['id' => $x['id'], 'nama' => $x['nama'], 'role' => $x['role'], 'aktif' => $x['aktif'], 'foto' => $x['foto']] : $x; // peran dibutuhkan untuk memilih penerima disposisi lanjutan
      }, q('SELECT id,nama,username,role,aktif,email,no_wa,totp_aktif,foto FROM users ORDER BY id')->fetchAll());
      $ks = array_map(fn($k) => ['id' => (int) $k['id'], 'nama' => $k['nama'], 'kode' => (string) ($k['kode'] ?? ''), 'kode_oto' => kodeKategori($k['nama'])], q('SELECT id,nama,kode FROM kategori ORDER BY id')->fetchAll());
      $ds = petaDokumen(docsVisible($u));
      [$avs, $avp] = visDok($u); // arsip mengikuti aturan visibilitas dokumen (draft & rahasia tetap terlindungi)
      $ars = array_map(fn($r) => [
        'id' => (int) $r['id'],
        'dokumen_id' => (int) $r['dokumen_id'],
        'lokasi' => $r['lokasi'],
        'retensi' => $r['retensi'] === null ? null : (int) $r['retensi'],
        'keterangan' => $r['keterangan'],
        'kode_klasifikasi' => (string) ($r['kode_klasifikasi'] ?? ''),
        'dimusnahkan' => empty($r['dimusnahkan_pada']) ? null : substr((string) $r['dimusnahkan_pada'], 0, 10),
        'ba' => (string) ($r['ba_pemusnahan'] ?? ''),
        'oleh' => $r['oleh'],
        'tgl' => strtotime($r['created_at']) * 1000
      ], q('SELECT a.*, us.nama AS oleh FROM arsip a JOIN dokumen d ON d.id=a.dokumen_id LEFT JOIN users us ON us.id=a.diarsipkan_oleh WHERE ' . $avs . ' ORDER BY a.id DESC', $avp)->fetchAll());
      $dq = 'SELECT p.*, dk.nomor AS nomor, dk.judul AS judul, dk.jenis_surat AS jenis, dk.kerahasiaan AS ker, dk.status AS status_dok, a.nama AS dari, b.nama AS ke FROM disposisi p JOIN dokumen dk ON dk.id=p.dokumen_id LEFT JOIN users a ON a.id=p.dari_id LEFT JOIN users b ON b.id=p.ke_id';
      $dr = "dk.dihapus_pada IS NULL AND (dk.status<>'draft' OR dk.dibuat_oleh=?)"; // disposisi atas draft milik orang lain tidak ditampilkan (kecuali super admin)
      $rowsD = $u['role'] === 'superadmin' ? q($dq . ' WHERE dk.dihapus_pada IS NULL ORDER BY p.id DESC')->fetchAll() : ($u['role'] === 'manajer' ? q($dq . ' WHERE ' . $dr . ' ORDER BY p.id DESC', [$me])->fetchAll() : q($dq . ' WHERE (p.ke_id=? OR p.dari_id=?) AND ' . $dr . ' ORDER BY p.id DESC', [$me, $me, $me])->fetchAll());
      $ms = fn($v) => empty($v) ? null : strtotime((string) $v) * 1000;
      $lampD = [];
      if ($rowsD) {
        $idsD = implode(',', array_map(fn($r) => (int) $r['id'], $rowsD));
        foreach (q('SELECT id,disposisi_id,nama_asli FROM lampiran_disposisi WHERE disposisi_id IN (' . $idsD . ') ORDER BY id')->fetchAll() as $lr)
          $lampD[(int) $lr['disposisi_id']][] = ['id' => (int) $lr['id'], 'nama' => $lr['nama_asli']];
      }
      $dsp = [];
      foreach ($rowsD as $rw)
        $dsp[] = [
          'id' => (int) $rw['id'],
          'induk_id' => empty($rw['induk_id']) ? null : (int) $rw['induk_id'],
          'lampiran' => $lampD[(int) $rw['id']] ?? [],
          'grup' => (int) ($rw['grup'] ?: $rw['id']), // disposisi lama (tanpa grup) berdiri sendiri
          'dokumen_id' => (int) $rw['dokumen_id'],
          'nomor' => $rw['nomor'],
          'judul' => $rw['judul'],
          'jenis' => $rw['jenis'] ?? 'masuk',
          'ker' => $rw['ker'] ?? 'biasa',
          'dari_id' => $rw['dari_id'] === null ? null : (int) $rw['dari_id'],
          'dari' => $rw['dari'],
          'ke_id' => (int) $rw['ke_id'],
          'ke' => $rw['ke'],
          'instruksi' => json_decode((string) ($rw['instruksi'] ?? ''), true) ?: [],
          'sifat' => $rw['sifat'] ?? 'biasa',
          'batas' => empty($rw['batas_waktu']) ? null : substr((string) $rw['batas_waktu'], 0, 10),
          'catatan' => $rw['catatan'],
          'tanggapan' => $rw['tanggapan'] ?? null,
          'status' => $rw['status'],
          'tgl' => strtotime($rw['created_at']) * 1000,
          'dibaca_pada' => $ms($rw['dibaca_pada'] ?? null),
          'selesai_pada' => $ms($rw['selesai_pada'] ?? null)
        ];
      $bi = $u['role'] === 'superadmin' ? (int) q("SELECT COUNT(*) FROM dokumen WHERE isi_teks IS NULL AND dihapus_pada IS NULL")->fetchColumn() : 0;
      out(['ok' => true, 'csrf' => $_SESSION['csrf'], 'belum_indeks' => $bi, 'me' => ['id' => $me, 'nama' => $u['nama'], 'role' => $u['role'], 'wajib_ganti' => !empty($u['wajib_ganti']), 'totp' => !empty($u['totp_aktif'])], 'db' => ['users' => $us, 'kategori' => $ks, 'dokumen' => $ds, 'disposisi' => $dsp, 'arsip' => $ars, 'retensi' => daftarRetensi()], 'instansi' => ['nama' => NAMA_INSTANSI, 'alamat' => ALAMAT_INSTANSI, 'telp' => defined('TELP_INSTANSI') ? TELP_INSTANSI : '', 'email' => defined('EMAIL_INSTANSI') ? EMAIL_INSTANSI : ''], 'opsi_disp' => ['instruksi' => INSTRUKSI_DISP, 'sifat' => SIFAT_DISP], 'fitur' => ['smtp' => SMTP_HOST !== '', 'wa' => WA_URL !== '', 'ocr' => (bool) OCR_AKTIF, 'notif' => notifAktif()]]);

    case 'simpan': // admin: tambah / edit dokumen + upload PDF
      $u = need(['admin', 'karyawan']); // admin: semua dokumen; karyawan: hanya dokumen miliknya
      if (!$_POST && (int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 0)
        fail('Ukuran upload melebihi batas server (cek post_max_size di php.ini).');
      $id = (int) ($_POST['id'] ?? 0);
      $d = null;
      if ($id) {
        $d = q('SELECT * FROM dokumen WHERE id=? AND dihapus_pada IS NULL', [$id])->fetch();
        if (!$d || $d['status'] === 'disetujui')
          fail('Dokumen tidak dapat diedit.');
        if ($d['status'] === 'draft' && (int) $d['dibuat_oleh'] !== (int) $u['id'])
          fail('Dokumen draft hanya dapat dilihat dan diubah oleh pembuatnya.', 403);
        if ($u['role'] === 'karyawan' && (int) $d['dibuat_oleh'] !== (int) $u['id'])
          fail('Karyawan hanya dapat mengedit dokumen miliknya sendiri.', 403);
        if (($d['kerahasiaan'] ?? '') === 'rahasia' && (int) $d['dibuat_oleh'] !== (int) $u['id'])
          fail('Dokumen rahasia hanya dapat diubah oleh pembuatnya.', 403);
      }
      $nomor = trim($_POST['nomor'] ?? '');
      $judul = trim($_POST['judul'] ?? '');
      $kid = (int) ($_POST['kategori'] ?? 0);
      if ($nomor === '')
        fail('Nomor dokumen wajib diisi lengkap sesuai nomor surat.');
      if (!$judul || !$kid)
        fail('Judul dan kategori wajib diisi.');
      $tg = $_POST['tgl_surat'] ?? '';
      if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $tg) || !checkdate((int) substr($tg, 5, 2), (int) substr($tg, 8, 2), (int) substr($tg, 0, 4)))
        fail('Tanggal surat tidak valid.');
      // Nomor wajib lengkap; dokumen lama yang nomornya tidak diubah tetap boleh disimpan
      if (!($d && trim((string) $d['nomor']) === $nomor && ($d['jenis_surat'] ?? '') === (($_POST['jenis'] ?? '') === 'keluar' ? 'keluar' : 'masuk')) && ($err = cekNomorLengkap($nomor, $tg, ($_POST['jenis'] ?? '') === 'keluar' ? 'keluar' : 'masuk')))
        fail($err);
      // Karyawan tidak boleh memilih kerahasiaan "Rahasia" (kecuali dokumen itu memang sudah rahasia)
      if ($u['role'] === 'karyawan' && ($_POST['kerahasiaan'] ?? '') === 'rahasia' && !($d && ($d['kerahasiaan'] ?? '') === 'rahasia'))
        fail('Karyawan tidak dapat memilih kerahasiaan Rahasia. Pilih Biasa atau Penting.', 403);
      // Aturan nomor SURAT KELUAR: nomor yang sudah dipakai tidak bisa dipakai lagi pada bulan & tahun yang sama.
      // Setelah berganti bulan/tahun nomor boleh dipakai kembali. Surat masuk tidak dibatasi.
      if (($_POST['jenis'] ?? '') === 'keluar') {
        $awal = substr($tg, 0, 7) . '-01';
        $akhir = date('Y-m-d', strtotime($awal . ' +1 month'));
        $pakai = (int) q("SELECT COUNT(*) FROM dokumen WHERE jenis_surat='keluar' AND LOWER(nomor)=LOWER(?) AND tgl_surat>=? AND tgl_surat<? AND id<>?", [$nomor, $awal, $akhir, $id])->fetchColumn();
        if ($pakai > 0)
          fail('Nomor surat keluar "' . $nomor . '" sudah digunakan pada bulan ' . date('m/Y', strtotime($awal)) . '. Gunakan nomor lain atau ubah tanggal surat ke bulan/tahun berikutnya.');
      }
      $asal = mb_substr(trim((string) ($_POST['asal_tujuan'] ?? '')), 0, 150);
      $lamp = mb_substr(trim((string) ($_POST['lampiran'] ?? '')), 0, 100);
      $jn0 = ($_POST['jenis'] ?? '') === 'keluar' ? 'keluar' : 'masuk';
      if ($asal === '' && !$d)
        fail(($jn0 === 'keluar' ? 'Tujuan surat' : 'Asal surat (pengirim)') . ' wajib diisi.');
      $tt = null;
      if ($jn0 === 'masuk') {
        $tt = trim((string) ($_POST['tgl_terima'] ?? ''));
        $ttEks = $tt !== '';
        if (!$ttEks)
          $tt = ($d && !empty($d['tgl_terima'])) ? substr((string) $d['tgl_terima'], 0, 10) : date('Y-m-d');
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $tt) || !checkdate((int) substr($tt, 5, 2), (int) substr($tt, 8, 2), (int) substr($tt, 0, 4)))
          fail('Tanggal terima tidak valid.');
        if ($ttEks && $tt < $tg)
          fail('Tanggal terima tidak boleh lebih awal dari tanggal surat.');
      }
      $f = $_FILES['file'] ?? null;
      $file = $d['nama_file'] ?? null;
      $new = null;
      if ($f && $f['error'] !== UPLOAD_ERR_NO_FILE) {
        if ($f['error'] !== UPLOAD_ERR_OK)
          fail('Upload gagal (cek upload_max_filesize di php.ini).');
        if ($f['size'] > MAX_MB * 1048576)
          fail('Ukuran maksimal ' . MAX_MB . ' MB.');
        if (
          strtolower(pathinfo($f['name'], PATHINFO_EXTENSION)) !== 'pdf' || (new finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']) !== 'application/pdf'
          || file_get_contents($f['tmp_name'], false, null, 0, 5) !== '%PDF-'
        )
          fail('Hanya file PDF yang diizinkan.');
        $new = bin2hex(random_bytes(16)) . '.pdf';
      } elseif (!$d)
        fail('File PDF wajib diunggah.');
      $teks = null;
      $nrev = 0;
      if ($new) {
        if (!move_uploaded_file($f['tmp_name'], UPLOAD_DIR . $new))
          fail('Gagal menyimpan file ke folder uploads. Periksa izin folder.', 500);
        if ($d) { // file lama disimpan sebagai riwayat revisi (tidak dihapus)
          $nrev = (int) q('SELECT COALESCE(MAX(nomor_revisi),0) FROM revisi_dokumen WHERE dokumen_id=?', [$id])->fetchColumn() + 1;
          q('INSERT INTO revisi_dokumen(dokumen_id,nomor_revisi,nama_file,diganti_oleh,created_at) VALUES(?,?,?,?,?)', [$id, $nrev, $d['nama_file'], $u['id'], date('Y-m-d H:i:s')]);
        }
        $file = $new;
        $teks = indeksPdf($new);
        // PDF yang tidak terbaca server (tanpa pdftotext / berfont CID): pakai teks hasil pembacaan pdf.js di browser
        if (strlen(preg_replace('/[^A-Za-z0-9]/', '', (string) $teks)) < 20 && !empty($_POST['teks_pdf'])) {
          $tb = (string) @iconv('UTF-8', 'UTF-8//IGNORE', (string) $_POST['teks_pdf']);
          $tb = trim((string) preg_replace('/\s+/u', ' ', $tb));
          if (strlen(preg_replace('/[^A-Za-z0-9]/', '', $tb)) >= 20)
            $teks = mb_substr($tb, 0, 60000);
        }
      }
      $st = ($_POST['status'] ?? '') === 'diajukan' ? 'diajukan' : 'draft';
      $ket = $_POST['keterangan'] ?? '';
      // Data surat dari menu Buat Surat disimpan agar PDF bertanda tangan (QR) bisa dibuat saat disetujui
      $dsurat = null;
      if (($_POST['jenis'] ?? '') === 'keluar' && !empty($_POST['data_surat']) && strlen($_POST['data_surat']) <= 200000 && is_array(json_decode($_POST['data_surat'], true)))
        $dsurat = $_POST['data_surat'];
      $jn = ($_POST['jenis'] ?? '') === 'keluar' ? 'keluar' : 'masuk';
      $kr = in_array($_POST['kerahasiaan'] ?? '', ['biasa', 'rahasia', 'penting'], true) ? $_POST['kerahasiaan'] : 'biasa';
      // Kunci tulis: dari sini sampai COMMIT hanya satu penyimpanan pada satu waktu, sehingga nomor agenda
      // dan pengecekan nomor surat keluar tidak bisa kembar walau dua orang menyimpan bersamaan.
      $pdo->beginTransaction();
      kunciBaris('simpan');
      if ($jn === 'keluar') {
        $awal2 = substr($tg, 0, 7) . '-01';
        $akhir2 = date('Y-m-d', strtotime($awal2 . ' +1 month'));
        if ((int) q("SELECT COUNT(*) FROM dokumen WHERE jenis_surat='keluar' AND LOWER(nomor)=LOWER(?) AND tgl_surat>=? AND tgl_surat<? AND id<>?", [$nomor, $awal2, $akhir2, $id])->fetchColumn() > 0)
          fail('Nomor surat keluar "' . $nomor . '" baru saja dipakai surat lain pada bulan yang sama. Buat nomor otomatis lagi.');
      }
      if ($d) {
        $set = 'nomor=?,judul=?,kategori_id=?,keterangan=?,nama_file=?,status=?,jenis_surat=?,tgl_surat=?,kerahasiaan=?,asal_tujuan=?,lampiran=?,tgl_terima=?,catatan=NULL,dibaca=1';
        $par = [$nomor, $judul, $kid, $ket, $file, $st, $jn, $tg, $kr, $asal, $lamp, $tt];
        if ($teks !== null) {
          $set .= ',isi_teks=?,data_surat=?'; // file diganti: data surat lama tidak berlaku lagi kecuali dikirim ulang
          $par[] = $teks;
          $par[] = $dsurat;
        }
        if (($d['jenis_surat'] ?? 'masuk') !== $jn || empty($d['no_agenda'])) {
          $set .= ',no_agenda=?';
          $par[] = noAgendaBaru($jn);
        }
        $par[] = $id;
        q('UPDATE dokumen SET ' . $set . ' WHERE id=?', $par);
        logAkt('Edit dokumen', 'No. ' . $nomor . ' - ' . $judul . ($nrev ? ' (file diganti, revisi ke-' . $nrev . ' tersimpan)' : ''), $u);
      } else {
        q('INSERT INTO dokumen(nomor,judul,kategori_id,keterangan,nama_file,status,jenis_surat,tgl_surat,kerahasiaan,dibuat_oleh,created_at,asal_tujuan,lampiran,tgl_terima,no_agenda,isi_teks,data_surat) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', [$nomor, $judul, $kid, $ket, $file, $st, $jn, $tg, $kr, $u['id'], date('Y-m-d H:i:s'), $asal, $lamp, $tt, noAgendaBaru($jn), $teks, $dsurat]);
        logAkt('Upload dokumen', 'No. ' . $nomor . ' - ' . $judul . ' (surat ' . $jn . ')', $u);
      }
      if (isset($_POST['balasan_untuk'])) { // tautkan surat keluar ke surat masuk yang dibalas
        $did = $d ? $id : (int) q('SELECT MAX(id) FROM dokumen WHERE nama_file=?', [$file])->fetchColumn();
        $bu = (int) $_POST['balasan_untuk'];
        $ok = $jn === 'keluar' && $bu && (int) q("SELECT COUNT(*) FROM dokumen WHERE id=? AND jenis_surat='masuk' AND dihapus_pada IS NULL", [$bu])->fetchColumn();
        q('UPDATE dokumen SET balasan_untuk=? WHERE id=?', [$ok ? $bu : null, $did]);
      }
      if ($pdo->inTransaction())
        $pdo->commit();
      if ($st === 'diajukan' && (!$d || $d['status'] !== 'diajukan'))
        antriNotif(array_column(q("SELECT id FROM users WHERE role='manajer' AND aktif=1")->fetchAll(), 'id'), 'Surat menunggu persetujuan', 'Surat No. ' . $nomor . ' (' . $judul . ') diajukan oleh ' . $u['nama'] . ' dan menunggu persetujuan Anda.');
      out(['ok' => true]);

    case 'del': // super admin: pindahkan dokumen ke tempat sampah (file tidak dihapus; masih bisa dipulihkan)
      $u = need(['superadmin', 'admin', 'karyawan']);
      $did = (int) ($in['id'] ?? 0);
      $d = q('SELECT status,nomor,judul,dibuat_oleh,kerahasiaan FROM dokumen WHERE id=? AND dihapus_pada IS NULL', [$did])->fetch();
      if (!$d)
        fail('Dokumen tidak ditemukan.');
      if ($d['status'] === 'disetujui')
        fail('Dokumen yang sudah disetujui tidak dapat dihapus. Minta manajer membatalkan persetujuan terlebih dahulu.');
      $milik = (int) $d['dibuat_oleh'] === (int) $u['id'];
      if ($u['role'] === 'karyawan' && !$milik)
        fail('Karyawan hanya dapat menghapus dokumen yang diunggah atau dibuatnya sendiri.', 403);
      if ($u['role'] === 'admin' && !$milik && ($d['status'] === 'draft' || ($d['kerahasiaan'] ?? '') === 'rahasia'))
        fail('Draft dan dokumen rahasia hanya dapat dihapus oleh pembuatnya.', 403);
      q('UPDATE dokumen SET dihapus_pada=?,dihapus_oleh=? WHERE id=?', [date('Y-m-d H:i:s'), $u['id'], $did]);
      logAkt('Hapus dokumen', 'No. ' . $d['nomor'] . ' - ' . $d['judul'] . ' (dipindah ke tempat sampah)', $u);
      out(['ok' => true]);

    case 'sampah': // daftar dokumen di tempat sampah (super admin: semua + yang dihapus permanen; admin/karyawan: sesuai hak hapusnya)
      $u = need(['superadmin', 'admin', 'karyawan']);
      $o = [];
      foreach (q('SELECT d.id,d.nomor,d.judul,d.jenis_surat,d.status,d.kerahasiaan,d.dibuat_oleh,d.dihapus_pada,d.dihapus_permanen,us.nama AS oleh FROM dokumen d LEFT JOIN users us ON us.id=d.dihapus_oleh WHERE d.dihapus_pada IS NOT NULL ORDER BY d.dihapus_pada DESC')->fetchAll() as $r) {
        $perm = !empty($r['dihapus_permanen']);
        if ($perm && $u['role'] !== 'superadmin')
          continue;
        if (!bolehKelolaSampah($u, $r))
          continue;
        $o[] = ['id' => (int) $r['id'], 'nomor' => $r['nomor'], 'judul' => $r['judul'], 'jenis' => $r['jenis_surat'], 'tgl' => strtotime((string) $r['dihapus_pada']) * 1000, 'oleh' => $r['oleh'], 'permanen' => $perm];
      }
      out(['ok' => true, 'sampah' => $o]);

    case 'pulihkan': // super admin: semua (termasuk yang dihapus permanen); admin/karyawan: sebatas hak hapusnya
      $u = need(['superadmin', 'admin', 'karyawan']);
      $did = (int) ($in['id'] ?? 0);
      $d = q('SELECT nomor,judul,status,kerahasiaan,dibuat_oleh,dihapus_permanen FROM dokumen WHERE id=? AND dihapus_pada IS NOT NULL', [$did])->fetch();
      if (!$d || (!empty($d['dihapus_permanen']) && $u['role'] !== 'superadmin') || !bolehKelolaSampah($u, $d))
        fail('Dokumen tidak ada di tempat sampah Anda.');
      q('UPDATE dokumen SET dihapus_pada=NULL,dihapus_oleh=NULL,dihapus_permanen=NULL WHERE id=?', [$did]);
      logAkt('Pulihkan dokumen', 'No. ' . $d['nomor'] . ' - ' . $d['judul'] . (!empty($d['dihapus_permanen']) ? ' (dari hapus permanen)' : ''), $u);
      out(['ok' => true]);

    case 'hapuspermanen': // dokumen hilang dari tempat sampah; data & file tetap tersimpan sehingga super admin masih bisa memulihkannya
      $u = need(['superadmin', 'admin', 'karyawan']);
      $did = (int) ($in['id'] ?? 0);
      $d = q('SELECT nomor,judul,status,kerahasiaan,dibuat_oleh,dihapus_permanen FROM dokumen WHERE id=? AND dihapus_pada IS NOT NULL', [$did])->fetch();
      if (!$d || !empty($d['dihapus_permanen']) || !bolehKelolaSampah($u, $d))
        fail('Hanya dokumen di tempat sampah Anda yang dapat dihapus permanen.');
      q('UPDATE dokumen SET dihapus_permanen=? WHERE id=?', [date('Y-m-d H:i:s'), $did]);
      logAkt('Hapus permanen', 'No. ' . $d['nomor'] . ' - ' . $d['judul'] . ' (masih dapat dipulihkan super admin)', $u);
      out(['ok' => true]);

    case 'indeksulang': // super admin: isi indeks pencarian teks PDF untuk dokumen lama (maks. 30 dokumen per permintaan)
      need(['superadmin']);
      $stm = q('SELECT id,nama_file FROM dokumen WHERE isi_teks IS NULL AND dihapus_pada IS NULL ORDER BY id');
      $kerja = [];
      while (count($kerja) < 30 && ($rw = $stm->fetch()))
        $kerja[] = $rw;
      $stm->closeCursor();
      foreach ($kerja as $rw)
        q('UPDATE dokumen SET isi_teks=? WHERE id=?', [is_file(UPLOAD_DIR . $rw['nama_file']) ? indeksPdf($rw['nama_file']) : ' ', (int) $rw['id']]);
      out(['ok' => true, 'sisa' => (int) q('SELECT COUNT(*) FROM dokumen WHERE isi_teks IS NULL AND dihapus_pada IS NULL')->fetchColumn()]);

    case 'datasurat': // manajer: data surat (dari menu Buat Surat) untuk membuat PDF bertanda tangan saat menyetujui
      $u = need(['manajer']);
      $did = (int) ($_GET['id'] ?? 0);
      $r = q("SELECT data_surat FROM dokumen WHERE id=? AND status='diajukan' AND jenis_surat='keluar' AND dihapus_pada IS NULL", [$did])->fetch();
      $dj = $r && !empty($r['data_surat']) ? json_decode($r['data_surat'], true) : null;
      out(['ok' => true, 'data' => is_array($dj) ? $dj : null]);

    case 'decide': // manajer: setujui / tolak dokumen berstatus diajukan (boleh membawa PDF bertanda tangan QR sebagai file)
      $u = need(['manajer']);
      $P = $_POST ?: $in;
      $st = trim((string) ($P['status'] ?? ''));
      $cat = mb_substr(trim((string) ($P['catatan'] ?? '')), 0, 255);
      if (!in_array($st, ['disetujui', 'ditolak'], true))
        fail('Status tidak valid.');
      $did = (int) ($P['id'] ?? 0);
      $d0 = q("SELECT nomor,nama_file,dibuat_oleh FROM dokumen WHERE id=? AND status='diajukan' AND dihapus_pada IS NULL", [$did])->fetch();
      if (!$d0)
        fail('Dokumen tidak berstatus diajukan.');
      $f = $_FILES['file'] ?? null;
      $baru = null;
      $vr = null;
      $peringatan = null;
      if ($st === 'disetujui' && $f && $f['error'] === UPLOAD_ERR_OK) {
        // PDF bertanda tangan wajib membawa kode verifikasi yang diterbitkan server untuk surat ini dan manajer ini
        $vr = q('SELECT * FROM verifikasi_surat WHERE kode=? AND dokumen_id=? AND penyetuju_id=? AND hash_file IS NULL AND dicabut_pada IS NULL', [trim((string) ($P['kode'] ?? '')), $did, $u['id']])->fetch();
        if (!$vr)
          fail('Kode verifikasi tanda tangan tidak valid atau sudah dipakai. Muat ulang halaman lalu setujui lagi.');
        if (
          $f['size'] > MAX_MB * 1048576 || (new finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']) !== 'application/pdf'
          || file_get_contents($f['tmp_name'], false, null, 0, 5) !== '%PDF-'
        )
          fail('PDF bertanda tangan tidak valid.');
        $baru = bin2hex(random_bytes(16)) . '.pdf';
        if (!move_uploaded_file($f['tmp_name'], UPLOAD_DIR . $baru))
          fail('Gagal menyimpan file ke folder uploads. Periksa izin folder.', 500);
        // pemeriksaan lunak: bila teks PDF bisa dibaca, nomor surat harus ada di dalamnya (selisih dicatat di log dan halaman verifikasi)
        $tk = strtolower(preg_replace('/[^A-Za-z0-9]/', '', (string) pdfTeks(UPLOAD_DIR . $baru, 0)));
        if ($tk !== '' && strpos($tk, strtolower(preg_replace('/[^A-Za-z0-9]/', '', (string) $d0['nomor']))) === false)
          $peringatan = 'Nomor surat tidak ditemukan pada teks PDF yang diunggah saat persetujuan.';
      }
      $now = date('Y-m-d H:i:s');
      if ($baru)
        $n = q("UPDATE dokumen SET status=?,catatan=?,diputuskan_oleh=?,diputuskan_pada=?,dibaca=0,nama_file=?,file_tanpa_ttd=? WHERE id=? AND status='diajukan' AND dihapus_pada IS NULL", [$st, $cat, $u['id'], $now, $baru, $d0['nama_file'], $did])->rowCount();
      else
        $n = q("UPDATE dokumen SET status=?,catatan=?,diputuskan_oleh=?,diputuskan_pada=?,dibaca=0 WHERE id=? AND status='diajukan' AND dihapus_pada IS NULL", [$st, $cat, $u['id'], $now, $did])->rowCount();
      if (!$n) {
        if ($baru)
          @unlink(UPLOAD_DIR . $baru);
        fail('Dokumen tidak berstatus diajukan.');
      }
      if ($baru && $vr)
        q('UPDATE verifikasi_surat SET hash_file=?,disahkan_pada=?,peringatan=? WHERE id=?', [hash_file('sha256', UPLOAD_DIR . $baru), $now, $peringatan, $vr['id']]);
      logAkt($st === 'disetujui' ? 'Setujui dokumen' : 'Tolak dokumen', 'No. ' . $d0['nomor'] . ($baru ? ' (PDF bertanda tangan QR dibuat, kode ' . ($vr['kode'] ?? '') . ')' : '') . ($peringatan ? ' [PERINGATAN: ' . $peringatan . ']' : '') . ($cat !== '' ? ' - ' . $cat : ''), $u);
      if (!empty($d0['dibuat_oleh']))
        antriNotif([(int) $d0['dibuat_oleh']], $st === 'disetujui' ? 'Surat disetujui' : 'Surat ditolak', 'Surat No. ' . $d0['nomor'] . ($st === 'disetujui' ? ' telah disetujui' : ' ditolak') . ' oleh ' . $u['nama'] . ($cat !== '' ? '. Catatan: ' . $cat : '.'));
      out(['ok' => true, 'peringatan' => $peringatan]);

    case 'batal': // manajer: batalkan persetujuan -> status kembali ke diajukan, PDF kembali tanpa tanda tangan
      $u = need(['manajer']);
      $did = (int) ($in['id'] ?? 0);
      $d0 = q("SELECT nomor,nama_file,file_tanpa_ttd FROM dokumen WHERE id=? AND status='disetujui' AND dihapus_pada IS NULL", [$did])->fetch();
      if (!$d0)
        fail('Dokumen tidak berstatus disetujui.');
      if (!empty($d0['file_tanpa_ttd']))
        q("UPDATE dokumen SET status='diajukan',catatan=NULL,diputuskan_oleh=NULL,diputuskan_pada=NULL,dibaca=0,nama_file=?,file_tanpa_ttd=NULL WHERE id=?", [$d0['file_tanpa_ttd'], $did]);
      else
        q("UPDATE dokumen SET status='diajukan',catatan=NULL,diputuskan_oleh=NULL,diputuskan_pada=NULL,dibaca=0 WHERE id=?", [$did]);
      q('UPDATE verifikasi_surat SET dicabut_pada=? WHERE dokumen_id=? AND dicabut_pada IS NULL', [date('Y-m-d H:i:s'), $did]); // QR lama tidak lagi sah
      if (!empty($d0['file_tanpa_ttd']) && $d0['nama_file'] !== $d0['file_tanpa_ttd'])
        @unlink(UPLOAD_DIR . basename($d0['nama_file']));
      logAkt('Batal persetujuan', 'No. ' . $d0['nomor'], $u);
      out(['ok' => true]);

    case 'adduser':
      $u = need(['superadmin']);
      $r = $s('role');
      if (!in_array($r, ['admin', 'manajer', 'karyawan'], true) || !$s('nama') || !$s('username'))
        fail('Data tidak lengkap.');
      if (used($s('username')))
        fail('Username sudah dipakai.');
      q('INSERT INTO users(nama,username,password_hash,role,aktif,wajib_ganti) VALUES(?,?,?,?,1,1)', [$s('nama'), $s('username'), pw((string) ($in['password'] ?? '')), $r]);
      logAkt('Tambah akun', $s('username') . ' (' . $r . ') - wajib ganti password saat login pertama', $u);
      out(['ok' => true]);

    case 'setrole':
      $u = need(['superadmin']);
      if (!in_array($s('role'), ['admin', 'manajer', 'karyawan'], true))
        fail('Role tidak valid.');
      $tu = q('SELECT username FROM users WHERE id=?', [(int) ($in['id'] ?? 0)])->fetchColumn();
      q("UPDATE users SET role=?,sesi_versi=sesi_versi+1 WHERE id=? AND role<>'superadmin'", [$s('role'), (int) ($in['id'] ?? 0)]);
      logAkt('Ubah role akun', $tu . ' menjadi ' . $s('role'), $u);
      out(['ok' => true]);

    case 'toggle':
      $u = need(['superadmin']);
      $tu = q('SELECT username,aktif FROM users WHERE id=?', [(int) ($in['id'] ?? 0)])->fetch();
      q("UPDATE users SET aktif=1-aktif WHERE id=? AND role<>'superadmin'", [(int) ($in['id'] ?? 0)]);
      if ($tu)
        logAkt((int) $tu['aktif'] ? 'Nonaktifkan akun' : 'Aktifkan akun', $tu['username'], $u);
      out(['ok' => true]);

    case 'deluser':
      $u = need(['superadmin']);
      $id = (int) ($in['id'] ?? 0);
      $t = q('SELECT role,username FROM users WHERE id=?', [$id])->fetch();
      if (!$t || $t['role'] === 'superadmin' || $id === (int) $u['id'])
        fail('Akun ini tidak dapat dihapus.');
      // Akun yang sudah punya jejak (dokumen, disposisi, log) tidak dihapus supaya riwayat dan audit tetap utuh: cukup dinonaktifkan.
      $jejak = (int) q('SELECT COUNT(*) FROM dokumen WHERE dibuat_oleh=? OR diputuskan_oleh=?', [$id, $id])->fetchColumn()
        + (int) q('SELECT COUNT(*) FROM disposisi WHERE ke_id=? OR dari_id=?', [$id, $id])->fetchColumn()
        + (int) q('SELECT COUNT(*) FROM log_aktivitas WHERE user_id=?', [$id])->fetchColumn();
      if ($jejak > 0) {
        q('UPDATE users SET aktif=0,sesi_versi=sesi_versi+1,totp_aktif=0,totp_rahasia=NULL WHERE id=?', [$id]);
        logAkt('Nonaktifkan akun', $t['username'] . ' (punya riwayat sehingga tidak dihapus agar jejak audit tetap utuh)', $u);
        out(['ok' => true, 'dinonaktifkan' => true]);
      }
      logAkt('Hapus akun', $t['username'] . ' (' . $t['role'] . ')', $u);
      q('DELETE FROM users WHERE id=?', [$id]);
      out(['ok' => true]);

    case 'saveuser':
      $u = need(['superadmin']);
      $id = (int) ($in['id'] ?? 0);
      $t = q('SELECT * FROM users WHERE id=?', [$id])->fetch();
      if (!$t || !$s('nama') || !$s('username'))
        fail('Data tidak lengkap.');
      if (used($s('username'), $id))
        fail('Username sudah dipakai.');
      $r = ($t['role'] !== 'superadmin' && in_array($s('role'), ['admin', 'manajer', 'karyawan'], true)) ? $s('role') : $t['role'];
      $h = $s('password') !== '' ? pw($s('password')) : $t['password_hash'];
      $bump = ($s('password') !== '' || $r !== $t['role']) ? 1 : 0; // password direset / peran berubah: sesi lama pengguna itu dicabut
      q('UPDATE users SET nama=?,username=?,role=?,password_hash=?,wajib_ganti=?,sesi_versi=sesi_versi+? WHERE id=?', [$s('nama'), $s('username'), $r, $h, $s('password') !== '' ? 1 : (int) ($t['wajib_ganti'] ?? 0), $bump, $id]);
      if ($id === (int) $u['id'])
        $_SESSION['sv'] = (int) ($t['sesi_versi'] ?? 0) + $bump;
      logAkt('Ubah akun', $s('username') . ' (' . $r . ')' . ($s('password') !== '' ? ' - password direset, wajib diganti saat login berikutnya' : ''), $u);
      out(['ok' => true]);

    case 'saveakun': // semua akun: edit akun sendiri
      $u = need();
      if (!$s('nama') || !$s('username'))
        fail('Data tidak lengkap.');
      if (used($s('username'), (int) $u['id']))
        fail('Username sudah dipakai.');
      $h = $u['password_hash'];
      $ganti = ($in['baru'] ?? '') !== '';
      if (!empty($u['wajib_ganti']) && !$ganti)
        fail('Anda wajib mengganti password sebelum dapat menggunakan aplikasi.');
      if ($ganti) {
        if (!password_verify((string) ($in['lama'] ?? ''), $h))
          fail('Password lama salah.');
        if ((string) $in['baru'] === (string) ($in['lama'] ?? ''))
          fail('Password baru tidak boleh sama dengan password lama.');
        $h = pw((string) $in['baru']);
      }
      $em = mb_substr($s('email'), 0, 100);
      if ($em !== '' && !filter_var($em, FILTER_VALIDATE_EMAIL))
        fail('Alamat email tidak valid.');
      $wa = preg_replace('/[^0-9+]/', '', $s('no_wa'));
      if (strlen($wa) > 20 || ($wa !== '' && strlen(preg_replace('/\D/', '', $wa)) < 8))
        fail('Nomor WhatsApp tidak valid (contoh: 081234567890).');
      q('UPDATE users SET nama=?,username=?,password_hash=?,wajib_ganti=?,email=?,no_wa=?,sesi_versi=sesi_versi+? WHERE id=?', [$s('nama'), $s('username'), $h, $ganti ? 0 : (int) ($u['wajib_ganti'] ?? 0), $em === '' ? null : $em, $wa === '' ? null : $wa, $ganti ? 1 : 0, $u['id']]);
      if ($ganti)
        $_SESSION['sv'] = (int) ($u['sesi_versi'] ?? 0) + 1; // sesi perangkat lain dicabut, sesi ini tetap berjalan
      logAkt($ganti ? 'Ganti password' : 'Ubah profil', $s('username'), $u);
      out(['ok' => true]);

    case 'fotoakun': // semua akun: unggah foto profil sendiri (JPEG persegi hasil pengecilan di browser)
      $u = need();
      $f = $_FILES['foto'] ?? null;
      if (!$f || $f['error'] !== UPLOAD_ERR_OK || $f['size'] > 600000)
        fail('Foto tidak valid atau terlalu besar. Pilih foto lain.');
      $inf = @getimagesize($f['tmp_name']);
      if (!$inf || $inf[2] !== IMAGETYPE_JPEG || $inf[0] > 1024 || $inf[1] > 1024)
        fail('Format foto tidak dikenali. Pilih file JPG, PNG, atau WebP.');
      $dir = UPLOAD_DIR . 'foto/';
      if (!is_dir($dir))
        @mkdir($dir, 0775, true);
      $nama = 'u' . (int) $u['id'] . '_' . bin2hex(random_bytes(5)) . '.jpg';
      if (function_exists('imagecreatefromjpeg') && ($im = @imagecreatefromjpeg($f['tmp_name']))) { // gambar dibuat ulang: metadata dan data tersisip terbuang
        $ok = imagejpeg($im, $dir . $nama, 88);
        imagedestroy($im);
      } else
        $ok = move_uploaded_file($f['tmp_name'], $dir . $nama);
      if (!$ok)
        fail('Foto gagal disimpan di server.');
      $lama = (string) ($u['foto'] ?? '');
      q('UPDATE users SET foto=? WHERE id=?', [$nama, $u['id']]);
      if ($lama !== '')
        @unlink($dir . basename($lama));
      logAkt('Ubah foto profil', '', $u);
      out(['ok' => true]);

    case 'hapusfoto': // semua akun: hapus foto profil sendiri
      $u = need();
      $lama = (string) ($u['foto'] ?? '');
      q('UPDATE users SET foto=NULL WHERE id=?', [$u['id']]);
      if ($lama !== '')
        @unlink(UPLOAD_DIR . 'foto/' . basename($lama));
      logAkt('Hapus foto profil', '', $u);
      out(['ok' => true]);

    case 'delkat': // super admin: hapus kategori (hanya jika belum dipakai dokumen)
      $u = need(['superadmin']);
      $id = (int) ($in['id'] ?? 0);
      $n = (int) q('SELECT COUNT(*) FROM dokumen WHERE kategori_id=?', [$id])->fetchColumn();
      if ($n > 0)
        fail("Kategori masih dipakai oleh $n dokumen sehingga tidak dapat dihapus.");
      $kn = q('SELECT nama FROM kategori WHERE id=?', [$id])->fetchColumn();
      q('DELETE FROM kategori WHERE id=?', [$id]);
      logAkt('Hapus kategori', (string) $kn, $u);
      out(['ok' => true]);

    case 'addkat':
      $u = need(['superadmin']);
      if (!$s('nama'))
        fail('Nama kategori wajib diisi.');
      if ((int) q('SELECT COUNT(*) FROM kategori WHERE nama=?', [$s('nama')])->fetchColumn())
        fail('Kategori sudah ada.');
      q('INSERT INTO kategori(nama,kode) VALUES(?,?)', [$s('nama'), cekKodeKategori($s('kode'))]);
      logAkt('Tambah kategori', $s('nama'), $u);
      out(['ok' => true]);

    case 'simpankode': // super admin: ubah kode klasifikasi kategori (kosong = kembali otomatis)
      $u = need(['superadmin']);
      $id = (int) ($in['id'] ?? 0);
      $kn = q('SELECT nama FROM kategori WHERE id=?', [$id])->fetchColumn();
      if ($kn === false)
        fail('Kategori tidak ditemukan.');
      $kk = cekKodeKategori($in['kode'] ?? '');
      q('UPDATE kategori SET kode=? WHERE id=?', [$kk, $id]);
      logAkt('Ubah kode klasifikasi', $kn . ': ' . ($kk ?? 'otomatis'), $u);
      out(['ok' => true]);

    case 'tandabaca': // admin/karyawan: tandai keputusan atas dokumen miliknya sudah dibaca
      $u = need(['admin', 'karyawan']);
      q('UPDATE dokumen SET dibaca=1 WHERE dibuat_oleh=?', [$u['id']]);
      out(['ok' => true]);

    case 'nomorbaru': // nomor otomatis: 001/PO-IM/X/2026 = urut/kode kategori-kode perusahaan (dari kop surat)/bulan/tahun; urut per jenis surat, bulan, dan tahun
      need(['admin', 'karyawan']);
      $tg = $_GET['tgl'] ?? '';
      if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $tg) || !checkdate((int) substr($tg, 5, 2), (int) substr($tg, 8, 2), (int) substr($tg, 0, 4)))
        fail('Tanggal surat tidak valid.');
      $kt = q('SELECT nama,kode FROM kategori WHERE id=?', [(int) ($_GET['kategori'] ?? 0)])->fetch();
      if (!$kt)
        fail('Pilih kategori surat terlebih dahulu.');
      $jn = ($_GET['jenis'] ?? '') === 'keluar' ? 'keluar' : 'masuk';
      $kp = kodePerusahaan($_GET['perusahaan'] ?? '');
      if ($kp === '')
        fail('Isi nama perusahaan (kop surat) terlebih dahulu, atau pilih PDF agar kop surat terbaca.');
      $kode = kodeKategori($kt['nama'], $kt['kode']) . '-' . $kp;
      $rom = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
      $bl = (int) substr($tg, 5, 2);
      $th = (int) substr($tg, 0, 4);
      // Surat keluar: urutan melanjutkan nomor terbesar yang sudah terinput (semua dokumen, termasuk draft) pada tahun yang sama, tidak kembali ke 001 tiap bulan.
      // Surat masuk: urut per bulan.
      $pakai = [];
      $mx = 0;
      foreach (q('SELECT nomor,tgl_surat FROM dokumen WHERE jenis_surat=? AND (nomor LIKE ? OR (tgl_surat>=? AND tgl_surat<?))', [$jn, '%/' . $th, $th . '-01-01', ($th + 1) . '-01-01'])->fetchAll() as $rw) { // hanya tahun berjalan
        $nm = strtolower(trim((string) $rw['nomor']));
        $pakai[] = $nm;
        $sg = array_map('trim', explode('/', $nm));
        $cn = count($sg);
        if (!preg_match('/^(\d+)/', $sg[0], $m0))
          continue;
        $thn = preg_match('/^(19|20)\d{2}$/', $sg[$cn - 1]) ? (int) $sg[$cn - 1] : (int) substr((string) $rw['tgl_surat'], 0, 4);
        if ($jn === 'keluar') {
          if ($thn === $th)
            $mx = max($mx, (int) $m0[1]);
        } elseif ($cn >= 4 && bulanNo($sg[$cn - 2]) === $bl && $thn === $th)
          $mx = max($mx, (int) $m0[1]);
      }
      $n = $mx + 1;
      do {
        $cand = sprintf('%03d/%s/%s/%d', $n++, $kode, $rom[$bl], $th);
      } while (in_array(strtolower($cand), $pakai, true));
      out(['ok' => true, 'nomor' => $cand]);

    case 'bacasurat': // baca nama perusahaan dari kop surat PDF (surat masuk maupun keluar)
      need(['admin', 'karyawan']);
      $f = $_FILES['file'] ?? null;
      if (!$f || $f['error'] !== UPLOAD_ERR_OK || $f['size'] > MAX_MB * 1048576 || file_get_contents($f['tmp_name'], false, null, 0, 5) !== '%PDF-')
        fail('File PDF tidak valid.');
      $nm = cariKop(pdfTeks($f['tmp_name']));
      out(['ok' => true, 'nama' => $nm, 'kode' => kodePerusahaan($nm)]);

    case 'adddisp': // manajer: disposisikan surat masuk (selain draft) ke satu atau beberapa akun admin/karyawan
      $u = need(['manajer']);
      $did = (int) ($in['dokumen_id'] ?? 0);
      $dk = q('SELECT jenis_surat,status,dibuat_oleh,nomor FROM dokumen WHERE id=? AND dihapus_pada IS NULL', [$did])->fetch();
      if (!$dk)
        fail('Dokumen tidak ditemukan.');
      if ($dk['jenis_surat'] === 'keluar')
        fail('Surat keluar tidak dibuatkan disposisi.');
      if ($dk['status'] === 'draft')
        fail('Dokumen berstatus draft belum dapat didisposisikan.');
      $ids = $in['ke_ids'] ?? [];
      $ids = array_values(array_unique(array_filter(array_map('intval', is_array($ids) ? $ids : []), fn($x) => $x > 0)));
      if (!$ids)
        fail('Pilih minimal satu penerima disposisi.');
      if (count($ids) > 30)
        fail('Penerima terlalu banyak (maksimal 30 akun).');
      foreach ($ids as $ke) {
        $tj = q('SELECT role FROM users WHERE id=? AND aktif=1', [$ke])->fetch();
        if (!$tj || !in_array($tj['role'], ['admin', 'karyawan'], true))
          fail('Penerima disposisi harus akun admin atau karyawan yang aktif.');
      }
      $ins = $in['instruksi'] ?? [];
      $ins = is_array($ins) ? array_values(array_unique(array_map('strval', $ins))) : [];
      if (!$ins)
        fail('Pilih minimal satu instruksi disposisi.');
      foreach ($ins as $i)
        if (!in_array($i, INSTRUKSI_DISP, true))
          fail('Instruksi disposisi tidak valid.');
      $ins = array_values(array_filter(INSTRUKSI_DISP, fn($i) => in_array($i, $ins, true))); // urutan baku
      $sf = $s('sifat') ?: 'biasa';
      if (!isset(SIFAT_DISP[$sf]))
        fail('Sifat disposisi tidak valid.');
      $bw = $s('batas_waktu');
      if ($bw === '')
        $bw = null;
      else {
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $bw) || !checkdate((int) substr($bw, 5, 2), (int) substr($bw, 8, 2), (int) substr($bw, 0, 4)))
          fail('Batas waktu tidak valid.');
        if ($bw < date('Y-m-d'))
          fail('Batas waktu tidak boleh sebelum hari ini.');
      }
      $ct = $s('catatan');
      if (mb_strlen($ct) > 255)
        fail('Catatan disposisi maksimal 255 karakter.');
      $g = (int) q('SELECT COALESCE(MAX(grup),0) FROM disposisi')->fetchColumn() + 1; // satu grup = satu kali disposisi ke beberapa penerima
      $pdo->beginTransaction();
      try {
        foreach ($ids as $ke)
          q(
            'INSERT INTO disposisi(dokumen_id,dari_id,ke_id,grup,instruksi,sifat,batas_waktu,catatan,status,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)',
            [$did, $u['id'], $ke, $g, json_encode($ins, JSON_UNESCAPED_UNICODE), $sf, $bw, $ct, 'baru', date('Y-m-d H:i:s')]
          );
        $pdo->commit();
      } catch (Throwable $e) {
        if ($pdo->inTransaction())
          $pdo->rollBack();
        fail('Gagal menyimpan disposisi.');
      }
      logAkt('Buat disposisi', 'No. ' . $dk['nomor'] . ' kepada ' . count($ids) . ' penerima (' . $sf . ')', $u);
      antriNotif($ids, 'Disposisi baru' . ($sf !== 'biasa' ? ' (' . SIFAT_DISP[$sf] . ')' : ''), 'Anda menerima disposisi atas surat No. ' . $dk['nomor'] . ' dari ' . $u['nama'] . ($bw ? '. Batas waktu: ' . $bw : '') . '.');
      out(['ok' => true, 'jumlah' => count($ids)]);

    case 'bacadisp': // penerima membuka disposisi: baru -> dibaca
      $u = need(['admin', 'karyawan']);
      q("UPDATE disposisi SET status='dibaca',dibaca_pada=? WHERE id=? AND ke_id=? AND status='baru'", [date('Y-m-d H:i:s'), (int) ($in['id'] ?? 0), $u['id']]);
      out(['ok' => true]);

    case 'tanggapdisp': // penerima melaporkan tindak lanjut: diproses (boleh diulang) atau selesai (wajib ada laporan)
      $u = need(['admin', 'karyawan']);
      $st = $s('status');
      $tg = $s('tanggapan');
      if (!in_array($st, ['diproses', 'selesai'], true))
        fail('Status tidak valid.');
      if (mb_strlen($tg) > 255)
        fail('Tanggapan maksimal 255 karakter.');
      if ($st === 'selesai' && mb_strlen($tg) < 3)
        fail('Tulis laporan tindak lanjut sebelum menandai selesai.');
      $p = q('SELECT d.status,d.dari_id,k.nomor FROM disposisi d JOIN dokumen k ON k.id=d.dokumen_id WHERE d.id=? AND d.ke_id=?', [(int) ($in['id'] ?? 0), $u['id']])->fetch();
      if (!$p)
        fail('Disposisi tidak ditemukan.');
      if ($p['status'] === 'batal')
        fail('Disposisi ini sudah dibatalkan manajer.');
      if ($p['status'] === 'selesai')
        fail('Disposisi ini sudah Anda selesaikan.');
      $now = date('Y-m-d H:i:s');
      q(
        'UPDATE disposisi SET status=?,tanggapan=?,dibaca_pada=COALESCE(dibaca_pada,?),selesai_pada=? WHERE id=? AND ke_id=?',
        [$st, $tg, $now, $st === 'selesai' ? $now : null, (int) $in['id'], $u['id']]
      );
      logAkt($st === 'selesai' ? 'Selesaikan disposisi' : 'Proses disposisi', 'No. ' . $p['nomor'] . ($tg !== '' ? ' - ' . $tg : ''), $u);
      if ($st === 'selesai' && !empty($p['dari_id']))
        antriNotif([(int) $p['dari_id']], 'Disposisi selesai', $u['nama'] . ' menyelesaikan disposisi surat No. ' . $p['nomor'] . '. Laporan: ' . $tg);
      out(['ok' => true]);

    case 'bataldisp': // manajer: batalkan disposisi yang dibuatnya (seluruh penerima yang belum selesai)
      $u = need(['manajer']);
      $p = q('SELECT id,grup,dari_id FROM disposisi WHERE id=?', [(int) ($in['id'] ?? 0)])->fetch();
      if (!$p)
        fail('Disposisi tidak ditemukan.');
      if ((int) $p['dari_id'] !== (int) $u['id'])
        fail('Hanya pembuat disposisi yang dapat membatalkannya.', 403);
      $n = $p['grup']
        ? q("UPDATE disposisi SET status='batal' WHERE grup=? AND dari_id=? AND status NOT IN ('selesai','batal')", [(int) $p['grup'], $u['id']])->rowCount()
        : q("UPDATE disposisi SET status='batal' WHERE id=? AND status NOT IN ('selesai','batal')", [(int) $p['id']])->rowCount();
      if (!$n)
        fail('Tidak ada penerima yang dapat dibatalkan (semua sudah selesai atau sudah dibatalkan).');
      logAkt('Batalkan disposisi', 'No. ' . q('SELECT k.nomor FROM disposisi d JOIN dokumen k ON k.id=d.dokumen_id WHERE d.id=?', [(int) $p['id']])->fetchColumn() . ' (' . $n . ' penerima)', $u);
      out(['ok' => true]);

    case 'hapusdisp': // manajer: hapus permanen disposisi yang dibuatnya (seluruh penerima, status apa pun)
      $u = need(['manajer']);
      $p = q('SELECT id,grup,dari_id,dokumen_id FROM disposisi WHERE id=?', [(int) ($in['id'] ?? 0)])->fetch();
      if (!$p)
        fail('Disposisi tidak ditemukan.');
      if ((int) $p['dari_id'] !== (int) $u['id'])
        fail('Hanya pembuat disposisi yang dapat menghapusnya.', 403);
      $g = (int) ($p['grup'] ?: $p['id']);
      $nm = q('SELECT nomor FROM dokumen WHERE id=?', [(int) $p['dokumen_id']])->fetchColumn();
      $n = q('DELETE FROM disposisi WHERE dokumen_id=? AND (grup=? OR id=?) AND dari_id=?', [(int) $p['dokumen_id'], $g, $g, $u['id']])->rowCount();
      logAkt('Hapus disposisi', 'No. ' . $nm . ' (' . $n . ' penerima)', $u);
      out(['ok' => true]);

    case 'kirim': // admin: catat pengiriman surat keluar yang sudah disetujui (belum / dikirim / diterima)
      $u = need(['admin']);
      [$vs, $vp] = visDok($u);
      $did = (int) ($in['id'] ?? 0);
      $dk = q("SELECT d.id, d.nomor FROM dokumen d WHERE d.id=? AND d.jenis_surat='keluar' AND d.status='disetujui' AND d.dihapus_pada IS NULL AND " . $vs, array_merge([$did], $vp))->fetch();
      if (!$dk)
        fail('Hanya surat keluar yang sudah disetujui yang dapat dicatat pengirimannya.');
      $sk = $s('status_kirim');
      if (!in_array($sk, ['belum', 'dikirim', 'diterima'], true))
        fail('Status pengiriman tidak valid.');
      $tk = $s('tgl_kirim');
      if ($sk !== 'belum' && (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $tk) || !checkdate((int) substr($tk, 5, 2), (int) substr($tk, 8, 2), (int) substr($tk, 0, 4))))
        fail('Isi tanggal pengiriman/penerimaan dengan benar.');
      q('UPDATE dokumen SET status_kirim=?, tgl_kirim=?, ket_kirim=? WHERE id=?', [$sk, $sk === 'belum' ? null : $tk, mb_substr($s('ket_kirim'), 0, 150), $did]);
      logAkt('Status pengiriman surat', 'No. ' . $dk['nomor'] . ' -> ' . $sk, $u);
      out(['ok' => true]);

    case 'log': // super admin: 1000 log terbaru (seluruh aktivitas penting)
      need(['superadmin']);
      $o = [];
      $stm = q("SELECT * FROM log_aktivitas ORDER BY id DESC");
      while (count($o) < 1000 && ($rw = $stm->fetch()))
        $o[] = [
          'id' => (int) $rw['id'],
          'tgl' => strtotime($rw['waktu']) * 1000,
          'user' => $rw['nama_user'],
          'aksi' => $rw['aksi'] === 'Simpan dokumen' ? 'Upload dokumen' : $rw['aksi'],
          'ket' => $rw['keterangan']
        ]; // catatan lama "Simpan dokumen baru" ditampilkan sebagai upload
      out(['ok' => true, 'log' => $o]);

    case 'arsipsimpan': // admin: arsipkan dokumen baru, atau ubah data arsip yang sudah ada
      $u = need(['admin']); // karyawan, manajer, dan super admin hanya dapat melihat arsip
      $aid = (int) ($in['id'] ?? 0);
      $lokasi = $s('lokasi');
      $ket = $s('keterangan');
      $rt = $s('retensi');
      if (mb_strlen($lokasi) > 100)
        fail('Lokasi simpan maksimal 100 karakter.');
      if (mb_strlen($ket) > 255)
        fail('Keterangan arsip maksimal 255 karakter.');
      if ($rt !== '' && (!ctype_digit($rt) || (int) $rt > 100))
        fail('Masa retensi harus berupa angka tahun (0-100), atau kosongkan.');
      $rt = $rt === '' ? null : (int) $rt;
      $kk = mb_substr($s('kode_klasifikasi'), 0, 30);
      if ($rt === null && $kk !== '') // masa retensi kosong: ikuti jadwal retensi (aktif + inaktif) bila kode klasifikasinya terdaftar
        $rt = retensiDariJadwal($kk);
      [$vs, $vp] = visDok($u);
      if ($aid) {
        $ar = q('SELECT a.id FROM arsip a JOIN dokumen d ON d.id=a.dokumen_id WHERE a.id=? AND ' . $vs, array_merge([$aid], $vp))->fetch();
        if (!$ar)
          fail('Data arsip tidak ditemukan.');
        q('UPDATE arsip SET lokasi=?,retensi=?,keterangan=?,kode_klasifikasi=? WHERE id=?', [$lokasi === '' ? null : $lokasi, $rt, $ket === '' ? null : $ket, $kk === '' ? null : $kk, $aid]);
        logAkt('Ubah data arsip', 'ID arsip ' . $aid, $u);
        out(['ok' => true]);
      }
      $did = (int) ($in['dokumen_id'] ?? 0);
      $dk = q('SELECT d.id FROM dokumen d WHERE d.id=? AND ' . $vs, array_merge([$did], $vp))->fetch();
      if (!$dk)
        fail('Dokumen tidak ditemukan atau tidak dapat Anda akses.');
      if ((int) q('SELECT COUNT(*) FROM arsip WHERE dokumen_id=?', [$did])->fetchColumn() > 0)
        fail('Dokumen ini sudah ada di arsip.');
      q('INSERT INTO arsip(dokumen_id,lokasi,retensi,keterangan,diarsipkan_oleh,created_at,kode_klasifikasi) VALUES(?,?,?,?,?,?,?)', [$did, $lokasi === '' ? null : $lokasi, $rt, $ket === '' ? null : $ket, $u['id'], date('Y-m-d H:i:s'), $kk === '' ? null : $kk]);
      logAkt('Arsipkan dokumen', 'ID dokumen ' . $did . ($lokasi !== '' ? ' - lokasi: ' . $lokasi : ''), $u);
      out(['ok' => true]);

    case 'arsiphapus': // admin: keluarkan dokumen dari arsip (dokumen aslinya tetap ada)
      $u = need(['admin']);
      [$vs, $vp] = visDok($u);
      $aid = (int) ($in['id'] ?? 0);
      $ar = q('SELECT a.id FROM arsip a JOIN dokumen d ON d.id=a.dokumen_id WHERE a.id=? AND ' . $vs, array_merge([$aid], $vp))->fetch();
      if (!$ar)
        fail('Data arsip tidak ditemukan.');
      q('DELETE FROM arsip WHERE id=?', [$aid]);
      logAkt('Keluarkan dari arsip', 'ID arsip ' . $aid, $u);
      out(['ok' => true]);

    default:
      require __DIR__ . '/fitur.php'; // endpoint fitur tambahan (verifikasi QR, 2FA, lampiran, laporan, dst.)
      fail('Aksi tidak dikenal.', 404);
  }
} catch (Throwable $e) {
  fail('Terjadi kesalahan server.', 500);
}
