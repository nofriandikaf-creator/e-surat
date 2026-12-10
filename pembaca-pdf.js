/* ===== Pembaca PDF di browser (pdf.js): membaca teks beserta posisi & ukuran huruf, bukan sekadar urutan teks ===== */
/* Dipakai untuk: membaca nama perusahaan dari kop surat dan teks isi PDF (indeks pencarian). */
const PP = (() => {
  const BERHENTI = /^(nomor|no\.?|perihal|hal|lampiran|lamp|kepada|yth|tanggal|tgl|sifat)\b/i;
  const ALAMAT = /(jl\.|jalan\b|telp|tel\.|telepon|fax|faks|e-?mail|www\.|https?:|@|kode pos|\b\d{5}\b|\bhp\b|\bwa\b)/i;
  const ORG = /\b(PT|CV|UD|PD|Tbk|Yayasan|Koperasi|Dinas|Badan|Kementerian|Universitas|Politeknik|Perum|Perumda|Firma|Toko|Bank|Persero|Pemerintah|Sekolah|Rumah Sakit|Lembaga|Institut|Akademi)\b\.?/i;
  let siap = null;
  function muatPustaka() {
    if (siap) return siap;
    siap = new Promise((ok, gagal) => {
      if (window.pdfjsLib) return ok(window.pdfjsLib);
      const s = document.createElement("script");
      s.src = "pdf.min.js?v=3.11.174";
      s.onload = () => {
        if (!window.pdfjsLib) return gagal(new Error("pdf.js tidak termuat"));
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = "pdf.worker.min.js?v=3.11.174";
        ok(window.pdfjsLib);
      };
      s.onerror = () => gagal(new Error("pdf.min.js tidak ditemukan"));
      document.head.appendChild(s);
    });
    siap.catch(() => (siap = null));
    return siap;
  }
  /* satu halaman -> baris teks (urut atas ke bawah, kiri ke kanan) dengan ukuran huruf dan penanda tebal */
  async function barisHalaman(hal) {
    const tc = await hal.getTextContent({ normalizeWhitespace: true }), vp = hal.getViewport({ scale: 1 });
    const it = tc.items
      .filter((t) => t.str && t.str.trim() !== "")
      .map((t) => {
        const sz = Math.hypot(t.transform[2], t.transform[3]) || t.height || 10,
          fn = (tc.styles[t.fontName] && tc.styles[t.fontName].fontFamily) || "";
        return { s: t.str, x: t.transform[4], y: vp.height - t.transform[5], w: t.width, sz, tebal: /bold|black|heavy|semibold/i.test(t.fontName + " " + fn) };
      })
      .sort((a, b) => a.y - b.y || a.x - b.x);
    const L = [];
    for (const t of it) {
      const g = L.find((l) => Math.abs(l.y - t.y) <= Math.max(2, Math.min(l.sz, t.sz) * 0.45));
      if (g) g.it.push(t);
      else L.push({ y: t.y, sz: t.sz, it: [t] });
    }
    return L.sort((a, b) => a.y - b.y).map((l) => {
      l.it.sort((a, b) => a.x - b.x);
      let teks = "", akhir = null;
      const bagian = [""]; /* kolom yang terpisah jauh (mis. "Nomor : ..." | "Makassar, 9 Desember 2026") */
      for (const t of l.it) {
        if (akhir !== null) {
          const celah = t.x - akhir;
          if (celah > t.sz * 0.18 && !/\s$/.test(teks) && !/^\s/.test(t.s)) {
            teks += " ";
            bagian[bagian.length - 1] += " ";
          }
          if (celah > t.sz * 4) {
            teks += "   ";
            bagian.push("");
          }
        }
        teks += t.s;
        bagian[bagian.length - 1] += t.s;
        akhir = t.x + t.w;
      }
      const sz = Math.max(...l.it.map((t) => t.sz));
      return { y: l.y, x: l.it[0].x, bagian: bagian.map((b) => b.replace(/[ \t]+/g, " ").trim()).filter(Boolean), teks: teks.replace(/[ \t]+/g, " ").trim(), sz, tebal: l.it.every((t) => t.tebal), tengah: Math.abs((l.it[0].x + l.it[l.it.length - 1].x + l.it[l.it.length - 1].w) / 2 - vp.width / 2) < vp.width * 0.08 };
    }).filter((l) => l.teks);
  }
  /* nama perusahaan dari kop: bagian atas surat sebelum Nomor/Perihal/Kepada; dinilai dari kata badan usaha, ukuran huruf, tebal, dan posisi */
  function cariKop(baris) {
    const atas = [];
    for (const l of baris) {
      if (BERHENTI.test(l.teks)) break;
      if (atas.length && l.y > atas[0].y + 230) break;
      atas.push(l);
      if (atas.length >= 14) break;
    }
    if (!atas.length) return "";
    const maks = Math.max(...atas.map((l) => l.sz));
    let terbaik = null, nilaiMaks = -1;
    atas.forEach((l, i) => {
      const huruf = (l.teks.match(/\p{L}/gu) || []).length;
      if (huruf < 3 || ALAMAT.test(l.teks) || /^(yth|kepada|di\b)/i.test(l.teks)) return;
      const kapital = huruf ? (l.teks.match(/\p{Lu}/gu) || []).length / huruf : 0;
      let n = 0;
      if (ORG.test(l.teks)) n += 5;
      n += (l.sz / maks) * 4;
      if (l.tebal) n += 1.5;
      if (kapital > 0.7) n += 1.5;
      if (l.tengah) n += 0.5;
      n -= i * 0.3;
      if (n > nilaiMaks) { nilaiMaks = n; terbaik = i; }
    });
    if (terbaik === null) return "";
    /* nama perusahaan yang terpotong ke beberapa baris (ukuran huruf sama, berdekatan) digabung */
    let a = terbaik, b = terbaik;
    const sama = (p, q) => Math.abs(p.sz - q.sz) < 0.6 && q.y - p.y < p.sz * 1.9 && !ALAMAT.test(q.teks) && !ORG.test(q.teks) && !BERHENTI.test(q.teks) && (q.teks.match(/\p{Lu}/gu) || []).length >= (q.teks.match(/\p{L}/gu) || []).length * 0.6;
    while (b + 1 < atas.length && sama(atas[b], atas[b + 1])) b++;
    return atas.slice(a, b + 1).map((l) => l.teks).join(" ").replace(/\s{2,}/g, " ").slice(0, 100);
  }
  /* nomor surat, tanggal surat, dan perihal dari bagian kepala surat (halaman 1) */
  const BULAN = { januari: 1, februari: 2, maret: 3, april: 4, mei: 5, juni: 6, juli: 7, agustus: 8, september: 9, oktober: 10, november: 11, desember: 12 };
  function cariData(baris) {
    const hasil = { nomor: "", perihal: "", tanggal: "" };
    const kepala = [];
    for (const l of baris) {
      if (/^(dengan hormat|assalam|salam|bersama ini|sehubungan)/i.test(l.teks)) break;
      kepala.push(l);
      if (kepala.length >= 30) break;
    }
    const nilai = (l, label) => {
      /* "Nomor : 001/..." dalam satu kolom, atau label di satu kolom dan nilai di kolom berikutnya */
      const b = l.bagian && l.bagian.length ? l.bagian : [l.teks];
      const m = label.exec(b[0]);
      if (!m) return "";
      let v = b[0].slice(m[0].length).replace(/^\s*[:.\-]?\s*/, "").trim();
      if (!v && b[1]) v = b[1].replace(/^\s*[:.\-]?\s*/, "").trim();
      return v;
    };
    kepala.forEach((l, i) => {
      if (!hasil.nomor) {
        const v = nilai(l, /^(nomor|no)\b\.?/i);
        if (v && /[0-9]/.test(v) && v.length <= 60) hasil.nomor = v;
      }
      if (!hasil.perihal) {
        let v = nilai(l, /^(perihal|hal)\b\.?/i);
        if (v) {
          /* perihal yang turun ke baris berikutnya: baris menjorok, rapat, dan bukan awal bagian lain */
          for (let j = i + 1; j < kepala.length; j++) {
            const n = kepala[j];
            if (BERHENTI.test(n.teks) || /^(kepada|yth|di\b|dengan hormat)/i.test(n.teks) || n.x < l.x + 20 || n.y - kepala[j - 1].y > n.sz * 1.9) break;
            v += " " + n.teks;
          }
          hasil.perihal = v.replace(/\s{2,}/g, " ").slice(0, 150);
        }
      }
    });
    const rx = /\b(\d{1,2})\s+(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember)\s+(\d{4})\b/i;
    for (const l of kepala) {
      if (/^(kepada|yth)/i.test(l.teks)) break;
      const m = rx.exec(l.teks);
      if (m) {
        hasil.tanggal = m[3] + "-" + String(BULAN[m[2].toLowerCase()]).padStart(2, "0") + "-" + m[1].padStart(2, "0");
        break;
      }
    }
    return hasil;
  }
  /* membaca file PDF: nama perusahaan dari kop + seluruh teks (untuk pencarian) */
  async function baca(file, maksHal = 30) {
    const lib = await muatPustaka(), dok = await lib.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise;
    const hasil = { kop: "", nomor: "", perihal: "", tanggal: "", teks: "", halaman: dok.numPages, adaTeks: false };
    for (let i = 1; i <= Math.min(dok.numPages, maksHal); i++) {
      const hal = await dok.getPage(i), baris = await barisHalaman(hal);
      if (i === 1) {
        hasil.kop = cariKop(baris);
        Object.assign(hasil, cariData(baris));
      }
      hasil.teks += baris.map((l) => l.teks).join("\n") + "\n";
    }
    hasil.adaTeks = hasil.teks.replace(/[^\p{L}\p{N}]/gu, "").length >= 20;
    await dok.destroy();
    return hasil;
  }
  return { baca, cariKop, cariData, barisHalaman, muatPustaka };
})();
if (typeof module !== "undefined") module.exports = PP;
