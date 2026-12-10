-- Kode klasifikasi per kategori surat (aman diulang)
USE dokumen_pengadaan;
ALTER TABLE kategori ADD COLUMN IF NOT EXISTS kode VARCHAR(10) NULL;
