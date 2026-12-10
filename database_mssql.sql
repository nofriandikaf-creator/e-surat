IF DB_ID('dokumen_pengadaan') IS NULL CREATE DATABASE dokumen_pengadaan;
GO
USE dokumen_pengadaan;
GO
CREATE TABLE users(
  id INT IDENTITY(1,1) PRIMARY KEY, nama NVARCHAR(100) NOT NULL, username NVARCHAR(50) NOT NULL UNIQUE,
  password_hash NVARCHAR(255) NOT NULL, role NVARCHAR(20) NOT NULL DEFAULT 'admin', aktif TINYINT NOT NULL DEFAULT 1,
  gagal INT NOT NULL DEFAULT 0, kunci_sampai DATETIME NULL, wajib_ganti TINYINT NOT NULL DEFAULT 0);
CREATE TABLE kategori(id INT IDENTITY(1,1) PRIMARY KEY, nama NVARCHAR(100) NOT NULL UNIQUE);
CREATE TABLE dokumen(
  id INT IDENTITY(1,1) PRIMARY KEY, nomor NVARCHAR(50) NOT NULL, judul NVARCHAR(200) NOT NULL, kategori_id INT NOT NULL,
  keterangan NVARCHAR(MAX) NULL, nama_file NVARCHAR(255) NOT NULL, status NVARCHAR(20) NOT NULL DEFAULT 'draft', catatan NVARCHAR(255) NULL,
  dibuat_oleh INT NULL, diputuskan_oleh INT NULL, jenis_surat NVARCHAR(10) NOT NULL DEFAULT 'masuk', kerahasiaan NVARCHAR(10) NOT NULL DEFAULT 'biasa',
  tgl_surat DATE NULL, created_at DATETIME NOT NULL, dibaca TINYINT NOT NULL DEFAULT 1,
  asal_tujuan NVARCHAR(150) NULL, lampiran NVARCHAR(100) NULL, tgl_terima DATE NULL, no_agenda NVARCHAR(20) NULL,
  dihapus_pada DATETIME NULL, dihapus_oleh INT NULL, isi_teks NVARCHAR(MAX) NULL,
  data_surat NVARCHAR(MAX) NULL, file_tanpa_ttd NVARCHAR(255) NULL, dihapus_permanen DATETIME NULL,
  FOREIGN KEY(kategori_id) REFERENCES kategori(id), FOREIGN KEY(dibuat_oleh) REFERENCES users(id));
CREATE INDEX idx_dokumen_nomor ON dokumen(nomor);
CREATE INDEX idx_dokumen_tgl_surat ON dokumen(tgl_surat);
CREATE INDEX idx_dokumen_jenis ON dokumen(jenis_surat);
CREATE INDEX idx_dokumen_dihapus ON dokumen(dihapus_pada);
CREATE TABLE disposisi(
  id INT IDENTITY(1,1) PRIMARY KEY, dokumen_id INT NOT NULL, dari_id INT NULL, ke_id INT NOT NULL, catatan NVARCHAR(255) NULL,
  status NVARCHAR(10) NOT NULL DEFAULT 'baru', created_at DATETIME NOT NULL, grup INT NULL, instruksi NVARCHAR(MAX) NULL,
  sifat NVARCHAR(15) NOT NULL DEFAULT 'biasa', batas_waktu DATE NULL, tanggapan NVARCHAR(255) NULL, dibaca_pada DATETIME NULL, selesai_pada DATETIME NULL);
CREATE INDEX idx_disposisi_dokumen ON disposisi(dokumen_id);
CREATE INDEX idx_disposisi_ke ON disposisi(ke_id);
CREATE TABLE arsip(id INT IDENTITY(1,1) PRIMARY KEY, dokumen_id INT NOT NULL UNIQUE, lokasi NVARCHAR(100) NULL, retensi INT NULL, keterangan NVARCHAR(255) NULL, diarsipkan_oleh INT NULL, created_at DATETIME NOT NULL);
CREATE TABLE jadwal_retensi(id INT IDENTITY(1,1) PRIMARY KEY, kode NVARCHAR(30) NOT NULL UNIQUE, nama NVARCHAR(150) NOT NULL, aktif_th INT NOT NULL DEFAULT 0, inaktif_th INT NOT NULL DEFAULT 0, nasib NVARCHAR(10) NOT NULL DEFAULT 'musnah', keterangan NVARCHAR(255) NULL);
CREATE TABLE log_aktivitas(id INT IDENTITY(1,1) PRIMARY KEY, waktu DATETIME NOT NULL, user_id INT NULL, nama_user NVARCHAR(100) NULL, aksi NVARCHAR(40) NOT NULL, keterangan NVARCHAR(255) NULL);
CREATE TABLE revisi_dokumen(id INT IDENTITY(1,1) PRIMARY KEY, dokumen_id INT NOT NULL, nomor_revisi INT NOT NULL, nama_file NVARCHAR(255) NOT NULL, diganti_oleh INT NULL, created_at DATETIME NOT NULL);
CREATE INDEX idx_revisi_dokumen ON revisi_dokumen(dokumen_id);
CREATE TABLE login_percobaan(id INT IDENTITY(1,1) PRIMARY KEY, ip NVARCHAR(45) NOT NULL, waktu DATETIME NOT NULL);
CREATE INDEX idx_login_ip ON login_percobaan(ip);
INSERT INTO kategori(nama) VALUES (N'Form Permintaan Barang'),(N'Penawaran Vendor'),(N'Purchase Order'),(N'Berita Acara'),(N'Dokumen Penerimaan');
GO
