/* ===== Fitur 2026-12-10 ===== */
const FT = () => window.FITUR || {};
const ukuranTxt = (n) => (n >= 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB");
const jamTxt = (h) => (h == null ? "-" : h < 48 ? h + " jam" : (h / 24).toFixed(1) + " hari");

/* --- panel pratinjau: kode verifikasi tanda tangan + lampiran tambahan --- */
async function lampiranPanel(o, id) {
  const box = o.querySelector("#pvl"), d = db.dokumen.find((x) => x.id == id);
  if (!box || !d) return;
  const j = await api("lampiranlist&id=" + id), L = j.ok ? j.lampiran : [];
  const boleh = (me.role == "admin" || me.role == "karyawan") && d.status != "disetujui" && (me.role == "admin" || d.dibuat == me.id);
  box.innerHTML =
    (d.verif ? `<div style="flex:1 1 100%"><small>🔒 Tanda tangan QR &middot; kode verifikasi <b>${esc(d.verif)}</b> &middot; <a href="verifikasi.php?k=${esc(d.verif)}" target="_blank">buka halaman verifikasi</a></small></div>` : "") +
    `<div style="flex:1 1 100%"><small><b>Lampiran tambahan</b> (${L.length})</small>` +
    L.map((l) => `<div><a href="api.php?a=lampiranview&id=${l.id}" target="_blank">📎 ${esc(l.nama)}</a> <small>${ukuranTxt(l.ukuran)}${l.oleh ? " &middot; " + esc(l.oleh) : ""}</small>${boleh && (me.role == "admin" || l.oleh_id == me.id) ? ` <a href="#" onclick="hapusLampiran(${l.id},${id});return false" style="color:#b02a37">hapus</a>` : ""}</div>`).join("") +
    (L.length ? "" : "<div><small>Belum ada.</small></div>") + `</div>` +
    (boleh ? `<div style="flex:1 1 100%"><input type="file" id="lpf" accept=".pdf,.jpg,.jpeg,.png,.docx,.xlsx"> <button class="gray" onclick="tambahLampiran(${id})">Tambah lampiran</button></div>` : "");
}
async function tambahLampiran(id) {
  const f = $("#lpf").files[0];
  if (!f) return toastErr("Pilih file lampiran terlebih dahulu.");
  const fd = new FormData();
  fd.append("id", id);
  fd.append("file", f);
  const j = await api("lampiranunggah", fd, true);
  if (!j.ok) return toastErr(j.error || "Gagal menambah lampiran.");
  toast("Lampiran ditambahkan.");
  lampiranPanel(document.querySelector(".pv").parentNode, id);
}
async function hapusLampiran(lid, id) {
  if (!(await konfirm("Hapus lampiran ini?", "Ya, hapus"))) return;
  const j = await api("lampiranhapus", { id: lid });
  if (!j.ok) return toastErr(j.error || "Gagal menghapus lampiran.");
  toast("Lampiran dihapus.");
  lampiranPanel(document.querySelector(".pv").parentNode, id);
}

/* --- verifikasi 2 langkah (akun saya) --- */
function tfaBox() {
  return `<div class="card" style="max-width:520px"><h3>Verifikasi 2 Langkah</h3><div id="tfa">${
    me.totp
      ? `<p>Status: <b style="color:#157347">Aktif</b>. Saat login, selain password diminta kode 6 digit dari aplikasi autentikator (Google Authenticator, Microsoft Authenticator, Authy).</p><button class="red" onclick="tfaMatikan()">Matikan</button>`
      : `<p>Tambahkan lapisan keamanan kedua memakai aplikasi autentikator di ponsel Anda.</p><button onclick="tfaMulai()">Aktifkan</button>`
  }</div></div>${me.role == "superadmin" && FT().notif ? `<div class="card" style="max-width:520px"><h3>Notifikasi</h3><small>Kirim pesan uji ke email/WhatsApp pada profil Anda untuk memastikan pengaturan SMTP/WhatsApp benar.</small><br><br><button class="gray" onclick="ujiNotif()">Kirim notifikasi uji</button></div>` : ""}`;
}
async function tfaMulai() {
  const j = await api("totpmulai", {});
  if (!j.ok) return toastErr(j.error || "Gagal.");
  $("#tfa").innerHTML = `<p>1. Di aplikasi autentikator pilih <b>Tambah akun</b>, lalu <b>pindai kode QR</b> ini:</p><div style="max-width:200px">${QRSvg(j.uri, 200)}</div><p><small>Tidak bisa memindai? Ketik kunci ini secara manual: <code>${esc(j.rahasia)}</code></small></p><p>2. Ketik kode 6 digit yang tampil di aplikasi:</p><input id="tfk" inputmode="numeric" maxlength="6" autocomplete="one-time-code" style="max-width:160px"> <button onclick="tfaAktif()">Konfirmasi</button>`;
}
async function tfaAktif() {
  const j = await api("totpaktif", { kode: $("#tfk").value });
  if (!j.ok) return toastErr(j.error || "Gagal.");
  msg = "Verifikasi 2 langkah aktif.";
  await load();
  render();
}
function tfaMatikan() {
  const o = document.createElement("div");
  o.className = "ov";
  o.innerHTML = `<div class="dlg"><h3 style="margin:0 0 4px">Matikan verifikasi 2 langkah</h3><label>Password</label><input type="password" id="tfp" autocomplete="current-password"><label>Kode 6 digit dari autentikator</label><input id="tfc" inputmode="numeric" maxlength="6"><div class="row" style="margin-top:14px"><button class="gray" id="tfb">Batal</button><button class="red" id="tfy">Matikan</button></div></div>`;
  document.body.appendChild(o);
  o.querySelector("#tfb").onclick = () => o.remove();
  o.querySelector("#tfy").onclick = async () => {
    const j = await api("totpmatikan", { password: o.querySelector("#tfp").value, kode: o.querySelector("#tfc").value });
    if (!j.ok) return toastErr(j.error || "Gagal.");
    o.remove();
    msg = "Verifikasi 2 langkah dimatikan.";
    await load();
    render();
  };
}
async function resetTotp(id) {
  if (!(await konfirm("Reset verifikasi 2 langkah akun ini? Pengguna akan login hanya dengan password dan harus mengaktifkannya lagi.", "Ya, reset"))) return;
  act("totpreset", { id }, "Verifikasi 2 langkah direset.");
}
async function ujiNotif() {
  const j = await api("ujinotif", {});
  if (!j.ok) return toastErr(j.error || "Gagal.");
  toast(j.hasil.join(" | "));
}

/* --- integritas log --- */
const CHK_LOG = '<div class="card"><b>Integritas log</b><br><small>Setiap catatan terikat pada catatan sebelumnya lewat sidik jari (hash). Penghapusan atau pengubahan baris log dapat terdeteksi.</small> <button onclick="cekLog()">Periksa sekarang</button></div>';
async function cekLog() {
  const j = await api("logcek");
  if (!j.ok) return toastErr(j.error || "Gagal memeriksa log.");
  if (j.rusak) return toastErr("Rantai log TIDAK utuh: ada catatan yang diubah atau dihapus di sekitar ID " + j.rusak + ".");
  toast(j.diperiksa + " catatan diperiksa, rantai utuh." + (j.anomali ? " Namun ada " + j.anomali + " catatan tanpa hash setelah rantai dimulai." : ""));
}

/* --- foto dokumen (kamera HP) diubah menjadi PDF satu halaman --- */
async function fotoKePdf(file) {
  const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
  const k = Math.min(1, 1800 / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.round(im.naturalWidth * k), h = Math.round(im.naturalHeight * k);
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const x = c.getContext("2d");
  x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h);
  const b = atob(c.toDataURL("image/jpeg", 0.85).split(",")[1]), jpg = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) jpg[i] = b.charCodeAt(i);
  const PW = 595, PH = 842, M = 20, s = Math.min((PW - 2 * M) / w, (PH - 2 * M) / h), dw = (w * s).toFixed(2), dh = (h * s).toFixed(2), dx = ((PW - w * s) / 2).toFixed(2), dy = ((PH - h * s) / 2).toFixed(2);
  const parts = [], offs = [];
  let len = 0;
  const enc = (t) => { const a = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) a[i] = t.charCodeAt(i) & 255; return a; },
    push = (u) => { parts.push(u); len += u.length; },
    obj = (n, body) => { offs[n] = len; push(enc(n + " 0 obj\n" + body + "\nendobj\n")); },
    stream = (n, dict, data) => { offs[n] = len; push(enc(n + " 0 obj\n<<" + dict + " /Length " + data.length + ">>\nstream\n")); push(data); push(enc("\nendstream\nendobj\n")); };
  push(enc("%PDF-1.4\n"));
  obj(1, "<</Type/Catalog/Pages 2 0 R>>");
  obj(2, "<</Type/Pages/Count 1/Kids[3 0 R]>>");
  obj(3, "<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</XObject<</Im0 5 0 R>>>>/Contents 4 0 R>>");
  stream(4, "", enc(`q ${dw} 0 0 ${dh} ${dx} ${dy} cm /Im0 Do Q`));
  stream(5, "/Type/XObject/Subtype/Image/Width " + w + "/Height " + h + "/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode", jpg);
  const xr = len;
  push(enc("xref\n0 6\n0000000000 65535 f \n"));
  for (let n = 1; n <= 5; n++) push(enc(String(offs[n]).padStart(10, "0") + " 00000 n \n"));
  push(enc("trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n" + xr + "\n%%EOF"));
  return new Blob(parts, { type: "application/pdf" });
}

/* --- disposisi lanjutan --- */
function teruskanDisp(id) {
  const p = db.disposisi.find((x) => x.id == id);
  if (!p) return;
  const cand = db.users.filter((u) => (u.role == "admin" || u.role == "karyawan") && u.aktif !== false && u.id != me.id);
  const o = document.createElement("div");
  o.className = "ov";
  o.innerHTML = `<div class="dlg"><h3 style="margin:0 0 4px">Teruskan disposisi</h3><small>${esc(p.nomor)} - ${esc(p.judul)}</small><label>Teruskan kepada</label><div style="max-height:200px;overflow:auto">${cand.map((u) => `<label style="display:block;font-weight:400"><input type="checkbox" class="tdk" value="${u.id}"> ${esc(u.nama)} <small>(${u.role})</small></label>`).join("") || "<small>Tidak ada akun lain yang aktif.</small>"}</div><label>Catatan (opsional)</label><input id="tdc" maxlength="200"><div class="row" style="margin-top:14px"><button class="gray" id="tdb">Batal</button><button id="tdy">Teruskan</button></div></div>`;
  document.body.appendChild(o);
  o.querySelector("#tdb").onclick = () => o.remove();
  o.querySelector("#tdy").onclick = async () => {
    const ids = [...o.querySelectorAll(".tdk:checked")].map((c) => +c.value);
    if (!ids.length) return toastErr("Pilih minimal satu penerima.");
    if (await act("teruskandisp", { id, ke_ids: ids, catatan: o.querySelector("#tdc").value }, "Disposisi diteruskan.")) o.remove();
  };
}

/* --- arsip: berita acara pemusnahan --- */
function arsipTempo() {
  const now = Date.now();
  return (db.arsip || []).filter((a) => {
    if (!a.retensi || a.dimusnahkan) return false;
    const t = new Date(a.tgl);
    t.setFullYear(t.getFullYear() + +a.retensi);
    return t.getTime() <= now && db.dokumen.some((d) => d.id == a.dokumen_id);
  });
}
function pemusnahanDlg() {
  const L = arsipTempo();
  if (!L.length) return toast("Tidak ada arsip yang jatuh tempo.");
  const adm = me.role == "admin", o = document.createElement("div");
  o.className = "ov";
  o.innerHTML = `<div class="dlg"><h3 style="margin:0 0 4px">Pemusnahan arsip</h3><small>${L.length} arsip sudah melewati masa retensi.</small><label>Nomor berita acara</label><input id="pm_n" maxlength="60" placeholder="contoh: BA-PA/001/XII/2026"><div class="row" style="margin-top:14px"><button class="gray" id="pm_b">Tutup</button><button class="gray" id="pm_c">🖨 Cetak berita acara</button>${adm ? '<button class="red" id="pm_y">Catat sudah dimusnahkan</button>' : ""}</div>${adm ? "<small>Setelah dicatat, dokumen dipindah ke Tempat Sampah dan arsipnya ditandai dimusnahkan. Cetak dan tanda tangani berita acara lebih dulu.</small>" : ""}</div>`;
  document.body.appendChild(o);
  o.querySelector("#pm_b").onclick = () => o.remove();
  o.querySelector("#pm_c").onclick = () => window.open("api.php?a=babpemusnahan&no=" + encodeURIComponent(o.querySelector("#pm_n").value) + "&ids=" + L.map((a) => a.id).join(","), "_blank");
  if (adm)
    o.querySelector("#pm_y").onclick = async () => {
      const no = o.querySelector("#pm_n").value.trim();
      if (!no) return toastErr("Isi nomor berita acara terlebih dahulu.");
      if (!(await konfirm("Catat " + L.length + " arsip sebagai dimusnahkan? Dokumen dipindah ke Tempat Sampah.", "Ya, catat"))) return;
      if (await act("catatmusnah", { ids: L.map((a) => a.id), no_ba: no }, "Pemusnahan arsip dicatat.")) o.remove();
    };
}

/* --- laporan kinerja --- */
let LAPOR = null;
async function muatLaporan(d, s) {
  const j = await api("laporan&dari=" + d + "&sampai=" + s);
  LAPOR = j.ok ? j : { error: j.error || "Gagal memuat laporan." };
}
async function cariLaporan(f) {
  await muatLaporan(f.d.value, f.s.value);
  render();
}
function laporan() {
  const dari = (LAPOR && LAPOR.dari) || new Date().getFullYear() + "-01-01", sampai = (LAPOR && LAPOR.sampai) || hariIni();
  const form = `<div class="card"><form class="row" onsubmit="event.preventDefault();cariLaporan(this)"><div><label>Dari</label><input type="date" name="d" value="${dari}"></div><div><label>Sampai</label><input type="date" name="s" value="${sampai}"></div><button>Tampilkan</button><button type="button" class="gray" onclick="window.print()">Cetak</button></form></div>`;
  if (!LAPOR || LAPOR.error) return form + `<div class="card">${esc((LAPOR && LAPOR.error) || "Memuat laporan...")}</div>`;
  const p = LAPOR.persetujuan, v = LAPOR.volume;
  const baris = LAPOR.disposisi.map((r) => {
    const tepatPct = r.selesai ? Math.round((r.tepat / r.selesai) * 100) + "%" : "-";
    return `<tr><td>${esc(r.nama)}</td><td>${r.total}</td><td>${r.selesai}</td><td>${r.tepat}</td><td>${r.telat_selesai}</td><td>${r.telat_berjalan}</td><td><b>${tepatPct}</b></td><td>${jamTxt(r.rata_jam)}</td></tr>`;
  }).join("");
  return `${form}<div class="card"><h3>Persetujuan surat</h3><table><tr><th>Disetujui</th><th>Ditolak</th><th>Rata-rata waktu keputusan</th><th>Menunggu sekarang</th><th>Surat masuk dicatat</th><th>Surat keluar dicatat</th></tr><tr><td>${p.disetujui}</td><td>${p.ditolak}</td><td>${jamTxt(p.rata_jam)}</td><td>${p.menunggu}</td><td>${v.masuk}</td><td>${v.keluar}</td></tr></table><small>Waktu keputusan dihitung sejak surat dicatat sampai diputuskan manajer. Surat yang disetujui sebelum fitur ini aktif tidak ikut dihitung.</small></div>
  <div class="card"><h3>Ketepatan waktu disposisi per penerima</h3><table><tr><th>Penerima</th><th>Total</th><th>Selesai</th><th>Tepat waktu</th><th>Selesai terlambat</th><th>Belum selesai &amp; lewat batas</th><th>% tepat waktu</th><th>Rata-rata selesai</th></tr>${baris || '<tr><td colspan="8" class="empty">Belum ada disposisi pada rentang ini.</td></tr>'}</table></div>`;
}

/* ===== Halaman Bantuan: panduan singkat sesuai peran ===== */
function bantuan() {
  const r = me.role,
    peran = { superadmin: "Super Admin", admin: "Admin", karyawan: "Karyawan", manajer: "Manajer" }[r] || r,
    tugas = {
      superadmin: [
        "Kelola User: tambah akun, atur peran, aktif/nonaktifkan, reset password.",
        "Kategori Dokumen: tambah kategori dan atur kode klasifikasinya (dipakai pada nomor surat).",
        "Pantau Disposisi dan Log Aktivitas untuk melihat siapa mengerjakan apa.",
        "Tempat Sampah: pulihkan dokumen yang terhapus. Laporan Kinerja: waktu persetujuan dan ketepatan disposisi.",
      ],
      admin: [
        "Registrasi Surat: catat surat masuk dengan mengunggah PDF-nya. Kop, nomor, tanggal, dan perihal terbaca otomatis, lalu periksa kembali.",
        "Buat Surat: tulis surat keluar, lihat pratinjau PDF langsung, lalu ajukan ke manajer.",
        "Kerjakan disposisi yang diterima: Mulai diproses, lalu Selesaikan dengan menulis laporan singkat.",
        "Catat pengiriman surat keluar yang sudah disetujui di menu Disetujui & Pengiriman.",
        "Buku Agenda dan Rekap Surat dapat diunduh dalam Excel.",
      ],
      karyawan: [
        "Registrasi Surat: catat surat masuk dengan mengunggah PDF-nya. Kop, nomor, tanggal, dan perihal terbaca otomatis, lalu periksa kembali.",
        "Buat Surat: tulis surat keluar, lihat pratinjau PDF langsung, lalu ajukan ke manajer.",
        "Kerjakan disposisi yang diterima: Mulai diproses, lalu Selesaikan dengan menulis laporan singkat. Bila perlu, Teruskan ke rekan.",
        "Draft surat hanya dapat dilihat dan diubah oleh pembuatnya.",
      ],
      manajer: [
        "Menunggu Persetujuan: periksa surat keluar yang diajukan, lalu Setujui atau Tolak (dengan catatan).",
        "Saat surat dari Buat Surat disetujui, PDF otomatis diberi QR tanda tangan yang unik. Persetujuan dapat dibatalkan.",
        "Disposisi Surat Masuk: pilih penerima, instruksi, sifat (biasa/segera/sangat segera), dan batas waktu.",
        "Pantau progres disposisi di Dashboard, lihat Buku Agenda, Rekap Surat, dan Kinerja & Ketepatan Waktu.",
      ],
    }[r] || [];
  const li = (a) => `<ol class="bt-l">${a.map((t) => `<li>${t}</li>`).join("")}</ol>`;
  return `<div class="bt">
  <div class="card"><h3>Tugas Anda sebagai ${esc(peran)}</h3>${li(tugas)}</div>
  <div class="card"><h3>Alur surat masuk</h3>${li([
    "Admin/karyawan mencatat surat lewat <b>Registrasi Surat</b> (unggah PDF).",
    "Manajer membuat <b>disposisi</b> ke satu atau beberapa penerima, lengkap dengan instruksi dan batas waktu.",
    "Penerima membuka surat (status Dibaca), memprosesnya (Diproses), lalu menyelesaikannya (Selesai) dengan laporan.",
    "Lembar disposisi dapat dicetak lewat tombol <b>Cetak lembar</b>. Surat yang sudah selesai tersimpan di Arsip Digital.",
  ])}</div>
  <div class="card"><h3>Alur surat keluar</h3>${li([
    "Tulis surat di <b>Buat Surat</b>. Pratinjau di samping form adalah PDF asli yang akan dihasilkan.",
    "Pilih <b>Simpan Draft</b> bila belum selesai, atau <b>Buat PDF &amp; Ajukan</b> untuk dikirim ke manajer.",
    "Manajer menyetujui atau menolak. Surat yang disetujui tidak dapat diedit lagi.",
    "Catat pengirimannya di <b>Disetujui &amp; Pengiriman</b> (tanggal kirim dan keterangan).",
    "Surat yang sudah dibuat di luar sistem dapat diunggah lewat <b>Upload Surat Final</b>.",
  ])}</div>
  <div class="card"><h3>Memeriksa keaslian surat (QR)</h3><p>Pindai QR pada surat yang sudah disetujui. Halaman verifikasi menampilkan status (valid/tidak berlaku), nomor, perihal, penandatangan, dan waktu persetujuan. Pilih file PDF di tangan Anda untuk mencocokkan sidik jarinya dengan berkas asli.</p></div>
  <div class="card"><h3>Pertanyaan yang sering muncul</h3>
  <details><summary>Nama perusahaan, nomor, atau perihal tidak terbaca dari PDF?</summary><p>PDF hasil scan atau foto tidak memiliki teks yang dapat dibaca. Isi kolomnya secara manual. Kolom yang sudah Anda ketik tidak akan ditimpa.</p></details>
  <details><summary>Muncul tanda ? pada PDF surat keluar.</summary><p>Font PDF hanya mendukung huruf Latin. Emoji atau huruf non-Latin tampil sebagai ?. Pratinjau menampilkan peringatan bila ini terjadi.</p></details>
  <details><summary>Nomor surat ditolak karena sudah dipakai.</summary><p>Nomor surat keluar tidak boleh sama pada bulan yang sama. Gunakan nomor lain atau ubah tanggal surat.</p></details>
  <details><summary>Draft saya hilang.</summary><p>Form Buat Surat menyimpan draft otomatis di peramban ini dan memulihkannya saat halaman dibuka lagi. Draft tidak berpindah ke perangkat lain.</p></details>
  <details><summary>Bagaimana mencari isi surat?</summary><p>Ketik kata kunci di kotak cari di bagian atas. Pencarian mencakup nomor, perihal, asal/tujuan, dan isi teks PDF.</p></details>
  <details><summary>Cara mengganti password atau mengaktifkan verifikasi dua langkah?</summary><p>Buka menu <b>Akun Saya</b>.</p></details></div>
  </div>`;
}

/* ===== Retensi Arsip =====
   Jadwal retensi (master): kode klasifikasi, masa aktif, masa inaktif, nasib akhir (musnah / permanen).
   Status tiap arsip dihitung dari tanggal surat + masa retensi jadwal yang kodenya sama dengan kode klasifikasi arsip.
   Jadwal dikelola admin dan super admin; peran lain hanya melihat. Hak akses dijaga juga di fitur.php. */
let RT = { q: "", st: SUB.startsWith("retensi|") ? SUB.split("|")[1] : "" };
const kelolaRetensi = () => me.role == "admin" || me.role == "superadmin";
const tambahTh = (d, n) => {
  const x = new Date(d.getTime());
  x.setFullYear(x.getFullYear() + n);
  return x;
};
const ST_RET = {
  aktif: ["Aktif", "#157347", "#e6f7ee"],
  inaktif: ["Inaktif", "#8a5a00", "#fff4d6"],
  tempo: ["Jatuh tempo", "#b42318", "#fde8e6"],
  selesai: ["Sudah dimusnahkan", "#475467", "#eef0f3"],
  none: ["Belum diklasifikasi", "#475467", "#eef0f3"],
};
function statusRetensi(a, d) {
  const kode = String(a.kode_klasifikasi || "").toLowerCase(),
    J = kode ? (db.retensi || []).find((j) => j.kode.toLowerCase() == kode) : null,
    base = d.tgl_surat ? new Date(String(d.tgl_surat).slice(0, 10) + "T00:00:00") : new Date(a.tgl),
    now = new Date();
  if (a.dimusnahkan) return { st: "selesai", J, base };
  let ak = null,
    ik = null;
  if (J) {
    ak = tambahTh(base, J.aktif);
    ik = tambahTh(base, J.aktif + J.inaktif);
  } else if (a.retensi) ik = tambahTh(base, +a.retensi);
  else return { st: "none", J, base };
  const st = ak && now < ak ? "aktif" : now < ik ? (J ? "inaktif" : "aktif") : "tempo";
  return { st, J, base, ak, ik, segera: st != "tempo" && ik - now < 183 * 864e5 };
}
function aksiAkhirRetensi(s) {
  if (s.st != "tempo") return "";
  return s.J ? (s.J.nasib == "permanen" ? "Serahkan ke arsip statis" : "Siap dimusnahkan") : "Tinjau: perpanjang / musnahkan";
}
function semuaRetensi() {
  return (db.arsip || [])
    .map((a) => {
      const d = db.dokumen.find((x) => x.id == a.dokumen_id);
      return d ? { a, d, s: statusRetensi(a, d) } : null;
    })
    .filter(Boolean);
}
function retensiBaris(rows = semuaRetensi()) {
  const q = RT.q.trim().toLowerCase();
  return rows
    .filter(
      (r) =>
        (!RT.st || r.s.st == RT.st) &&
        (!q || [r.d.nomor, r.d.judul, r.a.kode_klasifikasi, r.a.lokasi].some((v) => String(v || "").toLowerCase().includes(q))),
    )
    .sort((x, y) => (x.s.ik ? x.s.ik.getTime() : 9e15) - (y.s.ik ? y.s.ik.getTime() : 9e15));
}
function retensi() {
  const adm = kelolaRetensi(),
    JR = db.retensi || [],
    rows = (db.arsip || [])
      .map((a) => {
        const d = db.dokumen.find((x) => x.id == a.dokumen_id);
        return d ? { a, d, s: statusRetensi(a, d) } : null;
      })
      .filter(Boolean),
    cnt = (k) => rows.filter((r) => r.s.st == k).length,
    L = retensiBaris(rows),
    V = pg("retensi", L),
    tag = (k) => `<span class="tag" style="background:${ST_RET[k][2]};color:${ST_RET[k][1]}">${ST_RET[k][0]}</span>`,
    kartu = (k, n) =>
      `<div class="card" style="margin:0;cursor:pointer" onclick="RT.st='${k}';PGS.retensi.page=1;render()"><small>${ST_RET[k][0]}</small><div style="font-size:26px;font-weight:700;color:${ST_RET[k][1]}">${n}</div></div>`;
  const jadwal = `<div class="card"><div class="row" style="justify-content:space-between;align-items:center"><h3 style="margin:0">Jadwal Retensi Arsip</h3>${
    adm ? `<div class="act"><button onclick="editRetensi(0)">+ Tambah jadwal</button>${JR.length ? "" : `<button class="gray" onclick="contohRetensi()">Muat contoh jadwal</button>`}</div>` : ""
  }</div>
  <small>Masa aktif dan inaktif dihitung dari tanggal surat. Setelah keduanya terlewati, arsip dimusnahkan atau diserahkan ke arsip statis (permanen). Isi angka sesuai kebijakan resmi perusahaan atau pedoman ANRI.</small>
  <table style="margin-top:10px"><tr><th>Kode</th><th>Klasifikasi</th><th>Aktif</th><th>Inaktif</th><th>Total</th><th>Nasib akhir</th><th>Arsip terkait</th>${adm ? "<th>Aksi</th>" : ""}</tr>
  ${
    JR.map(
      (j) =>
        `<tr><td><b>${esc(j.kode)}</b></td><td>${esc(j.nama)}${j.ket ? `<br><small>${esc(j.ket)}</small>` : ""}</td><td>${j.aktif} th</td><td>${j.inaktif} th</td><td>${j.aktif + j.inaktif} th</td><td>${j.nasib == "permanen" ? "Permanen (arsip statis)" : "Musnah"}</td><td>${rows.filter((r) => r.s.J && r.s.J.id == j.id).length}</td>${
          adm ? `<td><div class="act"><button onclick="editRetensi(${j.id})">Edit</button><button class="red" onclick="hapusRetensi(${j.id})">Hapus</button></div></td>` : ""
        }</tr>`,
    ).join("") || `<tr><td colspan="${adm ? 8 : 7}" class="empty">${emp("Jadwal retensi masih kosong", adm ? "Tambah jadwal sendiri, atau muat contoh lalu sesuaikan." : "Jadwal akan diisi oleh admin.")}</td></tr>`
  }</table></div>`;
  const daftar = `<div class="card"><h3 style="margin-top:0">Status Retensi Arsip</h3>
  <form class="row" data-live onsubmit="event.preventDefault();RT={q:this.q.value,st:this.st.value};PGS.retensi.page=1;render()">
  <input name="q" placeholder="Cari nomor, judul, kode klasifikasi, lokasi" value="${esc(RT.q)}">
  <select name="st"><option value="">Semua status</option>${Object.keys(ST_RET).map((k) => `<option value="${k}" ${RT.st == k ? "selected" : ""}>${ST_RET[k][0]}</option>`).join("")}</select><button>Filter</button></form>
  <p style="margin:12px 0 0"><button onclick="unduhArsip('retensi')">&#11015; Download Excel (.xlsx)</button> <button class="gray" onclick="cetakArsip('retensi')">&#128424; Cetak / Simpan PDF</button> <small>Sesuai filter di atas (${L.length} arsip).</small></p>
  <table style="margin-top:10px"><tr><th>No</th><th>Nomor</th><th>Judul</th><th>Klasifikasi</th><th>Tgl Surat</th><th>Aktif s.d.</th><th>Retensi berakhir</th><th>Status</th><th>Aksi</th></tr>
  ${
    V.map(({ a, d, s }, i) => {
      const aks = aksiAkhirRetensi(s);
      return `<tr><td>${(PGS.retensi.page - 1) * PGS.retensi.per + i + 1}</td><td>${esc(d.nomor)}</td><td>${esc(d.judul)}</td>
      <td>${a.kode_klasifikasi ? esc(a.kode_klasifikasi) + (s.J ? `<br><small>${esc(s.J.nama)}</small>` : `<br><small>kode tidak ada di jadwal</small>`) : "-"}</td>
      <td>${fmtTgl(d.tgl_surat || a.tgl)}</td><td>${s.ak ? fmtTgl(s.ak.getTime()) : "-"}</td><td>${s.ik ? fmtTgl(s.ik.getTime()) : "-"}${s.segera ? `<br><small style="color:#b42318">kurang dari 6 bulan</small>` : ""}</td>
      <td>${tag(s.st)}${aks ? `<br><small>${aks}</small>` : ""}</td>
      <td><div class="act"><button class="gray" onclick="lihat(${d.id})">Lihat PDF</button>${me.role == "admin" && s.st != "selesai" ? `<button onclick="editArsip(${a.id})">Atur klasifikasi</button>` : ""}</div></td></tr>`;
    }).join("") ||
    `<tr><td colspan="9" class="empty">${emp(rows.length ? "Tidak ada arsip yang cocok" : "Belum ada arsip", rows.length ? "Coba ubah filter." : "Arsipkan dokumen di menu Daftar Arsip, lalu isi kode klasifikasinya.")}</td></tr>`
  }</table>${pager("retensi", L.length)}</div>`;
  return `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-bottom:14px">${["aktif", "inaktif", "tempo", "none"].map((k) => kartu(k, cnt(k))).join("")}</div>${daftar}${jadwal}`;
}
function editRetensi(id) {
  const j = id ? (db.retensi || []).find((x) => x.id == id) : null;
  if (id && !j) return;
  const o = document.createElement("div");
  o.className = "ov";
  o.innerHTML = `<div class="dlg"><h3 style="margin:0 0 4px">${j ? "Edit jadwal retensi" : "Tambah jadwal retensi"}</h3>
  <label>Kode klasifikasi</label><input id="rt_k" maxlength="30" value="${esc(j ? j.kode : "")}" placeholder="Contoh: 800.1">
  <label>Nama klasifikasi</label><input id="rt_n" maxlength="150" value="${esc(j ? j.nama : "")}" placeholder="Contoh: Kepegawaian">
  <div class="row"><div><label>Masa aktif (tahun)</label><input id="rt_a" type="number" min="0" max="100" value="${j ? j.aktif : 1}"></div>
  <div><label>Masa inaktif (tahun)</label><input id="rt_i" type="number" min="0" max="100" value="${j ? j.inaktif : 2}"></div></div>
  <label>Nasib akhir</label><select id="rt_s"><option value="musnah" ${j && j.nasib == "permanen" ? "" : "selected"}>Musnah</option><option value="permanen" ${j && j.nasib == "permanen" ? "selected" : ""}>Permanen (arsip statis)</option></select>
  <label>Keterangan (opsional)</label><input id="rt_t" maxlength="255" value="${esc(j ? j.ket : "")}">
  <div class="row" style="margin-top:14px"><button class="gray" id="rb">Batal</button><button id="ry">Simpan</button></div></div>`;
  document.body.appendChild(o);
  o.querySelector("#rt_k").focus();
  o.querySelector("#rb").onclick = () => o.remove();
  o.onclick = (e) => {
    if (e.target == o) o.remove();
  };
  o.querySelector("#ry").onclick = async () => {
    const v = (s) => o.querySelector(s).value;
    if (
      await act(
        "retensisimpan",
        { id, kode: v("#rt_k"), nama: v("#rt_n"), aktif: v("#rt_a"), inaktif: v("#rt_i"), nasib: v("#rt_s"), keterangan: v("#rt_t") },
        "Jadwal retensi disimpan.",
      )
    )
      o.remove();
  };
}
async function hapusRetensi(id) {
  if (await konfirm("Hapus baris jadwal retensi ini? Arsip yang memakai kodenya tidak terhapus, tetapi statusnya menjadi belum terhubung ke jadwal.", "Ya, hapus"))
    act("retensihapus", { id }, "Jadwal retensi dihapus.");
}
async function contohRetensi() {
  if (await konfirm("Muat enam baris contoh jadwal retensi? Angkanya hanya contoh dan wajib disesuaikan dengan jadwal retensi arsip perusahaan.", "Ya, muat"))
    act("retensicontoh", {}, "Contoh jadwal dimuat. Sesuaikan angkanya.");
}

/* ===== Unduh Excel dan cetak: Daftar Arsip dan Retensi Arsip ===== */
async function unduhArsip(mode) {
  const p = { a: "arsipxlsx", mode };
  if (mode == "retensi") {
    p.status = RT.st;
    p.q = RT.q;
  } else {
    p.jenis = SUBJ || AR.jn;
    p.kategori = AR.kt;
    p.q = AR.q;
  }
  const q = new URLSearchParams(Object.fromEntries(Object.entries(p).filter(([, v]) => v)));
  try {
    const r = await fetch("api.php?" + q, { credentials: "same-origin" });
    if (!r.ok) {
      let e = {};
      try { e = await r.json(); } catch (x) {}
      return toastErr(e.error || "Gagal membuat file Excel.");
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(await r.blob());
    a.download = (mode == "retensi" ? "status-retensi-arsip-" : "daftar-arsip-") + hariIni() + ".xlsx";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  } catch (e) {
    toastErr("Tidak dapat terhubung ke server.");
  }
}
function cetakArsip(mode) {
  const rows = mode == "retensi" ? retensiBaris() : arsipList(SUBJ).map(({ a, d }) => ({ a, d, s: statusRetensi(a, d) })),
    I = window.INSTANSI || {},
    judul = mode == "retensi" ? "STATUS RETENSI ARSIP" : "DAFTAR ARSIP" + (SUBJ == "masuk" ? " SURAT MASUK" : SUBJ == "keluar" ? " SURAT KELUAR" : ""),
    w = window.open("", "_blank");
  if (!w) return toast("Izinkan pop-up untuk mencetak.");
  const tg = (v) => (v ? fmtTgl(v instanceof Date ? v.getTime() : v) : "-");
  w.document.write(`<!doctype html><html lang="id"><head><meta charset="utf-8"><title>${judul}</title><style>
  @page{size:A4 landscape;margin:12mm}body{font:11px/1.4 "Times New Roman",serif;margin:0;padding:16px}
  h2{text-align:center;margin:6px 0 2px;font-size:15px}p.s{text-align:center;margin:0 0 10px}
  table{width:100%;border-collapse:collapse}td,th{border:1px solid #000;padding:4px 6px;vertical-align:top;text-align:left}th{background:#C6E0B4;text-align:center;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  td.c{text-align:center}.bar{text-align:right;margin-bottom:8px}.ft{margin-top:8px}@media print{.bar{display:none}}</style></head><body>
  <div class="bar"><button onclick="print()">Cetak / Simpan PDF</button></div>
  <h2>${judul}</h2><p class="s">${esc(I.nama || "")} &middot; Dicetak ${esc(new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }))}</p>
  <table><tr><th>No</th><th>Nomor Surat</th><th>Perihal</th><th>Jenis</th><th>Kategori</th><th>Tgl Surat</th><th>Kode Klasifikasi</th><th>Lokasi</th><th>Retensi Berakhir</th><th>Status</th></tr>
  ${
    rows.map(({ a, d, s }, i) => `<tr><td class="c">${i + 1}</td><td>${esc(d.nomor)}</td><td>${esc(d.judul)}</td><td class="c">${d.jenis == "keluar" ? "Keluar" : "Masuk"}</td><td>${esc(kn(d.kategori_id))}</td><td class="c">${tg(d.tgl_surat || a.tgl)}</td><td class="c">${esc(a.kode_klasifikasi || "-")}</td><td>${esc(a.lokasi || "-")}</td><td class="c">${s.ik ? tg(s.ik) : "-"}</td><td class="c">${ST_RET[s.st][0]}${aksiAkhirRetensi(s) ? "<br>" + esc(aksiAkhirRetensi(s)) : ""}</td></tr>`).join("") ||
    '<tr><td colspan="10" class="c">Tidak ada data.</td></tr>'
  }</table><p class="ft">Total: ${rows.length} arsip</p></body></html>`);
  w.document.close();
}

/* ===== Kolom pilihan yang bisa diketik (kategori dan dokumen yang akan diarsipkan) =====
   Select asli tetap dipakai (nilainya, onchange, dan validasi required tidak berubah); hanya tampilannya diganti kolom ketik + daftar saran. */
const CARI_SEL = "select[name=dok],select[name=kategori],select[name=kt],select[name=kat]";
function pasangCari(sel) {
  if (sel.dataset.cari) return;
  sel.dataset.cari = "1";
  const w = document.createElement("div"),
    inp = document.createElement("input");
  w.className = "cb";
  inp.type = "text";
  inp.className = "cb-in";
  inp.autocomplete = "off";
  inp.setAttribute("role", "combobox");
  inp.placeholder = (sel.options[0] && sel.options[0].value === "" ? sel.options[0].text : "Pilih") + " (ketik untuk mencari)";
  sel.parentNode.insertBefore(w, sel);
  w.appendChild(inp);
  w.appendChild(sel);
  sel.classList.add("cb-sel");
  sel.tabIndex = -1;
  let list = null,
    idx = -1,
    items = [];
  const label = () => {
      const o = sel.options[sel.selectedIndex];
      return o && o.value !== "" ? o.text : "";
    },
    sinkron = () => (inp.value = label()),
    tutup = () => {
      if (list) list.remove();
      list = null;
      idx = -1;
    },
    tandai = () => {
      if (!list) return;
      list.querySelectorAll(".cb-opt").forEach((e, i) => e.classList.toggle("hot", i == idx));
      const h = list.querySelector(".cb-opt.hot");
      if (h && h.scrollIntoView) h.scrollIntoView({ block: "nearest" });
    },
    pilih = (o) => {
      if (!o) return;
      sel.value = o.value;
      sinkron();
      tutup();
      sel.dispatchEvent(new Event("change", { bubbles: true }));
    },
    buka = (saring) => {
      const k = (saring || "").trim().toLowerCase();
      items = [...sel.options].filter((o) => (o.value !== "" ? !k || o.text.toLowerCase().includes(k) : !sel.required && !k));
      if (!list) {
        list = document.createElement("div");
        list.className = "cb-list";
        list.addEventListener("mousedown", (e) => {
          e.preventDefault();
          const t = e.target.closest(".cb-opt");
          if (t) pilih(items[+t.dataset.i]);
        });
        document.body.appendChild(list);
      }
      const r = inp.getBoundingClientRect(),
        bawah = innerHeight - r.bottom;
      list.style.left = r.left + "px";
      list.style.width = Math.max(r.width, 180) + "px";
      if (bawah < 220 && r.top > bawah) {
        list.style.top = "auto";
        list.style.bottom = innerHeight - r.top + 4 + "px";
      } else {
        list.style.bottom = "auto";
        list.style.top = r.bottom + 4 + "px";
      }
      list.innerHTML =
        items.slice(0, 100).map((o, i) => `<div class="cb-opt${o.value == sel.value ? " on" : ""}" data-i="${i}">${o.value === "" ? "<i>" + esc(o.text) + "</i>" : esc(o.text)}</div>`).join("") +
        (items.length > 100 ? `<div class="cb-none">Menampilkan 100 pertama, ketik lebih spesifik.</div>` : "") ||
        `<div class="cb-none">Tidak ditemukan</div>`;
      idx = items.length ? Math.max(0, items.findIndex((o) => o.value == sel.value)) : -1;
      tandai();
    };
  sinkron();
  sel.addEventListener("change", sinkron);
  inp.addEventListener("focus", () => {
    inp.select();
    buka("");
  });
  inp.addEventListener("click", () => {
    if (!list) buka("");
  });
  inp.addEventListener("input", () => buka(inp.value));
  inp.addEventListener("keydown", (e) => {
    if (e.key == "ArrowDown" || e.key == "ArrowUp") {
      e.preventDefault();
      if (!list) return buka("");
      if (items.length) idx = (idx + (e.key == "ArrowDown" ? 1 : -1) + items.length) % items.length;
      tandai();
    } else if (e.key == "Enter") {
      if (list) {
        e.preventDefault();
        pilih(items[idx]);
      }
    } else if (e.key == "Escape") {
      tutup();
      sinkron();
    } else if (e.key == "Tab") tutup();
  });
  inp.addEventListener("blur", () => {
    tutup();
    if (!inp.value.trim() && sel.value !== "" && !sel.required) {
      sel.value = "";
      sel.dispatchEvent(new Event("change", { bubbles: true }));
    }
    sinkron();
  });
}
document.addEventListener(
  "scroll",
  (e) => {
    if (!(e.target.closest && e.target.closest(".cb-list"))) document.querySelectorAll(".cb-list").forEach((x) => x.remove());
  },
  true,
);
new MutationObserver(() => document.querySelectorAll(CARI_SEL).forEach(pasangCari)).observe(document.body, { childList: true, subtree: true });
document.querySelectorAll(CARI_SEL).forEach(pasangCari);
