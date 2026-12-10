-- Foto profil pengguna (2026-12-11). Dibuat otomatis bila MIGRASI_OTOMATIS=true.
USE dokumen_pengadaan;
ALTER TABLE users ADD foto VARCHAR(80) NULL;
