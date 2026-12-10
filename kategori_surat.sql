-- Tambah kategori surat umum ke database yang sudah berjalan (aman diulang; kategori lama yang sudah dipakai dokumen tidak dihapus).
USE dokumen_pengadaan;
INSERT IGNORE INTO kategori(nama) VALUES ('Undangan'),('Pemberitahuan'),('Permohonan'),('Surat Tugas'),('Surat Keputusan'),('Surat Edaran'),('Surat Penawaran'),('Surat Balasan');
