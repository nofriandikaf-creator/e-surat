-- ============================================================
-- OPSIONAL tetapi disarankan: batasi hak user aplikasi agar log aktivitas hanya bisa DITAMBAH
-- (tidak bisa diubah/dihapus oleh aplikasi atau oleh penyerang yang membobol aplikasi).
-- Jalankan sebagai root di phpMyAdmin (tab SQL), SETELAH aplikasi dibuka minimal sekali
-- (supaya semua tabel sudah terbentuk) dan SETELAH buat_user_db.sql.
-- Ganti nama database/user bila berbeda.
-- ============================================================
REVOKE SELECT, INSERT, UPDATE, DELETE ON dokumen_pengadaan.* FROM 'esurat_app'@'localhost';

GRANT SELECT, INSERT, UPDATE, DELETE ON dokumen_pengadaan.users              TO 'esurat_app'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON dokumen_pengadaan.kategori           TO 'esurat_app'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON dokumen_pengadaan.dokumen            TO 'esurat_app'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON dokumen_pengadaan.disposisi          TO 'esurat_app'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON dokumen_pengadaan.arsip              TO 'esurat_app'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON dokumen_pengadaan.revisi_dokumen     TO 'esurat_app'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON dokumen_pengadaan.login_percobaan    TO 'esurat_app'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON dokumen_pengadaan.penomoran          TO 'esurat_app'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON dokumen_pengadaan.verifikasi_surat   TO 'esurat_app'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON dokumen_pengadaan.lampiran_surat     TO 'esurat_app'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON dokumen_pengadaan.lampiran_disposisi TO 'esurat_app'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON dokumen_pengadaan.notif_antrian      TO 'esurat_app'@'localhost';
-- log aktivitas: hanya baca dan tambah
GRANT SELECT, INSERT ON dokumen_pengadaan.log_aktivitas TO 'esurat_app'@'localhost';
FLUSH PRIVILEGES;
-- Catatan: bila nanti ada tabel baru pada pembaruan aplikasi, beri hak serupa pada tabel itu.
