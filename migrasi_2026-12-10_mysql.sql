-- Pembaruan 2026-12-10 (MariaDB/XAMPP): QR verifikasi unik, 2FA, lampiran, notifikasi, log berantai hash, dll.
-- Aman diulang. Migrasi otomatis (MIGRASI_OTOMATIS=true) membuat semuanya saat Anda logout lalu login ulang;
-- file ini hanya untuk yang menjalankan migrasi manual.
USE dokumen_pengadaan;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS sesi_versi INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS email VARCHAR(100) NULL,
  ADD COLUMN IF NOT EXISTS no_wa VARCHAR(20) NULL,
  ADD COLUMN IF NOT EXISTS totp_rahasia VARCHAR(64) NULL,
  ADD COLUMN IF NOT EXISTS totp_aktif TINYINT NOT NULL DEFAULT 0;
ALTER TABLE login_percobaan ADD COLUMN IF NOT EXISTS username VARCHAR(50) NULL;
ALTER TABLE dokumen ADD COLUMN IF NOT EXISTS diputuskan_pada DATETIME NULL;
ALTER TABLE disposisi
  ADD COLUMN IF NOT EXISTS induk_id INT NULL,
  ADD COLUMN IF NOT EXISTS ingat_pada DATE NULL,
  ADD COLUMN IF NOT EXISTS eskalasi_pada DATETIME NULL;
ALTER TABLE arsip
  ADD COLUMN IF NOT EXISTS kode_klasifikasi VARCHAR(30) NULL,
  ADD COLUMN IF NOT EXISTS dimusnahkan_pada DATE NULL,
  ADD COLUMN IF NOT EXISTS ba_pemusnahan VARCHAR(60) NULL;
ALTER TABLE kategori ADD COLUMN IF NOT EXISTS templat TEXT NULL;
ALTER TABLE log_aktivitas
  ADD COLUMN IF NOT EXISTS hash_prev VARCHAR(64) NULL,
  ADD COLUMN IF NOT EXISTS hash VARCHAR(64) NULL;

CREATE TABLE IF NOT EXISTS penomoran(kunci VARCHAR(40) NOT NULL PRIMARY KEY, nilai INT NOT NULL DEFAULT 0) ENGINE=InnoDB;
INSERT IGNORE INTO penomoran(kunci,nilai) VALUES('simpan',0),('log',0);

CREATE TABLE IF NOT EXISTS verifikasi_surat(
  id INT AUTO_INCREMENT PRIMARY KEY, kode VARCHAR(20) NOT NULL UNIQUE, dokumen_id INT NOT NULL,
  penyetuju_id INT NULL, penyetuju VARCHAR(100) NULL, penandatangan VARCHAR(100) NULL, jabatan VARCHAR(100) NULL,
  nomor VARCHAR(50) NULL, hash_file VARCHAR(64) NULL, peringatan VARCHAR(200) NULL,
  dibuat DATETIME NOT NULL, disahkan_pada DATETIME NULL, dicabut_pada DATETIME NULL, KEY idx_verif_dok (dokumen_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS lampiran_surat(
  id INT AUTO_INCREMENT PRIMARY KEY, dokumen_id INT NOT NULL, nama_asli VARCHAR(150) NOT NULL, nama_file VARCHAR(255) NOT NULL,
  ukuran INT NOT NULL DEFAULT 0, oleh INT NULL, created_at DATETIME NOT NULL, KEY idx_lamp_dok (dokumen_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS lampiran_disposisi(
  id INT AUTO_INCREMENT PRIMARY KEY, disposisi_id INT NOT NULL, nama_asli VARCHAR(150) NOT NULL, nama_file VARCHAR(255) NOT NULL,
  ukuran INT NOT NULL DEFAULT 0, created_at DATETIME NOT NULL, KEY idx_lampd_disp (disposisi_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS notif_antrian(
  id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, judul VARCHAR(150) NOT NULL, pesan VARCHAR(500) NOT NULL,
  dibuat DATETIME NOT NULL, terkirim DATETIME NULL, percobaan INT NOT NULL DEFAULT 0, galat VARCHAR(200) NULL, KEY idx_notif_kirim (terkirim)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Nomor agenda tidak boleh kembar. Bila perintah ini gagal, masih ada nomor agenda ganda pada data lama:
--   SELECT no_agenda, COUNT(*) FROM dokumen GROUP BY no_agenda HAVING COUNT(*)>1;
-- perbaiki dulu, lalu jalankan ulang.
CREATE UNIQUE INDEX uq_dokumen_agenda ON dokumen(no_agenda);
