/* ===== Log aktivitas (super admin) ===== */
let LGF = { q: "", a: "" };
function log() {
  const aks = [...new Set(LG.map((l) => l.aksi))].sort(),
    qq = LGF.q.trim().toLowerCase(),
    L = LG.filter((l) => (!LGF.a || l.aksi == LGF.a) && (!qq || ((l.user || "") + " " + l.aksi + " " + (l.ket || "")).toLowerCase().includes(qq))),
    V = pg("log", L),
    idx = window.BELUM_INDEKS ? `<div class="card"><b>Pemeliharaan pencarian isi PDF</b><br><small>${window.BELUM_INDEKS} dokumen lama belum diindeks sehingga isi PDF-nya belum bisa dicari.</small> <button onclick="indeksUlang()">Indeks sekarang</button></div>` : "";
  return `${idx}${CHK_LOG}<div class="card"><small>Log (audit trail) mencatat login/logout dan login gagal, upload dan edit dokumen, persetujuan, disposisi, arsip, hapus/pulihkan, serta pengelolaan akun, beserta pelakunya (maks. 1000 terbaru).</small>
  <form class="row" data-live onsubmit="event.preventDefault();LGF={q:this.q.value,a:this.a.value};PGS.log.page=1;render()"><input name="q" value="${esc(LGF.q)}" placeholder="Cari pengguna / keterangan"><select name="a"><option value="">Semua aksi</option>${aks.map((a) => `<option ${LGF.a == a ? "selected" : ""}>${esc(a)}</option>`).join("")}</select><button>Filter</button></form>
  <table><tr><th>Waktu</th><th>Pengguna</th><th>Aksi</th><th>Keterangan</th></tr>
  ${V.map((l) => `<tr><td>${new Date(l.tgl).toLocaleString("id-ID")}</td><td>${esc(l.user || "-")}</td><td><b>${esc(l.aksi)}</b></td><td>${esc(l.ket || "")}</td></tr>`).join("") || '<tr><td colspan="4" class="empty">${emp("Belum ada aktivitas", "Aktivitas pengguna akan tercatat di sini.")}</td></tr>'}</table>${pager("log", L.length)}</div>`;
}
async function indeksUlang() {
  toast("Mengindeks dokumen, mohon tunggu...");
  let sisa = 1,
    guard = 0;
  while (sisa > 0 && guard++ < 200) {
    const j = await api("indeksulang", {});
    if (!j.ok) return toastErr(j.error || "Gagal mengindeks.");
    sisa = j.sisa;
  }
  msg = "Indeks pencarian isi PDF selesai.";
  await load();
  const r = await api("log");
  LG = r.ok ? r.log : LG;
  render();
}
let SP = [];
async function muatSampah() {
  const j = await api("sampah");
  SP = j.ok ? j.sampah : [];
}
function sampah() {
  const sa = me.role == "superadmin", biasa = SP.filter((d) => !d.permanen), perm = SP.filter((d) => d.permanen);
  const baris = (d) => `<tr><td>${esc(d.nomor)}</td><td>${esc(d.judul)}</td><td>${d.jenis == "keluar" ? "Keluar" : "Masuk"}</td><td>${fmtWkt(d.tgl)}</td><td>${esc(d.oleh || "-")}</td><td><div class="act"><button class="green" onclick="pulihkan(${d.id})">Pulihkan</button>${d.permanen ? "" : `<button class="red" onclick="hapusPermanen(${d.id})">Hapus permanen</button>`}</div></td></tr>`;
  return `<div class="card"><small>Dokumen yang dihapus dipindahkan ke sini lebih dulu. ${sa ? "Dokumen yang dihapus permanen oleh pengguna tetap tersimpan dan dapat dipulihkan oleh super admin dari daftar di bawah." : "Setelah dihapus permanen, dokumen hilang dari daftar ini dan hanya super admin yang dapat memulihkannya."}</small>
  <table><tr><th>Nomor</th><th>Judul</th><th>Jenis</th><th>Dihapus</th><th>Oleh</th><th>Aksi</th></tr>
  ${biasa.map(baris).join("") || '<tr><td colspan="6">Tempat sampah kosong.</td></tr>'}</table></div>
  ${sa ? `<div class="card"><h3>Dihapus permanen (khusus super admin)</h3><table><tr><th>Nomor</th><th>Judul</th><th>Jenis</th><th>Dihapus</th><th>Oleh</th><th>Aksi</th></tr>${perm.map(baris).join("") || '<tr><td colspan="6">Belum ada.</td></tr>'}</table></div>` : ""}`;
}
async function pulihkan(id) {
  const j = await api("pulihkan", { id });
  if (!j.ok) return toastErr(j.error || "Gagal memulihkan.");
  msg = "Dokumen dipulihkan.";
  await muatSampah();
  await load();
  render();
}
async function hapusPermanen(id) {
  if (!(await konfirm(me.role == "superadmin" ? "Hapus permanen dokumen ini? Datanya tetap tersimpan dan masih dapat dipulihkan dari bagian Dihapus permanen." : "Hapus permanen dokumen ini dari Tempat Sampah? Setelah itu hanya super admin yang dapat memulihkannya.", "Ya, hapus permanen"))) return;
  const j = await api("hapuspermanen", { id });
  if (!j.ok) return toastErr(j.error || "Gagal menghapus.");
  msg = "Dokumen dihapus permanen (masih dapat dipulihkan super admin).";
  await muatSampah();
  render();
}

/* ===== Laporan > Buku Agenda (versi 2026-12-09): di web berbentuk kartu, tabel hanya pada file unduhan/cetak ===== */
let AG = { jn: "masuk", dari: "", sampai: "" };
const AGP = { page: 1, per: 10 };
PGS.agenda = AGP;
/* pihak: nama (baris pertama) dan alamat (setelah baris baru atau sebelum "Jl.") */
function agPihak(s) {
  s = String(s || "").trim();
  let m = s.split(/\r?\n/);
  if (m.length > 1) return [m[0].trim(), m.slice(1).join(" ").trim()];
  m = s.split(/\s*[,\u2013-]\s*(?=Jl\.?\s|Jalan\s)/i);
  return [(m[0] || "").trim(), (m[1] || "").trim()];
}
/* kode arsip: dua huruf pertama nama pihak tanpa awalan PT/CV/dst, mis. PT MAHAKAM -> MA */
const agKode = (s) =>
  agPihak(s)[0].replace(/^((pt|cv|ud|pd|toko|firma|koperasi|yayasan|dinas|bank)\.?\s+)+/i, "").replace(/[^A-Za-z0-9]/g, "").slice(0, 2).toUpperCase() || "-";
const agTgl = (d) => String((d.jenis == "keluar" ? d.tgl_kirim || d.tgl_surat : d.tgl_terima || d.tgl_surat) || "").slice(0, 10);
const agFmt = (v) => (v ? String(v).slice(0, 10).split("-").reverse().join("/") : "-");
function agendaList() {
  return db.dokumen
    .filter((d) => (d.jenis == "keluar" ? "keluar" : "masuk") == AG.jn && d.status != "draft" && (!AG.dari || agTgl(d) >= AG.dari) && (!AG.sampai || agTgl(d) <= AG.sampai))
    .sort((a, b) => agTgl(a).localeCompare(agTgl(b)) || a.id - b.id);
}
function agenda() {
  const L = agendaList(), V = pg("agenda", L), k = AG.jn == "keluar",
    tab = (j, t) => `<button type="button" class="${AG.jn == j ? "" : "gray"}" onclick="AG.jn='${j}';AGP.page=1;render()">${t}</button>`;
  return `<div class="card"><h3>Buku Agenda Surat ${k ? "Keluar" : "Masuk"}</h3>
  <p style="margin:0 0 14px">${tab("masuk", "Surat Masuk")} ${tab("keluar", "Surat Keluar")}</p>
  <form class="row" data-live onsubmit="event.preventDefault();AG.dari=this.dari.value;AG.sampai=this.sampai.value;AGP.page=1;render()">
  <div><label>${k ? "Tanggal kirim" : "Tanggal terima"} dari</label><input type="date" name="dari" value="${AG.dari}"></div>
  <div><label>Sampai</label><input type="date" name="sampai" value="${AG.sampai}"></div>
  <div style="align-self:end"><button>Terapkan</button></div></form>
  <p style="margin:14px 0 0"><button onclick="unduhAgenda()">⬇ Download Excel (.xlsx)</button> <button class="gray" onclick="cetakAgenda()">🖨 Cetak / Simpan PDF</button> <small>${L.length} surat pada buku agenda ini. Format tabel hanya ada pada file unduhan dan cetakan.</small></p></div>
  <div class="card"><div class="ag-list">
  ${V.map((d, i) => { const p = agPihak(d.asal_tujuan); return `<div class="ag2">
    <div class="ag2-h"><span class="ag2-no">${(AGP.page - 1) * AGP.per + i + 1}</span><div class="ag2-nomor"><small>Nomor surat</small><b>${esc(d.nomor)}</b></div><div class="ag2-tgl"><small>${k ? "Tanggal kirim" : "Tanggal terima"}</small><b>${agFmt(agTgl(d))}</b></div></div>
    <div class="ag2-b">
      <div class="ag2-r"><span>Perihal</span><div class="ag2-perihal">${esc(d.judul)}</div></div>
      <div class="ag2-r"><span>${k ? "Kepada" : "Pengirim"}</span><div><b>${esc(p[0] || "-")}</b>${p[1] ? `<br>${esc(p[1])}` : ""}</div></div>
      <div class="ag2-r"><span>Tanggal surat</span><div>${agFmt(d.tgl_surat)}</div></div>
      <div class="ag2-r"><span>Isi ringkasan</span><div>${d.keterangan ? esc(d.keterangan) : "-"}</div></div>
      <div class="ag2-r"><span>Kode arsip</span><div><a class="ag2-kode" href="api.php?a=view&id=${d.id}" target="_blank" title="Buka PDF surat">${esc(agKode(d.asal_tujuan))}</a></div></div>
    </div></div>`; }).join("") || emp("Belum ada data pada buku agenda ini", "Surat berstatus draft tidak dimasukkan. Coba ubah periode.")}</div>${pager("agenda", L.length)}</div>`;
}
async function unduhAgenda() {
  const q = new URLSearchParams({ a: "agenda", jenis: AG.jn, dari: AG.dari, sampai: AG.sampai });
  try {
    const r = await fetch("api.php?" + q, { credentials: "same-origin" });
    if (!r.ok) {
      let e = {};
      try { e = await r.json(); } catch (x) {}
      return toastErr(e.error || "Gagal membuat file Excel.");
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(await r.blob());
    a.download = "buku-agenda-surat-" + AG.jn + "-" + hariIni() + ".xlsx";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  } catch (e) {
    toastErr("Tidak dapat terhubung ke server.");
  }
}
function cetakAgenda() {
  const L = agendaList(), k = AG.jn == "keluar", I = window.INSTANSI || {};
  const per = AG.dari || AG.sampai ? `Periode ${agFmt(AG.dari)} s.d. ${agFmt(AG.sampai)}` : "Semua periode";
  const w = window.open("", "_blank");
  if (!w) return toast("Izinkan pop-up untuk mencetak.");
  w.document.write(`<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Buku Agenda Surat ${k ? "Keluar" : "Masuk"}</title><style>
  @page{size:A4 landscape;margin:12mm}body{font:12px/1.4 "Times New Roman",serif;margin:0;padding:16px}
  h2{text-align:center;margin:6px 0 2px;font-size:15px}p.s{text-align:center;margin:0 0 10px}
  table{width:100%;border-collapse:collapse}td,th{border:1px solid #000;padding:4px 6px;vertical-align:middle;text-align:center}th{background:#C6E0B4;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  td.l{text-align:left}.bar{text-align:right;margin-bottom:8px}@media print{.bar{display:none}}</style></head><body>
  <div class="bar"><button onclick="print()">Cetak / Simpan PDF</button></div>
  <h2>BUKU AGENDA SURAT ${k ? "KELUAR" : "MASUK"}</h2><p class="s">${esc(I.nama || "")} &middot; ${esc(per)}</p>
  <table><tr><th rowspan="2">No</th><th rowspan="2">${k ? "Tanggal Kirim" : "Tanggal Terima"}</th><th colspan="2">Surat</th><th rowspan="2">${k ? "Kepada" : "Pengirim"}</th><th rowspan="2">Perihal</th><th rowspan="2">Isi Ringkasan</th><th rowspan="2">Kode Arsip</th></tr>
  <tr><th>Nomor</th><th>Tanggal</th></tr>
  ${L.map((d, i) => { const p = agPihak(d.asal_tujuan); return `<tr><td>${i + 1}</td><td>${agFmt(agTgl(d))}</td><td>${esc(d.nomor)}</td><td>${agFmt(d.tgl_surat)}</td><td>${esc(p[0] || "-")}${p[1] ? "<br>" + esc(p[1]) : ""}</td><td>${esc(d.judul)}</td><td class="l">${esc(d.keterangan || "")}</td><td>${esc(agKode(d.asal_tujuan))}</td></tr>`; }).join("") || '<tr><td colspan="8">Tidak ada data.</td></tr>'}</table></body></html>`);
  w.document.close();
}
/* Arsip yang masa retensinya sudah lewat (tgl arsip + retensi tahun); retensi 0/kosong = tidak dihitung */
function jtArsip() {
  const now = Date.now(), byId = new Map(db.dokumen.map((d) => [d.id, d]));
  const L = (db.arsip || []).filter((a) => {
    if (!a.retensi || a.dimusnahkan) return false;
    const t = new Date(a.tgl); t.setFullYear(t.getFullYear() + +a.retensi);
    return t.getTime() <= now && byId.has(a.dokumen_id);
  });
  if (!L.length) return "";
  return `<div class="card" style="border-left:4px solid #E8A33D"><h3>⏰ Arsip jatuh tempo retensi (${L.length})</h3>
  <small>Masa retensi sudah terlewati. Tinjau untuk diperpanjang, dimusnahkan, atau dipindah ke arsip permanen sesuai kebijakan perusahaan.</small><div class="act" style="margin:8px 0"><button onclick="pemusnahanDlg()">Berita acara &amp; pemusnahan…</button></div>
  <table><tr><th>Nomor</th><th>Judul</th><th>Lokasi</th><th>Retensi</th><th>Diarsipkan</th></tr>${L.slice(0, 10).map((a) => { const d = byId.get(a.dokumen_id); return `<tr><td>${esc(d.nomor)}</td><td>${esc(d.judul)}</td><td>${esc(a.lokasi || "-")}</td><td>${a.retensi} th</td><td>${fmtTgl(a.tgl)}</td></tr>`; }).join("")}</table>${L.length > 10 ? `<small>…dan ${L.length - 10} lainnya.</small>` : ""}</div>`;
}

/* ===== Status pengiriman surat keluar (versi 2026-12-03) ===== */
function kirimSurat(id) {
  const d = db.dokumen.find((x) => x.id == id);
  if (!d) return;
  const o = document.createElement("div");
  o.className = "ov";
  o.innerHTML = `<div class="dlg"><h3 style="margin:0 0 4px">Status pengiriman</h3><small>${esc(d.nomor)} - ${esc(d.judul)}</small>
  <label>Status</label><select id="kk_s">${[["belum", "Belum dikirim"], ["dikirim", "Dikirim"], ["diterima", "Diterima tujuan (ada tanda terima)"]].map((x) => `<option value="${x[0]}" ${d.status_kirim == x[0] ? "selected" : ""}>${x[1]}</option>`).join("")}</select>
  <label>Tanggal dikirim / diterima</label><input id="kk_t" type="date" value="${d.tgl_kirim || hariIni()}">
  <label>Keterangan (kurir, nama penerima, no. resi)</label><input id="kk_k" maxlength="150" value="${esc(d.ket_kirim || "")}">
  ${FT().smtp ? `<hr style="margin:14px 0"><label>Kirim lewat email (PDF terlampir)</label><input id="kk_e" placeholder="alamat@email.com, alamat2@email.com"><button type="button" class="gray" id="ke" style="margin-top:8px">Kirim email sekarang</button>` : ""}
  <div class="row" style="margin-top:14px"><button class="gray" id="kb">Batal</button><button id="ky">Simpan</button></div></div>`;
  document.body.appendChild(o);
  o.querySelector("#kb").onclick = () => o.remove();
  o.onclick = (e) => { if (e.target == o) o.remove(); };
  const be = o.querySelector("#ke");
  if (be)
    be.onclick = async () => {
      const j = await api("kirimemail", { id, ke: o.querySelector("#kk_e").value });
      if (!j.ok) return toastErr(j.error || "Gagal mengirim email.");
      msg = "Email terkirim dan status pengiriman dicatat.";
      o.remove();
      await load();
      render();
    };
  o.querySelector("#ky").onclick = async () => {
    if (await act("kirim", { id, status_kirim: o.querySelector("#kk_s").value, tgl_kirim: o.querySelector("#kk_t").value, ket_kirim: o.querySelector("#kk_k").value }, "Status pengiriman disimpan.")) o.remove();
  };
}
