-- ============================================================
-- OPSIONAL - perapian data contoh sebelum demo / sidang.
-- Sesuaikan ID dengan data Anda (ID di bawah mengikuti dump 27 Nov 2026), BACKUP dulu, dan jalankan per bagian.
-- Mengubah nomor surat berarti mengubah data resmi: pastikan memang nomornya salah input.
-- ============================================================
USE dokumen_pengadaan;

-- 1) Periksa dulu: nomor surat keluar ganda pada bulan yang sama
SELECT LOWER(nomor) AS nomor, DATE_FORMAT(tgl_surat,'%Y-%m') AS bulan, COUNT(*) AS jumlah
FROM dokumen WHERE jenis_surat='keluar' GROUP BY LOWER(nomor), DATE_FORMAT(tgl_surat,'%Y-%m') HAVING COUNT(*) > 1;

-- 2) Periksa: bulan pada nomor surat keluar tidak sama dengan tanggal surat (contoh: id 14, nomor VIII tetapi tanggal April)
SELECT id, nomor, tgl_surat FROM dokumen WHERE jenis_surat='keluar' AND id IN (7, 14);

-- 3) Kode perusahaan Mahakam tidak konsisten (PB-MH vs PB-MHK) -> samakan menjadi PB-MH
UPDATE dokumen SET nomor = REPLACE(nomor, 'PB-MHK', 'PB-MH') WHERE id IN (16, 19, 23);

-- 4) id 14: sesuaikan bulan pada nomor dengan tanggal surat (17 April 2026 = IV)
UPDATE dokumen SET nomor = '007/PB-IM/IV/2026' WHERE id = 14;

-- 5) id 7: nomor tidak sesuai format ("skel.001") dan keterangan uji coba yang tidak pantas.
--    Ganti nomor dengan nomor yang sebenarnya dan pastikan tidak bentrok dengan hasil query nomor 1).
UPDATE dokumen SET nomor = '001/PB-IM/XI/2026', keterangan = 'Surat pengantar pengiriman pesanan barang' WHERE id = 7;
