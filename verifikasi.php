<?php
// Halaman verifikasi tanda tangan QR (publik, tanpa login). Hanya menampilkan data minimum yang perlu untuk keabsahan.
require __DIR__ . '/config.php';
header('Content-Type: text/html; charset=utf-8');
header("Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; form-action 'none'");
header('Cache-Control: no-store');
$H = fn($t) => htmlspecialchars((string) $t, ENT_QUOTES, 'UTF-8');
$kode = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', (string) ($_GET['k'] ?? '')));
$bl = ['', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
$tgl = function ($v) use ($bl) {
  $t = strtotime((string) $v);
  return $t ? date('j', $t) . ' ' . $bl[(int) date('n', $t)] . ' ' . date('Y', $t) . ', ' . date('H:i', $t) . ' WIB' : '-';
};
$tglSaja = fn($v) => ($t = strtotime((string) $v)) ? date('j', $t) . ' ' . $bl[(int) date('n', $t)] . ' ' . date('Y', $t) : '-';
$status = 'tidak_ada';
$r = null;
$d = null;
$catatan = '';
if (strlen($kode) >= 8 && strlen($kode) <= 20) {
  try {
    $r = q('SELECT * FROM verifikasi_surat WHERE kode=?', [$kode])->fetch() ?: null;
    if ($r) {
      $d = q('SELECT nomor,judul,tgl_surat,kerahasiaan,status,nama_file,dihapus_pada FROM dokumen WHERE id=?', [(int) $r['dokumen_id']])->fetch() ?: null;
      if (empty($r['hash_file']))
        $status = 'belum'; // kode diterbitkan tetapi surat belum selesai disetujui
      elseif (!empty($r['dicabut_pada']))
        $status = 'dicabut';
      elseif (!$d || !empty($d['dihapus_pada']) || $d['status'] !== 'disetujui')
        $status = 'tidak_berlaku';
      else {
        $path = UPLOAD_DIR . basename((string) $d['nama_file']);
        if (is_file($path) && !hash_equals((string) $r['hash_file'], hash_file('sha256', $path)))
          $status = 'berubah';
        else
          $status = 'valid';
        if (!empty($r['peringatan']))
          $catatan = (string) $r['peringatan'];
      }
    }
  } catch (Throwable $e) {
    $status = 'galat';
  }
}
$pes = [
  'valid' => ['VALID', '#157347', 'Surat ini tercatat resmi dan telah disetujui melalui sistem E-Surat.'],
  'dicabut' => ['TIDAK BERLAKU', '#b02a37', 'Persetujuan surat ini telah dibatalkan. Jangan dianggap sah.'],
  'tidak_berlaku' => ['TIDAK BERLAKU', '#b02a37', 'Surat ini sudah tidak berstatus disetujui atau sudah dihapus dari sistem.'],
  'berubah' => ['PERHATIAN: BERKAS BERUBAH', '#b02a37', 'Berkas surat di sistem tidak sama dengan berkas saat disetujui. Hubungi penerbit surat.'],
  'belum' => ['BELUM DISAHKAN', '#b26a00', 'Kode ini sudah diterbitkan tetapi surat belum selesai disetujui.'],
  'tidak_ada' => ['TIDAK DITEMUKAN', '#b02a37', 'Kode verifikasi tidak ada di sistem. Surat ini mungkin palsu atau kode salah ketik.'],
  'galat' => ['TIDAK DAPAT DIPERIKSA', '#b26a00', 'Terjadi kesalahan pada server. Coba lagi nanti.'],
][$status];
$tampilData = $r && in_array($status, ['valid', 'dicabut', 'tidak_berlaku', 'berubah'], true) && $d;
?><!doctype html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">
<title>Verifikasi Surat - <?= $H(NAMA_INSTANSI) ?></title>
<style>
body{margin:0;background:#f3f5f9;font:15px/1.5 system-ui,Segoe UI,Arial,sans-serif;color:#1d2433}
.w{max-width:560px;margin:0 auto;padding:22px 16px}.c{background:#fff;border-radius:14px;box-shadow:0 2px 14px rgba(0,0,0,.08);padding:22px}
h1{font-size:17px;margin:0 0 2px}small{color:#667}.st{margin:16px 0;padding:14px;border-radius:10px;color:#fff;text-align:center;font-weight:700;font-size:18px}
dl{margin:0}dt{font-size:12px;color:#667;margin-top:12px;text-transform:uppercase;letter-spacing:.04em}dd{margin:2px 0 0;word-break:break-word}
code{font-size:12px;word-break:break-all}.cek{margin-top:20px;padding-top:16px;border-top:1px solid #e3e7ef}.m{margin-top:10px;font-weight:600}
</style></head><body><div class="w"><div class="c">
<h1>Verifikasi Keaslian Surat</h1><small><?= $H(NAMA_INSTANSI) ?></small>
<div class="st" style="background:<?= $pes[1] ?>"><?= $H($pes[0]) ?></div>
<p><?= $H($pes[2]) ?></p>
<?php if ($tampilData): ?>
<dl>
<dt>Nomor surat</dt><dd><?= $H($r['nomor']) ?></dd>
<dt>Perihal</dt><dd><?= $d['kerahasiaan'] === 'rahasia' ? '<i>(dirahasiakan)</i>' : $H($d['judul']) ?></dd>
<dt>Tanggal surat</dt><dd><?= $H($tglSaja($d['tgl_surat'])) ?></dd>
<dt>Penandatangan</dt><dd><?= $H($r['penandatangan'] ?: '-') ?><?= $r['jabatan'] ? ', ' . $H($r['jabatan']) : '' ?></dd>
<dt>Disetujui melalui sistem oleh</dt><dd><?= $H($r['penyetuju'] ?: '-') ?></dd>
<dt>Waktu persetujuan</dt><dd><?= $H($tgl($r['disahkan_pada'])) ?></dd>
<dt>Kode verifikasi</dt><dd><code><?= $H($r['kode']) ?></code></dd>
<dt>Sidik jari berkas (SHA-256)</dt><dd><code id="hs"><?= $H($r['hash_file']) ?></code></dd>
</dl>
<?php if ($catatan !== ''): ?><p style="color:#b26a00"><b>Catatan sistem:</b> <?= $H($catatan) ?></p><?php endif; ?>
<div class="cek"><b>Cocokkan dengan berkas di tangan Anda</b><br><small>Pilih file PDF surat yang Anda terima. Berkas dibaca di perangkat Anda dan tidak diunggah.</small><br><br>
<input type="file" id="f" accept="application/pdf"><div class="m" id="h"></div></div>
<script>
document.getElementById('f').addEventListener('change', async function () {
  var o = document.getElementById('h'), f = this.files[0];
  if (!f) { o.textContent = ''; return; }
  if (!window.crypto || !crypto.subtle) { o.textContent = 'Peramban ini tidak mendukung pemeriksaan (butuh koneksi HTTPS).'; o.style.color = '#b26a00'; return; }
  var b = await crypto.subtle.digest('SHA-256', await f.arrayBuffer());
  var x = Array.prototype.map.call(new Uint8Array(b), function (n) { return ('0' + n.toString(16)).slice(-2); }).join('');
  var ok = x === document.getElementById('hs').textContent.trim();
  o.textContent = ok ? '\u2714 Berkas ini IDENTIK dengan berkas yang disetujui.' : '\u2716 Berkas ini BERBEDA dari berkas yang disetujui (isi sudah diubah atau ini bukan surat yang sama).';
  o.style.color = ok ? '#157347' : '#b02a37';
});
</script>
<?php endif; ?>
</div><p style="text-align:center"><small>E-Surat &middot; <?= $H(NAMA_INSTANSI) ?></small></p></div></body></html>
