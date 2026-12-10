-- Tanda tangan (QR) otomatis saat surat keluar disetujui (MariaDB/XAMPP). Aman diulang.
-- Migrasi otomatis juga membuatnya bila MIGRASI_OTOMATIS=true (cukup logout lalu login ulang).
USE dokumen_pengadaan;
ALTER TABLE dokumen
  ADD COLUMN IF NOT EXISTS data_surat MEDIUMTEXT NULL,
  ADD COLUMN IF NOT EXISTS file_tanpa_ttd VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS dihapus_permanen DATETIME NULL;
