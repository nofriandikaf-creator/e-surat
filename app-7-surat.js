/* ===== Buat Surat: surat keluar dari form, berkop surat, PDF dibuat langsung di browser ===== */
const BLN_P = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const tglP = (s) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || "");
  return m ? +m[3] + " " + BLN_P[+m[2] - 1] + " " + m[1] : "";
};
/* teks -> WinAnsi (font bawaan PDF): tanda kutip/strip melengkung diganti, karakter di luar Latin-1 menjadi ? */
const pdfWin = (t) =>
  String(t == null ? "" : t)
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/\u2022/g, "-")
    .replace(/\t/g, " ")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "?");
const pdfEsc = (t) => pdfWin(t).replace(/([\\()])/g, "\\$1");
/* lebar teks (pt) memakai metrik resmi Times (AFM, tanpa kerning) agar pemenggalan baris identik di semua komputer dan sama dengan penampil PDF; f: 1 biasa, 2 tebal, 3 miring */
const TW_AFM = {
  1: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,250,333,408,500,500,833,778,180,333,333,500,564,250,333,250,278,500,500,500,500,500,500,500,500,500,500,278,278,564,564,564,444,921,722,667,667,722,611,556,722,722,333,389,722,611,889,722,722,556,722,667,556,611,722,722,944,722,722,611,333,278,333,469,500,333,444,500,444,500,444,333,500,500,278,278,500,278,778,500,500,500,500,333,389,278,500,500,722,500,500,444,480,200,480,541,350,500,350,333,500,444,1000,500,500,333,1000,556,333,889,350,611,350,350,333,333,444,444,350,500,1000,333,980,389,333,722,350,444,722,250,333,500,500,500,500,200,500,333,760,276,500,564,333,760,333,400,564,300,300,333,500,453,250,333,300,310,500,750,750,750,444,722,722,722,722,722,722,889,667,611,611,611,611,333,333,333,333,722,722,722,722,722,722,722,564,722,722,722,722,722,722,556,500,444,444,444,444,444,444,667,444,444,444,444,444,278,278,278,278,500,500,500,500,500,500,500,564,500,500,500,500,500,500,500,500],
  2: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,250,333,555,500,500,1000,833,278,333,333,500,570,250,333,250,278,500,500,500,500,500,500,500,500,500,500,333,333,570,570,570,500,930,722,667,722,722,667,611,778,778,389,500,778,667,944,722,778,611,778,722,556,667,722,722,1000,722,722,667,333,278,333,581,500,333,500,556,444,556,444,333,500,556,278,333,556,278,833,556,500,556,556,444,389,333,556,500,722,500,500,444,394,220,394,520,350,500,350,333,500,500,1000,500,500,333,1000,556,333,1000,350,667,350,350,333,333,500,500,350,500,1000,333,1000,389,333,722,350,444,722,250,333,500,500,500,500,220,500,333,747,300,500,570,333,747,333,400,570,300,300,333,556,540,250,333,300,330,500,750,750,750,500,722,722,722,722,722,722,1000,722,667,667,667,667,389,389,389,389,722,722,778,778,778,778,778,570,778,722,722,722,722,722,611,556,500,500,500,500,500,500,722,444,444,444,444,444,278,278,278,278,500,556,500,500,500,500,500,570,500,556,556,556,556,500,556,500],
  3: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,250,333,420,500,500,833,778,214,333,333,500,675,250,333,250,278,500,500,500,500,500,500,500,500,500,500,333,333,675,675,675,500,920,611,611,667,722,611,611,722,722,333,444,667,556,833,667,722,611,722,611,500,556,722,611,833,611,556,556,389,278,389,422,500,333,500,500,444,500,444,278,500,500,278,278,444,278,722,500,500,500,500,389,389,278,500,444,667,444,444,389,400,275,400,541,350,500,350,333,500,556,889,500,500,333,1000,500,333,944,350,556,350,350,333,333,556,556,350,500,889,333,980,389,333,667,350,389,556,250,389,500,500,500,500,275,500,333,760,276,500,675,333,760,333,400,675,300,300,333,500,523,250,333,300,310,500,750,750,750,500,611,611,611,611,611,611,889,667,611,611,611,611,333,333,333,333,722,667,722,722,722,722,722,675,722,722,722,722,722,556,611,500,500,500,500,500,500,500,667,444,444,444,444,444,278,278,278,278,500,500,500,500,500,500,500,675,500,500,500,500,500,444,500,444],
};
function tw(t, f, sz) {
  const w = TW_AFM[f] || TW_AFM[1], s = pdfWin(t);
  let n = 0;
  for (let i = 0; i < s.length; i++) n += w[s.charCodeAt(i) & 255] || 0;
  return (n * sz) / 1000;
}
/* memuat logo.png, memotong tepi putih, mengubah ke JPEG untuk dimasukkan ke PDF */
let _logoP = null;
function muatLogo() {
  if (_logoP) return _logoP;
  _logoP = new Promise((res) => {
    const im = new Image();
    im.onload = () => {
      try {
        const c = document.createElement("canvas");
        c.width = im.naturalWidth;
        c.height = im.naturalHeight;
        const x = c.getContext("2d");
        x.fillStyle = "#fff";
        x.fillRect(0, 0, c.width, c.height);
        x.drawImage(im, 0, 0);
        const d = x.getImageData(0, 0, c.width, c.height).data;
        let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
        for (let y = 0; y < c.height; y += 2)
          for (let xx = 0; xx < c.width; xx += 2) {
            const i = (y * c.width + xx) * 4;
            if (d[i] < 235 || d[i + 1] < 235 || d[i + 2] < 235) {
              if (xx < x0) x0 = xx;
              if (xx > x1) x1 = xx;
              if (y < y0) y0 = y;
              if (y > y1) y1 = y;
            }
          }
        if (x1 <= x0 || y1 <= y0) return res(null);
        const pad = 6, sx = Math.max(0, x0 - pad), sy = Math.max(0, y0 - pad), sw = Math.min(c.width - sx, x1 - x0 + 2 * pad), sh = Math.min(c.height - sy, y1 - y0 + 2 * pad);
        const k = Math.min(1, 420 / sw), o = document.createElement("canvas");
        o.width = Math.round(sw * k);
        o.height = Math.round(sh * k);
        const ox = o.getContext("2d");
        ox.fillStyle = "#fff";
        ox.fillRect(0, 0, o.width, o.height);
        ox.drawImage(c, sx, sy, sw, sh, 0, 0, o.width, o.height);
        const url = o.toDataURL("image/jpeg", 0.92), b = atob(url.split(",")[1]), u8 = new Uint8Array(b.length);
        for (let i = 0; i < b.length; i++) u8[i] = b.charCodeAt(i);
        res({ url, bytes: u8, w: o.width, h: o.height });
      } catch (e) {
        res(null);
      }
    };
    im.onerror = () => res(null);
    im.src = "logo.png";
  });
  return _logoP;
}
/* menyusun halaman surat (A4) berkop: hasilnya daftar perintah gambar per halaman */
function susunSurat(v, logo, ttd) {
  const I = window.INSTANSI || {}, W = 595, H = 842, L = 57, R = 538, LH = 16.5, BOT = 790, cx = W / 2;
  const pages = [[]];
  let y = 0;
  const P = () => pages[pages.length - 1],
    num = (n) => String(Math.round(n * 100) / 100),
    txt = (x, yy, t, f = 1, sz = 12, col = "0 g") => P().push(`${col} BT /F${f} ${sz} Tf ${num(x)} ${num(H - yy)} Td (${pdfEsc(t)}) Tj ET`),
    /* rata kiri-kanan: sisa lebar dibagi rata ke spasi antar kata (operator PDF Tw); baris terakhir paragraf tetap rata kiri */
    jus = (arr, i, x, yy, w, f = 1, sz = 12) => {
      const t = arr[i], n = (t.match(/ /g) || []).length, ex = n ? (w - tw(t, f, sz)) / n : 0;
      if (i < arr.length - 1 && n && ex > 0.05 && ex < 9) P().push(`0 g BT /F${f} ${sz} Tf ${num(x)} ${num(H - yy)} Td ${num(ex)} Tw (${pdfEsc(t)}) Tj 0 Tw ET`);
      else txt(x, yy, t, f, sz);
    },
    line = (x1, yy, x2, w, op) => P().push(`${op} ${w} w ${num(x1)} ${num(H - yy)} m ${num(x2)} ${num(H - yy)} l S`),
    ensure = (n) => {
      if (y + n > BOT) {
        pages.push([]);
        y = 60;
      }
    },
    wrap = (t, f, sz, maxW) => {
      const out = [];
      let cur = "";
      String(t).split(/\s+/).filter(Boolean).forEach((w) => {
        const c = cur ? cur + " " + w : w;
        if (tw(c, f, sz) <= maxW) cur = c;
        else {
          if (cur) out.push(cur);
          cur = w;
          while (tw(cur, f, sz) > maxW && cur.length > 1) {
            let k = cur.length - 1;
            while (k > 1 && tw(cur.slice(0, k), f, sz) > maxW) k--;
            out.push(cur.slice(0, k));
            cur = cur.slice(k);
          }
        }
      });
      if (cur) out.push(cur);
      return out.length ? out : [""];
    };
  /* ---- kop surat: logo kiri, nama/alamat/telp-email di tengah, garis abu-abu ---- */
  y = 46;
  const lh = 56;
  let lw = 0;
  if (logo) {
    lw = (lh * logo.w) / logo.h;
    P().push(`q ${num(lw)} 0 0 ${lh} ${L} ${num(H - y - lh)} cm /Im1 Do Q`);
  }
  const maxW = 2 * (cx - L - lw - 8),
    fit = (t, f, sz) => {
      while (sz > 8 && tw(t, f, sz) > maxW) sz -= 0.5;
      return sz;
    },
    mid = (t, yy, f, sz, col) => {
      sz = fit(t, f, sz);
      txt(cx - tw(t, f, sz) / 2, yy, t, f, sz, col);
    };
  mid(String(I.nama || "").toUpperCase(), y + 20, 2, 17, "0.30 g");
  if (I.alamat) mid(I.alamat, y + 36, 1, 11, "0.37 g");
  if (I.telp || I.email) {
    const a = I.telp ? "Telp. " + I.telp + (I.email ? ", Email: " : "") : "Email: ",
      b = I.email || "";
    let sz = 10.5;
    while (sz > 8 && tw(a, 3, sz) + tw(b, 3, sz) > maxW) sz -= 0.5;
    const x0 = cx - (tw(a, 3, sz) + tw(b, 3, sz)) / 2, yy = y + 50;
    txt(x0, yy, a, 3, sz, "0.37 g");
    if (b) {
      const xb = x0 + tw(a, 3, sz);
      txt(xb, yy, b, 3, sz, "0.31 0.54 0.61 rg");
      line(xb, yy + 1.8, xb + tw(b, 3, sz), 0.6, "0.31 0.54 0.61 RG");
    }
  }
  y += 66;
  line(L, y, R, 2.2, "0.42 G");
  y += 26;
  /* ---- nomor, lampiran, perihal, tanggal ---- */
  const LBL = L + 64,
    tgl = (v.kota || "Makassar") + ", " + tglP(v.tgl_surat);
  txt(L, y, "Nomor");
  txt(LBL - 8, y, ":");
  txt(LBL, y, v.nomor);
  txt(R - tw(tgl, 1, 12), y, tgl);
  y += LH;
  txt(L, y, "Lampiran");
  txt(LBL - 8, y, ":");
  txt(LBL, y, v.lampiran || "-");
  y += LH;
  txt(L, y, "Perihal");
  txt(LBL - 8, y, ":");
  wrap(v.judul, 2, 12, R - LBL).forEach((t) => {
    txt(LBL, y, t, 2);
    y += LH;
  });
  y += LH * 0.6;
  txt(L, y, "Kepada Yth.");
  y += LH;
  wrap(v.asal_tujuan, 2, 12, R - L).forEach((t) => {
    txt(L, y, t, 2);
    y += LH;
  });
  txt(L, y, "di tempat");
  y += LH * 1.6;
  /* ---- isi surat ---- */
  String(v.isi || "").replace(/\r/g, "").split("\n").forEach((raw) => {
    const b = raw.replace(/\s+$/, "");
    if (!b.trim()) {
      y += LH * 0.55;
      return;
    }
    let m;
    if ((m = /^([^:]{1,30}?)\s+:\s+(.*)$/.exec(b))) {
      const xl = L + 20, xv = L + 150;
      const ar = wrap(m[2], 1, 12, R - xv);
      ar.forEach((t, i) => {
        ensure(LH);
        if (i == 0) {
          txt(xl, y, m[1]);
          txt(xv - 8, y, ":");
        }
        jus(ar, i, xv, y, R - xv);
        y += LH;
      });
      return;
    }
    if ((m = /^(\d+[.)]|[A-Za-z][.)]|-)\s+(.*)$/.exec(b))) {
      const xp = L + 14, xt = L + 34;
      const ar = wrap(m[2], 1, 12, R - xt);
      ar.forEach((t, i) => {
        ensure(LH);
        if (i == 0) txt(xp, y, m[1]);
        jus(ar, i, xt, y, R - xt);
        y += LH;
      });
      return;
    }
    const ar = wrap(b, 1, 12, R - L);
    ar.forEach((t, i) => {
      ensure(LH);
      jus(ar, i, L, y, R - L);
      y += LH;
    });
  });
  /* ---- penutup dan tanda tangan ---- */
  y += LH;
  ensure(190);
  const sx = 420,
    cen = (t, yy, f) => txt(sx - tw(t, f, 12) / 2, yy, t, f);
  cen("Hormat kami,", y, 1);
  y += LH;
  cen(I.nama || "", y, 1);
  if (ttd && ttd.m) {
    /* QR tanda tangan unik per surat (hanya setelah disetujui): digambar sebagai kotak vektor, tajam di semua ukuran cetak */
    const n = ttd.m.length, sz = 64, u = sz / n, x0 = sx - sz / 2, yT = y + 4;
    let ops = "q 0 g";
    for (let r = 0; r < n; r++) {
      let c = 0;
      while (c < n) {
        if (!ttd.m[r][c]) { c++; continue; }
        let e = c;
        while (e < n && ttd.m[r][e]) e++;
        ops += ` ${(x0 + c * u).toFixed(2)} ${(H - (yT + (r + 1) * u) - 0.1).toFixed(2)} ${((e - c) * u).toFixed(2)} ${(u + 0.2).toFixed(2)} re`;
        c = e;
      }
    }
    P().push(ops + " f Q");
    const cap = "Kode verifikasi: " + ttd.kode;
    txt(sx - tw(cap, 1, 6.5) / 2, y + 77, cap, 1, 6.5);
  }
  y += 90;
  const nm = v.penandatangan || "";
  cen(nm, y, 2);
  line(sx - tw(nm, 2, 12) / 2, y + 1.8, sx + tw(nm, 2, 12) / 2, 0.8, "0 G");
  y += LH;
  if (v.jabatan) cen(v.jabatan, y, 1);
  const tem = String(v.tembusan || "").split(/\r?\n/).map((t) => t.trim()).filter(Boolean).slice(0, 8);
  if (tem.length) {
    y += LH * 2;
    ensure(LH * (tem.length + 1));
    txt(L, y, "Tembusan:", 1, 11);
    tem.forEach((t, i) => {
      y += LH - 1;
      txt(L + 14, y, tem.length > 1 ? `${i + 1}. ${t}` : t, 1, 11);
    });
  }
  /* surat lebih dari satu halaman: nomor surat di kepala halaman lanjutan, dan "Halaman i dari n" di kaki setiap halaman */
  if (pages.length > 1) {
    const n = pages.length;
    pages.forEach((pg2, i) => {
      if (i > 0) {
        const h = "Lanjutan surat Nomor: " + (v.nomor || "");
        pg2.push(`0.37 g BT /F3 9.5 Tf ${num(L)} ${num(H - 34)} Td (${pdfEsc(h)}) Tj ET`);
        pg2.push(`0.42 G 0.6 w ${num(L)} ${num(H - 40)} m ${num(R)} ${num(H - 40)} l S`);
      }
      const f = "Halaman " + (i + 1) + " dari " + n;
      pg2.push(`0.37 g BT /F3 9.5 Tf ${num(cx - tw(f, 3, 9.5) / 2)} ${num(H - 822)} Td (${pdfEsc(f)}) Tj ET`);
    });
  }
  return pages;
}
/* merakit berkas PDF (Times, JPEG logo) menjadi Blob */
function pdfSurat(v, logo, ttd) {
  const pages = susunSurat(v, logo, ttd), parts = [], offs = [];
  let len = 0;
  const enc = (s) => {
      const a = new Uint8Array(s.length);
      for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i) & 255;
      return a;
    },
    push = (u) => {
      parts.push(u);
      len += u.length;
    },
    pushS = (s) => push(enc(s)),
    obj = (n, body) => {
      offs[n] = len;
      pushS(n + " 0 obj\n" + body + "\nendobj\n");
    },
    stream = (n, dict, data) => {
      offs[n] = len;
      pushS(n + " 0 obj\n<<" + dict + " /Length " + data.length + ">>\nstream\n");
      push(data);
      pushS("\nendstream\nendobj\n");
    },
    N = 7 + pages.length * 2;
  pushS("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  obj(1, "<</Type/Catalog/Pages 2 0 R>>");
  obj(2, "<</Type/Pages/Count " + pages.length + "/Kids[" + pages.map((_, i) => 8 + i * 2 + " 0 R").join(" ") + "]>>");
  obj(3, "<</Type/Font/Subtype/Type1/BaseFont/Times-Roman/Encoding/WinAnsiEncoding>>");
  obj(4, "<</Type/Font/Subtype/Type1/BaseFont/Times-Bold/Encoding/WinAnsiEncoding>>");
  obj(5, "<</Type/Font/Subtype/Type1/BaseFont/Times-Italic/Encoding/WinAnsiEncoding>>");
  if (logo) stream(6, "/Type/XObject/Subtype/Image/Width " + logo.w + "/Height " + logo.h + "/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode", logo.bytes);
  else obj(6, "<<>>");
  obj(7, "<<>>"); /* tempat objek gambar cadangan (QR kini vektor) */
  pages.forEach((p, i) => {
    obj(8 + i * 2, "<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</Font<</F1 3 0 R/F2 4 0 R/F3 5 0 R>>/XObject<</Im1 6 0 R/Im2 7 0 R>>>>/Contents " + (9 + i * 2) + " 0 R>>");
    stream(9 + i * 2, "", enc(p.join("\n")));
  });
  const xr = len;
  pushS("xref\n0 " + (N + 1) + "\n0000000000 65535 f \n");
  for (let n = 1; n <= N; n++) pushS(String(offs[n]).padStart(10, "0") + " 00000 n \n");
  pushS("trailer\n<</Size " + (N + 1) + "/Root 1 0 R>>\nstartxref\n" + xr + "\n%%EOF");
  return new Blob(parts, { type: "application/pdf" });
}
/* ---- halaman Buat Surat ---- */
function konsep() {
  const I = window.INSTANSI || {}, kar = me.role == "karyawan";
  return `<div class="edit2"><div class="card fcard"><div class="fc-h"><span class="st-i">${ico("edit", 24)}</span><div><h2>Buat Surat Keluar</h2><p>Isi data surat. Sistem membuat PDF berkop ${esc(I.nama || "perusahaan")} otomatis, lalu menyimpannya sebagai surat keluar.</p></div></div>
  <form id="fk" class="fg" onsubmit="event.preventDefault()">
  <input type="hidden" name="jenis" value="keluar">
  <div><label>Kategori</label><select name="kategori" required><option value="">- pilih -</option>${db.kategori.map((k) => `<option value="${k.id}">${esc(k.nama)}</option>`).join("")}</select></div>
  <div><label>Tanggal Surat</label><input type="date" name="tgl_surat" value="${hariIni()}" required></div>
  <div class="f2"><label>Nomor Surat</label><input name="nomor" placeholder="contoh: 001/PN-KU/X/2026" maxlength="50" required><small style="color:var(--mut)">Format: nomor urut / kode kategori-kode perusahaan / bulan / tahun. Nomor surat keluar tidak boleh sama pada bulan yang sama.</small>
  <div class="act" style="margin-top:8px"><button type="button" class="gray" onclick="nomorOtoK()">⚙ Buat nomor otomatis</button></div></div>
  <div class="f2"><label>Perihal</label><input name="judul" maxlength="150" required></div>
  ${pilihBalasan()}${listInstansi()}
  <div><label>Tujuan Surat</label><input list="instansi" onchange="rapikanInstansi(this)" name="asal_tujuan" maxlength="150" placeholder="contoh: PT Mahakam Sejahtera" required></div>
  <div><label>Lampiran</label><input name="lampiran" maxlength="100" placeholder="contoh: 1 berkas, atau tanda -"></div>
  <div><label>Kota</label><input name="kota" value="Makassar" maxlength="40"></div>
  <div><label>Kerahasiaan</label><select name="kerahasiaan"><option value="biasa">Biasa</option><option value="penting">Penting</option>${kar ? "" : '<option value="rahasia">Rahasia</option>'}</select></div>
  <div><label>Penandatangan</label><input name="penandatangan" maxlength="80" required></div>
  <div><label>Jabatan Penandatangan</label><input name="jabatan" maxlength="80" placeholder="contoh: Manajer"></div>
  <div class="f2"><label>Isi Surat</label><textarea name="isi" rows="12" required onkeydown="lanjutDaftar(event)" placeholder="Tulis isi surat di sini..."></textarea>
  <small style="color:var(--mut)">Baris berpola "Keterangan : isi" ditata rapi seperti tabel. Baris berawalan 1. 2. 3. atau tanda - ditata sebagai daftar (tekan Enter untuk nomor berikutnya; Enter pada butir kosong mengakhiri daftar).</small></div>
  <div class="f2"><label>Tembusan (opsional, satu per baris)</label><textarea name="tembusan" rows="2" maxlength="300" placeholder="contoh: Direktur Utama"></textarea></div>
  <div class="f2 fa" style="flex-wrap:wrap"><button type="button" class="gray" onclick="pratinjauSurat()">Pratinjau</button><button type="button" class="gray" onclick="simpanSurat('draft')">Simpan Draft</button><button type="button" onclick="simpanSurat('diajukan')">Buat PDF &amp; Ajukan</button><button type="button" class="gray" onclick="go('dkeluar')">Batal</button></div></form></div>
  <div class="card lp-card"><div class="lp-h"><b>Pratinjau langsung</b><small>PDF asli, sama persis dengan hasil akhir. Diperbarui saat Anda mengetik.</small></div><div class="lp-paper" id="lp"></div></div></div>`;
}
const dataSurat = () => {
  const g = document.getElementById("fk").elements,
    o = {};
  ["nomor", "judul", "asal_tujuan", "lampiran", "kota", "isi", "penandatangan", "jabatan", "tgl_surat", "tembusan"].forEach((k) => (o[k] = g[k].value.trim()));
  o.isi = g.isi.value;
  return o;
};
async function nomorOtoK() {
  const g = document.getElementById("fk").elements,
    I = window.INSTANSI || {};
  if (!g.kategori.value) return toastErr("Pilih kategori surat terlebih dahulu.");
  try {
    const r = await fetch("api.php?a=nomorbaru&jenis=keluar&tgl=" + g.tgl_surat.value + "&kategori=" + g.kategori.value + "&perusahaan=" + encodeURIComponent(I.nama || ""), { credentials: "same-origin" }),
      j = await r.json();
    if (j.ok) g.nomor.value = j.nomor;
    else toastErr(j.error || "Gagal membuat nomor.");
  } catch (e) {
    toastErr("Gagal membuat nomor.");
  }
}
/* tekan Enter di akhir baris berdaftar (1. / a. / -) -> nomor berikutnya otomatis; Enter pada butir kosong mengakhiri daftar */
function lanjutDaftar(ev) {
  if (ev.key != "Enter" || ev.shiftKey || ev.ctrlKey || ev.altKey || ev.isComposing) return;
  const ta = ev.target, pos = ta.selectionStart;
  if (pos != ta.selectionEnd) return;
  const awal = ta.value.lastIndexOf("\n", pos - 1) + 1, baris = ta.value.slice(awal, pos);
  const m = /^(\s*)(\d+|[A-Za-z]|-)([.)]?)(\s+)(.*)$/.exec(baris);
  if (!m || (m[2] != "-" && !m[3])) return;
  ev.preventDefault();
  if (!m[5].trim()) {
    ta.setRangeText("\n", awal, pos, "end"); /* butir kosong: hapus penanda, beri baris kosong, akhiri daftar */
    ta.dispatchEvent(new Event("input", { bubbles: true }));
    return;
  }
  let nx = m[2];
  if (nx != "-") nx = /\d/.test(nx) ? String(+nx + 1) : String.fromCharCode(nx.charCodeAt(0) + 1);
  ta.setRangeText("\n" + m[1] + nx + m[3] + m[4], pos, pos, "end");
  ta.dispatchEvent(new Event("input", { bubbles: true }));
}
/* isi surat -> HTML (tabel "Keterangan : isi" dan daftar menjorok), dipakai pratinjau langsung dan jendela pratinjau */
function isiHtml(teks) {
  return esc(teks).split(/\r?\n/).map((b) => {
    let m = /^([^:]{1,30}?)\s+:\s+(.*)$/.exec(b);
    if (m) return `<table style="margin-left:20px"><tr><td width="130" valign="top">${m[1]}</td><td valign="top">: ${m[2]}</td></tr></table>`;
    /* daftar bernomor/bertanda: baris lanjutan menjorok sejajar teks (sama dengan PDF) */
    m = /^(\d+[.)]|[A-Za-z][.)]|-)\s+(.*)$/.exec(b.trim());
    return m ? `<div style="display:flex;margin-left:14px"><span style="flex:0 0 20px">${m[1]}</span><span style="flex:1">${m[2]}</span></div>` : b.trim() ? `<div>${b}</div>` : '<div style="height:.7em"></div>';
  }).join("");
}
function kertasHtml(v, I, logo) {
  const e = esc;
  return `<table width="100%" cellspacing="0" style="border-bottom:3px solid #6b6b6b;margin-bottom:16px"><tr><td width="18%" style="padding-bottom:8px">${logo ? `<img src="${logo.url}" width="110" style="max-width:100%">` : ""}</td><td align="center" style="padding-bottom:8px;line-height:1.5"><div style="font-size:1.35em;font-weight:bold;color:#4d4d4d">${e(String(I.nama || "").toUpperCase())}</div><div style="color:#5e5e5e">${e(I.alamat || "")}</div><div style="font-style:italic;color:#5e5e5e">${I.telp ? "Telp. " + e(I.telp) : ""}${I.email ? (I.telp ? ", " : "") + "Email: <span style='color:#4f8a9c;text-decoration:underline'>" + e(I.email) + "</span>" : ""}</div></td><td width="18%"></td></tr></table>
<table width="100%"><tr><td width="80">Nomor</td><td>: ${e(v.nomor)}</td><td align="right">${e(v.kota || "Makassar")}, ${tglP(v.tgl_surat)}</td></tr><tr><td>Lampiran</td><td colspan="2">: ${e(v.lampiran || "-")}</td></tr><tr><td>Perihal</td><td colspan="2">: <b>${e(v.judul)}</b></td></tr></table>
<p>Kepada Yth.<br><b>${e(v.asal_tujuan)}</b><br>di tempat</p><div style="text-align:justify">${isiHtml(v.isi)}</div><br><table width="100%"><tr><td width="55%"></td><td align="center">Hormat kami,<br>${e(I.nama || "")}<br><br><br><br><b><u>${e(v.penandatangan)}</u></b><br>${e(v.jabatan || "")}</td></tr></table>${v.tembusan ? "<p style=\"font-size:.88em\"><b>Tembusan:</b><br>" + e(v.tembusan).split(/\r?\n/).filter(Boolean).join("<br>") + "</p>" : ""}`;
}
/* Pratinjau: membuka PDF asli (sama persis dengan hasil akhir) di tab baru */
async function pratinjauSurat() {
  const f = document.getElementById("fk");
  if (!f.reportValidity()) return;
  const w = window.open("", "_blank");
  if (!w) return toastErr("Izinkan pop-up untuk pratinjau.");
  try {
    const blob = pdfSurat(dataSurat(), await muatLogo(), null);
    w.location.href = URL.createObjectURL(blob);
  } catch (e) {
    w.close();
    toastErr("Gagal membuat pratinjau PDF: " + (e.message || e));
  }
}
/* ---- pratinjau langsung di samping form, draft otomatis, dan alat bantu format ---- */
let LOGO_C = null, _tLP = 0, _tDR = 0;
const DR_KEY = () => "esurat_draft_buat_" + (me ? me.id : 0);
const DR_FIELD = ["kategori", "tgl_surat", "nomor", "judul", "asal_tujuan", "lampiran", "kota", "kerahasiaan", "penandatangan", "jabatan", "isi", "tembusan"];
/* Pratinjau langsung: PDF yang sama persis dengan hasil akhir (susunSurat -> pdfSurat) dirender per halaman dengan pdf.js.
   Bila pdf.js gagal dimuat, dipakai tampilan HTML lama sebagai cadangan. */
let _lpTok = 0, _lpDok = null;
const KARAKTER_GANTI = /[^\x20-\x7E\xA0-\xFF\r\n\t\u201C\u201D\u2018\u2019\u2013\u2014\u2026\u2022]/;
async function segarLP() {
  const el = document.getElementById("lp"), f = document.getElementById("fk");
  if (!el || !f) return;
  const tok = ++_lpTok, v = dataSurat(), I = window.INSTANSI || {};
  try {
    const lib = await PP.muatPustaka(), blob = pdfSurat(v, LOGO_C, null);
    const dok = await lib.getDocument({ data: new Uint8Array(await blob.arrayBuffer()), isEvalSupported: false, standardFontDataUrl: "standard_fonts/" }).promise;
    if (tok != _lpTok) return dok.destroy();
    const lebar = Math.max(240, el.clientWidth || 520), dpr = Math.min(window.devicePixelRatio || 1, 2.5), k = (lebar / 595) * dpr, kanvas = [];
    for (let i = 1; i <= dok.numPages; i++) {
      const hal = await dok.getPage(i), vp = hal.getViewport({ scale: k }), c = document.createElement("canvas");
      c.width = Math.floor(vp.width);
      c.height = Math.floor(vp.height);
      c.setAttribute("aria-label", "Halaman " + i + " dari " + dok.numPages);
      await hal.render({ canvasContext: c.getContext("2d"), viewport: vp, background: "#ffffff" }).promise;
      if (tok != _lpTok) return dok.destroy();
      kanvas.push(c);
    }
    el.classList.add("pdf");
    el.replaceChildren(...kanvas);
    const ganti = KARAKTER_GANTI.test(Object.values(v).join(" "));
    if (ganti) {
      const n = document.createElement("div");
      n.className = "lp-note";
      n.textContent = "Perhatian: ada karakter yang tidak didukung font PDF (mis. emoji atau huruf non-Latin). Pada PDF karakter itu tampil sebagai tanda ?.";
      el.appendChild(n);
    }
    if (_lpDok) _lpDok.destroy();
    _lpDok = dok;
  } catch (e) {
    if (tok != _lpTok) return;
    el.classList.remove("pdf");
    el.innerHTML = kertasHtml(v, I, LOGO_C);
  }
}
function simpanDraftOto() {
  const f = document.getElementById("fk");
  if (!f) return;
  const o = { t: Date.now() };
  DR_FIELD.forEach((k) => (o[k] = f.elements[k].value));
  try {
    if ((o.isi + o.judul + o.nomor + o.asal_tujuan + o.tembusan).trim()) localStorage.setItem(DR_KEY(), JSON.stringify(o));
    else localStorage.removeItem(DR_KEY());
  } catch (e) {}
}
const hapusDraftOto = () => { try { localStorage.removeItem(DR_KEY()); } catch (e) {} };
function kosongkanForm() {
  const f = document.getElementById("fk");
  if (!f) return;
  DR_FIELD.forEach((k) => { if (!["tgl_surat", "kota", "kerahasiaan"].includes(k)) f.elements[k].value = ""; });
  hapusDraftOto();
  document.querySelectorAll(".cb-sel").forEach((x) => x.dispatchEvent(new Event("change")));
  document.getElementById("dr-bn")?.remove();
  segarLP();
}
async function initKonsep() {
  const f = document.getElementById("fk");
  if (!f) return;
  const jadwal = () => {
    clearTimeout(_tLP);
    _tLP = setTimeout(segarLP, 250);
    clearTimeout(_tDR);
    _tDR = setTimeout(simpanDraftOto, 700);
  };
  f.addEventListener("input", jadwal);
  f.addEventListener("change", jadwal);
  let d = null;
  try { d = JSON.parse(localStorage.getItem(DR_KEY()) || "null"); } catch (e) {}
  if (d && !BALAS && !f.elements.isi.value && !f.elements.judul.value) {
    DR_FIELD.forEach((k) => { if (d[k] != null && f.elements[k]) f.elements[k].value = d[k]; });
    const bn = document.createElement("div");
    bn.id = "dr-bn";
    bn.className = "dr-bn";
    bn.innerHTML = `<span>Draft otomatis dipulihkan (disimpan ${esc(new Date(d.t).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }))}).</span><button type="button" class="gray sm" onclick="kosongkanForm()">Mulai dari kosong</button>`;
    f.parentNode.insertBefore(bn, f);
  }
  segarLP();
  LOGO_C = await muatLogo();
  segarLP();
}
async function simpanSurat(status) {
  const f = document.getElementById("fk");
  if (!f.reportValidity()) return;
  const g = f.elements,
    er = errNomor(g.nomor.value, g.tgl_surat.value, "keluar");
  if (er) {
    g.nomor.focus();
    return toastErr(er);
  }
  if (dupKeluar(g)) return toastErr('Nomor surat keluar "' + g.nomor.value.trim() + '" sudah digunakan pada bulan tersebut. Gunakan nomor lain atau ubah tanggal surat.');
  const btns = [...f.querySelectorAll("button")];
  btns.forEach((b) => (b.disabled = true));
  try {
    const v = dataSurat(), logo = await muatLogo(), blob = pdfSurat(v, logo), fd = new FormData();
    ["nomor", "judul", "kategori", "jenis", "tgl_surat", "asal_tujuan", "lampiran", "kerahasiaan", "balasan_untuk"].forEach((k) => fd.append(k, g[k].value.trim()));
    fd.append("keterangan", "Dibuat melalui menu Buat Surat");
    fd.append("data_surat", JSON.stringify(v));
    fd.append("status", status);
    fd.append("file", blob, (v.nomor.replace(/[^\w.\-]+/g, "-") || "surat") + ".pdf");
    const j = await api("simpan", fd, true);
    if (!j.ok) {
      btns.forEach((b) => (b.disabled = false));
      return toastErr(j.error || "Gagal menyimpan.");
    }
    hapusDraftOto();
    msg = status == "draft" ? "Surat disimpan sebagai draft. PDF berkop dibuat otomatis." : "Surat dibuat dan diajukan ke manajer.";
    go("dkeluar");
  } catch (e) {
    btns.forEach((b) => (b.disabled = false));
    toastErr("Gagal membuat PDF: " + (e.message || e));
  }
}
