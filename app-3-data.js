/* ===== Backend: semua data lewat api.php (PHP + database) ===== */
async function api(a, body, isForm) {
  const o = {
    method: body ? "POST" : "GET",
    credentials: "same-origin",
    headers: { "X-CSRF-Token": CSRF },
  };
  if (body) {
    if (isForm) o.body = body;
    else {
      o.headers["Content-Type"] = "application/json";
      o.body = JSON.stringify(body);
    }
  }
  const senyap = /^(daftar|cari|tandabaca|bacasurat|bacadisp)/.test(a); /* pencarian langsung & proses latar tidak memunculkan loader */
  const lt = BOOT || senyap ? 0 : setTimeout(showLoading, 150);
  try {
    const r = await fetch("api.php?a=" + a, o);
    return await r.json();
  } catch (e) {
    return { ok: false, error: "Tidak dapat terhubung ke server PHP." };
  } finally {
    if (lt) {
      clearTimeout(lt);
      hideLoading();
    }
  }
}
async function load() {
  const j = await api("data");
  if (j.ok) {
    me = j.me;
    db = j.db;
    window.OPSI_DISP = j.opsi_disp || null;
    window.INSTANSI = j.instansi || { nama: "E-Surat", alamat: "" };
    window.BELUM_INDEKS = j.belum_indeks || 0;
    window.FITUR = j.fitur || {};
    CSRF = j.csrf || "";
    if (DOCVIEWS.includes(view)) await muatDaftar();
  } else {
    me = null;
  }
}
async function start() {
  await load();
  if (me && view == "log") {
    const j = await api("log");
    LG = j.ok ? j.log : [];
  }
  if (me && view == "sampah") await muatSampah();
  if (me && view == "laporan") await muatLaporan(new Date().getFullYear() + "-01-01", hariIni());
  render();
  BOOT = false;
  setTimeout(hideLoading, INTRO ? Math.max(0, LOAD_MIN - (performance.now() - T0)) : 0);
  if (
    me &&
    ["docs", "dmasuk", "dkeluar"].includes(view) &&
    (me.role == "admin" || me.role == "karyawan") &&
    db.dokumen.some((d) => d.dibaca === false && d.dibuat == me.id)
  )
    await api("tandabaca", {});
}
async function act(a, body, m, nav) {
  const j = await api(a, body);
  if (!j.ok) {
    toastErr(j.error || "Gagal.");
    return false;
  }
  msg = m;
  if (nav) go(nav);
  else {
    await load();
    render();
  }
  return true;
}
async function login(e) {
  e.preventDefault();
  const f = e.target.elements;
  const j = await api("login", {
    username: f.u.value.trim(),
    password: f.p.value,
    kode: f.k ? f.k.value : "",
  });
  if (j.perlu_2fa) {
    $("#k2").hidden = false;
    $("#k2i").focus();
    return toast(j.error);
  }
  if (!j.ok) return toastErr(j.error || "Login gagal.");
  try {
    sessionStorage.setItem("intro", "1"); /* tampilkan animasi loading sekali setelah masuk */
  } catch (e) {}
  go("dash");
}
async function logout() {
  showLoading();
  await Promise.all([api("logout", {}), new Promise((r) => setTimeout(r, 1300))]);
  location.href = ROUTE.login;
}
function lihat(id) {
  pratinjau(id);
}
async function del(id) {
  if (
    (await konfirm("Pindahkan dokumen ini ke Tempat Sampah? Dokumen masih dapat dipulihkan dari menu Tempat Sampah.", "Ya, pindahkan"))
  )
    act("del", { id }, "Dokumen dipindahkan ke Tempat Sampah.");
}
async function decide(id, s, cid) {
  const el = $("#" + (cid || "c" + id));
  if (s == "disetujui") {
    /* surat dari menu Buat Surat: PDF dibuat ulang dengan QR unik (kode verifikasi diterbitkan server), lalu dikirim bersama persetujuan */
    const d = await api("datasurat&id=" + id);
    if (d.ok && d.data) {
      const k = await api("kodettd", { id });
      if (!k.ok) return toastErr(k.error || "Gagal menerbitkan kode verifikasi.");
      const logo = await muatLogo();
      const fd = new FormData();
      fd.append("id", id);
      fd.append("status", s);
      fd.append("catatan", el ? el.value : "");
      fd.append("kode", k.kode);
      fd.append("file", pdfSurat(d.data, logo, { m: QRBuat(k.url), kode: k.kode }), "surat-ttd.pdf");
      const j = await api("decide", fd, true);
      if (!j.ok) return toastErr(j.error || "Gagal.");
      msg = "Surat disetujui. QR tanda tangan unik (kode " + k.kode + ") ditambahkan ke PDF." + (k.peringatan ? " Perhatian: " + k.peringatan : "") + (j.peringatan ? " Catatan sistem: " + j.peringatan : "");
      await load();
      render();
      document.querySelectorAll(".pv").forEach((p) => p.parentNode.remove());
      return;
    }
  }
  if (
    await act(
      "decide",
      { id, status: s, catatan: el ? el.value : "" },
      "Status dokumen diperbarui.",
    )
  )
    document.querySelectorAll(".pv").forEach((p) => p.parentNode.remove());
}
async function batal(id) {
  if (
    (await konfirm(
      "Batalkan persetujuan dokumen ini? Status kembali menjadi Diajukan.",
      "Ya, batalkan",
    )) &&
    (await act("batal", { id }, "Persetujuan dibatalkan. PDF kembali tanpa tanda tangan."))
  )
    document.querySelectorAll(".pv").forEach((p) => p.parentNode.remove());
}
function dupKeluar(g) {
  const nm = g.nomor.value.trim().toLowerCase(),
    tg = g.tgl_surat.value;
  return (
    g.jenis.value == "keluar" &&
    nm &&
    tg &&
    db.dokumen.some(
      (x) =>
        x.jenis == "keluar" &&
        x.id != editId &&
        (x.nomor || "").trim().toLowerCase() == nm &&
        (x.tgl_surat || "").slice(0, 7) == tg.slice(0, 7),
    )
  );
}
function cekNomor() {
  const f = document.querySelector('form[onsubmit^="simpan"]'),
    h = $("#hintNomor");
  if (!f || !h) return;
  const g = f.elements,
    tg = g.tgl_surat.value,
    dup = dupKeluar(g);
  h.textContent = dup
    ? "Nomor ini sudah dipakai pada bulan " +
      tg.slice(5, 7) +
      "/" +
      tg.slice(0, 4) +
      ". Gunakan nomor lain atau ubah tanggal ke bulan/tahun berikutnya."
    : hintNo(g.jenis.value);
  const lm = editId && db.dokumen.find((x) => x.id == editId),
    er =
      lm && (lm.nomor || "").trim() == g.nomor.value.trim() && lm.jenis == g.jenis.value
        ? ""
        : errNomor(g.nomor.value, tg, g.jenis.value);
  if (!dup && er && g.nomor.value.trim()) h.textContent = er;
  h.style.color = dup || (er && g.nomor.value.trim()) ? "#E04456" : "";
}
/* Nomor surat wajib lengkap: NOMOR URUT/KODE/BULAN/TAHUN (mis. 001/SK/XI/2026) */
const ROM = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12 };
function bulanNo(s) {
  s = (s || "").trim().toUpperCase();
  if (ROM[s]) return ROM[s];
  return /^\d{1,2}$/.test(s) && +s >= 1 && +s <= 12 ? +s : 0;
}
function errNomor(nomor, tg, jenis) {
  nomor = (nomor || "").trim();
  if (!nomor) return "Nomor dokumen wajib diisi.";
  const fmt = " Format lengkap: NOMOR URUT/KODE/BULAN/TAHUN, contoh 001/PO-IM/X/2026.",
    s = nomor.split("/").map((x) => x.trim());
  if (s.length < 4 || s.includes(""))
    return 'Nomor dokumen belum lengkap: minimal 4 bagian dipisah "/".' + fmt;
  if (!/^\d+[A-Za-z]?$/.test(s[0]))
    return "Bagian pertama nomor harus berupa nomor urut (angka)." + fmt;
  const th = s[s.length - 1],
    bl = bulanNo(s[s.length - 2]);
  if (!/^(19|20)\d{2}$/.test(th))
    return "Bagian terakhir nomor harus berupa tahun 4 digit." + fmt;
  if (!bl)
    return "Bagian sebelum tahun harus berupa bulan (romawi I-XII atau angka 1-12)." + fmt;
  if (jenis == "keluar" && tg && (bl != +tg.slice(5, 7) || +th != +tg.slice(0, 4)))
    return "Bulan dan tahun pada nomor surat keluar harus sesuai Tanggal Surat (" + tg.slice(5, 7) + "/" + tg.slice(0, 4) + ").";
  return "";
}
async function simpan(e) {
  e.preventDefault();
  const f = e.target,
    file = f.elements.file.files[0];
  const foto = !!file && /^image\/(jpeg|png|webp)$/.test(file.type);
  if (file && ((!file.name.toLowerCase().endsWith(".pdf") && !foto) || file.size > (foto ? 25 : 10) * 1048576))
    return toastErr("Hanya file PDF atau foto (JPG/PNG), maksimal 10 MB.");
  {
    const g = f.elements,
      lama = editId && db.dokumen.find((x) => x.id == editId),
      sama =
        lama &&
        (lama.nomor || "").trim() == g.nomor.value.trim() &&
        lama.jenis == g.jenis.value,
      er = sama ? "" : errNomor(g.nomor.value, g.tgl_surat.value, g.jenis.value);
    if (er) {
      g.nomor.focus();
      return toastErr(er);
    }
  }
  if (dupKeluar(f.elements)) {
    const g = f.elements;
    return toastErr(
      'Nomor surat keluar "' +
        g.nomor.value.trim() +
        '" sudah digunakan pada bulan ' +
        g.tgl_surat.value.slice(5, 7) +
        "/" +
        g.tgl_surat.value.slice(0, 4) +
        ". Gunakan nomor lain atau ubah tanggal surat ke bulan/tahun berikutnya.",
    );
  }
  const fd = new FormData(f);
  if (file && !foto && teksPdf.teks && teksPdf.nama == file.name && teksPdf.ukuran == file.size) fd.set("teks_pdf", teksPdf.teks.slice(0, 60000));
  if (foto) {
    try {
      const pdf = await fotoKePdf(file);
      if (pdf.size > 10 * 1048576) return toastErr("Hasil konversi foto melebihi 10 MB. Gunakan foto beresolusi lebih kecil.");
      fd.set("file", pdf, "foto-surat.pdf");
    } catch (e) {
      return toastErr("Foto tidak dapat diubah menjadi PDF.");
    }
  }
  if (editId) fd.append("id", editId);
  const j = await api("simpan", fd, true);
  if (!j.ok) return toastErr(j.error || "Gagal menyimpan.");
  msg = editId ? "Dokumen diperbarui." : "Dokumen diunggah.";
  go(f.elements.jenis.value == "keluar" ? "dkeluar" : "dmasuk");
}
function addUser(e) {
  e.preventDefault();
  const g = e.target.elements;
  act(
    "adduser",
    {
      nama: g.nama.value,
      username: g.username.value,
      password: g.password.value,
      role: g.role.value,
    },
    "User ditambahkan.",
  );
}
function setRole(id, r) {
  act("setrole", { id, role: r }, "Role diubah.");
}
function toggle(id) {
  act("toggle", { id }, "Status akun diubah.");
}
async function hapusUser(id) {
  const x = db.users.find((u) => u.id == id);
  if (!x || !(await konfirm('Hapus akun "' + x.nama + '"? Bila akun sudah punya riwayat (dokumen, disposisi, log), akun hanya dinonaktifkan agar jejak audit tetap utuh.'))) return;
  const j = await api("deluser", { id });
  if (!j.ok) return toastErr(j.error || "Gagal.");
  msg = j.dinonaktifkan ? "Akun punya riwayat sehingga dinonaktifkan, tidak dihapus." : "Akun dihapus.";
  await load();
  render();
}
function saveUser(e) {
  e.preventDefault();
  const g = e.target.elements;
  act(
    "saveuser",
    {
      id: editId,
      nama: g.nama.value,
      username: g.username.value,
      role: g.role ? g.role.value : "",
      password: g.password.value,
    },
    "Akun diperbarui.",
    "users",
  );
}
function saveAkun(e) {
  e.preventDefault();
  const g = e.target.elements;
  act(
    "saveakun",
    {
      nama: g.nama.value,
      username: g.username.value,
      lama: g.lama.value,
      baru: g.baru.value,
      email: g.email.value,
      no_wa: g.no_wa.value,
    },
    "Akun diperbarui.",
    me.wajib_ganti ? "dash" : "akun",
  );
}
function addKat(e) {
  e.preventDefault();
  act(
    "addkat",
    { nama: e.target.elements.nama.value, kode: e.target.elements.kode.value },
    "Kategori ditambahkan.",
  );
}

/* ===== Tanggal, kerahasiaan, hapus kategori, rekap surat ===== */
const fmtTgl = (v) => {
  if (!v) return "-";
  const d =
    typeof v == "number"
      ? new Date(v)
      : new Date(String(v).slice(0, 10) + "T00:00:00");
  return isNaN(d)
    ? "-"
    : d.toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
};
const kr = (v) => ({ rahasia: "Rahasia", penting: "Penting" })[v] || "Biasa";
const hariIni = () =>
  new Date(Date.now() - new Date().getTimezoneOffset() * 6e4)
    .toISOString()
    .slice(0, 10);
function simpanKode(id) {
  act("simpankode", { id, kode: document.getElementById("kk" + id).value }, "Kode klasifikasi disimpan.");
}
async function hapusKat(id) {
  const k = db.kategori.find((x) => x.id == id);
  if (k && (await konfirm('Hapus kategori "' + k.nama + '"?')))
    act("delkat", { id }, "Kategori dihapus.");
}
let RK = { jn: "", kat: "", st: "", dari: "", sampai: "" };
function rekapList() {
  return db.dokumen
    .filter(
      (d) =>
        (!RK.jn || d.jenis == RK.jn) &&
        (!RK.kat || d.kategori_id == RK.kat) &&
        (!RK.st || d.status == RK.st) &&
        (!RK.dari || (d.tgl_surat || "") >= RK.dari) &&
        (!RK.sampai || (d.tgl_surat || "") <= RK.sampai),
    )
    .sort(
      (a, b) =>
        (a.tgl_surat || "").localeCompare(b.tgl_surat || "") || a.id - b.id,
    );
}
function rekap() {
  const L = rekapList(),
    V = pg("rekap", L),
    m = L.filter((d) => d.jenis != "keluar").length,
    k = L.length - m,
    S = ["draft", "diajukan", "disetujui", "ditolak"];
  return `<div class="stats"><div class="stat s1"><div><b>${m}</b><small>Surat masuk (diterima)</small></div><span class="st-i">${ico("inb", 26)}</span></div>
  <div class="stat s2"><div><b>${k}</b><small>Surat keluar (dibuat)</small></div><span class="st-i">${ico("outb", 26)}</span></div>
  <div class="stat s3"><div><b>${L.length}</b><small>Total dalam rekap</small></div><span class="st-i">${ico("files", 26)}</span></div></div>
  <div class="card"><h3>Filter Rekap</h3>
  <form class="row" data-live onsubmit="event.preventDefault();RK={jn:this.jn.value,kat:this.kat.value,st:this.st.value,dari:this.dari.value,sampai:this.sampai.value};RP.page=1;render()">
  <div><label>Jenis surat</label><select name="jn"><option value="">Semua (masuk dan keluar)</option><option value="masuk" ${RK.jn == "masuk" ? "selected" : ""}>Surat masuk (diterima)</option><option value="keluar" ${RK.jn == "keluar" ? "selected" : ""}>Surat keluar (dibuat)</option></select></div>
  <div><label>Kategori</label><select name="kat"><option value="">Semua kategori</option>${db.kategori.map((c) => `<option value="${c.id}" ${RK.kat == c.id ? "selected" : ""}>${esc(c.nama)}</option>`).join("")}</select></div>
  <div><label>Status</label><select name="st"><option value="">Semua status</option>${S.map((s) => `<option ${RK.st == s ? "selected" : ""}>${s}</option>`).join("")}</select></div>
  <div><label>Tanggal surat dari</label><input type="date" name="dari" value="${RK.dari}"></div>
  <div><label>Sampai</label><input type="date" name="sampai" value="${RK.sampai}"></div>
  <div style="align-self:end"><button>Terapkan</button></div></form>
  <p style="margin:14px 0 0"><button onclick="unduhRekap()">⬇ Download Excel (.xlsx)</button> <small>File berisi ${L.length} surat sesuai filter di atas.</small></p></div>
  <div class="card"><h3>Daftar Surat</h3><div class="ag-list">
  ${V.map((d, i) => `<div class="ag-item"><div class="ag-no">${(RP.page - 1) * RP.per + i + 1}</div><div class="ag-body">
    <div class="ag-top"><b>${esc(d.nomor)}</b><span><span class="tag ${d.jenis == "keluar" ? "keluar" : "masuk"}">${d.jenis == "keluar" ? "Keluar" : "Masuk"}</span> <span class="tag k-${d.kerahasiaan || "biasa"}">${kr(d.kerahasiaan)}</span> <span class="tag ${d.status}">${d.status}</span></span></div>
    <h4>${esc(d.judul)}</h4>
    <div class="ag-meta"><span><small>${d.jenis == "keluar" ? "Tujuan" : "Asal"}</small>${esc(agPihak(d.asal_tujuan)[0] || "-")}</span><span><small>Kategori</small>${esc(kn(d.kategori_id))}</span><span><small>Tanggal surat</small>${fmtTgl(d.tgl_surat)}</span></div></div></div>`).join("") || emp("Tidak ada surat yang cocok", "Coba ubah filter rekap di atas.")}</div>${pager("rekap", L.length)}</div>`;
}
async function unduhRekap() {
  const q = new URLSearchParams({
    a: "rekap",
    jenis: RK.jn,
    kategori: RK.kat,
    status: RK.st,
    dari: RK.dari,
    sampai: RK.sampai,
  });
  try {
    const r = await fetch("api.php?" + q, { credentials: "same-origin" });
    if (!r.ok) {
      let e = {};
      try {
        e = await r.json();
      } catch (x) {}
      return toastErr(e.error || "Gagal membuat file Excel.");
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(await r.blob());
    a.download = "rekap-surat-" + hariIni() + ".xlsx";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  } catch (e) {
    toastErr("Tidak dapat terhubung ke server.");
  }
}

/* ===== Foto profil ===== */
function fotoUrl(x) {
  return x && x.foto ? "api.php?a=foto&id=" + x.id + "&v=" + encodeURIComponent(x.foto) : "";
}
function avatar(x, cls) {
  const u = fotoUrl(x);
  return `<span class="av ${cls || ""}">${u ? `<img src="${u}" alt="">` : esc(String((x && x.nama) || "?")[0])}</span>`;
}
/* potong persegi dari tengah, kecilkan, simpan sebagai JPEG (dibaca lewat data: URL agar sesuai CSP) */
function fotoPersegi(file, sisi) {
  return new Promise((ok, gagal) => {
    const fr = new FileReader();
    fr.onerror = () => gagal();
    fr.onload = () => {
      const im = new Image();
      im.onerror = () => gagal();
      im.onload = () => {
        const s = Math.min(im.width, im.height), c = document.createElement("canvas");
        c.width = c.height = sisi;
        const g = c.getContext("2d");
        g.fillStyle = "#fff";
        g.fillRect(0, 0, sisi, sisi);
        g.drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, sisi, sisi);
        c.toBlob((b) => (b ? ok(b) : gagal()), "image/jpeg", 0.9);
      };
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}
async function pilihFoto(inp) {
  const f = inp.files[0];
  inp.value = "";
  if (!f) return;
  if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return toastErr("Pilih file foto JPG, PNG, atau WebP.");
  if (f.size > 15 * 1048576) return toastErr("Foto terlalu besar (maks. 15 MB).");
  let b;
  try { b = await fotoPersegi(f, 320); } catch (e) { return toastErr("Foto tidak dapat dibaca. Coba foto lain."); }
  const fd = new FormData();
  fd.append("foto", b, "foto.jpg");
  const j = await api("fotoakun", fd, true);
  if (!j.ok) return toastErr(j.error || "Foto gagal disimpan.");
  msg = "Foto profil diperbarui.";
  await load();
  render();
}
async function hapusFoto() {
  if (!(await konfirm("Hapus foto profil Anda?"))) return;
  await act("hapusfoto", {}, "Foto profil dihapus.");
}
