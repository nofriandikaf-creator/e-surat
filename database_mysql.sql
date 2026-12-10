-- ============================================================
-- E-Surat - skema lengkap MySQL / MariaDB (instalasi BARU)
-- Untuk database yang sudah berisi data, JANGAN jalankan file ini.
-- Gunakan migrasi_2026-12-02_mysql.sql, atau biarkan migrasi otomatis aplikasi bekerja.
-- Akun awal dibuat otomatis saat login pertama: superadmin / admin123 (WAJIB diganti saat itu juga).
-- ============================================================
CREATE DATABASE IF NOT EXISTS dokumen_pengadaan CHARACTER SET utf8mb4;
USE dokumen_pengadaan;

CREATE TABLE users(
  id INT AUTO_INCREMENT PRIMARY KEY, nama VARCHAR(100) NOT NULL, username VARCHAR(50) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL, role VARCHAR(20) NOT NULL DEFAULT 'admin', aktif TINYINT NOT NULL DEFAULT 1,
  gagal INT NOT NULL DEFAULT 0, kunci_sampai DATETIME NULL, wajib_ganti TINYINT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE kategori(id INT AUTO_INCREMENT PRIMARY KEY, nama VARCHAR(100) NOT NULL UNIQUE, templat TEXT NULL, kode VARCHAR(10) NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE dokumen(
  id INT AUTO_INCREMENT PRIMARY KEY, nomor VARCHAR(50) NOT NULL, judul VARCHAR(200) NOT NULL, kategori_id INT NOT NULL,
  keterangan TEXT NULL, nama_file VARCHAR(255) NOT NULL, status VARCHAR(20) NOT NULL DEFAULT 'draft', catatan VARCHAR(255) NULL,
  dibuat_oleh INT NULL, diputuskan_oleh INT NULL, created_at DATETIME NOT NULL,
  jenis_surat VARCHAR(10) NOT NULL DEFAULT 'masuk', kerahasiaan VARCHAR(10) NOT NULL DEFAULT 'biasa', tgl_surat DATE NULL,
  dibaca TINYINT NOT NULL DEFAULT 1,
  asal_tujuan VARCHAR(150) NULL, lampiran VARCHAR(100) NULL, tgl_terima DATE NULL, no_agenda VARCHAR(20) NULL,
  dihapus_pada DATETIME NULL, dihapus_oleh INT NULL, isi_teks MEDIUMTEXT NULL,
  status_kirim VARCHAR(10) NOT NULL DEFAULT 'belum', tgl_kirim DATE NULL, ket_kirim VARCHAR(150) NULL,
  data_surat MEDIUMTEXT NULL, file_tanpa_ttd VARCHAR(255) NULL, dihapus_permanen DATETIME NULL,
  KEY idx_dokumen_nomor (nomor), KEY idx_dokumen_tgl_surat (tgl_surat), KEY idx_dokumen_jenis (jenis_surat), KEY idx_dokumen_dihapus (dihapus_pada),
  FOREIGN KEY(kategori_id) REFERENCES kategori(id), FOREIGN KEY(dibuat_oleh) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE disposisi(
  id INT AUTO_INCREMENT PRIMARY KEY, dokumen_id INT NOT NULL, dari_id INT NULL, ke_id INT NOT NULL, catatan VARCHAR(255) NULL,
  status VARCHAR(10) NOT NULL DEFAULT 'baru', created_at DATETIME NOT NULL, grup INT NULL, instruksi TEXT NULL,
  sifat VARCHAR(15) NOT NULL DEFAULT 'biasa', batas_waktu DATE NULL, tanggapan VARCHAR(255) NULL, dibaca_pada DATETIME NULL, selesai_pada DATETIME NULL,
  KEY idx_disposisi_dokumen (dokumen_id), KEY idx_disposisi_ke (ke_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE arsip(
  id INT AUTO_INCREMENT PRIMARY KEY, dokumen_id INT NOT NULL, lokasi VARCHAR(100) NULL, retensi INT NULL, keterangan VARCHAR(255) NULL,
  diarsipkan_oleh INT NULL, created_at DATETIME NOT NULL, UNIQUE KEY uq_arsip_dokumen(dokumen_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE jadwal_retensi(
  id INT AUTO_INCREMENT PRIMARY KEY, kode VARCHAR(30) NOT NULL UNIQUE, nama VARCHAR(150) NOT NULL,
  aktif_th INT NOT NULL DEFAULT 0, inaktif_th INT NOT NULL DEFAULT 0, nasib VARCHAR(10) NOT NULL DEFAULT 'musnah', keterangan VARCHAR(255) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE log_aktivitas(
  id INT AUTO_INCREMENT PRIMARY KEY, waktu DATETIME NOT NULL, user_id INT NULL, nama_user VARCHAR(100) NULL,
  aksi VARCHAR(40) NOT NULL, keterangan VARCHAR(255) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE revisi_dokumen(
  id INT AUTO_INCREMENT PRIMARY KEY, dokumen_id INT NOT NULL, nomor_revisi INT NOT NULL, nama_file VARCHAR(255) NOT NULL,
  diganti_oleh INT NULL, created_at DATETIME NOT NULL, KEY idx_revisi_dokumen (dokumen_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE login_percobaan(
  id INT AUTO_INCREMENT PRIMARY KEY, ip VARCHAR(45) NOT NULL, waktu DATETIME NOT NULL, KEY idx_login_ip (ip)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO kategori(nama) VALUES ('Undangan'),('Pemberitahuan'),('Permohonan'),('Surat Tugas'),('Surat Keputusan'),('Surat Edaran'),('Surat Penawaran'),('Surat Balasan');
