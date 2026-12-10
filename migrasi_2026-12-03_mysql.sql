-- Status pengiriman surat keluar (MariaDB/XAMPP). Aman diulang. Migrasi otomatis juga membuatnya bila MIGRASI_OTOMATIS=true.
USE dokumen_pengadaan;
ALTER TABLE dokumen
  ADD COLUMN IF NOT EXISTS status_kirim VARCHAR(10) NOT NULL DEFAULT 'belum',
  ADD COLUMN IF NOT EXISTS tgl_kirim DATE NULL,
  ADD COLUMN IF NOT EXISTS ket_kirim VARCHAR(150) NULL;
