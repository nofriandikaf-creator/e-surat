/* ===== Tabel dokumen: urut kolom & halaman ===== */
/* ---- daftar dokumen per halaman dari server ---- */
let DL = { rows: [], total: 0 };
const DOCVIEWS = ["docs", "dmasuk", "dkeluar"];
let DLSEQ = 0; /* nomor permintaan terakhir: jawaban lama yang datang terlambat diabaikan */
async function muatDaftar(n) {
  const jn = view == "dmasuk" ? "masuk" : view == "dkeluar" ? "keluar" : filt.jn || "",
    qs = new URLSearchParams({ jn, st: filt.st || "", kt: filt.kt || "", q: (filt.q || "").trim(), dari: filt.dari || "", sampai: filt.sampai || "", sort: PG.sort, dir: PG.dir, page: PG.page, per: PG.per }),
    j = await api("daftar&" + qs);
  if (n && n != DLSEQ) return;
  if (j.ok) {
    DL = { rows: j.dokumen, total: j.total };
    PG.page = j.page;
  }
}
async function segar() {
  const n = ++DLSEQ;
  await muatDaftar(n);
  if (n != DLSEQ) return;
  render();
}
function urut(k) {
  if (PG.sort == k) PG.dir = PG.dir == "asc" ? "desc" : "asc";
  else {
    PG.sort = k;
    PG.dir = "asc";
  }
  PG.page = 1;
  DOCVIEWS.includes(view) ? segar() : render();
}
function pg(k, L) {
  const P = PGS[k],
    n = Math.max(1, Math.ceil(L.length / P.per));
  if (P.page > n) P.page = n;
  if (P.page < 1) P.page = 1;
  return L.slice((P.page - 1) * P.per, P.page * P.per);
}
function pager(k, total) {
  const P = PGS[k],
    n = Math.max(1, Math.ceil(total / P.per));
  return `<div class="pager"><span>${total} data</span><span><button class="gray" ${P.page <= 1 ? "disabled" : ""} onclick="hal('${k}',-1)">‹ Sebelumnya</button> Halaman ${P.page} / ${n} <button class="gray" ${P.page >= n ? "disabled" : ""} onclick="hal('${k}',1)">Berikutnya ›</button></span>
  <select onchange="perHal('${k}',+this.value)" aria-label="Jumlah data per halaman">${[10, 25, 50].map((v) => `<option value="${v}" ${P.per == v ? "selected" : ""}>${v} per halaman</option>`).join("")}</select></div>`;
}
function hal(k, d) {
  PGS[k].page += d;
  k == "docs" ? segar() : render();
}
function perHal(k, v) {
  PGS[k].per = v;
  PGS[k].page = 1;
  k == "docs" ? segar() : render();
}

/* ===== Upload: baca kop surat dari PDF & drag-drop PDF ===== */
const hintNo = (j) =>
  j == "keluar"
    ? "Surat keluar: nomor yang sudah dipakai tidak bisa dipakai lagi pada bulan dan tahun yang sama; boleh dipakai kembali setelah berganti bulan atau tahun. Format nomor: 001/PO-IM/X/2026 (urut / kode kategori - kode perusahaan dari kop surat / bulan / tahun)."
    : "Surat masuk: isi nomor persis seperti yang tertulis pada surat dari pengirim.";
/* teks PDF yang dibaca di browser (pdf.js) -> ikut dikirim saat simpan sebagai cadangan indeks pencarian */
let teksPdf = { nama: "", ukuran: 0, teks: "" };
async function bacaPdf(diam) {
  const g = document.querySelector('form[onsubmit^="simpan"]').elements,
    file = g.file.files[0];
  if (!file) return diam ? 0 : toastErr("Pilih file PDF terlebih dahulu.");
  if (!/\.pdf$/i.test(file.name)) return diam ? 0 : toast("Pembacaan surat hanya untuk file PDF. Untuk foto, isi data secara manual.");
  let nama = "", terbaca = false, data = { nomor: "", perihal: "", tanggal: "" };
  /* 1) baca di browser dengan pdf.js (posisi + ukuran huruf, akurat untuk PDF Word/Google Docs/cetak ke PDF) */
  try {
    const r = await PP.baca(file);
    teksPdf = { nama: file.name, ukuran: file.size, teks: r.teks };
    terbaca = r.adaTeks;
    nama = r.kop;
    data = r;
  } catch (e) {
    teksPdf = { nama: "", ukuran: 0, teks: "" };
  }
  /* 2) cadangan: server (pdftotext / OCR) bila di browser tidak ada teks (PDF hasil scan) atau pdf.js gagal */
  if (!nama) {
    const fd = new FormData();
    fd.append("file", file);
    const j = await api("bacasurat", fd, true);
    if (j.ok && j.nama) nama = j.nama;
    else if (!j.ok && !diam && !terbaca) return toastErr(j.error || "Gagal membaca PDF.");
  }
  /* isi hanya kolom yang masih kosong (tanggal: bila masih tanggal bawaan hari ini); yang sudah diketik tidak ditimpa */
  const terisi = [];
  const isi = (el, v, nm) => { if (el && v && !el.value.trim()) { el.value = v; terisi.push(nm); } };
  if (nama) g.perusahaan.value = nama;
  if (!editId) {
    isi(g.nomor, data.nomor, "nomor");
    isi(g.judul, data.perihal, "perihal");
    if (g.jenis.value != "keluar" && nama && g.asal_tujuan && !g.asal_tujuan.value.trim()) {
      g.asal_tujuan.value = nama;
      if (typeof rapikanInstansi == "function") rapikanInstansi(g.asal_tujuan);
      terisi.push("asal surat");
    }
    if (data.tanggal && (!g.tgl_surat.value || g.tgl_surat.value == hariIni())) {
      g.tgl_surat.value = data.tanggal;
      terisi.push("tanggal");
    }
  }
  jenisBerubah();
  if (!nama && !terisi.length)
    return diam ? 0 : toast(terbaca ? "Data surat tidak terdeteksi pada PDF ini. Isi secara manual." : "Surat tidak terbaca (PDF hasil scan atau berupa gambar). Isi data secara manual.");
  toast("Terbaca dari PDF: " + [nama ? "kop (" + nama + ")" : "", ...terisi].filter(Boolean).join(", ") + ". Periksa kembali sebelum disimpan.");
}
/* kode singkat perusahaan (hanya untuk tampilan pesan; kode resmi tetap dihitung server) */
function kodePerusahaanJS(n) {
  const w = String(n).split(/[^\p{L}\p{N}]+/u).filter((x) => x && !/^(pt|cv|ud|pd|tbk|persero|perum|firma|dan|atau)$/i.test(x));
  return !w.length ? "" : w.length == 1 ? w[0].slice(0, 3).toUpperCase() : w.map((x) => x[0]).join("").toUpperCase().slice(0, 8);
}
function jenisBerubah() {
  const f = document.querySelector('form[onsubmit^="simpan"]').elements,
    jk = f.jenis.value == "keluar",
    lb = document.getElementById("lblAsal"),
    bx = document.getElementById("boxTerima");
  if (lb) lb.textContent = jk ? "Tujuan Surat" : "Asal Surat (Pengirim)";
  if (bx) bx.style.display = jk ? "none" : "";
  cekNomor();
}
function dropPdf(e) {
  e.preventDefault();
  e.currentTarget.classList.remove("on");
  const f = e.dataTransfer.files[0],
    i = document.querySelector("#dz input");
  if (!f) return;
  if (!f.name.toLowerCase().endsWith(".pdf") && !/^image\//.test(f.type))
    return toastErr("Hanya file PDF atau foto yang diizinkan.");
  const dt = new DataTransfer();
  dt.items.add(f);
  i.files = dt.files;
  $("#dzn").textContent = f.name;
  bacaPdf(true);
}

/* ===== Disposisi =====
   Manajer mengarahkan surat (masuk/keluar, selain draft) ke satu atau beberapa akun admin/karyawan dengan
   instruksi, sifat, batas waktu, dan catatan. Tiap penerima punya status sendiri:
   baru -> dibaca -> diproses -> selesai (wajib laporan tindak lanjut). Manajer dapat membatalkan yang belum selesai. */
const SIFAT_LBL = { biasa: "Biasa", segera: "Segera", sangat_segera: "Sangat Segera" };
const STS_LBL = { baru: "Baru", dibaca: "Dibaca", diproses: "Diproses", selesai: "Selesai", batal: "Dibatalkan" };
let DS = { tab: null, q: "" };
PGS.disp = { page: 1, per: 10 };
const tglIni = () => {
  const d = new Date(),
    z = (n) => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate());
};
const fmtWkt = (ms) => (ms ? new Date(ms).toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "");
/* Penanda "sudah dilihat" untuk notifikasi disposisi selesai milik manajer (disimpan di browser) */
function dispSeen() {
  const k = "gw_dsp_seen_" + (me ? me.id : 0);
  try {
    let v = +localStorage.getItem(k);
    if (!v) {
      v = Date.now();
      localStorage.setItem(k, v);
    }
    return v;
  } catch (e) {
    return Date.now();
  }
}
function dispTandaiLihat() {
  try {
    localStorage.setItem("gw_dsp_seen_" + me.id, Date.now());
  } catch (e) {}
}
/* Kelompokkan baris disposisi (satu baris per penerima) menjadi satu kartu per kali disposisi */
function dispGrup() {
  const m = new Map(),
    hari = tglIni();
  [...db.disposisi]
    .sort((a, b) => b.tgl - a.tgl || b.id - a.id)
    .forEach((p) => {
      if (!m.has(p.grup)) m.set(p.grup, []);
      m.get(p.grup).push(p);
    });
  return [...m.values()].map((rows) => {
    rows.sort((a, b) => String(a.ke || "").localeCompare(String(b.ke || "")));
    const h = rows[0],
      sel = rows.filter((p) => p.status == "selesai").length,
      buka = rows.filter((p) => ["baru", "dibaca", "diproses"].includes(p.status)).length,
      umum = buka == 0 && sel < rows.length ? "batal" : buka == 0 ? "selesai" : "berjalan",
      mine = rows.find((p) => p.ke_id == me.id) || null;
    return {
      grup: h.grup,
      h,
      rows,
      sel,
      umum,
      mine,
      perlu: !!mine && ["baru", "dibaca", "diproses"].includes(mine.status),
      telat: umum == "berjalan" && !!h.batas && h.batas < hari,
      bisaBatal: me.role == "manajer" && h.dari_id == me.id && umum == "berjalan",
    };
  });
}
function dispKartu(g) {
  const h = g.h,
    mine = g.mine,
    r = me.role,
    umumTag =
      g.umum == "batal"
        ? '<span class="tag ds-batal">Dibatalkan</span>'
        : g.umum == "selesai"
          ? '<span class="tag ds-selesai">Selesai</span>'
          : `<span class="tag ds-diproses">Berjalan ${g.sel}/${g.rows.length}</span>`,
    aksi = [`<button class="gray" onclick="lihatDisp(${h.dokumen_id},${mine ? mine.id : 0})">Lihat PDF</button>`];
  if (mine && g.perlu) {
    aksi.push(
      mine.status == "diproses"
        ? `<button class="gray" onclick="tanggapDisp(${mine.id},'diproses')">Perbarui progres</button>`
        : `<button class="gray" onclick="tanggapDisp(${mine.id},'diproses')">Mulai diproses</button>`,
    );
    aksi.push(`<button class="green" onclick="tanggapDisp(${mine.id},'selesai')">Selesaikan</button>`);
    if (r != "manajer") aksi.push(`<button class="gray" onclick="teruskanDisp(${mine.id})">Teruskan</button>`);
  }
  if (g.umum != "batal") aksi.push(`<button class="gray" onclick="window.open('api.php?a=cetakdisp&id=${h.id}','_blank')">🖨 Cetak lembar</button>`);
  if (g.bisaBatal) aksi.push(`<button class="red" onclick="batalDisp(${h.id})">Batalkan</button>`);
  if (r == "manajer" && h.dari_id == me.id) aksi.push(`<button class="red" onclick="hapusDisp(${h.id})">🗑 Hapus</button>`);
  return `<div class="card dsp dsf-${h.sifat}${g.umum == "batal" ? " dsp-batal" : ""}">
  <div class="dsp-top"><div><b>${esc(h.nomor)}</b><br><small>${esc(h.judul)}</small></div>
  <div class="dsp-tags"><span class="tag ${h.jenis == "keluar" ? "keluar" : "masuk"}">${h.jenis == "keluar" ? "Keluar" : "Masuk"}</span> <span class="tag k-${h.ker || "biasa"}">${kr(h.ker)}</span> <span class="tag sf-${h.sifat}">${SIFAT_LBL[h.sifat] || "Biasa"}</span> ${umumTag}${g.telat ? ' <span class="tag ditolak">Terlambat</span>' : ""}</div></div>
  <p class="dsp-meta">${h.induk_id ? '<span class="chp">Diteruskan</span> ' : ""}Dari <b>${esc(h.dari || "(akun dihapus)")}</b> · ${fmtWkt(h.tgl)}${h.batas ? ` · Batas waktu: <b>${fmtTgl(h.batas)}</b>` : ""}</p>
  ${h.instruksi.length ? `<div class="dsp-ins">${h.instruksi.map((i) => `<span class="chp">${esc(i)}</span>`).join("")}</div>` : ""}
  ${h.catatan ? `<p class="dsp-note">“${esc(h.catatan)}”</p>` : ""}
  <div class="dsp-rec">${g.rows
    .map(
      (p) => `<div class="dsp-r${mine && p.id == mine.id ? " me" : ""}"><span><b>${esc(p.ke || "(akun dihapus)")}</b>${mine && p.id == mine.id ? " <small>(Anda)</small>" : ""}</span><span class="tag ds-${p.status}">${STS_LBL[p.status] || p.status}</span>
      ${p.tanggapan ? `<div class="dsp-tg">${esc(p.tanggapan)}</div>` : ""}${(p.lampiran || []).map((l) => `<div><a href="api.php?a=lampirandispview&id=${l.id}" target="_blank">📎 ${esc(l.nama)}</a></div>`).join("")}
      ${p.selesai_pada ? `<small class="dsp-w">Selesai ${fmtWkt(p.selesai_pada)}</small>` : p.dibaca_pada ? `<small class="dsp-w">Dibaca ${fmtWkt(p.dibaca_pada)}</small>` : ""}</div>`,
    )
    .join("")}</div>
  <div class="act">${aksi.join("")}</div></div>`;
}
function disp() {
  const r = me.role,
    did = editId,
    dk = did && db.dokumen.find((x) => x.id == did),
    cand = db.users.filter((u) => (u.role == "admin" || u.role == "karyawan") && u.aktif !== false),
    opsi = window.OPSI_DISP || { instruksi: [], sifat: SIFAT_LBL };
  if (r == "manajer") setTimeout(dispTandaiLihat, 0);
  let form = "";
  if (r == "manajer") {
    if (dk && !bisaDisp(dk))
      form = `<div class="card"><small>${dk.jenis == "keluar" ? "Surat keluar tidak dibuatkan disposisi." : "Dokumen berstatus draft belum dapat didisposisikan. Tunggu sampai dokumen diajukan oleh pembuatnya."}</small></div>`;
    else if (dk) {
      const grp = (role, lbl) => {
        const L = cand.filter((u) => u.role == role);
        return L.length ? `<div class="cbg"><b>${lbl}</b>${L.map((u) => `<label class="cb"><input type="checkbox" name="ke" value="${u.id}"> ${esc(u.nama)}</label>`).join("")}</div>` : "";
      };
      form = `<div class="card" style="max-width:720px"><h3>Disposisikan: ${esc(dk.nomor)} - ${esc(dk.judul)}</h3>
   <small>Surat ${dk.jenis == "keluar" ? "keluar" : "masuk"} · ${kr(dk.kerahasiaan)}${dk.kerahasiaan == "rahasia" ? " · penerima disposisi otomatis dapat melihat dokumen rahasia ini" : ""}</small>
   <form onsubmit="addDisp(event)"><label>Teruskan kepada</label>
   <div class="cbx">${grp("admin", "Admin") + grp("karyawan", "Karyawan") || "<small>Belum ada akun admin/karyawan yang aktif.</small>"}</div>
   <label>Instruksi</label><div class="cbx cbx2">${opsi.instruksi.map((i) => `<label class="cb"><input type="checkbox" name="ins" value="${esc(i)}"> ${esc(i)}</label>`).join("")}</div>
   <div class="row"><div><label>Sifat</label><select name="sifat">${Object.keys(opsi.sifat).map((k) => `<option value="${k}">${esc(opsi.sifat[k])}</option>`).join("")}</select></div>
   <div><label>Batas waktu (opsional)</label><input type="date" name="batas" min="${tglIni()}"></div></div>
   <label>Catatan / arahan (opsional)</label><textarea name="catatan" rows="3" maxlength="255" placeholder="Contoh: Mohon dicek kesesuaian harga dengan penawaran sebelumnya."></textarea><br>
   <button>Kirim Disposisi</button> <button type="button" class="gray" onclick="go('disp')">Semua disposisi</button></form></div>`;
    } else
      form = '<div class="card"><small>Untuk membuat disposisi, buka menu Dokumen lalu klik tombol Disposisi pada surat masuk (selain draft).</small></div>';
  }
  const G = dispGrup().filter((g) => (!did || g.h.dokumen_id == did) && (!SUBJ || g.h.jenis == SUBJ)),
    tabs = r == "manajer" || r == "superadmin" ? [["berjalan", "Berjalan"], ["selesai", "Selesai"], ["batal", "Dibatalkan"], ["", "Semua"]] : [["perlu", "Perlu tindakan"], ["selesai", "Sudah saya selesaikan"], ["batal", "Dibatalkan"], ["", "Semua"]],
    cocok = (g, t) => (t == "perlu" ? g.perlu : t == "berjalan" ? g.umum == "berjalan" : t == "selesai" ? (r == "manajer" || r == "superadmin" ? g.umum == "selesai" : !!g.mine && g.mine.status == "selesai") : t == "batal" ? g.umum == "batal" : true);
  if (DS.tab === null) DS.tab = G.length && !G.some((g) => cocok(g, tabs[0][0])) ? "" : tabs[0][0];
  const qq = DS.q.trim().toLowerCase(),
    L = G.filter((g) => cocok(g, DS.tab)).filter((g) => !qq || [g.h.nomor, g.h.judul, g.h.dari, g.h.catatan, g.h.instruksi.join(" "), g.rows.map((p) => p.ke).join(" ")].some((x) => String(x || "").toLowerCase().includes(qq))),
    V = pg("disp", L);
  const info = r == "superadmin" ? `<div class="card"><small>Mode pemantauan: Anda dapat melihat seluruh disposisi beserta progres dan laporan tiap penerima, tetapi tidak dapat membuat, menindaklanjuti, atau membatalkan disposisi.</small></div>` : "";
  return (
    info +
    form +
    `<div class="card qk">${tabs.map((t) => `<button class="${DS.tab == t[0] ? "" : "gray"}" onclick="DS.tab='${t[0]}';PGS.disp.page=1;render()">${t[1]} (${G.filter((g) => cocok(g, t[0])).length})</button>`).join("")}
   <form class="row" data-live style="flex:1;min-width:220px" onsubmit="event.preventDefault();DS.q=this.q.value;PGS.disp.page=1;render()"><input name="q" placeholder="Cari nomor, judul, pengirim, penerima" value="${esc(DS.q)}"><button>Cari</button></form></div>` +
    (V.map(dispKartu).join("") || `<div class="card">${emp(G.length ? "Tidak ada disposisi pada tampilan ini" : "Belum ada disposisi", G.length ? "Coba ganti tab atau kata kunci pencarian." : r == "manajer" || r == "superadmin" ? "Disposisi yang dibuat akan muncul di sini." : "Disposisi yang ditujukan kepada Anda akan muncul di sini.")}</div>`) +
    (L.length ? `<div class="card">${pager("disp", L.length)}</div>` : "")
  );
}
function addDisp(e) {
  e.preventDefault();
  const f = e.target,
    ke = [...f.querySelectorAll('input[name="ke"]:checked')].map((x) => +x.value),
    ins = [...f.querySelectorAll('input[name="ins"]:checked')].map((x) => x.value);
  if (!ke.length) return toastErr("Pilih minimal satu penerima disposisi.");
  if (!ins.length) return toastErr("Pilih minimal satu instruksi.");
  act(
    "adddisp",
    { dokumen_id: editId, ke_ids: ke, instruksi: ins, sifat: f.elements.sifat.value, batas_waktu: f.elements.batas.value, catatan: f.elements.catatan.value },
    "Disposisi terkirim kepada " + ke.length + " penerima.",
    "disp",
  );
}
/* Penerima membuka PDF: status otomatis menjadi "dibaca" */
async function lihatDisp(dokId, id) {
  lihat(dokId);
  const p = id && db.disposisi.find((x) => x.id == id);
  if (p && p.ke_id == me.id && p.status == "baru") {
    await api("bacadisp", { id });
    await load();
    render();
  }
}
/* Penerima: perbarui progres (catatan opsional) atau selesaikan (laporan wajib) */
async function tanggapDisp(id, mode) {
  const p = db.disposisi.find((x) => x.id == id);
  if (!p) return;
  if (p.status == "baru") await api("bacadisp", { id });
  const sel = mode == "selesai",
    o = document.createElement("div");
  o.className = "ov";
  o.innerHTML = `<div class="dlg"><h3 style="margin:0 0 4px">${sel ? "Selesaikan disposisi" : "Perbarui progres"}</h3><small>${esc(p.nomor)} - ${esc(p.judul)}</small>
  <label>${sel ? "Laporan tindak lanjut (wajib)" : "Catatan progres (opsional)"}</label>
  <textarea id="tgp" rows="4" maxlength="255" placeholder="${sel ? "Jelaskan apa yang sudah dikerjakan." : "Contoh: Sedang menunggu konfirmasi vendor."}">${esc(p.tanggapan || "")}</textarea>
  <label>Lampiran (opsional, maks. 5 file: PDF, foto, Word, Excel)</label><input type="file" id="tgf" multiple accept=".pdf,.jpg,.jpeg,.png,.docx,.xlsx">
  <div class="row" style="margin-top:14px"><button class="gray" id="tb">Batal</button><button class="${sel ? "green" : ""}" id="ty">${sel ? "Tandai selesai" : "Simpan progres"}</button></div></div>`;
  document.body.appendChild(o);
  o.querySelector("#tgp").focus();
  o.querySelector("#tb").onclick = () => {
    o.remove();
    if (p.status == "baru") load().then(render);
  };
  o.onclick = (e) => {
    if (e.target == o) o.querySelector("#tb").onclick();
  };
  o.querySelector("#ty").onclick = async () => {
    const v = o.querySelector("#tgp").value.trim();
    if (sel && v.length < 3) return toastErr("Tulis laporan tindak lanjut sebelum menandai selesai.");
    for (const f of [...(o.querySelector("#tgf").files || [])].slice(0, 5)) {
      const fd = new FormData();
      fd.append("id", id);
      fd.append("file", f);
      const r = await api("lampirandisp", fd, true);
      if (!r.ok) return toastErr(f.name + ": " + (r.error || "gagal diunggah"));
    }
    if (await act("tanggapdisp", { id, status: mode, tanggapan: v }, sel ? "Disposisi ditandai selesai." : "Progres disposisi disimpan.")) o.remove();
  };
}
async function batalDisp(id) {
  if (!(await konfirm("Batalkan disposisi ini? Penerima yang belum selesai tidak lagi menerimanya, dan akses khusus ke dokumen rahasia ikut dicabut.", "Ya, batalkan"))) return;
  act("bataldisp", { id }, "Disposisi dibatalkan.");
}

async function hapusDisp(id) {
  if (!(await konfirm("Hapus disposisi ini secara permanen? Seluruh penerima beserta laporan tindak lanjutnya ikut terhapus dan tidak dapat dikembalikan. Surat aslinya tidak terhapus.", "Ya, hapus"))) return;
  act("hapusdisp", { id }, "Disposisi dihapus.");
}

/* ===== Arsip =====
   Admin mengelola arsip (arsipkan dokumen, ubah lokasi/retensi/keterangan, keluarkan dari arsip).
   Karyawan, manajer, dan super admin hanya dapat melihat dan membuka PDF. Hak akses dijaga juga di api.php. */
let AR = { q: "", kt: "", jn: "" };
PGS.arsip = { page: 1, per: 10 };
const kelolaArsip = () => me.role == "admin";
function arsipList(J = "") {
  const q = AR.q.trim().toLowerCase();
  return (db.arsip || [])
    .map((a) => ({ a, d: db.dokumen.find((x) => x.id == a.dokumen_id) }))
    .filter(
      ({ a, d }) =>
        d &&
        (!AR.kt || d.kategori_id == AR.kt) &&
        (!(J || AR.jn) || d.jenis == (J || AR.jn)) &&
        (!q || [d.nomor, d.judul, a.lokasi, a.keterangan].some((v) => String(v || "").toLowerCase().includes(q))),
    );
}
function arsip(J = SUBJ) {
  const L = arsipList(J),
    V = pg("arsip", L),
    sudah = new Set((db.arsip || []).map((a) => a.dokumen_id)),
    cand = db.dokumen.filter((d) => !sudah.has(d.id) && (!J || d.jenis == J)).sort((a, b) => b.id - a.id),
    adm = kelolaArsip();
  const form = adm
    ? `<div class="card" style="max-width:720px"><h3>Arsipkan Dokumen</h3>
  <form onsubmit="addArsip(event)"><label>Dokumen</label><select name="dok" required onchange="isiKodeArsip(this)"><option value="">- pilih dokumen -</option>${cand.map((d) => `<option value="${d.id}">${esc(d.nomor)} - ${esc(d.judul)} (${d.jenis == "keluar" ? "keluar" : "masuk"})</option>`).join("")}</select>
  ${cand.length ? "" : "<small>Semua dokumen yang dapat Anda akses sudah diarsipkan.</small>"}
  <div class="row"><div><label>Lokasi simpan (opsional)</label><input name="lokasi" maxlength="100" placeholder="Contoh: Lemari A, Rak 2, Map 5"></div>
  <div><label>Masa retensi, tahun (opsional)</label><input type="number" name="retensi" min="0" max="100" placeholder="Contoh: 5"></div><div><label>Kode klasifikasi (opsional)</label><input name="kode_klasifikasi" maxlength="30" placeholder="Contoh: 800.1.2"></div></div>
  <label>Keterangan (opsional)</label><input name="keterangan" maxlength="255"><br><br><button>Arsipkan</button></form></div>`
    : `<div class="card"><small>Anda dapat melihat dan membuka dokumen arsip. Pengelolaan arsip (menambah, mengubah, dan mengeluarkan dokumen dari arsip) hanya dilakukan oleh admin.</small></div>`;
  return `${jtArsip()}${form}<div class="card"><form class="row" data-live onsubmit="event.preventDefault();AR={q:this.q.value,kt:this.kt.value,jn:${J ? `'${J}'` : "this.jn.value"}};PGS.arsip.page=1;render()">
  <input name="q" placeholder="Cari nomor, judul, lokasi, keterangan" value="${esc(AR.q)}">${J ? "" : `<select name="jn"><option value="">Semua surat</option><option value="masuk" ${AR.jn == "masuk" ? "selected" : ""}>Surat masuk</option><option value="keluar" ${AR.jn == "keluar" ? "selected" : ""}>Surat keluar</option></select>`}
  <select name="kt"><option value="">Semua kategori</option>${db.kategori.map((c) => `<option value="${c.id}" ${AR.kt == c.id ? "selected" : ""}>${esc(c.nama)}</option>`).join("")}</select><button>Filter</button></form></div>
  <div class="card"><p style="margin:0 0 12px"><button onclick="unduhArsip('arsip')">&#11015; Download Excel (.xlsx)</button> <button class="gray" onclick="cetakArsip('arsip')">&#128424; Cetak / Simpan PDF</button> <small>Sesuai filter di atas (${L.length} arsip).</small></p><table><tr><th>No</th><th>Nomor Dokumen</th><th>Judul</th><th>Jenis</th><th>Kategori</th><th>Tgl Surat</th><th>Lokasi</th><th>Retensi</th><th>Diarsipkan</th><th>Aksi</th></tr>
  ${
    V.map(
      ({ a, d }, i) => `<tr><td>${(PGS.arsip.page - 1) * PGS.arsip.per + i + 1}</td><td>${esc(d.nomor)}</td><td>${esc(d.judul)}${a.keterangan ? `<br><small>${esc(a.keterangan)}</small>` : ""}</td>
  <td><span class="tag ${d.jenis == "keluar" ? "keluar" : "masuk"}">${d.jenis == "keluar" ? "Keluar" : "Masuk"}</span><br><span class="tag k-${d.kerahasiaan || "biasa"}">${kr(d.kerahasiaan)}</span></td><td>${esc(kn(d.kategori_id))}</td><td>${fmtTgl(d.tgl_surat)}</td>
  <td>${esc(a.lokasi || "-")}${a.kode_klasifikasi ? `<br><small>Kode: ${esc(a.kode_klasifikasi)}</small>` : ""}</td><td>${a.retensi == null ? "-" : a.retensi + " th"}</td><td>${fmtTgl(a.tgl)}<br><small>${esc(a.oleh || "-")}</small></td>
  <td><div class="act"><button class="gray" onclick="lihat(${d.id})">Lihat PDF</button>${adm ? `<button onclick="editArsip(${a.id})">Edit</button><button class="red" onclick="hapusArsip(${a.id})">Keluarkan</button>` : ""}</div></td></tr>`,
    ).join("") || `<tr><td colspan="10" class="empty">${emp((db.arsip || []).length ? "Tidak ada arsip yang cocok" : "Arsip masih kosong", (db.arsip || []).length ? "Coba ubah filter pencarian." : "Dokumen yang diarsipkan admin akan tampil di sini.")}</td></tr>`
  }</table>${pager("arsip", L.length)}</div>`;
}
/* Menu Surat Masuk / Surat Keluar memakai fungsi docs() yang sama dengan filter jenis */
function dmasuk() {
  return docs("masuk");
}
function dkeluar() {
  return docs("keluar");
}
function addArsip(e) {
  e.preventDefault();
  const g = e.target.elements;
  if (!g.dok.value) return toastErr("Pilih dokumen yang akan diarsipkan.");
  act(
    "arsipsimpan",
    { dokumen_id: +g.dok.value, lokasi: g.lokasi.value, retensi: g.retensi.value, keterangan: g.keterangan.value, kode_klasifikasi: g.kode_klasifikasi.value },
    "Dokumen diarsipkan.",
  );
}
function editArsip(id) {
  const a = (db.arsip || []).find((x) => x.id == id),
    d = a && db.dokumen.find((x) => x.id == a.dokumen_id);
  if (!a || !d) return;
  const o = document.createElement("div");
  o.className = "ov";
  o.innerHTML = `<div class="dlg"><h3 style="margin:0 0 4px">Edit data arsip</h3><small>${esc(d.nomor)} - ${esc(d.judul)}</small>
  <label>Lokasi simpan</label><input id="ar_l" maxlength="100" value="${esc(a.lokasi || "")}">
  <label>Kode klasifikasi</label><input id="ar_c" maxlength="30" value="${esc(a.kode_klasifikasi || "")}">
  <label>Masa retensi (tahun)</label><input id="ar_r" type="number" min="0" max="100" value="${a.retensi == null ? "" : a.retensi}">
  <label>Keterangan</label><textarea id="ar_k" rows="3" maxlength="255">${esc(a.keterangan || "")}</textarea>
  <div class="row" style="margin-top:14px"><button class="gray" id="ab">Batal</button><button id="ay">Simpan</button></div></div>`;
  document.body.appendChild(o);
  o.querySelector("#ar_l").focus();
  o.querySelector("#ab").onclick = () => o.remove();
  o.onclick = (e) => {
    if (e.target == o) o.remove();
  };
  o.querySelector("#ay").onclick = async () => {
    if (
      await act(
        "arsipsimpan",
        { id, kode_klasifikasi: o.querySelector("#ar_c").value, lokasi: o.querySelector("#ar_l").value, retensi: o.querySelector("#ar_r").value, keterangan: o.querySelector("#ar_k").value },
        "Data arsip diperbarui.",
      )
    )
      o.remove();
  };
}
async function hapusArsip(id) {
  if (await konfirm("Keluarkan dokumen ini dari arsip? Dokumen aslinya tetap tersimpan di menu Dokumen.", "Ya, keluarkan"))
    act("arsiphapus", { id }, "Dokumen dikeluarkan dari arsip.");
}
