-- phpMyAdmin SQL Dump
-- version 5.1.1
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Waktu pembuatan: 27 Nov 2026 pada 14.36
-- Versi server: 10.4.22-MariaDB
-- Versi PHP: 7.4.27

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `dokumen_pengadaan`
--

-- --------------------------------------------------------

--
-- Struktur dari tabel `disposisi`
--

CREATE TABLE `disposisi` (
  `id` int(11) NOT NULL,
  `dokumen_id` int(11) NOT NULL,
  `dari_id` int(11) DEFAULT NULL,
  `ke_id` int(11) NOT NULL,
  `catatan` varchar(255) DEFAULT NULL,
  `status` varchar(10) NOT NULL DEFAULT 'baru',
  `created_at` datetime NOT NULL,
  `grup` int(11) DEFAULT NULL,
  `instruksi` text DEFAULT NULL,
  `sifat` varchar(15) NOT NULL DEFAULT 'biasa',
  `batas_waktu` date DEFAULT NULL,
  `tanggapan` varchar(255) DEFAULT NULL,
  `dibaca_pada` datetime DEFAULT NULL,
  `selesai_pada` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

--
-- Dumping data untuk tabel `disposisi`
--

INSERT INTO `disposisi` (`id`, `dokumen_id`, `dari_id`, `ke_id`, `catatan`, `status`, `created_at`, `grup`, `instruksi`, `sifat`, `batas_waktu`, `tanggapan`, `dibaca_pada`, `selesai_pada`) VALUES
(2, 35, 2, 6, 'siapkan pesanan sesuai surat ini', 'dibaca', '2026-11-19 09:46:32', NULL, NULL, 'biasa', NULL, NULL, NULL, NULL),
(3, 30, 6, 5, 'okemi buat pesanan', 'selesai', '2026-11-26 17:23:30', NULL, NULL, 'biasa', NULL, NULL, NULL, NULL);

-- --------------------------------------------------------

--
-- Struktur dari tabel `dokumen`
--

CREATE TABLE `dokumen` (
  `id` int(11) NOT NULL,
  `nomor` varchar(50) NOT NULL,
  `judul` varchar(200) NOT NULL,
  `kategori_id` int(11) NOT NULL,
  `keterangan` text DEFAULT NULL,
  `nama_file` varchar(255) NOT NULL,
  `status` varchar(20) NOT NULL DEFAULT 'draft',
  `catatan` varchar(255) DEFAULT NULL,
  `dibuat_oleh` int(11) DEFAULT NULL,
  `diputuskan_oleh` int(11) DEFAULT NULL,
  `created_at` datetime NOT NULL,
  `jenis_surat` varchar(10) NOT NULL DEFAULT 'masuk',
  `kerahasiaan` varchar(10) NOT NULL DEFAULT 'biasa',
  `tgl_surat` date DEFAULT NULL,
  `dibaca` tinyint(4) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

--
-- Dumping data untuk tabel `dokumen`
--

INSERT INTO `dokumen` (`id`, `nomor`, `judul`, `kategori_id`, `keterangan`, `nama_file`, `status`, `catatan`, `dibuat_oleh`, `diputuskan_oleh`, `created_at`, `jenis_surat`, `kerahasiaan`, `tgl_surat`, `dibaca`) VALUES
(3, '019/PB-DS/II/2026', 'Permintaan barang', 1, 'Permintaan barang dari PT Dayang Sumbi', '34e626b56afa254b30bb6097b3e125a6.pdf', 'draft', NULL, 5, NULL, '2026-10-13 18:37:15', 'masuk', 'biasa', '2026-02-03', 1),
(4, '031/PB-MH/I/2026', 'permintaan barang', 1, 'Pesanan Barang Dari PT. Mahakam', '79ceca65ebb1adfb5cd3f17280ea91e8.pdf', 'draft', NULL, 5, 2, '2026-10-13 18:39:37', 'masuk', 'biasa', '2026-01-12', 1),
(6, '001/PB-IM/I/2026', 'permintaan barang', 1, 'Permintaan barang dari PT Iskandar Muda', '6af659f68515d0d67fa35cc160cbdfb3.pdf', 'draft', NULL, 5, 2, '2026-10-13 18:47:57', 'keluar', 'biasa', '2026-02-08', 1),
(7, 'skel.001', 'Pemesanan Barang', 3, 'surat pengantaran pesanan alat penyadap POLISI', '1b53b5da63357e0b767e80df4d21294e.pdf', 'diajukan', NULL, 5, NULL, '2026-11-14 16:23:58', 'keluar', 'rahasia', '2026-11-03', 1),
(8, '012/PB-DS/I/2026', 'permintaan barang', 1, 'permintaan barang dari PT Dayang Sumbi', '9bf5c3629fb73b65b577a65a2095e73f.pdf', 'draft', NULL, 2, NULL, '2026-11-18 11:02:38', 'masuk', 'biasa', '2026-01-05', 1),
(9, '003/PB-IM/II/2026', 'Permintaan barang', 1, 'Permintaan Barang Dari PT Iskandar Muda', '6c37eff6ba204d9963ce57c5628673a5.pdf', 'draft', NULL, 2, NULL, '2026-11-18 11:10:07', 'keluar', 'biasa', '2026-02-20', 1),
(10, '004/PB-IM/III/2024', 'Permintaan barang', 1, 'Permintaan Barang Dari PT Iskandar Muda', '2e6bd2da8478b398a3fce331f1374d0a.pdf', 'draft', NULL, 2, NULL, '2026-11-18 11:11:48', 'keluar', 'biasa', '2024-03-06', 1),
(11, '048/PB-MH/II/2026', 'Permintaan barang PT Mahakam', 1, 'Permintaan Barang Dari PT Mahakam ke PT Iskandar Muda', 'ba834b58f4ae53c102a17ea362ff67be.pdf', 'draft', NULL, 2, NULL, '2026-11-18 11:14:13', 'masuk', 'biasa', '2026-02-16', 1),
(12, '005/PB-IM/III/2026', 'Permintaan barang PT Iskandar Muda', 1, 'Permintaan Barang Dari PT Iskandar Muda ke PT Prima Karya', '21ac2d70ea244da377ad739bbfe7ee6e.pdf', 'draft', NULL, 2, NULL, '2026-11-18 11:16:02', 'keluar', 'biasa', '2026-03-17', 1),
(13, '027/PB-DS/III/2026', 'Permintaan barang PT Dayang Sumbi', 1, 'Permintaan Barang Dari PT Dayang Sumbi ke PT Iskandar Muda', '1573a84b66597f6c23746172d94548f9.pdf', 'draft', NULL, 2, NULL, '2026-11-18 11:18:08', 'masuk', 'biasa', '2026-03-02', 1),
(14, '007/PB-IM/VIII/2026', 'Permintaan barang Dari PT Iskandar Muda', 1, 'Permintaan Barang Dari PT Iskandar Muda ke PT Siswa', 'f39b2c523be3e647f789bd7ecfbaf452.pdf', 'draft', NULL, 2, NULL, '2026-11-18 11:19:48', 'keluar', 'biasa', '2026-04-17', 1),
(15, '002/PB-IM/II/2026', 'Pesanan Barang PT. Iskandar Muda', 3, 'Pemesanan Barang PT. Iskandar Muda ke PT. Siswa', '0705793a6b23f1673305eef69c66c957.pdf', 'draft', NULL, 3, NULL, '2026-11-18 11:37:22', 'keluar', 'penting', '2026-02-09', 1),
(16, '012/PB-MHK/II/2026', 'Pesanan Barang PT. Mahakam', 3, 'Pemesanan Barang PT. Mahakam Ke PT. Iskandar Muda', '5342ee11944bece04ad3d9270b963bb5.pdf', 'draft', NULL, 3, NULL, '2026-11-18 11:39:46', 'masuk', 'penting', '2026-02-03', 1),
(17, '006/PB-IM/III/2026', 'Pesanan Barang PT. Iskandar Muda', 3, 'Pemesanan Barang PT. Iskandar Muda ke PT. Prima Karya', '7d62258d4e45dcb42cb73feac96351b4.pdf', 'draft', NULL, 3, NULL, '2026-11-18 11:41:45', 'keluar', 'penting', '2026-03-23', 1),
(18, '007/PB-MTR/III/2026', 'Pesanan Barang PT. Mitra', 3, 'Pemesanan Barang PT. Mitra ke PT. Iskandar Muda', '07967ca9a40f6fc41517083a90d49617.pdf', 'draft', NULL, 3, NULL, '2026-11-18 11:42:55', 'masuk', 'penting', '2026-03-10', 1),
(19, '008/PB-MHK/III/2026', 'Pesanan Barang PT. Mahakam', 3, 'Pemesanan Barang PT. Mahakam ke PT. Iskandar Muda', 'd7f8953c6c709190abaa02e03c43cc6f.pdf', 'draft', NULL, 3, NULL, '2026-11-18 11:45:33', 'masuk', 'penting', '2026-05-18', 1),
(20, '008/PB-IM/V/2026', 'Pesanan Barang PT. Iskandar Muda', 3, 'Pemesana Barang PT. Iskandar Muda ke PT. Siswa', 'b0f9646992ddbcbcf3cc9190a9527570.pdf', 'draft', NULL, 3, NULL, '2026-11-18 11:47:13', 'keluar', 'penting', '2026-05-12', 1),
(21, '009/PB-MTR/VII/2026', 'Pesanan Barang PT. Mitra', 3, 'Pemesanan Barang PT. Mitra ke PT. Iskandar Muda', 'd3822e3bdc80fa487f56021da9480187.pdf', 'draft', NULL, 3, NULL, '2026-11-18 11:48:31', 'masuk', 'penting', '2026-07-06', 1),
(22, '009/PB-IM/VII/2026', 'Pesanan Barang PT. Iskandar Muda', 3, 'Pemesanan Barang PT. Iskandar Muda ke PT. Prima Karya', '0e2555359310d6c0b42c40225356c369.pdf', 'draft', NULL, 3, NULL, '2026-11-18 11:50:50', 'keluar', 'penting', '2026-07-20', 1),
(23, '010/PB-MHK/IX/2026', 'Pesanan Barang PT. Mahakam', 3, 'Pemesanan Barang PT. Mahakam ke PT. Iskandar Muda', 'bac08d2f0a2bc38b342be213e6635fae.pdf', 'draft', NULL, 3, NULL, '2026-11-18 11:52:55', 'masuk', 'penting', '2026-09-22', 1),
(24, '010/PB-IM/IX/2026', 'Pesanan Barang PT. Iskandar Muda', 3, 'Pemesanan Barang PT. Iskandar Muda ke PT. Siswa', 'cc5255ddd271f43f3696407adcb8f67f.pdf', 'diajukan', NULL, 3, NULL, '2026-11-18 11:54:27', 'keluar', 'penting', '2026-09-15', 1),
(25, '021/PHB-IM/X/2026', 'Penawaran Harga Barang', 2, 'Penawaran harga barang kepada PT MAHAKAM', '3a080944da73b3ca742d9a19b2ec6c2d.pdf', 'diajukan', NULL, 5, NULL, '2026-11-18 12:00:04', 'keluar', 'penting', '2026-10-13', 1),
(26, '022/PHB-IM/X/2026', 'Penawaran Harga Barang', 2, 'Penawaran harga barang ke pada PT Parahiyangan', 'fbb251f410f58933bdcf2f318d5d94dc.pdf', 'draft', NULL, 5, NULL, '2026-11-18 12:09:25', 'keluar', 'penting', '2026-10-14', 1),
(27, '023/PHB-IM/X/2026', 'Penawaran Harga Barang', 2, 'Penawaran harga barang kepada PT Mitra', '5e836e94ef214a79123e015d8a196261.pdf', 'draft', NULL, 5, NULL, '2026-11-18 12:12:31', 'keluar', 'penting', '2026-10-15', 1),
(28, '024/PHB-IM/X/2026', 'Penawaran Harga Barang', 2, 'Penawaran harga barang ke PT Mahakam', 'ce6a8516ca6b3bff7d95479ef390f933.pdf', 'draft', NULL, 5, NULL, '2026-11-18 12:13:48', 'keluar', 'penting', '2026-10-16', 1),
(29, '025/PHB-IM/X/2026', 'Penawaran Harga Barang', 2, 'Penawaran harga barang ke PT Mahakam', '8c78a39f30ff40e89df1448d03274374.pdf', 'draft', NULL, 5, NULL, '2026-11-18 12:17:01', 'keluar', 'penting', '2026-10-16', 1),
(30, '001/PHB-PK/X/2026', 'Penawaran Harga Barang', 2, 'Penawaran harga barang dari PT Prima Karya', '179ebbceb015173e6eb300bb656a4b1a.pdf', 'diajukan', NULL, 5, NULL, '2026-11-18 12:19:37', 'masuk', 'penting', '2026-10-08', 0),
(31, '002/PHB-PK/X/2026', 'Penawaran Harga Barang', 2, 'Penawaran harga barang dari PT Prima Karya', 'fa68fe88c5359c049d6943d6c7531c90.pdf', 'draft', NULL, 5, NULL, '2026-11-18 12:21:11', 'masuk', 'penting', '2026-10-09', 1),
(32, '001/PP-SIS/X/2026', 'Penawaran Harga Barang', 2, 'Penawaran harga barang dari PT Siswa', '78b5f4bada92e08442120821728d1c48.pdf', 'draft', NULL, 5, NULL, '2026-11-18 12:22:15', 'masuk', 'penting', '2026-10-10', 1),
(33, '003/PHB-PK/X/2026', 'Penawaran Harga Barang', 2, 'Penawaran harga barang dari PT Siswa', '7f499a85af942a5a41d4c86fefafddb9.pdf', 'draft', NULL, 5, NULL, '2026-11-18 12:23:42', 'masuk', 'penting', '2026-10-10', 1),
(35, '011/SPB/SS/X/2026', 'Surat Pengeriman Barang PT. Siswa', 5, 'berisi dokumen pengiriman barang dari PT.Siswa', '4e275ece6d922fa4e83e92ae19091d24.pdf', 'draft', NULL, 5, NULL, '2026-11-19 07:05:38', 'masuk', 'penting', '2026-10-10', 1);

-- --------------------------------------------------------

--
-- Struktur dari tabel `kategori`
--

CREATE TABLE `kategori` (
  `id` int(11) NOT NULL,
  `nama` varchar(100) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

--
-- Dumping data untuk tabel `kategori`
--

INSERT INTO `kategori` (`id`, `nama`) VALUES
(4, 'Berita Acara'),
(5, 'Dokumen Penerimaan'),
(1, 'Form Permintaan Barang'),
(2, 'Penawaran Vendor'),
(3, 'Purchase Order');

-- --------------------------------------------------------

--
-- Struktur dari tabel `log_aktivitas`
--

CREATE TABLE `log_aktivitas` (
  `id` int(11) NOT NULL,
  `waktu` datetime NOT NULL,
  `user_id` int(11) DEFAULT NULL,
  `nama_user` varchar(100) DEFAULT NULL,
  `aksi` varchar(40) NOT NULL,
  `keterangan` varchar(255) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

--
-- Dumping data untuk tabel `log_aktivitas`
--

INSERT INTO `log_aktivitas` (`id`, `waktu`, `user_id`, `nama_user`, `aksi`, `keterangan`) VALUES
(1, '2026-11-19 06:53:26', 1, 'GOD OF ABSOLUTE WEB', 'Login', 'username=superadmin'),
(2, '2026-11-19 06:54:57', 1, 'GOD OF ABSOLUTE WEB', 'Edit akun sendiri', 'username=superadmin nama=ABSOLUTE WEB'),
(3, '2026-11-19 06:57:12', 5, 'Gita', 'Login', 'username=Gitaa'),
(4, '2026-11-19 07:05:38', 5, 'Gita', 'Simpan dokumen', 'baru: 011 - 011'),
(5, '2026-11-19 07:06:30', 5, 'Gita', 'Simpan dokumen', 'edit: 011 - Surat Pengeriman Barang PT. Siswa'),
(6, '2026-11-19 07:09:04', 5, 'Gita', 'Simpan dokumen', 'edit: 021 - Penawaran Harga Barang'),
(7, '2026-11-19 07:10:08', 5, 'Gita', 'Simpan dokumen', 'edit: 022 - Penawaran Harga Barang'),
(8, '2026-11-19 07:11:15', 5, 'Gita', 'Unduh rekap', '32 surat'),
(9, '2026-11-19 07:12:05', 5, 'Gita', 'Simpan dokumen', 'edit: 010 - Pesanan Barang PT. Iskandar Muda'),
(10, '2026-11-19 07:12:27', 1, 'ABSOLUTE WEB', 'Login', 'username=superadmin'),
(11, '2026-11-19 07:13:18', 1, 'ABSOLUTE WEB', 'Ubah role', 'id=2 role=manajer'),
(12, '2026-11-19 07:13:29', 1, 'ABSOLUTE WEB', 'Ubah role', 'id=2 role=admin'),
(13, '2026-11-19 07:13:41', 1, 'ABSOLUTE WEB', 'Ubah role', 'id=6 role=manajer'),
(14, '2026-11-19 07:13:46', 1, 'ABSOLUTE WEB', 'Ubah role', 'id=4 role=karyawan'),
(15, '2026-11-19 07:14:16', 4, 'Nur Maghfirah', 'Login', 'username=Firaa'),
(16, '2026-11-19 07:18:47', 4, 'Nur Maghfirah', 'Simpan dokumen', 'baru: 011/BA/SK/XI/2026 - Berita Acara Teguran Tertulis'),
(17, '2026-11-19 07:43:21', 2, 'Muh. Guntur', 'Login', 'username=Guntur'),
(18, '2026-11-19 07:44:23', 2, 'Muh. Guntur', 'Simpan dokumen', 'edit: 011 - Surat Pengeriman Barang PT. Siswa'),
(19, '2026-11-19 07:44:37', 1, 'ABSOLUTE WEB', 'Login', 'username=superadmin'),
(20, '2026-11-19 07:44:42', 1, 'ABSOLUTE WEB', 'Ubah role', 'id=2 role=manajer'),
(21, '2026-11-19 07:44:57', 2, 'Muh. Guntur', 'Login', 'username=Guntur'),
(22, '2026-11-19 07:47:39', 2, 'Muh. Guntur', 'Disposisi surat', 'dokumen_id=34 ke_id=3'),
(23, '2026-11-19 07:48:08', 2, 'Muh. Guntur', 'Putusan dokumen', 'id=36 status=disetujui'),
(24, '2026-11-19 07:48:16', 2, 'Muh. Guntur', 'Batal persetujuan', 'id=36'),
(25, '2026-11-19 07:49:00', 1, 'ABSOLUTE WEB', 'Login', 'username=superadmin'),
(26, '2026-11-19 07:49:05', 1, 'ABSOLUTE WEB', 'Ubah role', 'id=4 role=admin'),
(27, '2026-11-19 07:49:08', 1, 'ABSOLUTE WEB', 'Ubah role', 'id=6 role=karyawan'),
(28, '2026-11-19 07:49:18', 1, 'ABSOLUTE WEB', 'Ubah role', 'id=5 role=karyawan'),
(29, '2026-11-19 07:49:53', 1, 'ABSOLUTE WEB', 'Login', 'username=superadmin'),
(30, '2026-11-19 07:50:50', 3, 'Anastasya Ningrum', 'Login', 'username=Anas'),
(31, '2026-11-19 07:51:02', 3, 'Anastasya Ningrum', 'Status disposisi', 'id=1 status=dibaca'),
(32, '2026-11-19 08:24:09', 1, 'ABSOLUTE WEB', 'Login', 'username=superadmin'),
(33, '2026-11-19 08:27:05', 2, 'Muh. Guntur', 'Login', 'username=Guntur'),
(34, '2026-11-19 08:29:34', 5, 'Gita', 'Login', 'username=Gitaa'),
(35, '2026-11-19 08:29:34', 5, 'Gita', 'Login', 'username=Gitaa'),
(36, '2026-11-19 08:29:52', 3, 'Anastasya Ningrum', 'Login', 'username=Anas'),
(37, '2026-11-19 08:32:18', 3, 'Anastasya Ningrum', 'Status disposisi', 'id=1 status=selesai'),
(38, '2026-11-19 08:32:56', 5, 'Gita', 'Login', 'username=Gitaa'),
(39, '2026-11-19 08:34:16', 3, 'Anastasya Ningrum', 'Login', 'username=Anas'),
(40, '2026-11-19 08:38:22', 3, 'Anastasya Ningrum', 'Simpan dokumen', 'baru: 016/BA/SK/XI/2026 - Berita Acara kehilangan inven'),
(41, '2026-11-19 08:38:46', 5, 'Gita', 'Login', 'username=Gitaa'),
(42, '2026-11-19 08:39:19', 2, 'Muh. Guntur', 'Login', 'username=Guntur'),
(43, '2026-11-19 08:39:36', 2, 'Muh. Guntur', 'Putusan dokumen', 'id=37 status=ditolak'),
(44, '2026-11-19 08:40:22', 2, 'Muh. Guntur', 'Login', 'username=Guntur'),
(45, '2026-11-19 08:40:34', 2, 'Muh. Guntur', 'Putusan dokumen', 'id=36 status=ditolak'),
(46, '2026-11-19 08:40:56', 1, 'ABSOLUTE WEB', 'Login', 'username=superadmin'),
(47, '2026-11-19 08:46:54', 2, 'Muh. Guntur', 'Login', 'username=Guntur'),
(48, '2026-11-19 08:49:13', 3, 'Anastasya Ningrum', 'Login', 'username=Anas'),
(49, '2026-11-19 08:52:00', 5, 'Gita', 'Login', 'username=Gitaa'),
(50, '2026-11-19 08:53:50', 3, 'Anastasya Ningrum', 'Login', 'username=Anas'),
(51, '2026-11-19 08:54:54', 2, 'Muh. Guntur', 'Login', 'username=Guntur'),
(52, '2026-11-19 08:56:59', 1, 'ABSOLUTE WEB', 'Login', 'username=superadmin'),
(53, '2026-11-19 09:44:29', 2, 'Muh. Guntur', 'Login', 'username=Guntur'),
(54, '2026-11-19 09:46:32', 2, 'Muh. Guntur', 'Disposisi surat', 'dokumen_id=35 ke_id=6'),
(55, '2026-11-19 09:46:43', 6, 'Andi Fahmi Tasrih', 'Login', 'username=Fahmi'),
(56, '2026-11-19 09:47:04', 6, 'Andi Fahmi Tasrih', 'Status disposisi', 'id=2 status=dibaca'),
(57, '2026-11-19 09:47:49', 2, 'Muh. Guntur', 'Login', 'username=Guntur'),
(58, '2026-11-19 10:20:07', 2, 'Muh. Guntur', 'Login', 'username=Guntur'),
(59, '2026-11-19 11:05:34', 1, 'ABSOLUTE WEB', 'Login', ''),
(60, '2026-11-19 11:23:57', 2, 'Muh. Guntur', 'Login', ''),
(61, '2026-11-24 09:18:47', 1, 'ABSOLUTE WEB', 'Login', ''),
(62, '2026-11-24 10:06:54', 1, 'ABSOLUTE WEB', 'Login', ''),
(63, '2026-11-24 10:12:18', 1, 'ABSOLUTE WEB', 'Login', ''),
(64, '2026-11-24 10:15:30', 2, 'Muh. Guntur', 'Login', ''),
(65, '2026-11-24 10:16:43', 1, 'ABSOLUTE WEB', 'Login', ''),
(66, '2026-11-24 10:19:46', 1, 'ABSOLUTE WEB', 'Hapus dokumen', 'No. 022 - Penawaran Harga Barang'),
(67, '2026-11-24 10:19:49', 1, 'ABSOLUTE WEB', 'Hapus dokumen', 'No. 011/BA/SK/XI/2026 - Berita Acara Teguran Tertulis'),
(68, '2026-11-24 10:19:51', 1, 'ABSOLUTE WEB', 'Hapus dokumen', 'No. 016/BA/SK/XI/2026 - Berita Acara kehilangan inven'),
(69, '2026-11-24 10:22:04', 1, 'ABSOLUTE WEB', 'Login', ''),
(70, '2026-11-24 10:23:28', 2, 'Muh. Guntur', 'Login', ''),
(71, '2026-11-24 12:51:15', 2, 'Muh. Guntur', 'Login', ''),
(72, '2026-11-24 12:54:58', 5, 'Gita', 'Login', ''),
(73, '2026-11-24 12:56:42', 6, 'Andi Fahmi Tasrih', 'Login', ''),
(74, '2026-11-24 12:57:50', 2, 'Muh. Guntur', 'Login', ''),
(75, '2026-11-24 12:58:44', 6, 'Andi Fahmi Tasrih', 'Login', ''),
(76, '2026-11-24 13:00:01', 2, 'Muh. Guntur', 'Login', ''),
(77, '2026-11-25 10:45:30', 1, 'ABSOLUTE WEB', 'Login', ''),
(78, '2026-11-25 12:24:38', 2, 'Muh. Guntur', 'Login', ''),
(79, '2026-11-25 13:30:51', 6, 'Andi Fahmi Tasrih', 'Login', ''),
(80, '2026-11-25 17:36:09', 6, 'Andi Fahmi Tasrih', 'Login', ''),
(81, '2026-11-25 17:37:42', 5, 'Gita', 'Login', ''),
(82, '2026-11-25 18:40:44', 6, 'Andi Fahmi Tasrih', 'Login', ''),
(83, '2026-11-25 18:41:04', 6, 'Andi Fahmi Tasrih', 'Login', ''),
(84, '2026-11-25 18:42:08', 6, 'Andi Fahmi Tasrih', 'Login', ''),
(85, '2026-11-25 18:42:44', 6, 'Andi Fahmi Tasrih', 'Login', ''),
(86, '2026-11-25 18:54:25', 6, 'Andi Fahmi Tasrih', 'Login', ''),
(87, '2026-11-25 18:55:01', 2, 'Muh. Guntur', 'Login', ''),
(88, '2026-11-25 18:55:34', 5, 'Gita', 'Login', ''),
(89, '2026-11-25 18:56:35', 1, 'ABSOLUTE WEB', 'Login', ''),
(90, '2026-11-26 08:25:22', 6, 'Andi Fahmi Tasrih', 'Login', ''),
(91, '2026-11-26 09:00:14', 6, 'Andi Fahmi Tasrih', 'Login', ''),
(92, '2026-11-26 09:02:05', 5, 'Gita', 'Login', ''),
(93, '2026-11-26 09:12:16', 6, 'Andi Fahmi Tasrih', 'Login', ''),
(94, '2026-11-26 09:41:05', 6, 'Andi Fahmi Tasrih', 'Login', ''),
(95, '2026-11-26 09:48:09', 6, 'Andi Fahmi Tasrih', 'Login', ''),
(96, '2026-11-26 09:58:43', 5, 'Gita', 'Login', ''),
(97, '2026-11-26 15:26:46', 5, 'Gita', 'Login', ''),
(98, '2026-11-26 15:37:29', 6, 'Andi Fahmi Tasrih', 'Login', ''),
(99, '2026-11-26 15:37:45', 5, 'Gita', 'Login', ''),
(100, '2026-11-26 15:43:57', 6, 'Andi Fahmi Tasrih', 'Login', ''),
(101, '2026-11-26 15:46:33', 5, 'Gita', 'Login', ''),
(102, '2026-11-26 15:52:11', 5, 'Gita', 'Login', ''),
(103, '2026-11-26 17:00:17', 5, 'Gita', 'Login', ''),
(104, '2026-11-26 17:11:50', 6, 'Andi Fahmi Tasrih', 'Login', ''),
(105, '2026-11-26 17:20:43', 5, 'Gita', 'Login', ''),
(106, '2026-11-26 17:21:46', 6, 'Andi Fahmi Tasrih', 'Login', ''),
(107, '2026-11-26 17:23:48', 5, 'Gita', 'Login', ''),
(108, '2026-11-26 17:24:23', 6, 'Andi Fahmi Tasrih', 'Login', ''),
(109, '2026-11-26 17:25:12', 6, 'Andi Fahmi Tasrih', 'Login', ''),
(110, '2026-11-26 17:38:18', 1, 'ABSOLUTE WEB', 'Login', ''),
(111, '2026-11-26 17:39:00', 5, 'Gita', 'Login', ''),
(112, '2026-11-27 10:21:20', 6, 'Andi Fahmi Tasrih', 'Login', ''),
(113, '2026-11-27 10:24:33', 1, 'ABSOLUTE WEB', 'Login', ''),
(114, '2026-11-27 10:37:59', 3, 'Anastasya Ningrum', 'Login', ''),
(115, '2026-11-27 10:53:56', 2, 'Muh. Guntur', 'Login', '');

-- --------------------------------------------------------

--
-- Struktur dari tabel `users`
--

CREATE TABLE `users` (
  `id` int(11) NOT NULL,
  `nama` varchar(100) NOT NULL,
  `username` varchar(50) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `role` varchar(20) NOT NULL DEFAULT 'admin',
  `aktif` tinyint(4) NOT NULL DEFAULT 1,
  `gagal` int(11) NOT NULL DEFAULT 0,
  `kunci_sampai` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

--
-- Dumping data untuk tabel `users`
--

INSERT INTO `users` (`id`, `nama`, `username`, `password_hash`, `role`, `aktif`, `gagal`, `kunci_sampai`) VALUES
(1, 'ABSOLUTE WEB', 'superadmin', '$2y$10$G/rQ/Gsp6vS2zj.vLR9lMeuDYLADpDxqjnt7MRvAfHnKLBMaqC1rG', 'superadmin', 1, 0, NULL),
(2, 'Muh. Guntur', 'Guntur', '$2y$10$dZri7chANsq1o8WnuGyJyOFr.T47gNsq2hjjJqhZ/1loG63R15P5.', 'admin', 1, 0, NULL),
(3, 'Anastasya Ningrum', 'Anas', '$2y$10$EHy3IaP0Jdn6FTuVia0OteJm4vz0WRv9ezLTv2ObuP2yUMRyg8/Sa', 'admin', 1, 0, NULL),
(4, 'Nur Maghfirah', 'Firaa', '$2y$10$0YGqArPR9vrSHfnW81.NRurtfRb1NAanmk3GAd1GfmXT03pxaoTzu', 'karyawan', 1, 0, NULL),
(5, 'Gita', 'Gitaa', '$2y$10$274PIk2Zg9bwsvHUffv6/Ovd8brlW80sK2BOKuRLVAE4K6BT.P.ny', 'karyawan', 1, 0, NULL),
(6, 'Andi Fahmi Tasrih', 'Fahmi', '$2y$10$gpafyzFkEmko4JZInx.nmO6E6mVE8cbH00N0M4EpmSW8i18d.jpR2', 'manajer', 1, 0, NULL);

--
-- Indexes for dumped tables
--

--
-- Indeks untuk tabel `disposisi`
--
ALTER TABLE `disposisi`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_disposisi_dokumen` (`dokumen_id`),
  ADD KEY `idx_disposisi_ke` (`ke_id`);

--
-- Indeks untuk tabel `dokumen`
--
ALTER TABLE `dokumen`
  ADD PRIMARY KEY (`id`),
  ADD KEY `kategori_id` (`kategori_id`),
  ADD KEY `dibuat_oleh` (`dibuat_oleh`),
  ADD KEY `idx_dokumen_nomor` (`nomor`),
  ADD KEY `idx_dokumen_tgl_surat` (`tgl_surat`),
  ADD KEY `idx_dokumen_jenis` (`jenis_surat`);

--
-- Indeks untuk tabel `kategori`
--
ALTER TABLE `kategori`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `nama` (`nama`);

--
-- Indeks untuk tabel `log_aktivitas`
--
ALTER TABLE `log_aktivitas`
  ADD PRIMARY KEY (`id`);

--
-- Indeks untuk tabel `users`
--
ALTER TABLE `users`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `username` (`username`);

--
-- AUTO_INCREMENT untuk tabel yang dibuang
--

--
-- AUTO_INCREMENT untuk tabel `disposisi`
--
ALTER TABLE `disposisi`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT untuk tabel `dokumen`
--
ALTER TABLE `dokumen`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=38;

--
-- AUTO_INCREMENT untuk tabel `kategori`
--
ALTER TABLE `kategori`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=8;

--
-- AUTO_INCREMENT untuk tabel `log_aktivitas`
--
ALTER TABLE `log_aktivitas`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=116;

--
-- AUTO_INCREMENT untuk tabel `users`
--
ALTER TABLE `users`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=7;

--
-- Ketidakleluasaan untuk tabel pelimpahan (Dumped Tables)
--

--
-- Ketidakleluasaan untuk tabel `dokumen`
--
ALTER TABLE `dokumen`
  ADD CONSTRAINT `dokumen_ibfk_1` FOREIGN KEY (`kategori_id`) REFERENCES `kategori` (`id`),
  ADD CONSTRAINT `dokumen_ibfk_2` FOREIGN KEY (`dibuat_oleh`) REFERENCES `users` (`id`);
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
