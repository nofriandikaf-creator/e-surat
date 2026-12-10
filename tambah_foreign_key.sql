-- ============================================================
-- OPSIONAL: kunci asing (foreign key) agar data tidak "yatim". Jalankan sebagai root, SETELAH backup.
-- Langkah 1: pastikan tidak ada data yatim (semua query di bawah harus mengembalikan 0).
-- ============================================================
USE dokumen_pengadaan;
SELECT COUNT(*) AS yatim_disposisi_dokumen FROM disposisi p LEFT JOIN dokumen d ON d.id=p.dokumen_id WHERE d.id IS NULL;
SELECT COUNT(*) AS yatim_disposisi_ke       FROM disposisi p LEFT JOIN users u ON u.id=p.ke_id WHERE p.ke_id IS NOT NULL AND u.id IS NULL;
SELECT COUNT(*) AS yatim_arsip              FROM arsip a LEFT JOIN dokumen d ON d.id=a.dokumen_id WHERE d.id IS NULL;
SELECT COUNT(*) AS yatim_revisi             FROM revisi_dokumen r LEFT JOIN dokumen d ON d.id=r.dokumen_id WHERE d.id IS NULL;
SELECT COUNT(*) AS yatim_lampiran           FROM lampiran_surat l LEFT JOIN dokumen d ON d.id=l.dokumen_id WHERE d.id IS NULL;
SELECT COUNT(*) AS yatim_verifikasi         FROM verifikasi_surat v LEFT JOIN dokumen d ON d.id=v.dokumen_id WHERE d.id IS NULL;
-- Bila ada yang > 0, hapus barisnya dulu, contoh: DELETE p FROM disposisi p LEFT JOIN dokumen d ON d.id=p.dokumen_id WHERE d.id IS NULL;

-- Langkah 2: pasang kunci asing.
ALTER TABLE disposisi       ADD CONSTRAINT fk_disp_dokumen  FOREIGN KEY (dokumen_id) REFERENCES dokumen(id) ON DELETE CASCADE;
ALTER TABLE arsip           ADD CONSTRAINT fk_arsip_dokumen FOREIGN KEY (dokumen_id) REFERENCES dokumen(id) ON DELETE CASCADE;
ALTER TABLE revisi_dokumen  ADD CONSTRAINT fk_rev_dokumen   FOREIGN KEY (dokumen_id) REFERENCES dokumen(id) ON DELETE CASCADE;
ALTER TABLE lampiran_surat  ADD CONSTRAINT fk_lamp_dokumen  FOREIGN KEY (dokumen_id) REFERENCES dokumen(id) ON DELETE CASCADE;
ALTER TABLE verifikasi_surat ADD CONSTRAINT fk_verif_dokumen FOREIGN KEY (dokumen_id) REFERENCES dokumen(id) ON DELETE CASCADE;
ALTER TABLE lampiran_disposisi ADD CONSTRAINT fk_lampd_disp FOREIGN KEY (disposisi_id) REFERENCES disposisi(id) ON DELETE CASCADE;
-- Akun tidak boleh terhapus bila masih menjadi penerima disposisi (aplikasi kini menonaktifkan, bukan menghapus).
ALTER TABLE disposisi       ADD CONSTRAINT fk_disp_ke       FOREIGN KEY (ke_id) REFERENCES users(id) ON DELETE RESTRICT;
