-- Menu Retensi Arsip: tabel jadwal retensi (aman diulang).
-- Migrasi otomatis aplikasi membuatnya sendiri saat logout lalu login ulang; file ini hanya untuk migrasi manual.
USE dokumen_pengadaan;

CREATE TABLE IF NOT EXISTS jadwal_retensi(
  id INT AUTO_INCREMENT PRIMARY KEY, kode VARCHAR(30) NOT NULL UNIQUE, nama VARCHAR(150) NOT NULL,
  aktif_th INT NOT NULL DEFAULT 0, inaktif_th INT NOT NULL DEFAULT 0, nasib VARCHAR(10) NOT NULL DEFAULT 'musnah', keterangan VARCHAR(255) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
