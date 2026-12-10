-- ============================================================
-- Membuat user MySQL/MariaDB khusus aplikasi (jangan pakai root!)
-- 1) Ganti kedua password di bawah, 2) jalankan sebagai root di phpMyAdmin (tab SQL),
-- 3) salin config.local.php.contoh menjadi config.local.php lalu isi DB_USER dan DB_PASS.
-- ============================================================
CREATE USER IF NOT EXISTS 'esurat_app'@'localhost' IDENTIFIED BY 'GANTI_PASSWORD_APLIKASI';
GRANT SELECT, INSERT, UPDATE, DELETE ON dokumen_pengadaan.* TO 'esurat_app'@'localhost';

-- Hak migrasi otomatis (diperlukan selama MIGRASI_OTOMATIS = true / saat memperbarui versi aplikasi)
GRANT CREATE, ALTER, INDEX ON dokumen_pengadaan.* TO 'esurat_app'@'localhost';

-- User khusus backup (hanya baca)
CREATE USER IF NOT EXISTS 'esurat_backup'@'localhost' IDENTIFIED BY 'GANTI_PASSWORD_BACKUP';
GRANT SELECT, LOCK TABLES, SHOW VIEW, TRIGGER ON dokumen_pengadaan.* TO 'esurat_backup'@'localhost';
FLUSH PRIVILEGES;

-- Setelah database lengkap, set MIGRASI_OTOMATIS = false di config.local.php lalu cabut hak struktur:
-- REVOKE CREATE, ALTER, INDEX ON dokumen_pengadaan.* FROM 'esurat_app'@'localhost'; FLUSH PRIVILEGES;
