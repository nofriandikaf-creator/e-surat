<?php
// Dijalankan terjadwal dari command line (lihat jalankan_pengingat.bat), BUKAN lewat browser:
//   1) mengirim antrian notifikasi email/WhatsApp, 2) membuat pengingat batas waktu disposisi, 3) eskalasi disposisi terlambat ke pemberi disposisi.
if (PHP_SAPI !== 'cli') {
  http_response_code(403);
  exit('Hanya dapat dijalankan dari command line.');
}
$_SERVER['REMOTE_ADDR'] = '127.0.0.1';
require __DIR__ . '/config.php';
$hari = date('Y-m-d');
$besok = date('Y-m-d', strtotime('+1 day'));
$ingat = 0;
$eskalasi = 0;
if (notifAktif()) {
  $rows = q("SELECT p.id,p.ke_id,p.dari_id,p.batas_waktu,p.ingat_pada,p.eskalasi_pada,k.nomor FROM disposisi p JOIN dokumen k ON k.id=p.dokumen_id WHERE p.status IN ('baru','dibaca','diproses') AND p.batas_waktu IS NOT NULL AND k.dihapus_pada IS NULL")->fetchAll();
  foreach ($rows as $r) {
    $b = substr((string) $r['batas_waktu'], 0, 10);
    $sudah = substr((string) ($r['ingat_pada'] ?? ''), 0, 10) === $hari;
    if ($b >= $hari && $b <= $besok && !$sudah) {
      antriNotif([(int) $r['ke_id']], 'Pengingat disposisi', 'Disposisi surat No. ' . $r['nomor'] . ' jatuh tempo ' . ($b === $hari ? 'HARI INI' : 'besok') . ' (' . $b . '). Mohon segera ditindaklanjuti.');
      q('UPDATE disposisi SET ingat_pada=? WHERE id=?', [$hari, (int) $r['id']]);
      $ingat++;
    } elseif ($b < $hari) {
      if (!$sudah) {
        antriNotif([(int) $r['ke_id']], 'Disposisi TERLAMBAT', 'Disposisi surat No. ' . $r['nomor'] . ' sudah melewati batas waktu (' . $b . '). Mohon segera ditindaklanjuti atau lapor kendala.');
        q('UPDATE disposisi SET ingat_pada=? WHERE id=?', [$hari, (int) $r['id']]);
        $ingat++;
      }
      if (empty($r['eskalasi_pada']) && !empty($r['dari_id'])) { // eskalasi sekali ke pemberi disposisi
        $nm = (string) q('SELECT nama FROM users WHERE id=?', [(int) $r['ke_id']])->fetchColumn();
        antriNotif([(int) $r['dari_id']], 'Disposisi terlambat', 'Disposisi surat No. ' . $r['nomor'] . ' kepada ' . ($nm ?: 'penerima') . ' melewati batas waktu (' . $b . ') dan belum selesai.');
        q('UPDATE disposisi SET eskalasi_pada=? WHERE id=?', [date('Y-m-d H:i:s'), (int) $r['id']]);
        $eskalasi++;
      }
    }
  }
}
$kirim = prosesAntrianNotif(60);
q('DELETE FROM notif_antrian WHERE (terkirim IS NOT NULL AND terkirim<?) OR (percobaan>=3 AND dibuat<?)', [date('Y-m-d H:i:s', strtotime('-60 days')), date('Y-m-d H:i:s', strtotime('-60 days'))]);
echo date('c') . " pengingat=$ingat eskalasi=$eskalasi terkirim=$kirim\n";
