<?php
// ============================================================
// Endpoint fitur tambahan (versi 2026-12-10). Dimuat dari api.php pada cabang default, jadi
// $a, $in, $s, $pdo, need(), visDok(), logAkt() tersedia. Tidak bisa dibuka langsung lewat browser.
// ============================================================
if (!isset($a, $pdo) || !function_exists('need'))
  exit;
$H = fn($t) => htmlspecialchars((string) $t, ENT_QUOTES, 'UTF-8');
$tglOk = fn($v) => preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $v) && checkdate((int) substr($v, 5, 2), (int) substr($v, 8, 2), (int) substr($v, 0, 4));

switch ($a) {

  // ---------- Jadwal retensi arsip ----------
  case 'retensisimpan': // admin / super admin: tambah atau ubah satu baris jadwal retensi
    $u = need(['admin', 'superadmin']);
    $rid = (int) ($in['id'] ?? 0);
    $kode = strtoupper($s('kode'));
    $nama = $s('nama');
    $akt = $s('aktif');
    $ina = $s('inaktif');
    $nasib = $s('nasib') === 'permanen' ? 'permanen' : 'musnah';
    $ket = $s('keterangan');
    if ($kode === '' || !preg_match('#^[A-Z0-9./-]{1,30}$#', $kode))
      fail('Kode klasifikasi wajib diisi (maksimal 30 karakter: huruf, angka, titik, "-" atau "/").');
    if ($nama === '' || mb_strlen($nama) > 150)
      fail('Nama klasifikasi wajib diisi (maksimal 150 karakter).');
    if (!ctype_digit($akt) || !ctype_digit($ina) || (int) $akt > 100 || (int) $ina > 100)
      fail('Masa aktif dan masa inaktif harus berupa angka tahun (0-100).');
    if (mb_strlen($ket) > 255)
      fail('Keterangan maksimal 255 karakter.');
    $dup = q('SELECT id FROM jadwal_retensi WHERE kode=? AND id<>?', [$kode, $rid])->fetch();
    if ($dup)
      fail('Kode klasifikasi ' . $kode . ' sudah ada di jadwal retensi.');
    if ($rid) {
      if (!q('SELECT id FROM jadwal_retensi WHERE id=?', [$rid])->fetch())
        fail('Data jadwal retensi tidak ditemukan.');
      q('UPDATE jadwal_retensi SET kode=?,nama=?,aktif_th=?,inaktif_th=?,nasib=?,keterangan=? WHERE id=?', [$kode, $nama, (int) $akt, (int) $ina, $nasib, $ket === '' ? null : $ket, $rid]);
      logAkt('Ubah jadwal retensi', $kode, $u);
    } else {
      q('INSERT INTO jadwal_retensi(kode,nama,aktif_th,inaktif_th,nasib,keterangan) VALUES(?,?,?,?,?,?)', [$kode, $nama, (int) $akt, (int) $ina, $nasib, $ket === '' ? null : $ket]);
      logAkt('Tambah jadwal retensi', $kode, $u);
    }
    out(['ok' => true]);

  case 'retensihapus': // admin / super admin: hapus satu baris jadwal (arsip yang memakai kodenya tidak ikut terhapus)
    $u = need(['admin', 'superadmin']);
    $rid = (int) ($in['id'] ?? 0);
    $r = q('SELECT kode FROM jadwal_retensi WHERE id=?', [$rid])->fetch();
    if (!$r)
      fail('Data jadwal retensi tidak ditemukan.');
    q('DELETE FROM jadwal_retensi WHERE id=?', [$rid]);
    logAkt('Hapus jadwal retensi', $r['kode'], $u);
    out(['ok' => true]);

  case 'retensicontoh': // admin / super admin: isi jadwal CONTOH bila masih kosong (wajib disesuaikan dengan JRA perusahaan)
    $u = need(['admin', 'superadmin']);
    if ((int) q('SELECT COUNT(*) FROM jadwal_retensi')->fetchColumn() > 0)
      fail('Jadwal retensi sudah berisi data. Contoh hanya dapat dimuat saat jadwal kosong.');
    foreach ([
      ['000', 'Umum (surat edaran, pemberitahuan, undangan)', 1, 2, 'musnah'],
      ['100', 'Pemerintahan dan perizinan', 2, 3, 'permanen'],
      ['400', 'Kesejahteraan sosial dan kegiatan', 1, 2, 'musnah'],
      ['500', 'Perekonomian dan pengadaan', 3, 7, 'musnah'],
      ['800', 'Kepegawaian', 5, 10, 'permanen'],
      ['900', 'Keuangan', 5, 5, 'musnah'],
    ] as $c)
      q('INSERT INTO jadwal_retensi(kode,nama,aktif_th,inaktif_th,nasib,keterangan) VALUES(?,?,?,?,?,?)', [$c[0], $c[1], $c[2], $c[3], $c[4], 'Contoh awal, sesuaikan dengan jadwal retensi arsip perusahaan']);
    logAkt('Muat contoh jadwal retensi', '6 baris', $u);
    out(['ok' => true]);

  // ---------- Tanda tangan QR yang dapat diverifikasi ----------
  case 'kodettd': // manajer: terbitkan kode verifikasi unik untuk QR tanda tangan satu surat keluar
    $u = need(['manajer']);
    $did = (int) ($in['id'] ?? 0);
    $d = q("SELECT id,nomor,data_surat FROM dokumen WHERE id=? AND status='diajukan' AND jenis_surat='keluar' AND dihapus_pada IS NULL", [$did])->fetch();
    if (!$d || empty($d['data_surat']))
      fail('Surat ini tidak dibuat lewat menu Buat Surat atau tidak berstatus diajukan.');
    $ds = json_decode($d['data_surat'], true) ?: [];
    $r = q('SELECT kode FROM verifikasi_surat WHERE dokumen_id=? AND penyetuju_id=? AND hash_file IS NULL AND dicabut_pada IS NULL ORDER BY id DESC', [$did, $u['id']])->fetch();
    if ($r)
      $kode = $r['kode'];
    else {
      $kode = kodeVerif();
      for ($i = 0; $i < 5 && (int) q('SELECT COUNT(*) FROM verifikasi_surat WHERE kode=?', [$kode])->fetchColumn() > 0; $i++)
        $kode = kodeVerif();
      q('INSERT INTO verifikasi_surat(kode,dokumen_id,penyetuju_id,penyetuju,penandatangan,jabatan,nomor,dibuat) VALUES(?,?,?,?,?,?,?,?)', [
        $kode, $did, $u['id'], $u['nama'], mb_substr((string) ($ds['penandatangan'] ?? ''), 0, 100), mb_substr((string) ($ds['jabatan'] ?? ''), 0, 100), $d['nomor'], date('Y-m-d H:i:s'),
      ]);
    }
    $base = urlPublik();
    out([
      'ok' => true, 'kode' => $kode, 'url' => $base . '/verifikasi.php?k=' . $kode,
      'peringatan' => (URL_PUBLIK === '' && urlLokal($base)) ? 'Alamat aplikasi ini (' . $base . ') hanya dapat dibuka dari jaringan kantor. Isi URL_PUBLIK di config.local.php agar QR dapat dipindai penerima surat dari luar.' : null,
    ]);

  // ---------- Verifikasi 2 langkah (TOTP) ----------
  case 'totpmulai':
    $u = need();
    if (!empty($u['totp_aktif']))
      fail('Verifikasi 2 langkah sudah aktif.');
    $rh = totpBaru();
    q('UPDATE users SET totp_rahasia=?,totp_aktif=0 WHERE id=?', [$rh, $u['id']]);
    $uri = 'otpauth://totp/' . rawurlencode(NAMA_INSTANSI . ':' . $u['username']) . '?secret=' . $rh . '&issuer=' . rawurlencode(NAMA_INSTANSI);
    out(['ok' => true, 'rahasia' => $rh, 'uri' => $uri]);

  case 'totpaktif':
    $u = need();
    if (empty($u['totp_rahasia']) || !empty($u['totp_aktif']))
      fail('Mulai pengaturan verifikasi 2 langkah terlebih dahulu.');
    if (!totpCek((string) $u['totp_rahasia'], $s('kode')))
      fail('Kode salah atau kedaluwarsa. Pastikan jam di ponsel Anda tepat.');
    q('UPDATE users SET totp_aktif=1 WHERE id=?', [$u['id']]);
    logAkt('Aktifkan 2FA', $u['username'], $u);
    out(['ok' => true]);

  case 'totpmatikan':
    $u = need();
    if (!password_verify((string) ($in['password'] ?? ''), $u['password_hash']))
      fail('Password salah.');
    if (!empty($u['totp_aktif']) && !totpCek((string) $u['totp_rahasia'], $s('kode')))
      fail('Kode verifikasi salah.');
    q('UPDATE users SET totp_aktif=0,totp_rahasia=NULL WHERE id=?', [$u['id']]);
    logAkt('Matikan 2FA', $u['username'], $u);
    out(['ok' => true]);

  case 'totpreset': // super admin: pengguna kehilangan ponsel/autentikator
    $u = need(['superadmin']);
    $id = (int) ($in['id'] ?? 0);
    if ($id === (int) $u['id'])
      fail('Untuk akun Anda sendiri gunakan menu Akun Saya.');
    $t = q('SELECT username FROM users WHERE id=?', [$id])->fetch();
    if (!$t)
      fail('Akun tidak ditemukan.');
    q('UPDATE users SET totp_aktif=0,totp_rahasia=NULL,sesi_versi=sesi_versi+1 WHERE id=?', [$id]);
    logAkt('Reset 2FA', $t['username'], $u);
    out(['ok' => true]);

  // ---------- Integritas log ----------
  case 'logcek':
    need(['superadmin']);
    out(['ok' => true] + logPeriksa());

  // ---------- Uji notifikasi (super admin) ----------
  case 'ujinotif':
    $u = need(['superadmin']);
    $me = q('SELECT nama,email,no_wa FROM users WHERE id=?', [$u['id']])->fetch();
    $hasil = [];
    if (SMTP_HOST === '' && WA_URL === '')
      fail('Notifikasi belum diatur. Isi SMTP_* dan/atau WA_* di config.local.php.');
    if (SMTP_HOST !== '') {
      try {
        if (trim((string) $me['email']) === '')
          throw new Exception('isi email Anda di Akun Saya dahulu');
        smtpKirim([$me['email']], 'Uji notifikasi E-Surat', 'Ini pesan uji dari E-Surat. Bila Anda membacanya, pengiriman email berfungsi.');
        $hasil[] = 'Email terkirim ke ' . $me['email'];
      } catch (Throwable $e) {
        $hasil[] = 'Email gagal: ' . $e->getMessage();
      }
    }
    if (WA_URL !== '') {
      try {
        waKirim((string) $me['no_wa'], 'Uji notifikasi E-Surat: pengiriman WhatsApp berfungsi.');
        $hasil[] = 'WhatsApp dikirim ke ' . $me['no_wa'];
      } catch (Throwable $e) {
        $hasil[] = 'WhatsApp gagal: ' . $e->getMessage();
      }
    }
    out(['ok' => true, 'hasil' => $hasil]);

  // ---------- Lampiran tambahan pada surat ----------
  case 'lampiranlist':
    $u = need();
    [$vs, $vp] = visDok($u);
    $did = (int) ($_GET['id'] ?? 0);
    if (!q('SELECT d.id FROM dokumen d WHERE d.id=? AND ' . $vs, array_merge([$did], $vp))->fetch())
      fail('Dokumen tidak ditemukan.');
    $o = [];
    foreach (q('SELECT l.id,l.nama_asli,l.ukuran,l.created_at,l.oleh,us.nama AS nama_oleh FROM lampiran_surat l LEFT JOIN users us ON us.id=l.oleh WHERE l.dokumen_id=? ORDER BY l.id', [$did])->fetchAll() as $r)
      $o[] = ['id' => (int) $r['id'], 'nama' => $r['nama_asli'], 'ukuran' => (int) $r['ukuran'], 'tgl' => strtotime((string) $r['created_at']) * 1000, 'oleh_id' => $r['oleh'] === null ? null : (int) $r['oleh'], 'oleh' => $r['nama_oleh']];
    out(['ok' => true, 'lampiran' => $o]);

  case 'lampiranview':
    $u = need();
    [$vs, $vp] = visDok($u);
    $r = q('SELECT l.nama_file,l.nama_asli FROM lampiran_surat l JOIN dokumen d ON d.id=l.dokumen_id WHERE l.id=? AND ' . $vs, array_merge([(int) ($_GET['id'] ?? 0)], $vp))->fetch();
    if (!$r) {
      http_response_code(404);
      exit('File tidak ditemukan');
    }
    kirimBerkasLampiran($r['nama_file'], $r['nama_asli']);

  case 'lampiranunggah': // admin/karyawan: tambah lampiran (PDF, JPG, PNG, DOCX, XLSX)
    $u = need(['admin', 'karyawan']);
    $did = (int) ($_POST['id'] ?? 0);
    [$vs, $vp] = visDok($u);
    $d = q('SELECT d.id,d.nomor,d.status,d.dibuat_oleh FROM dokumen d WHERE d.id=? AND ' . $vs, array_merge([$did], $vp))->fetch();
    if (!$d)
      fail('Dokumen tidak ditemukan.');
    if ($d['status'] === 'disetujui')
      fail('Dokumen yang sudah disetujui tidak dapat ditambah lampiran.');
    if ($u['role'] === 'karyawan' && (int) $d['dibuat_oleh'] !== (int) $u['id'])
      fail('Karyawan hanya dapat menambah lampiran pada dokumen miliknya sendiri.', 403);
    if ((int) q('SELECT COUNT(*) FROM lampiran_surat WHERE dokumen_id=?', [$did])->fetchColumn() >= 10)
      fail('Satu surat maksimal 10 lampiran.');
    [$nm, $asli, $uk] = simpanLampiranUnggahan($_FILES['file'] ?? null);
    q('INSERT INTO lampiran_surat(dokumen_id,nama_asli,nama_file,ukuran,oleh,created_at) VALUES(?,?,?,?,?,?)', [$did, $asli, $nm, $uk, $u['id'], date('Y-m-d H:i:s')]);
    logAkt('Tambah lampiran', 'No. ' . $d['nomor'] . ' - ' . $asli, $u);
    out(['ok' => true]);

  case 'lampiranhapus':
    $u = need(['admin', 'karyawan']);
    [$vs, $vp] = visDok($u);
    $r = q('SELECT l.id,l.nama_file,l.nama_asli,l.oleh,d.nomor,d.status FROM lampiran_surat l JOIN dokumen d ON d.id=l.dokumen_id WHERE l.id=? AND ' . $vs, array_merge([(int) ($in['id'] ?? 0)], $vp))->fetch();
    if (!$r)
      fail('Lampiran tidak ditemukan.');
    if ($r['status'] === 'disetujui')
      fail('Lampiran dokumen yang sudah disetujui tidak dapat dihapus.');
    if ($u['role'] === 'karyawan' && (int) $r['oleh'] !== (int) $u['id'])
      fail('Karyawan hanya dapat menghapus lampiran yang diunggahnya sendiri.', 403);
    q('DELETE FROM lampiran_surat WHERE id=?', [(int) $r['id']]);
    @unlink(UPLOAD_DIR . basename($r['nama_file']));
    logAkt('Hapus lampiran', 'No. ' . $r['nomor'] . ' - ' . $r['nama_asli'], $u);
    out(['ok' => true]);

  // ---------- Lampiran pada laporan tindak lanjut disposisi ----------
  case 'lampirandisp':
    $u = need(['admin', 'karyawan']);
    $p = q('SELECT id,status FROM disposisi WHERE id=? AND ke_id=?', [(int) ($_POST['id'] ?? 0), $u['id']])->fetch();
    if (!$p)
      fail('Disposisi tidak ditemukan.');
    if (in_array($p['status'], ['batal', 'selesai'], true))
      fail('Disposisi ini sudah ditutup.');
    if ((int) q('SELECT COUNT(*) FROM lampiran_disposisi WHERE disposisi_id=?', [(int) $p['id']])->fetchColumn() >= 5)
      fail('Satu laporan disposisi maksimal 5 lampiran.');
    [$nm, $asli, $uk] = simpanLampiranUnggahan($_FILES['file'] ?? null);
    q('INSERT INTO lampiran_disposisi(disposisi_id,nama_asli,nama_file,ukuran,created_at) VALUES(?,?,?,?,?)', [(int) $p['id'], $asli, $nm, $uk, date('Y-m-d H:i:s')]);
    logAkt('Lampiran disposisi', $asli, $u);
    out(['ok' => true]);

  case 'lampirandispview':
    $u = need();
    $r = q('SELECT l.nama_file,l.nama_asli,p.ke_id,p.dari_id FROM lampiran_disposisi l JOIN disposisi p ON p.id=l.disposisi_id WHERE l.id=?', [(int) ($_GET['id'] ?? 0)])->fetch();
    if (!$r || !($u['role'] === 'superadmin' || $u['role'] === 'manajer' || (int) $r['ke_id'] === (int) $u['id'] || (int) $r['dari_id'] === (int) $u['id'])) {
      http_response_code(404);
      exit('File tidak ditemukan');
    }
    kirimBerkasLampiran($r['nama_file'], $r['nama_asli']);

  // ---------- Disposisi lanjutan: penerima meneruskan ke bawahan ----------
  case 'teruskandisp':
    $u = need(['admin', 'karyawan']);
    $p = q('SELECT p.*,k.nomor FROM disposisi p JOIN dokumen k ON k.id=p.dokumen_id WHERE p.id=? AND p.ke_id=? AND k.dihapus_pada IS NULL', [(int) ($in['id'] ?? 0), $u['id']])->fetch();
    if (!$p)
      fail('Disposisi tidak ditemukan.');
    if (in_array($p['status'], ['batal', 'selesai'], true))
      fail('Disposisi yang sudah selesai atau dibatalkan tidak dapat diteruskan.');
    $ids = $in['ke_ids'] ?? [];
    $ids = array_values(array_unique(array_filter(array_map('intval', is_array($ids) ? $ids : []), fn($x) => $x > 0 && $x !== (int) $u['id'])));
    if (!$ids)
      fail('Pilih minimal satu penerima.');
    if (count($ids) > 10)
      fail('Penerima terlalu banyak (maksimal 10 akun).');
    foreach ($ids as $ke) {
      $tj = q('SELECT role FROM users WHERE id=? AND aktif=1', [$ke])->fetch();
      if (!$tj || !in_array($tj['role'], ['admin', 'karyawan'], true))
        fail('Penerima harus akun admin atau karyawan yang aktif.');
    }
    $ct = $s('catatan');
    if (mb_strlen($ct) > 200)
      fail('Catatan maksimal 200 karakter.');
    $ctFull = mb_substr('Diteruskan oleh ' . $u['nama'] . ($ct !== '' ? ': ' . $ct : ''), 0, 255);
    $pdo->beginTransaction();
    try {
      kunciBaris('simpan'); // nomor grup tidak boleh kembar
      $g = (int) q('SELECT COALESCE(MAX(grup),0) FROM disposisi')->fetchColumn() + 1;
      foreach ($ids as $ke)
        q('INSERT INTO disposisi(dokumen_id,dari_id,ke_id,grup,instruksi,sifat,batas_waktu,catatan,status,created_at,induk_id) VALUES(?,?,?,?,?,?,?,?,?,?,?)', [(int) $p['dokumen_id'], $u['id'], $ke, $g, $p['instruksi'], $p['sifat'], $p['batas_waktu'], $ctFull, 'baru', date('Y-m-d H:i:s'), (int) $p['id']]);
      if (in_array($p['status'], ['baru', 'dibaca'], true))
        q("UPDATE disposisi SET status='diproses',dibaca_pada=COALESCE(dibaca_pada,?) WHERE id=?", [date('Y-m-d H:i:s'), (int) $p['id']]);
      $pdo->commit();
    } catch (Throwable $e) {
      if ($pdo->inTransaction())
        $pdo->rollBack();
      fail('Gagal meneruskan disposisi.');
    }
    logAkt('Teruskan disposisi', 'No. ' . $p['nomor'] . ' kepada ' . count($ids) . ' penerima', $u);
    antriNotif($ids, 'Disposisi diteruskan kepada Anda', $u['nama'] . ' meneruskan disposisi surat No. ' . $p['nomor'] . ' kepada Anda' . ($ct !== '' ? '. Catatan: ' . $ct : '.'));
    out(['ok' => true, 'jumlah' => count($ids)]);

  // ---------- Kirim surat keluar lewat email ----------
  case 'kirimemail':
    $u = need(['admin']);
    if (SMTP_HOST === '')
      fail('Email belum diatur. Isi SMTP_* di config.local.php.');
    [$vs, $vp] = visDok($u);
    $dk = q("SELECT d.id,d.nomor,d.judul,d.nama_file FROM dokumen d WHERE d.id=? AND d.jenis_surat='keluar' AND d.status='disetujui' AND d.dihapus_pada IS NULL AND " . $vs, array_merge([(int) ($in['id'] ?? 0)], $vp))->fetch();
    if (!$dk)
      fail('Hanya surat keluar yang sudah disetujui yang dapat dikirim lewat email.');
    $ke = array_values(array_unique(array_filter(preg_split('/[\s,;]+/', (string) ($in['ke'] ?? '')))));
    if (!$ke || count($ke) > 5)
      fail('Isi 1 sampai 5 alamat email tujuan.');
    foreach ($ke as $em)
      if (!filter_var($em, FILTER_VALIDATE_EMAIL))
        fail('Alamat email tidak valid: ' . $em);
    $berkas = UPLOAD_DIR . basename($dk['nama_file']);
    if (!is_file($berkas) || filesize($berkas) > MAX_MB * 1048576)
      fail('File surat tidak ditemukan.');
    $pesan = mb_substr($s('pesan'), 0, 2000);
    $teks = ($pesan !== '' ? $pesan : 'Dengan hormat, bersama email ini kami sampaikan surat resmi terlampir.') . "\n\nNomor : " . $dk['nomor'] . "\nPerihal : " . $dk['judul'] . "\n\nHormat kami,\n" . NAMA_INSTANSI;
    try {
      smtpKirim($ke, 'Surat No. ' . $dk['nomor'] . ' - ' . $dk['judul'], $teks, ['nama' => preg_replace('/[^\w.\-]+/', '_', $dk['nomor']) . '.pdf', 'isi' => file_get_contents($berkas), 'mime' => 'application/pdf']);
    } catch (Throwable $e) {
      fail('Email gagal dikirim: ' . $e->getMessage());
    }
    q('UPDATE dokumen SET status_kirim=?,tgl_kirim=?,ket_kirim=? WHERE id=?', ['dikirim', date('Y-m-d'), mb_substr('Email ke ' . implode(', ', $ke), 0, 150), (int) $dk['id']]);
    logAkt('Kirim surat via email', 'No. ' . $dk['nomor'] . ' ke ' . implode(', ', $ke), $u);
    out(['ok' => true]);

  // ---------- Pemusnahan arsip (berita acara) ----------
  case 'babpemusnahan': // GET: lembar Berita Acara Pemusnahan Arsip (A4, siap cetak)
    $u = need(['admin', 'manajer', 'superadmin']);
    [$vs, $vp] = visDok($u);
    $pilih = array_filter(array_map('intval', explode(',', (string) ($_GET['ids'] ?? ''))));
    $L = [];
    foreach (q('SELECT a.id,a.lokasi,a.retensi,a.kode_klasifikasi,a.created_at,d.nomor,d.judul,d.jenis_surat,d.tgl_surat FROM arsip a JOIN dokumen d ON d.id=a.dokumen_id WHERE a.retensi IS NOT NULL AND a.dimusnahkan_pada IS NULL AND ' . $vs . ' ORDER BY a.id', $vp)->fetchAll() as $r) {
      if (strtotime((string) $r['created_at'] . ' +' . (int) $r['retensi'] . ' years') > time())
        continue;
      if ($pilih && !in_array((int) $r['id'], $pilih, true))
        continue;
      $L[] = $r;
    }
    if (!$L)
      exit('Tidak ada arsip yang jatuh tempo retensi.');
    $no = mb_substr(trim((string) ($_GET['no'] ?? '')), 0, 60);
    $bl = ['', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    $tg = date('j') . ' ' . $bl[(int) date('n')] . ' ' . date('Y');
    $b = '<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Berita Acara Pemusnahan Arsip</title><style>
      @page{size:A4;margin:18mm}body{font:13px/1.5 "Times New Roman",serif;color:#000}h1{font-size:16px;text-align:center;margin:14px 0 2px}
      .kop{text-align:center;border-bottom:3px double #000;padding-bottom:8px}.kop b{font-size:18px}table{width:100%;border-collapse:collapse;margin:12px 0}
      th,td{border:1px solid #000;padding:5px 7px;vertical-align:top}th{background:#eee}.ttd{display:flex;justify-content:space-between;margin-top:30px;text-align:center}
      .ttd div{width:32%}.sp{height:70px}.bar{text-align:right;margin-bottom:8px}@media print{.bar{display:none}}</style></head><body>
      <div class="bar"><button onclick="print()">Cetak / Simpan PDF</button></div>
      <div class="kop"><b>' . $H(strtoupper(NAMA_INSTANSI)) . '</b><br>' . $H(ALAMAT_INSTANSI) . '<br>' . $H(trim((TELP_INSTANSI !== '' ? 'Telp. ' . TELP_INSTANSI : '') . (EMAIL_INSTANSI !== '' ? (TELP_INSTANSI !== '' ? ', ' : '') . 'Email: ' . EMAIL_INSTANSI : ''))) . '</div>
      <h1>BERITA ACARA PEMUSNAHAN ARSIP</h1><div style="text-align:center">Nomor: ' . ($no !== '' ? $H($no) : '........................................') . '</div>
      <p>Pada hari ini, tanggal ' . $H($tg) . ', telah dilakukan pemusnahan arsip yang masa retensinya telah berakhir, dengan daftar sebagai berikut:</p>
      <table><tr><th>No</th><th>Nomor Surat</th><th>Perihal</th><th>Jenis</th><th>Kode Klasifikasi</th><th>Lokasi</th><th>Retensi</th></tr>';
    foreach ($L as $i => $r)
      $b .= '<tr><td>' . ($i + 1) . '</td><td>' . $H($r['nomor']) . '</td><td>' . $H($r['judul']) . '</td><td>' . ($r['jenis_surat'] === 'keluar' ? 'Keluar' : 'Masuk') . '</td><td>' . $H($r['kode_klasifikasi'] ?: '-') . '</td><td>' . $H($r['lokasi'] ?: '-') . '</td><td>' . (int) $r['retensi'] . ' th</td></tr>';
    $b .= '</table><p>Jumlah arsip yang dimusnahkan: <b>' . count($L) . '</b>. Demikian berita acara ini dibuat untuk dipergunakan sebagaimana mestinya.</p>
      <div class="ttd"><div>Pelaksana,<div class="sp"></div>(............................)</div><div>Saksi,<div class="sp"></div>(............................)</div><div>Mengetahui,<div class="sp"></div>(............................)</div></div>
      <p style="font-size:11px;margin-top:24px">Dicetak oleh ' . $H($u['nama']) . ' pada ' . date('d/m/Y H:i') . ' &middot; Dokumen dihasilkan oleh sistem E-Surat.</p></body></html>';
    logAkt('Cetak BA pemusnahan', count($L) . ' arsip' . ($no !== '' ? ', No. ' . $no : ''), $u);
    header('Content-Type: text/html; charset=utf-8');
    echo $b;
    exit;

  case 'catatmusnah': // admin: tandai arsip dimusnahkan (dokumen dipindah ke Tempat Sampah; super admin masih dapat memulihkan)
    $u = need(['admin']);
    [$vs, $vp] = visDok($u);
    $ids = array_values(array_unique(array_filter(array_map('intval', (array) ($in['ids'] ?? [])))));
    $no = mb_substr($s('no_ba'), 0, 60);
    if (!$ids)
      fail('Pilih arsip yang dimusnahkan.');
    if ($no === '')
      fail('Isi nomor berita acara pemusnahan.');
    $n = 0;
    foreach ($ids as $aid) {
      $r = q('SELECT a.id,a.retensi,a.created_at,a.dokumen_id,d.nomor FROM arsip a JOIN dokumen d ON d.id=a.dokumen_id WHERE a.id=? AND a.dimusnahkan_pada IS NULL AND ' . $vs, array_merge([$aid], $vp))->fetch();
      if (!$r || $r['retensi'] === null || strtotime((string) $r['created_at'] . ' +' . (int) $r['retensi'] . ' years') > time())
        continue;
      q('UPDATE arsip SET dimusnahkan_pada=?,ba_pemusnahan=? WHERE id=?', [date('Y-m-d'), $no, $aid]);
      q('UPDATE dokumen SET dihapus_pada=?,dihapus_oleh=? WHERE id=? AND dihapus_pada IS NULL', [date('Y-m-d H:i:s'), $u['id'], (int) $r['dokumen_id']]);
      logAkt('Musnahkan arsip', 'No. ' . $r['nomor'] . ' (BA ' . $no . ')', $u);
      $n++;
    }
    if (!$n)
      fail('Tidak ada arsip yang memenuhi syarat (masa retensi belum berakhir atau sudah dimusnahkan).');
    out(['ok' => true, 'jumlah' => $n]);

  // ---------- Laporan kinerja (persetujuan dan disposisi) ----------
  case 'laporan':
    $u = need(['manajer', 'superadmin']);
    $dari = (string) ($_GET['dari'] ?? date('Y-01-01'));
    $smp = (string) ($_GET['sampai'] ?? date('Y-m-d'));
    if (!$tglOk($dari) || !$tglOk($smp) || $dari > $smp)
      fail('Rentang tanggal tidak valid.');
    $akhir = date('Y-m-d', strtotime($smp . ' +1 day'));
    $jam = fn($a, $b) => max(0, (strtotime((string) $b) - strtotime((string) $a)) / 3600);
    // persetujuan
    $set = 0;
    $tolak = 0;
    $tot = 0;
    $n = 0;
    foreach (q("SELECT status,created_at,diputuskan_pada FROM dokumen WHERE diputuskan_pada IS NOT NULL AND status IN ('disetujui','ditolak') AND dihapus_pada IS NULL AND diputuskan_pada>=? AND diputuskan_pada<?", [$dari, $akhir])->fetchAll() as $r) {
      $r['status'] === 'disetujui' ? $set++ : $tolak++;
      $tot += $jam($r['created_at'], $r['diputuskan_pada']);
      $n++;
    }
    $menunggu = (int) q("SELECT COUNT(*) FROM dokumen WHERE status='diajukan' AND dihapus_pada IS NULL")->fetchColumn();
    // volume surat
    $vol = ['masuk' => 0, 'keluar' => 0];
    foreach (q("SELECT jenis_surat,COUNT(*) AS n FROM dokumen WHERE status<>'draft' AND dihapus_pada IS NULL AND created_at>=? AND created_at<? GROUP BY jenis_surat", [$dari, $akhir])->fetchAll() as $r)
      $vol[$r['jenis_surat'] === 'keluar' ? 'keluar' : 'masuk'] += (int) $r['n'];
    // disposisi per penerima
    $per = [];
    $hari = date('Y-m-d');
    foreach (q("SELECT p.ke_id,b.nama,p.status,p.batas_waktu,p.created_at,p.selesai_pada FROM disposisi p JOIN dokumen k ON k.id=p.dokumen_id LEFT JOIN users b ON b.id=p.ke_id WHERE k.dihapus_pada IS NULL AND p.status<>'batal' AND p.created_at>=? AND p.created_at<?", [$dari, $akhir])->fetchAll() as $r) {
      $k = (int) $r['ke_id'];
      $per[$k] ??= ['id' => $k, 'nama' => $r['nama'] ?: '(akun dihapus)', 'total' => 0, 'selesai' => 0, 'tepat' => 0, 'telat_selesai' => 0, 'telat_berjalan' => 0, 'jam' => 0.0];
      $per[$k]['total']++;
      $batas = empty($r['batas_waktu']) ? null : substr((string) $r['batas_waktu'], 0, 10);
      if ($r['status'] === 'selesai' && !empty($r['selesai_pada'])) {
        $per[$k]['selesai']++;
        $per[$k]['jam'] += $jam($r['created_at'], $r['selesai_pada']);
        if ($batas && substr((string) $r['selesai_pada'], 0, 10) > $batas)
          $per[$k]['telat_selesai']++;
        else
          $per[$k]['tepat']++;
      } elseif ($batas && $batas < $hari)
        $per[$k]['telat_berjalan']++;
    }
    $rows = [];
    foreach ($per as $r) {
      $r['rata_jam'] = $r['selesai'] ? round($r['jam'] / $r['selesai'], 1) : null;
      unset($r['jam']);
      $rows[] = $r;
    }
    usort($rows, fn($x, $y) => $y['total'] <=> $x['total']);
    out(['ok' => true, 'dari' => $dari, 'sampai' => $smp, 'persetujuan' => ['disetujui' => $set, 'ditolak' => $tolak, 'rata_jam' => $n ? round($tot / $n, 1) : null, 'menunggu' => $menunggu], 'volume' => $vol, 'disposisi' => $rows]);
}
