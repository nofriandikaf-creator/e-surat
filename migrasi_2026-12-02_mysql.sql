-- ============================================================
-- Migrasi database E-Surat yang SUDAH ADA ke versi 2026-12-02
-- Untuk MariaDB (XAMPP) 10.3+ . MySQL 8 tidak mendukung "ADD COLUMN IF NOT EXISTS":
-- pada MySQL 8 cukup biarkan migrasi otomatis aplikasi (MIGRASI_OTOMATIS = true) yang bekerja.
-- BACKUP DULU (jalankan backup.bat). Skrip ini aman dijalankan ulang.
-- ============================================================
USE dokumen_pengadaan;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS wajib_ganti TINYINT NOT NULL DEFAULT 0;

ALTER TABLE dokumen
  ADD COLUMN IF NOT EXISTS asal_tujuan VARCHAR(150) NULL,
  ADD COLUMN IF NOT EXISTS lampiran VARCHAR(100) NULL,
  ADD COLUMN IF NOT EXISTS tgl_terima DATE NULL,
  ADD COLUMN IF NOT EXISTS no_agenda VARCHAR(20) NULL,
  ADD COLUMN IF NOT EXISTS dihapus_pada DATETIME NULL,
  ADD COLUMN IF NOT EXISTS dihapus_oleh INT NULL,
  ADD COLUMN IF NOT EXISTS isi_teks MEDIUMTEXT NULL;

CREATE TABLE IF NOT EXISTS arsip(
  id INT AUTO_INCREMENT PRIMARY KEY, dokumen_id INT NOT NULL, lokasi VARCHAR(100) NULL, retensi INT NULL, keterangan VARCHAR(255) NULL,
  diarsipkan_oleh INT NULL, created_at DATETIME NOT NULL, UNIQUE KEY uq_arsip_dokumen(dokumen_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS revisi_dokumen(
  id INT AUTO_INCREMENT PRIMARY KEY, dokumen_id INT NOT NULL, nomor_revisi INT NOT NULL, nama_file VARCHAR(255) NOT NULL,
  diganti_oleh INT NULL, created_at DATETIME NOT NULL, KEY idx_revisi_dokumen (dokumen_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS login_percobaan(
  id INT AUTO_INCREMENT PRIMARY KEY, ip VARCHAR(45) NOT NULL, waktu DATETIME NOT NULL, KEY idx_login_ip (ip)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Isi data baru untuk dokumen yang sudah ada
UPDATE dokumen SET tgl_terima = DATE(created_at) WHERE jenis_surat = 'masuk' AND tgl_terima IS NULL;

-- Nomor agenda: M-0001/2026 (masuk) / K-0001/2026 (keluar), urut per jenis dan tahun pencatatan
UPDATE dokumen d
JOIN (
  SELECT id, CONCAT(IF(jenis_surat='keluar','K','M'), '-',
         LPAD(ROW_NUMBER() OVER (PARTITION BY IF(jenis_surat='keluar','K','M'), YEAR(created_at) ORDER BY id), 4, '0'),
         '/', YEAR(created_at)) AS na
  FROM dokumen
) x ON x.id = d.id
SET d.no_agenda = x.na
WHERE d.no_agenda IS NULL;

-- Catatan: kolom isi_teks dibiarkan kosong. Untuk mengisi indeks pencarian isi PDF dokumen lama,
-- login sebagai superadmin lalu buka menu Log Aktivitas > "Indeks sekarang".
-- Password bawaan (admin123) atau yang lemah otomatis ditandai "wajib ganti" saat pemiliknya login.
