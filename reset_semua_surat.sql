-- ============================================================
-- RESET SEMUA SURAT (data contoh) - penomoran mulai bersih dari 001
-- PERINGATAN: SEMUA surat masuk/keluar, disposisi, arsip, dan riwayat revisi
-- DIHAPUS PERMANEN dan tidak bisa dikembalikan.
-- Yang TETAP ada: akun pengguna, kategori surat, log aktivitas.
-- LANGKAH WAJIB: 1) jalankan backup.bat  2) jalankan skrip ini di phpMyAdmin
--                3) kosongkan folder uploads (lihat catatan di bawah)
-- ============================================================
USE dokumen_pengadaan;

SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE disposisi;
TRUNCATE TABLE arsip;
TRUNCATE TABLE revisi_dokumen;
TRUNCATE TABLE dokumen;   -- ikut mengembalikan ID dan semua nomor agenda ke awal
SET FOREIGN_KEY_CHECKS = 1;

-- Setelah ini surat pertama otomatis bernomor 001/... dan nomor agenda M-0001 / K-0001.
-- Catatan: hapus juga file PDF di folder uploads\ (JANGAN hapus file .htaccess di dalamnya).
