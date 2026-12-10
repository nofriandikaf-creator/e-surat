-- ============================================================
-- NOMORI ULANG SURAT mulai 001 (surat TIDAK dihapus)
-- Untuk MariaDB (XAMPP) 10.3+. BACKUP DULU (jalankan backup.bat).
-- Yang diubah:
--   1) Nomor SURAT KELUAR: urut ulang 001, 002, ... per tahun (menurut tanggal surat),
--      bagian lain nomor (kode/bulan/tahun) dibiarkan. Contoh: 007/PB-IM/IV/2026 -> 003/PB-IM/IV/2026
--   2) Nomor AGENDA surat masuk (M-0001/...) dan keluar (K-0001/...) diurut ulang dari awal.
-- Yang TIDAK diubah: nomor SURAT MASUK, karena itu nomor dari pengirim (ikut surat aslinya).
-- Catatan: teks di dalam file PDF yang sudah jadi tidak ikut berubah, hanya data di aplikasi.
-- ============================================================
USE dokumen_pengadaan;

-- Pratinjau (opsional): jalankan dulu untuk melihat nomor baru sebelum UPDATE
-- SELECT id, nomor, tgl_surat,
--   CONCAT(LPAD(ROW_NUMBER() OVER (PARTITION BY YEAR(tgl_surat) ORDER BY tgl_surat, id),3,'0'), SUBSTRING(nomor, LOCATE('/', nomor))) AS nomor_baru
-- FROM dokumen WHERE jenis_surat='keluar' AND LOCATE('/', nomor) > 0;

-- 1) Nomor surat keluar
UPDATE dokumen d
JOIN (
  SELECT id, ROW_NUMBER() OVER (PARTITION BY YEAR(tgl_surat) ORDER BY tgl_surat, id) AS rn
  FROM dokumen
  WHERE jenis_surat = 'keluar' AND LOCATE('/', nomor) > 0
) x ON x.id = d.id
SET d.nomor = CONCAT(LPAD(x.rn, 3, '0'), SUBSTRING(d.nomor, LOCATE('/', d.nomor)));

-- 2) Nomor agenda masuk (M) dan keluar (K), urut per tahun pencatatan
UPDATE dokumen d
JOIN (
  SELECT id, CONCAT(IF(jenis_surat='keluar','K','M'), '-',
         LPAD(ROW_NUMBER() OVER (PARTITION BY IF(jenis_surat='keluar','K','M'), YEAR(created_at) ORDER BY id), 4, '0'),
         '/', YEAR(created_at)) AS na
  FROM dokumen
) y ON y.id = d.id
SET d.no_agenda = y.na;
