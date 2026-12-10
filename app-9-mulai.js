const PAGE = document.body.dataset.page;
if (PAGE == "upload" || PAGE == "disposisi") editId = +Q.get("id") || null;
if (PAGE == "user") editId = +Q.get("edit") || null;
view = {
  login: "login",
  dashboard: "dash",
  dokumen: "docs",
  upload: "upload",
  user: editId ? "useredit" : "users",
  akun: "akun",
  kategori: "kat",
  rekap: "rekap",
  agenda: "agenda",
  log: "log",
  sampah: "sampah",
  disposisi: "disp",
  arsip: "arsip",
  retensi: "retensi",
  suratmasuk: "dmasuk",
  suratkeluar: "dkeluar",
  buatsurat: "konsep",
  laporan: "laporan",
  bantuan: "bantuan",
}[PAGE];
start();
