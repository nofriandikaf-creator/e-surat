/* ===== Balasan surat, daftar instansi, kode arsip otomatis, mode gelap ===== */
let BALAS = +sessionStorage.getItem("balas") || 0;
sessionStorage.removeItem("balas");
const balasSurat = (id) => { sessionStorage.setItem("balas", id); go("konsep"); };
const kunciNama = (n) => String(n || "").toLowerCase().replace(/[^a-z0-9]/g, "");
function daftarInstansi() {
  const m = new Map();
  db.dokumen.forEach((d) => { const k = kunciNama(d.asal_tujuan); if (k && !m.has(k)) m.set(k, d.asal_tujuan.trim()); });
  return m;
}
const listInstansi = () => `<datalist id="instansi">${[...daftarInstansi().values()].map((n) => `<option value="${esc(n)}">`).join("")}</datalist>`;
const rapikanInstansi = (el) => { el.value = daftarInstansi().get(kunciNama(el.value)) || el.value.trim(); };
function isiTujuan(sel) {
  const d = db.dokumen.find((x) => x.id == sel.value), f = sel.form;
  if (!d || !f) return;
  if (!f.asal_tujuan.value) f.asal_tujuan.value = d.asal_tujuan || "";
  if (!f.judul.value) f.judul.value = ("Balasan: " + d.judul).slice(0, 200);
}
function pilihBalasan(kini) {
  const pilih = kini || BALAS;
  if (BALAS) setTimeout(() => { const s = document.querySelector('select[name="balasan_untuk"]'); if (s) { if (s.form.jenis && s.form.jenis.tagName) s.form.jenis.value = "keluar"; isiTujuan(s); } });
  return `<div><label>Membalas surat masuk (khusus surat keluar, opsional)</label><select name="balasan_untuk" onchange="isiTujuan(this)"><option value="">- bukan balasan -</option>${db.dokumen.filter((d) => d.jenis == "masuk").map((d) => `<option value="${d.id}" ${pilih == d.id ? "selected" : ""}>${esc(d.nomor)} - ${esc(d.judul)}</option>`).join("")}</select></div>`;
}
const adaRiwayat = (d) => d.jenis == "masuk" || d.balasan_untuk;
function riwayat(id) {
  const d = db.dokumen.find((x) => x.id == id),
    m = d.jenis == "masuk" ? d : db.dokumen.find((x) => x.id == d.balasan_untuk);
  if (!m) return toast("Surat masuk asalnya tidak dapat Anda akses.");
  const bls = db.dokumen.filter((x) => x.balasan_untuk == m.id),
    nd = db.disposisi.filter((x) => x.dokumen_id == m.id).length,
    ar = db.arsip.some((a) => a.dokumen_id == m.id);
  const o = document.createElement("div");
  o.className = "ov";
  o.innerHTML = `<div class="dlg"><h3>Riwayat surat</h3><ol class="alur"><li><b>Surat masuk</b> ${esc(m.nomor)}<br><small>${esc(m.judul)} &middot; ${fmtTgl(m.tgl_surat)}</small></li><li><b>Disposisi</b><br><small>${nd ? nd + " disposisi" : "Belum didisposisi"}</small></li><li><b>Balasan</b><br><small>${bls.map((b) => esc(b.nomor) + " (" + esc(b.status) + ")").join("<br>") || "Belum dibalas"}</small></li><li><b>Arsip</b><br><small>${ar ? "Sudah diarsipkan" : "Belum diarsipkan"}</small></li></ol><button class="gray">Tutup</button></div>`;
  o.querySelector("button").onclick = () => o.remove();
  document.body.appendChild(o);
}
function isiKodeArsip(sel) {
  const d = db.dokumen.find((x) => x.id == sel.value),
    k = d && db.kategori.find((x) => x.id == d.kategori_id);
  sel.form.kode_klasifikasi.value = k ? k.kode || k.kode_oto : "";
}
const setelGelap = (v) => document.documentElement.classList.toggle("gelap", v);
try { setelGelap(localStorage.getItem("gelap") == "1"); } catch (e) {}
function gantiTema() {
  const v = !document.documentElement.classList.contains("gelap");
  setelGelap(v);
  try { localStorage.setItem("gelap", v ? "1" : "0"); } catch (e) {}
}

function render() {
  if (me) {
    const x = db.users.find((u) => u.id == me.id && u.aktif);
    if (x) me.role = x.role;
    else me = null;
  }
  document.body.className = me ? "" : "login";
  if (!me) {
    if (view != "login") location.href = ROUTE.login;
    else loginView();
    return;
  }
  if (me.wajib_ganti && view != "akun") {
    msg = "Demi keamanan, Anda wajib mengganti password terlebih dahulu.";
    go("akun");
    return;
  }
  const r = me.role,
    ok = {
      dash: 1,
      docs: 1,
      upload: r == "admin" || r == "karyawan",
      konsep: r == "admin" || r == "karyawan",
      users: r == "superadmin",
      kat: r == "superadmin",
      log: r == "superadmin",
      sampah: r == "superadmin" || r == "admin" || r == "karyawan",
      disp: 1,
      arsip: 1,
      retensi: 1,
      dmasuk: 1,
      dkeluar: 1,
      rekap: r == "admin" || r == "manajer",
      agenda: r == "admin" || r == "manajer",
      akun: 1,
      useredit: r == "superadmin",
      laporan: r == "manajer" || r == "superadmin",
      bantuan: 1,
    };
  if (!ok[view]) {
    go("dash");
    return;
  }
  const isAdm = r == "admin" || r == "karyawan",
    sa = r == "superadmin";
  const M = [
    ["dash", "dash", "Dashboard"],
    ["-", "", "Persuratan"],
    ["g", "inb", "Surat Masuk", [
      ["dmasuk", "Daftar Surat Masuk", "files"],
      ...(isAdm ? [["upload", "Registrasi Surat", "edit", "", "masuk"]] : []),
      ["disp", "Disposisi Surat Masuk", "disp", "", "masuk"],
      ["dmasuk", "Surat Disetujui", "check", "disetujui"],
    ]],
    ["g", "outb", "Surat Keluar", [
      ["dkeluar", "Daftar Surat Keluar", "files"],
      ...(isAdm ? [["konsep", "Buat Surat", "edit"]] : []),
      ...(isAdm ? [["upload", "Upload Surat Final", "upload", "", "keluar"]] : []),
      ["dkeluar", "Disetujui &amp; Pengiriman", "check", "disetujui"],
    ]],
    ["g", "disp", "Disposisi &amp; Persetujuan", [
      ["disp", sa ? "Pantau Disposisi" : "Semua Disposisi", "disp"],
      ["docs", "Menunggu Persetujuan", "clock", "diajukan"],
      ["docs", "Ditolak", "x", "ditolak"],
    ]],
    ["-", "", "Kearsipan"],
    ["g", "arsip", "Arsip Digital", [
      ["arsip", "Daftar Arsip", "arsip"],
      ["arsip", "Arsip Surat Masuk", "files", "", "masuk"],
      ["arsip", "Arsip Surat Keluar", "files", "", "keluar"],
      ["retensi", "Retensi Arsip", "clock"],
      ["retensi", "Jatuh Tempo Retensi", "x", "tempo"],
    ]],
    ...(isAdm || sa ? [["sampah", "trash", "Tempat Sampah"]] : []),
    ...(r == "admin" || r == "manajer"
      ? [["-", "", "Laporan"], ["g", "rekap", "Laporan", [
          ["rekap", "Rekap Surat", "files"],
          ["agenda", "Buku Agenda", "arsip"],
          ...(r == "manajer" ? [["laporan", "Kinerja &amp; Ketepatan Waktu", "check"]] : []),
        ]]]
      : []),
    ...(sa
      ? [
          ["-", "", "Pengaturan"],
          ["g", "users", "Pengguna &amp; Master Data", [
            ["users", "Kelola User", "users"],
            ["kat", "Kategori Dokumen", "kat"],
          ]],
          ["g", "log", "Keamanan", [
            ["log", "Log Aktivitas", "log"],
            ["laporan", "Laporan Kinerja", "check"],
          ]],
        ]
      : []),
    ["-", "", "Akun"],
    ["akun", "akun", "Akun Saya"],
    ["bantuan", "bantuan", "Bantuan"],
  ];
  const cur = SUB || [view, "", ""].join("|"),
    key = (x, g) => (g ? [x[0], x[3] || "", x[4] || ""] : [x[0], "", ""]).join("|");
  const T = {
    dash: "Dashboard",
    docs: "Semua Dokumen",
    upload: editId ? "Edit Dokumen" : SUBJ == "masuk" ? "Registrasi Surat Masuk" : SUBJ == "keluar" ? "Upload Surat Final" : "Upload Dokumen",
    users: "Kelola User",
    akun: "Akun Saya",
    useredit: "Edit User",
    kat: "Kategori Dokumen",
    rekap: "Rekap Surat",
    agenda: "Buku Agenda",
    arsip: SUBJ == "masuk" ? "Arsip Surat Masuk" : SUBJ == "keluar" ? "Arsip Surat Keluar" : "Arsip Dokumen",
    retensi: "Retensi Arsip",
    dmasuk: "Surat Masuk",
    dkeluar: "Surat Keluar",
    konsep: "Buat Surat Keluar",
    log: "Log Aktivitas",
    sampah: "Tempat Sampah",
    laporan: "Laporan Kinerja",
    bantuan: "Bantuan",
    disp: r == "superadmin" ? "Pantau Disposisi" : SUBJ == "masuk" ? "Disposisi Surat Masuk" : "Disposisi Surat",
  };
  const SUBT = {
    dash: "Ringkasan aktivitas persuratan Anda",
    docs: "Seluruh surat masuk dan surat keluar",
    dmasuk: "Surat yang diterima perusahaan",
    dkeluar: "Surat yang dikirim ke pihak luar",
    konsep: "Isi data surat, PDF berkop dibuat otomatis",
    upload: "Isi data surat lalu unggah file PDF-nya",
    arsip: "Penyimpanan surat jangka panjang",
    retensi: "Jadwal retensi dan status masa simpan arsip",
    rekap: "Rekap seluruh surat masuk dan keluar, unduh dalam Excel",
    agenda: "Buku agenda surat masuk dan keluar, unduh Excel atau cetak",
    disp: r == "superadmin" ? "Pantau seluruh disposisi dan progresnya" : "Instruksi dan tindak lanjut surat",
    users: "Kelola akun, peran, dan status pengguna",
    useredit: "Ubah data akun pengguna",
    kat: "Kelola kategori surat",
    log: "Jejak aktivitas semua pengguna",
    sampah: "Dokumen yang telah dihapus",
    laporan: "Waktu persetujuan dan ketepatan waktu disposisi",
    akun: "Profil dan keamanan akun Anda",
    bantuan: "Panduan singkat memakai E-Surat sesuai peran Anda",
  };
  $("#app").innerHTML =
    `<div class="shell"><aside class="side"><div class="brand"><div class="bl"><img src="logo.png?v=20261211c" alt="E-Surat"></div></div>
  ${M.map((m) => {
    if (m[0] == "-") return `<div class="side-h">${m[2]}</div>`;
    if (m[0] == "g") {
      const on = m[3].some((c) => key(c, 1) == cur);
      return `<div class="grp${on ? " open" : ""}"><a class="gh${on ? " has" : ""}" onclick="this.parentNode.classList.toggle('open')"><i>${ico(m[1])}</i>${m[2]}<em>▾</em></a><div class="sub">${m[3].map((c) => `<a class="${key(c, 1) == cur ? "on" : ""}" onclick="nav('${c[0]}','${c[3] || ""}','${c[4] || ""}')"><i>${ico(c[2], 17)}</i>${c[1]}</a>`).join("")}</div></div>`;
    }
    return `<a class="${key(m) == cur ? "on" : ""}" onclick="go('${m[0]}')"><i>${ico(m[1])}</i>${m[2]}</a>`;
  }).join("")}
  <a class="out" onclick="logout()"><i>${ico("out")}</i>Logout</a></aside><div class="scrim" onclick="closeSide()"></div>
  <section class="main"><header><button class="menu-btn" onclick="document.querySelector('.side').classList.toggle('open')" aria-label="Buka menu">${ico("menu", 22)}</button><h1>${T[view]}<small>${SUBT[view] || ""}</small></h1>
  <div class="sbox">${ico("search", 18)}<input class="search" type="search" autocomplete="off" aria-label="Cari surat" placeholder="Cari nomor / judul / isi surat" value="${esc(filt.q)}" onkeydown="cariEnter(event,this)"></div>
  <button class="gray tema" onclick="gantiTema()" title="Mode gelap / terang" aria-label="Mode gelap atau terang">&#9680;</button>${bell()}<div class="user">${avatar(db.users.find((u) => u.id == me.id) || me)}<div><b>${esc(me.nama)}</b><small>${r}</small></div></div></header>
  ${window[view]()}</section></div>`;
  respTables();
  if (view == "konsep") initKonsep();
  if (msg) {
    toast(msg);
    msg = "";
  }
}
const IC_USER =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7z"/></svg>';
const IC_LOCK =
  '<svg viewBox="0 0 24 24" width="16" height="16"><rect x="5" y="11" width="14" height="10" rx="2" fill="currentColor"/><path d="M8 11V8a4 4 0 018 0v3" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
const EYE =
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const EYEOFF =
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/><path d="M3 3l18 18"/></svg>';
function togglePw() {
  const i = $("#pw"),
    b = $(".eye"),
    show = i.type == "password";
  i.type = show ? "text" : "password";
  b.innerHTML = show ? EYEOFF : EYE;
  b.title = show ? "Sembunyikan password" : "Tampilkan password";
}
/* Ilustrasi kantor beranimasi (SVG + SMIL): arsip, mengetik, stempel, kurir */
const OFFICE_SVG = `<svg class="of" viewBox="0 20 780 452" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Ilustrasi suasana kantor: pegawai mengarsip, mengetik, dan mengecap surat" font-family="Inter,Segoe UI,sans-serif">
<defs><radialGradient id="of-glow" cx="50%" cy="45%" r="42%"><stop offset="0" stop-color="#ffffff" stop-opacity=".28"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient></defs>
<g transform="translate(398,104)"><circle r="34" fill="#fff"/><circle r="34" fill="none" stroke="#2f6bff" stroke-width="5"/><rect x="-1.2" y="-29" width="2.4" height="5" fill="#7d8fc0" transform="rotate(0)"/><rect x="-1.2" y="-29" width="2.4" height="5" fill="#7d8fc0" transform="rotate(30)"/><rect x="-1.2" y="-29" width="2.4" height="5" fill="#7d8fc0" transform="rotate(60)"/><rect x="-1.2" y="-29" width="2.4" height="5" fill="#7d8fc0" transform="rotate(90)"/><rect x="-1.2" y="-29" width="2.4" height="5" fill="#7d8fc0" transform="rotate(120)"/><rect x="-1.2" y="-29" width="2.4" height="5" fill="#7d8fc0" transform="rotate(150)"/><rect x="-1.2" y="-29" width="2.4" height="5" fill="#7d8fc0" transform="rotate(180)"/><rect x="-1.2" y="-29" width="2.4" height="5" fill="#7d8fc0" transform="rotate(210)"/><rect x="-1.2" y="-29" width="2.4" height="5" fill="#7d8fc0" transform="rotate(240)"/><rect x="-1.2" y="-29" width="2.4" height="5" fill="#7d8fc0" transform="rotate(270)"/><rect x="-1.2" y="-29" width="2.4" height="5" fill="#7d8fc0" transform="rotate(300)"/><rect x="-1.2" y="-29" width="2.4" height="5" fill="#7d8fc0" transform="rotate(330)"/><g><rect x="-2" y="-18" width="4" height="20" rx="2" fill="#0b1c6b"/><animateTransform attributeName="transform" type="rotate" values="0 0 0;360 0 0" keyTimes="0;1" dur="240s" repeatCount="indefinite"/></g><g><rect x="-1.5" y="-26" width="3" height="28" rx="1.5" fill="#2f6bff"/><animateTransform attributeName="transform" type="rotate" values="0 0 0;360 0 0" keyTimes="0;1" dur="20s" repeatCount="indefinite"/></g><circle r="3.5" fill="#ff7a59"/></g>
<g><rect x="60" y="168" width="250" height="7" rx="3" fill="#dbe7ff"/>
<rect x="70" y="124" width="17" height="44" rx="3" fill="#ff9f43"/><rect x="74" y="132" width="9" height="4" rx="2" fill="#fff" fill-opacity=".7"/>
<rect x="91" y="130" width="17" height="38" rx="3" fill="#34d399"/><rect x="95" y="138" width="9" height="4" rx="2" fill="#fff" fill-opacity=".7"/>
<rect x="112" y="122" width="17" height="46" rx="3" fill="#7dd3fc"/><rect x="116" y="130" width="9" height="4" rx="2" fill="#fff" fill-opacity=".7"/>
<rect x="133" y="132" width="17" height="36" rx="3" fill="#fcd34d"/><rect x="137" y="140" width="9" height="4" rx="2" fill="#fff" fill-opacity=".7"/>
<rect x="154" y="126" width="17" height="42" rx="3" fill="#a5b4fc"/><rect x="158" y="134" width="9" height="4" rx="2" fill="#fff" fill-opacity=".7"/>
<rect x="175" y="128" width="17" height="40" rx="3" fill="#ff7a9a"/><rect x="179" y="136" width="9" height="4" rx="2" fill="#fff" fill-opacity=".7"/>
<rect x="196" y="122" width="17" height="46" rx="3" fill="#7dd3fc"/><rect x="200" y="130" width="9" height="4" rx="2" fill="#fff" fill-opacity=".7"/>
<rect x="217" y="130" width="17" height="38" rx="3" fill="#34d399"/><rect x="221" y="138" width="9" height="4" rx="2" fill="#fff" fill-opacity=".7"/>
<rect x="238" y="124" width="17" height="44" rx="3" fill="#ff9f43"/><rect x="242" y="132" width="9" height="4" rx="2" fill="#fff" fill-opacity=".7"/>
<g transform="translate(272,168)"><path d="M-12 0 L-9 -22 H9 L12 0Z" fill="#ff9f43"/><path d="M0 -22 C-18 -34 -22 -52 -8 -60 C-4 -46 0 -36 0 -22Z" fill="#34d399"/><path d="M0 -22 C16 -36 24 -50 12 -62 C4 -48 2 -36 0 -22Z" fill="#10b981"/><path d="M0 -22 C-2 -40 4 -54 0 -66 C-6 -52 -4 -38 0 -22Z" fill="#6ee7b7"/><animateTransform attributeName="transform" type="rotate" values="-2 0 0;2 0 0;-2 0 0" keyTimes="0;0.5;1" dur="5s" repeatCount="indefinite" calcMode="spline" keySplines="0.42 0 0.28 1;0.42 0 0.28 1"/></g></g>
<g><rect x="530" y="62" width="200" height="134" rx="10" fill="#fff"/><rect x="530" y="62" width="200" height="134" rx="10" fill="none" stroke="#dbe7ff" stroke-width="5"/>
<rect x="546" y="76" width="64" height="40" rx="3" fill="#fef3c7"/><rect x="552" y="84" width="40" height="4" rx="2" fill="#fcd34d"/><rect x="552" y="93" width="48" height="4" rx="2" fill="#fcd34d"/><rect x="552" y="102" width="30" height="4" rx="2" fill="#fcd34d"/><circle cx="578" cy="76" r="3" fill="#ff7a59"/>
<rect x="622" y="76" width="50" height="40" rx="3" fill="#d1fae5"/><path d="M632 106 l8 -10 l7 6 l9 -14 l8 8" stroke="#10b981" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="647" cy="76" r="3" fill="#2f6bff"/>
<rect x="684" y="76" width="32" height="40" rx="3" fill="#fce7f3"/><circle cx="700" cy="90" r="7" fill="#ff7a9a"/><rect x="690" y="102" width="20" height="4" rx="2" fill="#ff7a9a"/>
<rect x="550" y="144" width="14" height="26" rx="3" fill="#2f6bff"><animate attributeName="height" values="26;44;32;26" keyTimes="0;0.33;0.66;1" dur="6s" repeatCount="indefinite"/><animate attributeName="y" values="144;126;138;144" keyTimes="0;0.33;0.66;1" dur="6s" repeatCount="indefinite"/></rect>
<rect x="574" y="130" width="14" height="40" rx="3" fill="#22d3ee"><animate attributeName="height" values="40;30;46;40" keyTimes="0;0.33;0.66;1" dur="6s" repeatCount="indefinite"/><animate attributeName="y" values="130;140;124;130" keyTimes="0;0.33;0.66;1" dur="6s" repeatCount="indefinite"/></rect>
<rect x="598" y="148" width="14" height="22" rx="3" fill="#2f6bff"><animate attributeName="height" values="22;38;28;22" keyTimes="0;0.33;0.66;1" dur="6s" repeatCount="indefinite"/><animate attributeName="y" values="148;132;142;148" keyTimes="0;0.33;0.66;1" dur="6s" repeatCount="indefinite"/></rect>
<rect x="622" y="126" width="14" height="44" rx="3" fill="#22d3ee"><animate attributeName="height" values="44;28;40;44" keyTimes="0;0.33;0.66;1" dur="6s" repeatCount="indefinite"/><animate attributeName="y" values="126;142;130;126" keyTimes="0;0.33;0.66;1" dur="6s" repeatCount="indefinite"/></rect>
<rect x="646" y="140" width="14" height="30" rx="3" fill="#2f6bff"><animate attributeName="height" values="30;46;34;30" keyTimes="0;0.33;0.66;1" dur="6s" repeatCount="indefinite"/><animate attributeName="y" values="140;124;136;140" keyTimes="0;0.33;0.66;1" dur="6s" repeatCount="indefinite"/></rect>
<rect x="544" y="170" width="150" height="3" rx="1.5" fill="#c7d5f8"/></g>
<rect x="60" y="262" width="130" height="208" rx="10" fill="#c9d8fb"/><rect x="64" y="266" width="122" height="200" rx="8" fill="#b4c6f3"/>
<g><rect x="68" y="270" width="114" height="44" rx="6" fill="#eef3ff"/><rect x="68" y="306" width="114" height="8" rx="4" fill="#d7e3fb"/><rect x="104" y="280" width="42" height="12" rx="3" fill="#fff" stroke="#c7d5f8"/><rect x="112" y="284" width="26" height="3" rx="1.5" fill="#9db3ea"/><rect x="110" y="297" width="30" height="6" rx="3" fill="#7d8fc0"/></g>
<g><rect x="68" y="318" width="114" height="44" rx="6" fill="#eef3ff"/><rect x="68" y="354" width="114" height="8" rx="4" fill="#d7e3fb"/><rect x="104" y="328" width="42" height="12" rx="3" fill="#fff" stroke="#c7d5f8"/><rect x="112" y="332" width="26" height="3" rx="1.5" fill="#9db3ea"/><rect x="110" y="345" width="30" height="6" rx="3" fill="#7d8fc0"/></g>
<g><rect x="68" y="414" width="114" height="44" rx="6" fill="#eef3ff"/><rect x="68" y="450" width="114" height="8" rx="4" fill="#d7e3fb"/><rect x="104" y="424" width="42" height="12" rx="3" fill="#fff" stroke="#c7d5f8"/><rect x="112" y="428" width="26" height="3" rx="1.5" fill="#9db3ea"/><rect x="110" y="441" width="30" height="6" rx="3" fill="#7d8fc0"/></g>
<rect x="68" y="366" width="114" height="16" rx="3" fill="#0f1f66"/><rect x="76" y="369" width="18" height="11" rx="2" fill="#ff9f43"/><rect x="104" y="369" width="18" height="11" rx="2" fill="#34d399"/><rect x="132" y="369" width="18" height="11" rx="2" fill="#fcd34d"/><rect x="158" y="369" width="18" height="11" rx="2" fill="#ff7a9a"/><g><animateTransform attributeName="transform" type="translate" values="0 0;0 0;0 13;0 13;0 0;0 0" keyTimes="0;0.12;0.24;0.58;0.7;1" dur="8s" repeatCount="indefinite" calcMode="spline" keySplines="0.42 0 0.28 1;0.42 0 0.28 1;0.42 0 0.28 1;0.42 0 0.28 1;0.42 0 0.28 1"/><rect x="68" y="366" width="114" height="44" rx="6" fill="#eef3ff"/><rect x="68" y="402" width="114" height="8" rx="4" fill="#d7e3fb"/><rect x="104" y="376" width="42" height="12" rx="3" fill="#fff" stroke="#c7d5f8"/><rect x="112" y="380" width="26" height="3" rx="1.5" fill="#9db3ea"/><rect x="110" y="393" width="30" height="6" rx="3" fill="#7d8fc0"/></g>
<g transform="translate(258,470) scale(1)"><rect x="-14" y="-72" width="12" height="64" rx="4" fill="#1e2a78"/><rect x="2" y="-72" width="12" height="64" rx="4" fill="#1e2a78"/><rect x="-21" y="-9" width="19" height="9" rx="4.5" fill="#0b1a5c"/><rect x="2" y="-9" width="19" height="9" rx="4.5" fill="#0b1a5c"/><rect x="-22" y="-130" width="44" height="64" rx="16" fill="#ffffff"/><rect x="-5" y="-137" width="10" height="9" fill="#f3c9a5"/><circle cx="-1" cy="-152" r="17" fill="#f3c9a5"/><path d="M-19 -155 C-21 -178 15 -180 16 -156 C9 -164 -9 -166 -19 -155Z" fill="#1b1f3b"/><circle cx="-10" cy="-151" r="1.9" fill="#1b1f3b"/><circle cx="0" cy="-151" r="1.9" fill="#1b1f3b"/><path d="M-10 -144 q5 4 9 0" stroke="#7a3b2a" stroke-width="1.6" fill="none" stroke-linecap="round"/><g transform="translate(-16,-118)"><g><animateTransform attributeName="transform" type="rotate" values="0 0 0;0 0 0;76 0 0;76 0 0;0 0 0;0 0 0" keyTimes="0;0.25;0.38;0.52;0.62;1" dur="8s" repeatCount="indefinite" calcMode="spline" keySplines="0.42 0 0.28 1;0.42 0 0.28 1;0.42 0 0.28 1;0.42 0 0.28 1;0.42 0 0.28 1"/><rect x="-5" y="-3" width="10" height="69" rx="5" fill="#ffffff"/><circle cy="66" r="6.5" fill="#f3c9a5"/><g><animate attributeName="opacity" values="1;1;0;0;1;1" keyTimes="0;0.44;0.48;0.82;0.9;1" dur="8s" repeatCount="indefinite"/><rect x="-13" y="56" width="26" height="32" rx="3" fill="#ff9f43"/><rect x="-13" y="56" width="12" height="6" rx="2" fill="#f97316"/><rect x="-8" y="74" width="16" height="3" rx="1.5" fill="#fff" fill-opacity=".8"/></g></g></g><g transform="translate(16,-118)"><g><animateTransform attributeName="transform" type="rotate" values="-4 0 0;4 0 0;-4 0 0" keyTimes="0;0.5;1" dur="4s" repeatCount="indefinite" calcMode="spline" keySplines="0.42 0 0.28 1;0.42 0 0.28 1"/><rect x="-5" y="-3" width="10" height="55" rx="5" fill="#ffffff"/><circle cy="52" r="6.5" fill="#f3c9a5"/></g></g></g>
<rect x="300" y="368" width="186" height="10" rx="4" fill="#f4f7ff"/><rect x="306" y="378" width="66" height="92" rx="4" fill="#c9d6f7"/><rect x="312" y="386" width="54" height="36" rx="4" fill="#dbe5fb"/><rect x="312" y="428" width="54" height="36" rx="4" fill="#dbe5fb"/><rect x="333" y="400" width="12" height="4" rx="2" fill="#7d8fc0"/><rect x="333" y="442" width="12" height="4" rx="2" fill="#7d8fc0"/><rect x="474" y="378" width="8" height="92" rx="3" fill="#c9d6f7"/>
<rect x="512" y="334" width="12" height="82" rx="6" fill="#ff9f43"/><rect x="470" y="410" width="54" height="10" rx="5" fill="#ff9f43"/><rect x="494" y="420" width="6" height="40" fill="#7d8fc0"/><rect x="474" y="458" width="46" height="6" rx="3" fill="#7d8fc0"/><circle cx="476" cy="468" r="4" fill="#4b5d97"/><circle cx="518" cy="468" r="4" fill="#4b5d97"/>
<rect x="448" y="404" width="56" height="14" rx="7" fill="#1e2a78"/><rect x="448" y="404" width="14" height="58" rx="6" fill="#1e2a78"/><rect x="438" y="458" width="26" height="10" rx="5" fill="#0b1a5c"/>
<rect x="478" y="350" width="44" height="64" rx="16" fill="#7dd3fc"/><rect x="494" y="342" width="10" height="9" fill="#c68e63"/><circle cx="496" cy="326" r="17" fill="#c68e63"/><circle cx="504" cy="305" r="8" fill="#3a2a22"/><path d="M478 324 C476 299 514 299 513 324 C506 312 488 311 478 324Z" fill="#3a2a22"/><circle cx="487" cy="327" r="1.9" fill="#1b1f3b"/><circle cx="497" cy="327" r="1.9" fill="#1b1f3b"/><path d="M487 334 q5 4 9 0" stroke="#7a3b2a" stroke-width="1.6" fill="none" stroke-linecap="round"/>
<g transform="translate(488,362)"><g><animateTransform attributeName="transform" type="rotate" values="80 0 0;70 0 0;80 0 0" keyTimes="0;0.5;1" dur="0.5s" repeatCount="indefinite"/><rect x="-5" y="-3" width="10" height="47" rx="5" fill="#7dd3fc"/><circle cy="44" r="6.5" fill="#c68e63"/></g></g><g transform="translate(494,364)"><g><animateTransform attributeName="transform" type="rotate" values="72 0 0;82 0 0;72 0 0" keyTimes="0;0.5;1" dur="0.5s" repeatCount="indefinite"/><rect x="-5" y="-3" width="10" height="47" rx="5" fill="#38bdf8"/><circle cy="44" r="6.5" fill="#c68e63"/></g></g>
<rect x="372" y="358" width="14" height="10" fill="#7d8fc0"/><rect x="360" y="366" width="38" height="4" rx="2" fill="#7d8fc0"/>
<rect x="324" y="290" width="124" height="74" rx="8" fill="#1b2a6b"/><rect x="330" y="296" width="112" height="62" rx="4" fill="#0f1f66"/>
<rect x="338" y="304" width="30" height="5" rx="2.5" fill="#7fb2ff"/><rect x="338" y="316" width="60" height="4" rx="2" fill="#22d3ee"><animate attributeName="width" values="10;60;60;10" keyTimes="0;0.5;0.9;1" dur="3s" repeatCount="indefinite"/></rect><rect x="338" y="326" width="44" height="4" rx="2" fill="#7fb2ff"><animate attributeName="width" values="44;16;44;44" keyTimes="0;0.4;0.8;1" dur="4s" repeatCount="indefinite"/></rect><rect x="338" y="336" width="52" height="4" rx="2" fill="#7fb2ff"><animate attributeName="width" values="8;52;52;8" keyTimes="0;0.6;0.9;1" dur="5s" repeatCount="indefinite"/></rect><rect x="404" y="304" width="30" height="24" rx="4" fill="#34d399"/><path d="M411 317 l5 5 l10 -10" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/><rect x="404" y="334" width="30" height="16" rx="3" fill="#2f6bff"><animate attributeName="opacity" values="1;0.35;1" keyTimes="0;0.5;1" dur="1.6s" repeatCount="indefinite"/></rect>
<rect x="452" y="362" width="44" height="6" rx="3" fill="#dbe7ff"/>
<g transform="translate(458,346)"><rect x="0" y="0" width="14" height="16" rx="3" fill="#fff"/><path d="M14 4 h4 a4 4 0 0 1 0 8 h-4" stroke="#fff" stroke-width="2.5" fill="none"/><path d="M4 -4 q-3 -5 0 -9 M9 -4 q-3 -5 0 -9" stroke="#fff" stroke-opacity=".7" stroke-width="2" fill="none" stroke-linecap="round"><animate attributeName="stroke-opacity" values="0.2;0.9;0.2" keyTimes="0;0.5;1" dur="2.4s" repeatCount="indefinite"/></path></g>
<g transform="translate(705,470) scale(1)"><rect x="-22" y="-130" width="44" height="64" rx="16" fill="#a5b4fc"/><rect x="-5" y="-137" width="10" height="9" fill="#8d5a3b"/><circle cx="-1" cy="-152" r="17" fill="#8d5a3b"/><path d="M-19 -155 C-21 -178 15 -180 16 -156 C9 -164 -9 -166 -19 -155Z" fill="#101010"/><circle cx="-10" cy="-151" r="1.9" fill="#1b1f3b"/><circle cx="0" cy="-151" r="1.9" fill="#1b1f3b"/><path d="M-10 -144 q5 4 9 0" stroke="#7a3b2a" stroke-width="1.6" fill="none" stroke-linecap="round"/><g transform="translate(-16,-118)"><g><animateTransform attributeName="transform" type="rotate" values="75 0 0;75 0 0;53 0 0;53 0 0;75 0 0;75 0 0" keyTimes="0;0.35;0.45;0.55;0.7;1" dur="5s" repeatCount="indefinite" calcMode="spline" keySplines="0.42 0 0.28 1;0.42 0 0.28 1;0.42 0 0.28 1;0.42 0 0.28 1;0.42 0 0.28 1"/><rect x="-5" y="-3" width="10" height="77" rx="5" fill="#a5b4fc"/><circle cy="74" r="6.5" fill="#8d5a3b"/></g></g><g transform="translate(16,-118)"><g><animateTransform attributeName="transform" type="rotate" values="-6 0 0;-2 0 0;-6 0 0" keyTimes="0;0.5;1" dur="4s" repeatCount="indefinite" calcMode="spline" keySplines="0.42 0 0.28 1;0.42 0 0.28 1"/><rect x="-5" y="-3" width="10" height="50" rx="5" fill="#a5b4fc"/><circle cy="47" r="6.5" fill="#8d5a3b"/></g></g></g>
<rect x="586" y="404" width="166" height="14" rx="5" fill="#f4f7ff"/><rect x="594" y="418" width="150" height="52" rx="4" fill="#c9d6f7"/><rect x="606" y="428" width="60" height="30" rx="4" fill="#dbe5fb"/><rect x="630" y="440" width="12" height="4" rx="2" fill="#7d8fc0"/><rect x="684" y="428" width="48" height="30" rx="4" fill="#dbe5fb"/><rect x="702" y="440" width="12" height="4" rx="2" fill="#7d8fc0"/>
<path d="M606 404 h50 l6 -8 h-50z" fill="#fff"/><path d="M606 404 h50 l6 -8" stroke="#c7d5f8" fill="none"/><rect x="620" y="397" width="26" height="3" rx="1.5" fill="#c7d5f8" transform="skewX(-50) translate(255,0)"/>
<g opacity="0"><animate attributeName="opacity" values="0;0;1;1;0" keyTimes="0;0.46;0.5;0.92;1" dur="5s" repeatCount="indefinite"/><rect x="622" y="392" width="30" height="10" rx="3" fill="#10b981" transform="skewX(-35) translate(250,0)"/><path d="M631 397 l4 4 l8 -8" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>
<g><animateTransform attributeName="transform" type="translate" values="617 371;617 371;630 396;630 396;617 371;617 371" keyTimes="0;0.35;0.45;0.55;0.7;1" dur="5s" repeatCount="indefinite" calcMode="spline" keySplines="0.42 0 0.28 1;0.42 0 0.28 1;0.42 0 0.28 1;0.42 0 0.28 1;0.42 0 0.28 1"/><rect x="-5" y="-18" width="10" height="14" rx="4" fill="#ff7a59"/><rect x="-13" y="-5" width="26" height="9" rx="3" fill="#0b1a5c"/></g>
<rect x="702" y="392" width="30" height="12" rx="2" fill="#fcd34d"/><rect x="705" y="386" width="30" height="12" rx="2" fill="#7dd3fc"/>
<g><animateMotion dur="6s" repeatCount="indefinite" begin="0s" path="M365,282 Q250,110 130,236" calcMode="spline" keyTimes="0;1" keySplines="0.4 0 0.6 1"/><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.12;0.85;1" dur="6s" repeatCount="indefinite" begin="0s"/><rect x="-14" y="-10" width="28" height="20" rx="4" fill="#fff"/><path d="M-12 -7 L0 3 L12 -7" stroke="#2f6bff" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>
<g><animateMotion dur="6s" repeatCount="indefinite" begin="-2.2s" path="M628,388 Q520,170 424,282" calcMode="spline" keyTimes="0;1" keySplines="0.4 0 0.6 1"/><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.12;0.85;1" dur="6s" repeatCount="indefinite" begin="-2.2s"/><rect x="-14" y="-10" width="28" height="20" rx="4" fill="#fff"/><path d="M-12 -7 L0 3 L12 -7" stroke="#2f6bff" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>
<g><animateMotion dur="9s" repeatCount="indefinite" begin="-5s" path="M130,240 Q300,60 640,360" calcMode="spline" keyTimes="0;1" keySplines="0.4 0 0.6 1"/><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.12;0.85;1" dur="9s" repeatCount="indefinite" begin="-5s"/><rect x="-14" y="-10" width="28" height="20" rx="4" fill="#fff"/><path d="M-12 -7 L0 3 L12 -7" stroke="#2f6bff" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>
<g transform="translate(262,236)"><g><animateTransform attributeName="transform" type="translate" values="0 10;0 -10" keyTimes="0;1" dur="5s" repeatCount="indefinite" begin="0s"/><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.12;0.8;1" dur="5s" repeatCount="indefinite" begin="0s"/><rect width="134" height="30" rx="15" fill="#fff" stroke="#dbe7ff"/><circle cx="16" cy="15" r="9" fill="#2f6bff"/><g transform="translate(16,15)"><rect x="-5" y="-3.5" width="10" height="7" rx="1.5" fill="#fff"/></g><text x="31" y="19.5" font-size="12" font-weight="700" fill="#0b1c6b">Surat masuk +1</text></g></g>
<g transform="translate(560,318)"><g><animateTransform attributeName="transform" type="translate" values="0 10;0 -10" keyTimes="0;1" dur="5s" repeatCount="indefinite" begin="-1.8s"/><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.12;0.8;1" dur="5s" repeatCount="indefinite" begin="-1.8s"/><rect width="98" height="30" rx="15" fill="#fff" stroke="#dbe7ff"/><circle cx="16" cy="15" r="9" fill="#10b981"/><g transform="translate(16,15)"><path d="M-4 0 l3 3 l6 -6" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g><text x="31" y="19.5" font-size="12" font-weight="700" fill="#0b1c6b">Disetujui</text></g></g>
<g transform="translate(52,214)"><g><animateTransform attributeName="transform" type="translate" values="0 10;0 -10" keyTimes="0;1" dur="8s" repeatCount="indefinite" begin="-3s"/><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.12;0.8;1" dur="8s" repeatCount="indefinite" begin="-3s"/><rect width="92" height="30" rx="15" fill="#fff" stroke="#dbe7ff"/><circle cx="16" cy="15" r="9" fill="#ff9f43"/><g transform="translate(16,15)"><rect x="-4.5" y="-4" width="9" height="8" rx="1.5" fill="#fff"/></g><text x="31" y="19.5" font-size="12" font-weight="700" fill="#0b1c6b">Terarsip</text></g></g>
</svg>`;
function capsLock(ev) {
  const w = $("#cap");
  if (w) w.hidden = !(ev.getModifierState && ev.getModifierState("CapsLock"));
}
function loginView() {
  $("#app").innerHTML =
    `<div class="lg">
<aside class="lg-art" aria-hidden="true"><canvas id="sky" class="sky-cv"></canvas>
<div class="office">${OFFICE_SVG}</div>${lgOrang()}</aside>
<main class="lg-side"><form class="lg-card" onsubmit="login(event)">
<div class="lg-logo"><img src="logo.png?v=20261211c" alt="PT Karya Utama\"></div>
<h1>Selamat Datang</h1><p class="lg-sub">Masuk ke E-Surat &middot; Sistem Informasi Administrasi Persuratan </p>
<label>Username</label><div class="lg-in"><span class="ic">${IC_USER}</span><input name="u" placeholder="Masukkan username" required autofocus autocomplete="username"></div>
<label>Password</label><div class="lg-in"><span class="ic">${IC_LOCK}</span><input type="password" name="p" id="pw" placeholder="Masukkan password" required autocomplete="current-password" onkeyup="capsLock(event)" onkeydown="capsLock(event)"><button type="button" class="eye" onclick="togglePw()" title="Tampilkan password" aria-label="Tampilkan atau sembunyikan password">${EYE}</button></div>
<p class="lg-cap" id="cap" hidden>&#9888; Caps Lock sedang aktif</p>
<div id="k2" hidden><label>Kode verifikasi 2 langkah</label><div class="lg-in"><span class="ic">${IC_LOCK}</span><input name="k" id="k2i" inputmode="numeric" maxlength="6" placeholder="6 digit dari aplikasi autentikator" autocomplete="one-time-code"></div></div>
<button class="lg-btn"><span>Masuk</span><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button>
<p class="lg-help">Lupa password? Hubungi administrator.</p>
<small class="lg-ft">&copy; PT Dayang Sumbi &middot; Digital Administration Solutions</small></form></main></div>`;
  skyAnim($("#sky"));
  if (matchMedia("(prefers-reduced-motion:reduce)").matches) { const sv = document.querySelector(".office svg"); if (sv && sv.pauseAnimations) sv.pauseAnimations(); }
}
const donut = (n, tot, c) => {
  const R = 42,
    C = 2 * Math.PI * R,
    p = tot ? n / tot : 0;
  return `<svg viewBox="0 0 110 110" class="dn"><circle cx="55" cy="55" r="${R}" fill="none" stroke="${c}33" stroke-width="16"/><circle cx="55" cy="55" r="${R}" fill="none" stroke="${c}" stroke-width="16" stroke-dasharray="${p * C} ${C}" transform="rotate(-90 55 55)"/><circle cx="55" cy="55" r="30" fill="#fff"/><text x="55" y="61" text-anchor="middle" font-weight="700" font-size="17">${n}</text></svg>`;
};
const donutM = (parts, tot) => {
  const R = 52,
    C = 2 * Math.PI * R;
  let off = 0;
  const seg = parts
    .map(([n, c]) => {
      const l = tot ? (n / tot) * C : 0,
        s = `<circle cx="70" cy="70" r="${R}" fill="none" stroke="${c}" stroke-width="18" stroke-dasharray="${l} ${C - l}" stroke-dashoffset="${-off}" transform="rotate(-90 70 70)"/>`;
      off += l;
      return s;
    })
    .join("");
  return `<svg viewBox="0 0 140 140" class="dn" role="img" aria-label="Komposisi status dokumen"><circle cx="70" cy="70" r="${R}" fill="none" stroke="#e8eefc" stroke-width="18"/>${seg}<text x="70" y="69" text-anchor="middle" font-size="26" font-weight="800" fill="#0b1c6b">${tot}</text><text x="70" y="86" text-anchor="middle" font-size="11" fill="#5b6b85">dokumen</text></svg>`;
};
const HERO_ART =
  '<svg viewBox="0 0 220 170" aria-hidden="true"><g class="ha1"><rect x="58" y="30" width="92" height="116" rx="12" fill="#fff" fill-opacity=".35" transform="rotate(-9 104 88)"/></g><g class="ha2"><rect x="72" y="18" width="92" height="116" rx="12" fill="#fff"/><rect x="86" y="34" width="30" height="7" rx="3.5" fill="#2f6bff"/><rect x="86" y="54" width="62" height="6" rx="3" fill="#cfdcf8"/><rect x="86" y="68" width="62" height="6" rx="3" fill="#cfdcf8"/><rect x="86" y="82" width="62" height="6" rx="3" fill="#cfdcf8"/><rect x="86" y="96" width="38" height="6" rx="3" fill="#cfdcf8"/><circle cx="150" cy="122" r="17" fill="#10b981"/><path d="M142 122l6 6 11-12" stroke="#fff" stroke-width="3.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g><g class="ha3"><rect x="14" y="70" width="46" height="34" rx="7" fill="#fff"/><path d="M18 76l19 15 19-15" stroke="#2f6bff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g></svg>';
function dash() {
  const D = dashFiltered(),
    c = (s) => D.filter((d) => d.status == s).length,
    tot = D.length,
    r = me.role,
    pct = (n) => (tot ? Math.round((n / tot) * 100) : 0) + "% dari total";
  const col = { draft: "#9aa8bf", diajukan: "#f59e0b", disetujui: "#10b981", ditolak: "#ef4444" };
  const cm = db.kategori.map((k) => ({ n: k.nama, v: D.filter((d) => d.kategori_id == k.id).length }));
  /* hal yang perlu ditindaklanjuti menurut peran */
  const byNew = (a, b) => (b.tgl || 0) - (a.tgl || 0);
  const dp = r == "superadmin" ? 0 : (db.disposisi || []).filter((x) => x.ke_id == me.id && ["baru", "dibaca", "diproses"].includes(x.status)).length;
  const todo =
    r == "manajer" || r == "superadmin"
      ? db.dokumen.filter((d) => d.status == "diajukan").sort(byNew).map((d) => ({ d, t: r == "manajer" ? "Menunggu persetujuan Anda" : "Menunggu persetujuan manajer", k: "warn" }))
      : db.dokumen.filter((d) => d.dibuat == me.id && (d.status == "ditolak" || d.status == "draft")).sort(byNew).map((d) => ({ d, t: d.status == "ditolak" ? "Ditolak, perlu diperbaiki" : "Draft belum diajukan", k: d.status == "ditolak" ? "bad" : "gray" }));
  const ringkas = [];
  if (r == "manajer") ringkas.push(todo.length + " surat menunggu persetujuan Anda");
  else if (r == "superadmin" && todo.length) ringkas.push(todo.length + " surat menunggu persetujuan manajer");
  else if (r != "superadmin" && todo.length) ringkas.push(todo.length + " surat perlu Anda tindak lanjuti");
  if (dp) ringkas.push(dp + " disposisi menunggu tindak lanjut");
  const hero = `<section class="hero"><div class="hero-t"><span class="hero-d">${new Date().toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</span>
  <h2>${salam()}, ${esc(me.nama)}</h2><p>${ringkas.length ? ringkas.join(" dan ") + "." : "Semua pekerjaan Anda sudah beres. Selamat bekerja!"}</p>
  <div class="hero-a">${r == "admin" || r == "karyawan" ? `<button onclick="go('upload')">${ico("upload", 16)}Upload Dokumen</button>` : ""}${r == "manajer" ? `<button onclick="sessionStorage.setItem('st','diajukan');go('docs')">${ico("check", 16)}Tinjau Persetujuan</button>` : ""}${r != "superadmin" ? `<button class="gl" onclick="go('disp')">${ico("disp", 16)}Disposisi</button>` : ""}<button class="gl" onclick="go('arsip')">${ico("arsip", 16)}Arsip</button></div></div><div class="hero-art">${HERO_ART}</div></section>`;
  const stat = (n, lbl, ic, k) => `<div class="stat ${k}"><div><b>${n}</b><small>${lbl}</small><em>${pct(n)}</em></div><span class="st-i">${ico(ic, 26)}</span></div>`;
  const rec = [...D].sort(byNew).slice(0, 6);
  const todoHtml =
    (dp ? `<div class="todo" tabindex="0" onclick="go('disp')" onkeydown="if(event.key=='Enter')go('disp')"><span class="rec-i keluar">${ico("disp", 18)}</span><div class="todo-b"><b>${dp} disposisi menunggu</b><small>Buka menu Disposisi untuk menindaklanjuti</small></div><button class="sm">Buka</button></div>` : "") +
    todo.slice(0, 5).map(({ d, t, k }) => `<div class="todo ${k}"><span class="rec-i ${d.jenis == "keluar" ? "keluar" : "masuk"}">${ico(d.jenis == "keluar" ? "outb" : "inb", 18)}</span><div class="todo-b"><b>${esc(d.judul)}</b><small>${esc(t)} &middot; ${esc(d.nomor)}</small>${d.status == "ditolak" && d.catatan ? `<small class="cat">Catatan: ${esc(d.catatan)}</small>` : ""}</div><button class="sm" onclick="lihat(${d.id})">Lihat</button></div>`).join("");
  return `${dashFilter()}${hero}<div class="stats">
  ${stat(tot, "Total Dokumen", "files", "s1")}${stat(c("diajukan"), "Menunggu Persetujuan", "clock", "s2")}${stat(c("disetujui"), "Disetujui", "check", "s3")}${stat(c("ditolak"), "Ditolak", "x", "s4")}</div>
  <div class="grid">${chartSurat()}<div class="card"><h3>Perlu Tindakan${todo.length + dp ? ` <span class="bdg2">${todo.length + dp}</span>` : ""}</h3>${todoHtml || emp("Semua beres", "Tidak ada yang perlu ditindaklanjuti saat ini.")}${todo.length > 5 ? `<small class="more">+${todo.length - 5} lainnya di menu Surat</small>` : ""}</div></div>
  <div class="grid"><div class="card"><div class="ch-h"><h3>Surat Terbaru</h3><button class="gray sm" onclick="go('docs')">Lihat semua</button></div>${
    rec.map((d) => `<div class="rec" tabindex="0" onclick="lihat(${d.id})" onkeydown="if(event.key=='Enter')lihat(${d.id})"><span class="rec-i ${d.jenis == "keluar" ? "keluar" : "masuk"}">${ico(d.jenis == "keluar" ? "outb" : "inb", 18)}</span><div class="rec-m"><b>${esc(d.judul)}</b><small>${esc(d.nomor)} &middot; ${esc(d.asal_tujuan || "-")}</small></div><div class="rec-r"><span class="tag ${d.status}">${d.status}</span><small>${fmtTgl(d.tgl_surat)}</small></div></div>`).join("") || emp("Belum ada surat", "Surat yang diunggah akan tampil di sini.")
  }</div>
  <div class="card"><h3>Status Dokumen</h3><div class="donut-w">${donutM(Object.keys(col).map((s) => [c(s), col[s]]), tot)}<div class="dleg">${Object.keys(col).map((s) => `<div><i style="background:${col[s]}"></i>${s[0].toUpperCase() + s.slice(1)}<b>${c(s)}</b></div>`).join("")}</div></div></div></div>
  <div class="card"><h3>Dokumen per Kategori</h3>${hbar(cm)}</div>${dashPerhatian()}`;
}

/* dashboard: disposisi terlambat dan pekerjaan yang menggantung (menurut peran) */
function dashPerhatian() {
  const r = me.role, h = hariIni(), hari = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);
  const lambat = (db.disposisi || []).filter((x) => x.batas && x.batas < h && !["selesai", "batal"].includes(x.status)).sort((a, b) => (a.batas < b.batas ? -1 : 1));
  const barisD = lambat.slice(0, 5).map((x) => `<div class="todo bad" tabindex="0" onclick="go('disp',${x.dokumen_id})" onkeydown="if(event.key=='Enter')go('disp',${x.dokumen_id})"><span class="rec-i keluar">${ico("clock", 18)}</span><div class="todo-b"><b>${esc(x.judul)}</b><small>Batas ${fmtTgl(x.batas)} &middot; terlambat ${hari(x.batas, h)} hari &middot; ${r == "manajer" || r == "superadmin" ? "kepada " + esc(x.ke || "-") : "dari " + esc(x.dari || "-")}</small></div><span class="tag ${x.sifat == "biasa" ? "diajukan" : "ditolak"}">${esc(x.sifat)}</span></div>`).join("");
  const A = (t, n, rows, kosong) => `<div class="card"><h3>${t}${n ? ` <span class="bdg2">${n}</span>` : ""}</h3>${rows || emp("Semua beres", kosong)}${n > 5 ? `<small class="more">+${n - 5} lainnya</small>` : ""}</div>`;
  const kiri = A("Disposisi Terlambat", lambat.length, barisD, "Tidak ada disposisi yang melewati batas waktu.");
  let kanan = "";
  if (r == "manajer" || r == "superadmin") {
    const ada = new Set((db.disposisi || []).filter((x) => x.status != "batal").map((x) => x.dokumen_id));
    const L = db.dokumen.filter((d) => d.jenis == "masuk" && d.status != "draft" && !ada.has(d.id)).sort((a, b) => (b.tgl || 0) - (a.tgl || 0));
    kanan = A("Surat Masuk Belum Didisposisi", L.length, L.slice(0, 5).map((d) => `<div class="todo" tabindex="0" onclick="lihat(${d.id})" onkeydown="if(event.key=='Enter')lihat(${d.id})"><span class="rec-i masuk">${ico("inb", 18)}</span><div class="todo-b"><b>${esc(d.judul)}</b><small>${esc(d.nomor)} &middot; ${esc(d.asal_tujuan || "-")}</small></div><button class="sm">Lihat</button></div>`).join(""), "Semua surat masuk sudah didisposisikan.");
  } else if (r == "admin") {
    const L = db.dokumen.filter((d) => d.jenis == "keluar" && d.status == "disetujui" && (d.status_kirim || "belum") == "belum").sort((a, b) => (b.tgl || 0) - (a.tgl || 0));
    kanan = A("Surat Keluar Belum Dikirim", L.length, L.slice(0, 5).map((d) => `<div class="todo" tabindex="0" onclick="kirimSurat(${d.id})" onkeydown="if(event.key=='Enter')kirimSurat(${d.id})"><span class="rec-i keluar">${ico("outb", 18)}</span><div class="todo-b"><b>${esc(d.judul)}</b><small>${esc(d.nomor)} &middot; ${esc(d.asal_tujuan || "-")}</small></div><button class="sm">Catat</button></div>`).join(""), "Semua surat keluar yang disetujui sudah dikirim.");
  }
  return `<div class="grid">${kiri}${kanan}</div>`;
}
function docs(J = "") {
  const r = me.role,
    S = ["draft", "diajukan", "disetujui", "ditolak"];
  const V = DL.rows; /* sudah disaring, diurutkan, dan dipotong per halaman oleh server (api.php?a=daftar) */
  const th = (k, t) =>
    `<th class="srt" onclick="urut('${k}')">${t}${PG.sort == k ? (PG.dir == "asc" ? " ▲" : " ▼") : ""}</th>`;
  const canEdit = (d) =>
    d.status != "disetujui" &&
    ((r == "admin" && (d.kerahasiaan != "rahasia" || d.dibuat == me.id)) ||
      (r == "karyawan" && d.dibuat == me.id));
  const nw =
    r == "manajer"
      ? db.dokumen.filter((d) => d.status == "diajukan").length
      : 0;
  return `${r == "manajer" ? `<div class="card qk"><button class="${filt.st == "diajukan" ? "" : "gray"}" onclick="filt.st='diajukan';PG.page=1;segar()">⏳ Menunggu persetujuan (${nw})</button><button class="${filt.st == "disetujui" ? "" : "gray"}" onclick="filt.st='disetujui';PG.page=1;segar()">✅ Sudah disetujui</button><button class="${filt.st ? "gray" : ""}" onclick="filt.st='';PG.page=1;segar()">Semua dokumen</button></div>` : ""}<div class="card"><form class="row" data-live="server" onsubmit="event.preventDefault();cariDok(this,${J ? `'${J}'` : "null"})">
  <input name="q" placeholder="Cari nomor / judul / asal / isi PDF" value="${esc(filt.q)}"><select name="st"><option value="">Semua status</option>
  ${S.map((s) => `<option ${filt.st == s ? "selected" : ""}>${s}</option>`).join("")}</select>${J ? "" : `<select name="jn"><option value="">Semua surat</option><option value="masuk" ${filt.jn == "masuk" ? "selected" : ""}>Surat masuk</option><option value="keluar" ${filt.jn == "keluar" ? "selected" : ""}>Surat keluar</option></select>`}<select name="kt"><option value="">Semua kategori</option>${db.kategori.map((c) => `<option value="${c.id}" ${filt.kt == c.id ? "selected" : ""}>${esc(c.nama)}</option>`).join("")}</select><label class="dr">Tgl surat <input type="date" name="dari" value="${filt.dari || ""}"></label><label class="dr">s/d <input type="date" name="sampai" value="${filt.sampai || ""}"></label><button>Filter</button></form></div>
  <div class="card"><table><tr><th>No</th>${th("nomor", "Nomor Surat")}${th("judul", "Judul")}<th>Jenis</th>${th("tgl_surat", "Tgl Surat")}${th("status", "Status")}<th>Aksi</th></tr>
  ${
    V.map(
      (
        d,
        i,
      ) => `<tr><td>${(PGS.docs.page - 1) * PGS.docs.per + i + 1}</td><td><span class="nom">${esc(d.nomor)}</span>${d.no_agenda ? `<small>Agenda: ${esc(d.no_agenda)}</small>` : ""}</td><td><b class="ttl">${esc(d.judul)}${d.rev ? ` <span class="tag baru">${d.rev} revisi</span>` : ""}</b><small>${d.jenis == "keluar" ? "Tujuan" : "Asal"}: ${esc(d.asal_tujuan || "-")}${d.lampiran ? " &middot; Lampiran: " + esc(d.lampiran) : ""}</small>${d.keterangan ? `<small class="ket">${esc(d.keterangan)}</small>` : ""}<div class="meta"><span class="chp">${esc(kn(d.kategori_id))}</span><small>oleh ${esc(un(d.dibuat))} &middot; diunggah ${fmtTgl(d.tgl)}</small></div></td><td><span class="tag ${d.jenis == "keluar" ? "keluar" : "masuk"}">${ico(d.jenis == "keluar" ? "outb" : "inb", 13)}${d.jenis == "keluar" ? "Keluar" : "Masuk"}</span>${(d.kerahasiaan || "biasa") != "biasa" ? `<br><span class="tag k-${d.kerahasiaan}">${kr(d.kerahasiaan)}</span>` : ""}</td><td class="nw">${fmtTgl(d.tgl_surat)}</td>
  <td><span class="tag ${d.status}">${d.status}</span>${d.dibaca === false && d.dibuat == me.id ? ' <span class="tag baru">Baru</span>' : ""}${d.catatan ? `<br><small>${esc(d.catatan)}</small>` : ""}${d.jenis == "keluar" && d.status == "disetujui" ? `<br><span class="tag ${d.status_kirim == "belum" ? "diajukan" : "disetujui"}">${{ belum: "Belum dikirim", dikirim: "Dikirim", diterima: "Diterima tujuan" }[d.status_kirim] || "Belum dikirim"}</span>${d.tgl_kirim ? ` <small>${fmtTgl(d.tgl_kirim)}</small>` : ""}` : ""}</td><td><div class="act">
  <button class="gray" onclick="lihat(${d.id})">Lihat PDF</button>
  ${adaRiwayat(d) ? `<button class="gray" onclick="riwayat(${d.id})">Riwayat</button>` : ""}${d.jenis == "masuk" && (r == "admin" || r == "karyawan") ? `<button onclick="balasSurat(${d.id})">Balas</button>` : ""}
  ${canEdit(d) ? `<button onclick="go('upload',${d.id})">Edit</button>` : ""}
  ${d.status != "disetujui" && (r == "superadmin" || (r == "admin" && (d.dibuat == me.id || (d.status != "draft" && d.kerahasiaan != "rahasia"))) || (r == "karyawan" && d.dibuat == me.id)) ? `<button class="red" onclick="del(${d.id})">Hapus</button>` : ""}
  ${bisaDisp(d) ? `<button onclick="go('disp',${d.id})">Disposisi</button>` : ""}
  ${r == "manajer" && d.status == "diajukan" ? `<div class="apv"><input id="c${d.id}" placeholder="Catatan keputusan (opsional)"><span><button class="green" onclick="decide(${d.id},'disetujui')">Setujui</button><button class="red" onclick="decide(${d.id},'ditolak')">Tolak</button></span></div>` : ""}
  ${r == "manajer" && d.status == "disetujui" ? `<button class="red" onclick="batal(${d.id})">Batal setuju</button>` : ""}
  ${r == "admin" && d.jenis == "keluar" && d.status == "disetujui" ? `<button onclick="kirimSurat(${d.id})">Pengiriman</button>` : ""}
  </div></td></tr>`,
    ).join("") || `<tr><td colspan="7" class="empty">${emp("Belum ada surat", "Surat akan tampil di sini setelah diunggah, atau coba ubah filter pencarian.")}</td></tr>`
  }</table>
  ${pager("docs", DL.total)}</div>`;
}
async function cariDok(f, J) {
  filt = { q: f.q.value, st: f.st.value, jn: J || f.jn.value, kt: f.kt.value, dari: f.dari.value, sampai: f.sampai.value, ids: null };
  PG.page = 1;
  await segar();
}
function upload() {
  const d = (editId && db.dokumen.find((x) => x.id == editId)) || {};
  if (!d.id && SUBJ) d.jenis = SUBJ;
  return `<div class="card fcard"><div class="fc-h"><span class="st-i">${ico(d.id ? "edit" : "upload", 24)}</span><div><h2>${d.id ? "Edit" : "Upload"} Dokumen</h2><p>Lengkapi data surat, lalu unggah file PDF-nya.</p></div></div>
  <form class="fg" onsubmit="simpan(event)" oninput="cekNomor()" onchange="cekNomor()">
  <div class="f2"><label>Nomor Dokumen</label><input name="nomor" value="${esc(d.nomor)}" placeholder="contoh: 001/PO-IM/X/2026" maxlength="50" required>
  <small id="hintNomor" style="color:var(--mut)">${hintNo(d.jenis)}</small>
  <div class="act" style="margin-top:8px"><button type="button" class="gray" onclick="bacaPdf(false)">📄 Baca kop surat dari PDF</button></div></div>
  <div class="f2"><label>Judul</label><input name="judul" value="${esc(d.judul)}" required></div>
  <div><label>Nama Perusahaan (kop surat)</label><input name="perusahaan" placeholder="terisi otomatis dari kop PDF, atau ketik: PT Indo Makmur / IM" onchange="jenisBerubah()"></div>
  <div><label>Kategori</label><select name="kategori" onchange="jenisBerubah()" required><option value="">- pilih -</option>
  ${db.kategori.map((k) => `<option value="${k.id}" ${d.kategori_id == k.id ? "selected" : ""}>${esc(k.nama)}</option>`).join("")}</select></div>
  <div><label>Jenis Surat</label><select name="jenis" onchange="jenisBerubah()"><option value="masuk" ${d.jenis != "keluar" ? "selected" : ""}>Surat Masuk</option><option value="keluar" ${d.jenis == "keluar" ? "selected" : ""}>Surat Keluar</option></select></div>
  <div><label>Tanggal Surat</label><input type="date" name="tgl_surat" value="${d.tgl_surat || hariIni()}" onchange="jenisBerubah()" required></div>
  ${pilihBalasan(d.balasan_untuk)}${listInstansi()}
  <div><label id="lblAsal">${d.jenis == "keluar" ? "Tujuan Surat" : "Asal Surat (Pengirim)"}</label><input name="asal_tujuan" list="instansi" onchange="rapikanInstansi(this)" value="${esc(d.asal_tujuan)}" maxlength="150" placeholder="contoh: PT Mahakam Sejahtera" ${d.id ? "" : "required"}></div>
  <div id="boxTerima" style="${d.jenis == "keluar" ? "display:none" : ""}"><label>Tanggal Diterima</label><input type="date" name="tgl_terima" value="${d.tgl_terima || hariIni()}"></div>
  <div><label>Lampiran</label><input name="lampiran" value="${esc(d.lampiran)}" maxlength="100" placeholder="contoh: 2 berkas, atau tanda -">
  <small style="color:var(--mut)">${d.no_agenda ? "No. Agenda: <b>" + esc(d.no_agenda) + "</b> (otomatis)" : "No. Agenda dibuat otomatis saat disimpan."}</small></div>
  <div><label>Kerahasiaan Dokumen</label><select name="kerahasiaan"><option value="biasa" ${(d.kerahasiaan || "biasa") == "biasa" ? "selected" : ""}>Biasa</option>${me.role == "karyawan" && d.kerahasiaan != "rahasia" ? "" : `<option value="rahasia" ${d.kerahasiaan == "rahasia" ? "selected" : ""}>Rahasia</option>`}<option value="penting" ${d.kerahasiaan == "penting" ? "selected" : ""}>Penting</option></select>${me.role == "karyawan" ? '<small style="color:var(--mut)">Kerahasiaan Rahasia hanya dapat dipilih oleh admin.</small>' : ""}</div>
  <div class="f2"><label>Keterangan</label><textarea name="keterangan" rows="3">${esc(d.keterangan)}</textarea></div>
  <div><label>Status Upload</label><select name="status"><option value="draft" ${d.status == "draft" ? "selected" : ""}>Draft</option>
  <option value="diajukan" ${d.status == "diajukan" ? "selected" : ""}>Pengajuan</option></select></div>
  <div class="f2"><label>File PDF atau foto surat (maks 10 MB)${d.id ? " - kosongkan jika tidak diganti" : ""}</label><label class="dz" id="dz" ondragover="event.preventDefault();this.classList.add('on')" ondragleave="this.classList.remove('on')" ondrop="dropPdf(event)"><input type="file" name="file" accept="application/pdf,image/*" onchange="$('#dzn').textContent=this.files[0]?this.files[0].name:'';bacaPdf(true)"><span>📄 Tarik file PDF ke sini atau klik untuk memilih</span><b id="dzn"></b></label></div>
  <div class="f2 fa"><button>Simpan</button> <button type="button" class="gray" onclick="go('docs')">Batal</button></div></form></div>`;
}
function users() {
  return `<div class="card"><h3>Tambah User</h3><form class="row" onsubmit="addUser(event)"><input name="nama" placeholder="Nama lengkap" required>
  <input name="username" placeholder="Username" required><input type="password" name="password" placeholder="Password awal (min. 8, huruf+angka)" minlength="8" required>
  <select name="role"><option value="admin">Admin</option><option value="manajer">Manajer (Approval)</option><option value="karyawan">Karyawan</option></select><button>Tambah</button></form></div>
  <div class="card"><table><tr><th>Nama</th><th>Username</th><th>Role</th><th>Status</th><th>Aksi</th></tr>
  ${db.users
    .map((x) => {
      const sa = x.role == "superadmin";
      return `<tr><td><span class="nm">${avatar(x, "av-sm")}${esc(x.nama)}</span></td><td>${esc(x.username)}</td><td>${
        sa
          ? "superadmin"
          : `<select onchange="setRole(${x.id},this.value)" style="width:auto"><option value="admin" ${x.role == "admin" ? "selected" : ""}>admin</option><option value="manajer" ${x.role == "manajer" ? "selected" : ""}>manajer</option><option value="karyawan" ${x.role == "karyawan" ? "selected" : ""}>karyawan</option></select>`
      }</td>
  <td>${x.aktif ? "Aktif" : "Nonaktif"}</td><td><button onclick="go('useredit',${x.id})">Edit</button>
  ${sa ? "" : `<button class="gray" onclick="toggle(${x.id})">${x.aktif ? "Nonaktifkan" : "Aktifkan"}</button> <button class="red" onclick="hapusUser(${x.id})">Hapus</button>`}${x.totp_aktif && x.id != me.id ? ` <button class="gray" onclick="resetTotp(${x.id})">Reset 2FA</button>` : ""}</td></tr>`;
    })
    .join("")}</table></div>`;
}
function useredit() {
  const x = db.users.find((u) => u.id == editId);
  if (!x) return '<div class="card">User tidak ditemukan.</div>';
  return `<div class="card" style="max-width:520px"><form onsubmit="saveUser(event)"><label>Nama</label><input name="nama" value="${esc(x.nama)}" required>
  <label>Username</label><input name="username" value="${esc(x.username)}" required>
  ${x.role == "superadmin" ? "" : `<label>Role</label><select name="role"><option value="admin" ${x.role == "admin" ? "selected" : ""}>Admin</option><option value="manajer" ${x.role == "manajer" ? "selected" : ""}>Manajer (Approval)</option><option value="karyawan" ${x.role == "karyawan" ? "selected" : ""}>Karyawan</option></select>`}
  <label>Password Baru (kosongkan jika tidak diubah; min. 8, huruf + angka; pengguna wajib menggantinya saat login)</label><input type="password" name="password"><br><br>
  <button>Simpan</button> <button type="button" class="gray" onclick="go('users')">Batal</button></form></div>`;
}
function akun() {
  const x = db.users.find((u) => u.id == me.id),
    w = !!me.wajib_ganti;
  return `<div class="card" style="max-width:520px">${w ? '<div class="warn"><b>Wajib ganti password.</b><br>Password Anda masih bawaan/lemah atau baru direset. Buat password baru (minimal 8 karakter, kombinasi huruf dan angka) untuk melanjutkan.</div>' : ""}<div class="fp">${avatar(x, "av-xl")}<div><b>Foto profil</b><small>JPG, PNG, atau WebP. Otomatis dipotong persegi.</small><div class="fp-aksi"><button type="button" onclick="this.nextElementSibling.click()">${x.foto ? "Ganti foto" : "Tambah foto"}</button><input type="file" accept="image/jpeg,image/png,image/webp" onchange="pilihFoto(this)" hidden>${x.foto ? '<button type="button" class="gray" onclick="hapusFoto()">Hapus foto</button>' : ""}</div></div></div><form onsubmit="saveAkun(event)"><label>Nama</label><input name="nama" value="${esc(x.nama)}" required>
  <label>Username</label><input name="username" value="${esc(x.username)}" required>
  <label>Email (untuk notifikasi)</label><input type="email" name="email" value="${esc(x.email || "")}" maxlength="100" placeholder="nama@perusahaan.com">
  <label>No. WhatsApp (untuk notifikasi)</label><input name="no_wa" value="${esc(x.no_wa || "")}" maxlength="20" placeholder="081234567890">
  <label>Password Lama ${me.wajib_ganti ? "(wajib)" : "(wajib jika mengganti password)"}</label><input type="password" name="lama" ${me.wajib_ganti ? "required" : ""}>
  <label>Password Baru (min. 8 karakter, huruf + angka)</label><input type="password" name="baru" minlength="8" ${me.wajib_ganti ? "required" : ""}><br><br><button>Simpan Perubahan</button></form></div>${tfaBox()}`;
}
function kat() {
  return `<div class="card" style="max-width:720px"><h2>Tambah Kategori Dokumen</h2><form class="row" onsubmit="addKat(event)">
  <input name="nama" placeholder="Nama kategori" required><input name="kode" placeholder="Kode, mis. PSN" maxlength="10" style="max-width:160px;text-transform:uppercase"><button style="flex:0">Tambah</button></form></div>
  <div class="card" style="max-width:720px"><table><tr><th>Kategori</th><th>Kode Klasifikasi</th><th>Jumlah Dokumen</th><th>Aksi</th></tr>
  ${db.kategori
    .map((k) => {
      const n = db.dokumen.filter((d) => d.kategori_id == k.id).length;
      return `<tr><td>${esc(k.nama)}</td><td><div style="display:flex;gap:6px"><input id="kk${k.id}" value="${esc(k.kode)}" placeholder="${esc(k.kode_oto)}" maxlength="10" style="width:110px;text-transform:uppercase"><button class="gray" onclick="simpanKode(${k.id})">Simpan</button></div></td><td>${n}</td><td><button class="red" onclick="hapusKat(${k.id})" ${n ? 'disabled title="Masih dipakai dokumen"' : ""}>Hapus</button></td></tr>`;
    })
    .join("")}</table></div>`;
}

/* ===== Pencarian langsung =====
   Ketik di kolom cari (atau ubah pilihan filter / tanggal) pada form yang bertanda data-live:
   hasil langsung tampil tanpa menekan tombol. Tombol Filter / Cari / Terapkan tetap berfungsi.
   Kursor dan teks yang sedang diketik dipertahankan saat halaman digambar ulang. */
let LIVE_T = 0;
const LIVE_FORM = "form[data-live]";
function jamLive() {
  const a = document.activeElement;
  if (!a || !a.matches || !a.matches("input,select")) return null;
  const hdr = a.classList.contains("search"), f = a.form;
  if (!hdr && !(f && f.hasAttribute("data-live"))) return null;
  let s = null, e = null;
  try { s = a.selectionStart; e = a.selectionEnd; } catch (x) {}
  return { hdr, i: hdr ? 0 : [...document.querySelectorAll(LIVE_FORM)].indexOf(f), n: a.name, v: a.value, s, e, teks: a.tagName == "INPUT" && s !== null };
}
function pulihLive(k, y) {
  const el = k.hdr ? document.querySelector(".sbox input.search") : ((document.querySelectorAll(LIVE_FORM)[k.i] || {}).elements || {})[k.n];
  if (!el) return;
  if (k.teks) el.value = k.v; /* pertahankan ketikan yang belum sempat diproses */
  try { el.focus({ preventScroll: true }); if (k.teks) el.setSelectionRange(k.s, k.e); } catch (x) {}
  window.scrollTo(0, y);
  if (k.hdr && SUG.rows.length) tampilSugest();
}
const _renderAsli = render;
render = function () {
  const k = jamLive(), y = window.scrollY;
  _renderAsli();
  if (k) pulihLive(k, y);
};
document.addEventListener("input", (e) => {
  const a = e.target;
  if (e.isComposing || !a.matches) return;
  if (a.matches(".sbox input.search")) {
    clearTimeout(LIVE_T);
    LIVE_T = setTimeout(() => cariHeader(a.value), 300);
    return;
  }
  const f = a.form;
  if (!f || !f.hasAttribute("data-live") || a.tagName == "SELECT" || a.type == "date") return;
  clearTimeout(LIVE_T);
  LIVE_T = setTimeout(() => f.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true })), f.dataset.live == "server" ? 350 : 150);
});
document.addEventListener("change", (e) => {
  const a = e.target, f = a.form;
  if (f && f.hasAttribute("data-live") && (a.tagName == "SELECT" || a.type == "date")) {
    clearTimeout(LIVE_T);
    f.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
  }
});
document.addEventListener("click", (e) => { if (!e.target.closest || !e.target.closest(".sbox")) tutupSugest(); });

/* kotak cari di header: di halaman daftar surat langsung menyaring daftar; di halaman lain menampilkan saran hasil */
let SUG = { q: "", rows: [], i: -1, n: 0, total: 0 };
function cariHeader(v) {
  v = v.trim();
  if (DOCVIEWS.includes(view)) { filt.q = v; PG.page = 1; return segar(); }
  return sugestCari(v);
}
async function sugestCari(v) {
  const n = ++SUG.n;
  if (v.length < 2) return tutupSugest();
  const j = await api("daftar&" + new URLSearchParams({ q: v, per: 6, page: 1, sort: "tgl", dir: "desc" }));
  if (n != SUG.n || !j.ok) return;
  SUG = { q: v, rows: j.dokumen.slice(0, 6), i: -1, n, total: j.total };
  tampilSugest();
}
function tampilSugest() {
  const box = document.querySelector(".sbox");
  if (!box) return;
  let el = $("#sugest");
  if (!el) { el = document.createElement("div"); el.id = "sugest"; el.className = "sugest"; box.appendChild(el); }
  el.innerHTML = SUG.rows.length
    ? SUG.rows.map((d, k) => `<a class="sg-i${k == SUG.i ? " on" : ""}" onmousedown="event.preventDefault()" onclick="bukaSugest(${+d.id})"><span class="sg-t"><b>${esc(d.judul)}</b><small>${esc(d.nomor)} &middot; ${esc(d.asal_tujuan || "-")}</small></span><span class="tag ${esc(d.status)}">${esc(d.status)}</span></a>`).join("") +
      `<a class="sg-all" onmousedown="event.preventDefault()" onclick="semuaHasil()">Lihat semua hasil${SUG.total > SUG.rows.length ? " (" + SUG.total + ")" : ""} &rarr;</a>`
    : `<div class="sg-none">Tidak ada surat yang cocok dengan &ldquo;${esc(SUG.q)}&rdquo;.</div>`;
}
function tutupSugest() {
  SUG.n++;
  SUG.rows = [];
  SUG.i = -1;
  const el = $("#sugest");
  if (el) el.remove();
}
function bukaSugest(id) { tutupSugest(); lihat(id); }
function semuaHasil() { sessionStorage.setItem("q", SUG.q); go("docs"); }
function cariEnter(ev, el) {
  const k = ev.key, L = SUG.rows.length;
  if (k == "Escape") return tutupSugest();
  if ((k == "ArrowDown" || k == "ArrowUp") && L && $("#sugest")) {
    ev.preventDefault();
    SUG.i = k == "ArrowDown" ? (SUG.i + 1) % L : SUG.i <= 0 ? L - 1 : SUG.i - 1;
    return tampilSugest();
  }
  if (k != "Enter") return;
  if (L && SUG.i >= 0 && SUG.rows[SUG.i]) return bukaSugest(SUG.rows[SUG.i].id);
  clearTimeout(LIVE_T);
  if (DOCVIEWS.includes(view)) return cariHeader(el.value);
  sessionStorage.setItem("q", el.value);
  go("docs");
}
