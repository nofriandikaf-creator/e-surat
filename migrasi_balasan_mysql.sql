-- Tautan surat balasan (aman diulang)
USE dokumen_pengadaan;
ALTER TABLE dokumen ADD COLUMN IF NOT EXISTS balasan_untuk INT NULL;
