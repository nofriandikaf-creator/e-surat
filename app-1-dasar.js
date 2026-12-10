/* versi 2026-11-20: filter kategori, nomor urut, kerahasiaan karyawan; sebelumnya 2026-11-19: lonceng notifikasi, halaman persetujuan manajer, grafik dashboard baru, nomor surat otomatis masuk/keluar, paginasi rekap, log ringkas; sebelumnya: kerahasiaan, kunci login, sesi, CSRF, log aktivitas, nomor otomatis, notifikasi, disposisi, filter dashboard, pagination, pratinjau PDF, toast, peran karyawan */
const $ = (s) => document.querySelector(s);
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );

/* ===== Ikon SVG (garis) untuk menu, kartu, dan tabel ===== */
const ICO = {
  dash: '<rect x="3" y="3" width="7" height="9" rx="2"/><rect x="14" y="3" width="7" height="5" rx="2"/><rect x="14" y="12" width="7" height="9" rx="2"/><rect x="3" y="16" width="7" height="5" rx="2"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 8l9 6 9-6"/>',
  arsip: '<rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M5 9v9a2 2 0 002 2h10a2 2 0 002-2V9"/><path d="M10 13h4"/>',
  upload: '<path d="M12 16V4"/><path d="M7 9l5-5 5 5"/><path d="M4 16v3a2 2 0 002 2h12a2 2 0 002-2v-3"/>',
  rekap: '<path d="M5 20V11M12 20V4M19 20v-6"/><path d="M3 20h18"/>',
  disp: '<path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4z"/>',
  kat: '<path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17 14.2c2.6.2 4.5 2 4.5 5"/>',
  log: '<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M9 8h6M9 12h6M9 16h4"/>',
  trash: '<path d="M4 7h16"/><path d="M6 7l1 12a2 2 0 002 2h6a2 2 0 002-2l1-12"/><path d="M9 7V4h6v3M10 11v6M14 11v6"/>',
  bantuan: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 114 2c-.9.6-1.5 1.1-1.5 2.2"/><path d="M12 17.2v.1"/>',
  akun: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>',
  out: '<path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/>',
  inb: '<path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2"/>',
  outb: '<path d="M12 15V3"/><path d="M7 8l5-5 5 5"/><path d="M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2"/>',
  files: '<path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 9.5"/>',
  x: '<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  edit: '<path d="M4 20h4L19 9a2.8 2.8 0 00-4-4L4 16z"/>',
};
const ico = (k, s = 20) =>
  `<svg class="ic" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[k] || ""}</svg>`;
const EMPTY_SVG =
  '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 38l6-18h32l6 18v14a3 3 0 01-3 3H13a3 3 0 01-3-3z"/><path d="M10 38h14a8 8 0 0016 0h14"/><path d="M24 11h16M28 5h8"/></svg>';
const emp = (t, s = "") => `<div class="emp">${EMPTY_SVG}<b>${t}</b>${s ? `<span>${s}</span>` : ""}</div>`;
/* tabel -> kartu di layar kecil: beri label kolom pada setiap sel */
function respTables() {
  document.querySelectorAll(".main table").forEach((t) => {
    t.classList.add("rt");
    const rows = [...t.querySelectorAll("tr")];
    const head = rows.find((r) => r.querySelector("th"));
    if (!head) return;
    head.classList.add("rh");
    const h = [...head.children].map((x) => x.textContent.replace(/[▲▼]/g, "").trim());
    rows.forEach((r) => {
      if (r === head) return;
      [...r.children].forEach((c, j) => {
        if (c.tagName == "TD" && !c.hasAttribute("colspan") && h[j]) c.dataset.l = h[j];
      });
    });
  });
}
const closeSide = () => document.querySelector(".side")?.classList.remove("open");
const salam = () => {
  const h = new Date().getHours();
  return h < 11 ? "Selamat pagi" : h < 15 ? "Selamat siang" : h < 18 ? "Selamat sore" : "Selamat malam";
};

/* ===== Tampilan loading: lembar surat dipindai, garis teks tertulis, centang muncul; cincin dan amplop mengorbit ===== */
const LOAD_MIN = 1200,
  T0 = performance.now();
let BOOT = true; /* LOAD_MIN = lama minimal loader tampil saat halaman dibuka (ms) */
const LOADER_HTML = `<div id="gw-loader" role="status" aria-live="polite"><div class="gl-box">
<svg class="mt-svg" viewBox="0 0 320 190" aria-hidden="true"><defs>
<linearGradient id="mt-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7ff0ff"/><stop offset="1" stop-color="#2f6bff"/></linearGradient>
<linearGradient id="mt-rp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7ff0ff"/><stop offset="1" stop-color="#1f5eff"/></linearGradient></defs>
<ellipse class="mt-sh" cx="130" cy="152" rx="40" ry="4.5" fill="#020a3c" opacity=".35"/>
<line x1="0" y1="150" x2="320" y2="150" stroke="#fff" stroke-opacity=".28" stroke-width="2"/>
<line class="mt-gr" x1="-40" y1="160" x2="360" y2="160" stroke="#7ff0ff" stroke-opacity=".5" stroke-width="2" stroke-dasharray="14 18" stroke-linecap="round"/>
<g class="mt-ramp"><path d="M0 150 L70 124 L70 150Z" fill="url(#mt-rp)"/><path d="M0 150 L70 124" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/><path d="M26 150 V140 M44 150 V133 M62 150 V127" stroke="#fff" stroke-opacity=".45" stroke-width="2" stroke-linecap="round"/></g>
<g transform="translate(130,136)"><g class="mt-sp" stroke="#fff" stroke-linecap="round" stroke-width="2.5" fill="none"><path d="M-70 -6 h-26"/><path d="M-78 -22 h-34"/><path d="M-66 8 h-20"/></g></g>
<circle class="mt-du" cx="96" cy="146" r="5" fill="#cfe9ff"/><circle class="mt-du d2" cx="88" cy="144" r="4" fill="#cfe9ff"/><circle class="mt-du d3" cx="104" cy="143" r="3.5" fill="#cfe9ff"/>
<g transform="translate(130,136)"><g class="mt-bike">
<g transform="translate(-32,0)"><g class="mt-wh"><circle r="14" fill="#0a1654" stroke="#fff" stroke-width="4"/><path d="M-9 0H9M0 -9V9" stroke="#9ad7ff" stroke-width="2"/></g></g>
<g transform="translate(32,0)"><g class="mt-wh"><circle r="14" fill="#0a1654" stroke="#fff" stroke-width="4"/><path d="M-9 0H9M0 -9V9" stroke="#9ad7ff" stroke-width="2"/></g></g>
<path d="M-32 0 L-8 -6 M32 0 L21 -22" stroke="#cfe0ff" stroke-width="4" stroke-linecap="round" fill="none"/>
<path d="M-14 -8 L-4 -20 L18 -20 L22 -12 L10 -4 L-6 -4Z" fill="url(#mt-g)"/>
<path d="M-28 -18 Q-16 -25 -4 -20 L-6 -14 L-26 -12Z" fill="#0a1654" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/>
<path d="M22 -24 L13 -31" stroke="#fff" stroke-width="4" stroke-linecap="round"/><circle cx="26" cy="-20" r="3" fill="#fde68a"/>
<path d="M-12 -20 L6 -16 L0 -3" stroke="#dbe7ff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
<path d="M-12 -20 L2 -44" stroke="#fff" stroke-width="10" stroke-linecap="round"/>
<path d="M2 -44 L12 -34 L16 -30" stroke="#dbe7ff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
<path d="M2 -44 L14 -52 L22 -62" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
<circle cx="6" cy="-55" r="8.5" fill="#22d3ee"/><path d="M8 -58 h8 v6 h-8z" fill="#fff" opacity=".9"/>
<g transform="translate(22,-62)"><g class="mt-let"><rect x="-10" y="-14" width="22" height="15" rx="2.5" fill="#fff"/><path d="M-10 -14 L1 -5 L12 -14" stroke="#2f6bff" stroke-width="2" fill="none" stroke-linejoin="round"/><rect x="6" y="-6" width="4" height="3.5" rx="1" fill="#22d3ee"/></g></g>
</g></g>
<g transform="translate(150,50)"><path class="mt-st" d="M0 -7 L2 -2 L7 0 L2 2 L0 7 L-2 2 L-7 0 L-2 -2Z" fill="#fff"/></g>
<g transform="translate(104,66)"><path class="mt-st s2" d="M0 -6 L1.6 -1.6 L6 0 L1.6 1.6 L0 6 L-1.6 1.6 L-6 0 L-1.6 -1.6Z" fill="#7ff0ff"/></g>
<g transform="translate(170,84)"><path class="mt-st s3" d="M0 -5 L1.4 -1.4 L5 0 L1.4 1.4 L0 5 L-1.4 1.4 L-5 0 L-1.4 -1.4Z" fill="#fff"/></g>
</svg>
<b class="gl-n">E-SURAT</b><p class="gl-t">Mengantar surat Anda<span class="gl-d"><i>.</i><i>.</i><i>.</i></span></p><i class="gl-bar"></i></div></div>`;
let LD_AT = 0, LD_T = 0;
function showLoading() {
  let e = document.getElementById("gw-loader");
  clearTimeout(LD_T);
  if (!e) {
    document.body.insertAdjacentHTML("beforeend", LOADER_HTML);
    e = document.getElementById("gw-loader");
    LD_AT = performance.now();
  } else if (e.classList.contains("hide")) LD_AT = performance.now();
  e.classList.remove("hide");
}
/* sekali tampil, animasi dibiarkan jalan minimal LD_MIN ms agar lompatan motornya sempat terlihat */
const LD_MIN = 900;
function hideLoading() {
  const e = document.getElementById("gw-loader");
  if (!e) return;
  clearTimeout(LD_T);
  LD_T = setTimeout(() => {
    e.classList.add("hide");
    setTimeout(() => {
      if (e.classList.contains("hide")) e.remove();
    }, 450);
  }, Math.max(0, LD_MIN - (performance.now() - LD_AT)));
}
/* Animasi loading tampil di semua halaman, saat pindah menu, dan saat proses simpan/unggah. */
let INTRO = true;
addEventListener("pageshow", (ev) => { if (ev.persisted) hideLoading(); }); /* tombol Back browser */
if (INTRO) showLoading();

/* ===== Latar login: jaringan digital (titik terhubung garis, paket data berpendar, bereaksi pada kursor) ===== */
/* Orang-orang beraktivitas di bagian bawah halaman login */
function lgOrang() {
  const org = (baju, rambut, bawa) => `<svg viewBox="0 0 80 150" width="80" height="150">
<g class="kaki"><rect x="31" y="92" width="11" height="52" rx="5" fill="#16245e"/></g><g class="kaki k2"><rect x="40" y="92" width="11" height="52" rx="5" fill="#253a86"/></g>
<rect x="25" y="46" width="32" height="54" rx="14" fill="${baju}"/><circle cx="41" cy="27" r="16" fill="#f2c097"/><path d="M24 28c-2-26 36-26 34-4-10 0-18-4-21-9-2 7-7 11-13 13z" fill="${rambut}"/>
${bawa}</svg>`;
  const lengan = (d) => `<path d="${d}" fill="none" stroke="#f2c097" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`;
  const map = `<rect x="45" y="60" width="28" height="34" rx="3" fill="#fbbf24"/><rect x="49" y="55" width="20" height="8" fill="#fff"/>${lengan("M36 60 L40 84 L60 86")}`;
  const kopi = `${lengan("M38 60 L46 82 L62 72")}<rect x="59" y="58" width="12" height="16" rx="2" fill="#fff"/><path class="uap" d="M65 54c-5-5 5-8 0-14" fill="none" stroke="#fff" stroke-width="2"/>`;
  const kertas = `<g fill="#fff" stroke="#9db4e8"><rect x="46" y="68" width="30" height="8"/><rect x="48" y="60" width="28" height="8"/><rect x="45" y="52" width="29" height="8"/></g>${lengan("M36 62 L40 80 L60 78")}`;
  return `<div class="plang">Digitalisasi Administrasi Persuratan</div><div class="orang"><div class="motor"><svg viewBox="-90 -240 180 244" width="180" height="244"><!-- kurir bermotor freestyle: wheelie, salto, stoppie --><g><g transform="scale(-1.15,1.15)"><g><animateTransform attributeName="transform" type="translate" values="0 0;0 0;0 -90;0 -105;0 -90;0 0;0 0" keyTimes="0;.40;.47;.52;.57;.64;1" dur="9s" repeatCount="indefinite"/><g><animateTransform attributeName="transform" type="rotate" values="0 0 -40;0 0 -40;-180 0 -40;-360 0 -40;-360 0 -40" keyTimes="0;.42;.52;.62;1" dur="9s" repeatCount="indefinite"/><g><animateTransform attributeName="transform" type="rotate" values="0 -30 -1;0 -30 -1;-38 -30 -1;-30 -30 -1;-40 -30 -1;0 -30 -1;0 -30 -1" keyTimes="0;.08;.14;.19;.25;.31;1" dur="9s" repeatCount="indefinite"/><g><animateTransform attributeName="transform" type="rotate" values="0 30 -1;0 30 -1;26 30 -1;0 30 -1;0 30 -1" keyTimes="0;.72;.78;.85;1" dur="9s" repeatCount="indefinite"/><g transform="translate(-30,-14)"><g><animateTransform attributeName="transform" type="rotate" values="0;360" keyTimes="0;1" dur=".45s" repeatCount="indefinite"/><circle r="13" fill="#0f172a" stroke="#475569" stroke-width="3"/><path d="M-9 0H9M0 -9V9" stroke="#cbd5e1" stroke-width="2"/></g></g><g transform="translate(30,-14)"><g><animateTransform attributeName="transform" type="rotate" values="0;360" keyTimes="0;1" dur=".45s" repeatCount="indefinite"/><circle r="13" fill="#0f172a" stroke="#475569" stroke-width="3"/><path d="M-9 0H9M0 -9V9" stroke="#cbd5e1" stroke-width="2"/></g></g><path d="M-30 -14 L-12 -34 H14 L30 -14 M14 -34 L22 -48 L30 -48" fill="none" stroke="#e2e8f0" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M-24 -36 Q0 -50 20 -38 L12 -22 H-12Z" fill="#ef4444"/><rect x="-48" y="-68" width="28" height="26" rx="3" fill="#f59e0b"/><path d="M-44 -62 h20 v13 h-20z M-44 -62 l10 8 l10 -8" fill="#fff" stroke="#b45309"/><path d="M-8 -42 L8 -40 L12 -22" fill="none" stroke="#1e2a78" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path d="M-8 -44 L2 -68" stroke="#22d3ee" stroke-width="15" stroke-linecap="round"/><path d="M1 -64 L12 -54 L24 -50" fill="none" stroke="#f2c097" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="6" cy="-82" r="12" fill="#fff"/><path d="M8 -86 h10 v8 h-10z" fill="#0b1c6b"/></g></g></g></g></g></g></svg></div>
<div class="jalan" style="--d:19s;--t:-3s">${org("#22d3ee", "#1f2937", map)}</div>
<div class="jalan balik" style="--d:25s;--t:-14s">${org("#f472b6", "#3b2314", kopi)}</div>
<div class="jalan" style="--d:31s;--t:-24s">${org("#34d399", "#111827", kertas)}</div>
<div class="ngobrol"><div>${org("#a78bfa", "#2b1a10", lengan("M38 60 L52 80 L66 66"))}<span>Surat sudah masuk?</span></div>
<div class="hadap">${org("#fb923c", "#111827", lengan("M38 60 L46 84 L60 76"))}<span>Sudah didisposisi!</span></div></div></div>`;
}
function skyAnim(cv) {
  if (!cv) return;
  const ctx = cv.getContext("2d"),
    still = matchMedia("(prefers-reduced-motion:reduce)").matches;
  let W = 0,
    H = 0,
    N = [],
    pk = [],
    last = performance.now();
  const mouse = { x: -999, y: -999, on: false };
  const LINK = 150;
  function layout() {
    const d = Math.min(devicePixelRatio || 1, 2);
    W = cv.clientWidth;
    H = cv.clientHeight;
    cv.width = W * d;
    cv.height = H * d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    const n = Math.max(28, Math.min(95, Math.round((W * H) / 15000)));
    N = [...Array(n)].map(() => ({
      x: Math.random() * W,
      y: Math.random() * H,
      vx: (Math.random() - 0.5) * 0.35,
      vy: (Math.random() - 0.5) * 0.35,
      r: 1.3 + Math.random() * 2.2,
      p: Math.random() * 6.3,
      hub: Math.random() < 0.12,
    }));
    pk = [];
  }
  function draw(t, dt) {
    ctx.clearRect(0, 0, W, H);
    /* gerak titik */
    for (const a of N) {
      a.x += a.vx * dt * 0.06;
      a.y += a.vy * dt * 0.06;
      if (a.x < -20) a.x = W + 20;
      if (a.x > W + 20) a.x = -20;
      if (a.y < -20) a.y = H + 20;
      if (a.y > H + 20) a.y = -20;
      if (mouse.on) {
        const dx = a.x - mouse.x,
          dy = a.y - mouse.y,
          q = dx * dx + dy * dy;
        if (q < 14000 && q > 1) {
          const k = (1 - q / 14000) * 0.5;
          a.x += (dx / Math.sqrt(q)) * k;
          a.y += (dy / Math.sqrt(q)) * k;
        }
      }
    }
    /* garis antar titik */
    const edges = [];
    for (let i = 0; i < N.length; i++)
      for (let j = i + 1; j < N.length; j++) {
        const a = N[i],
          b = N[j],
          dx = a.x - b.x,
          dy = a.y - b.y,
          q = dx * dx + dy * dy;
        if (q < LINK * LINK) {
          const al = (1 - Math.sqrt(q) / LINK) * 0.5;
          edges.push([a, b, al]);
          ctx.strokeStyle = "rgba(140,210,255," + al.toFixed(3) + ")";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
    /* garis ke kursor */
    if (mouse.on)
      for (const a of N) {
        const dx = a.x - mouse.x,
          dy = a.y - mouse.y,
          q = Math.sqrt(dx * dx + dy * dy);
        if (q < 190) {
          ctx.strokeStyle = "rgba(23,180,245," + ((1 - q / 190) * 0.75).toFixed(3) + ")";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(mouse.x, mouse.y);
          ctx.stroke();
        }
      }
    /* paket data berjalan di sepanjang garis */
    if (!still && edges.length && pk.length < 22 && Math.random() < 0.08) {
      const e = edges[(Math.random() * edges.length) | 0];
      pk.push({ a: e[0], b: e[1], u: 0, s: 0.004 + Math.random() * 0.006 });
    }
    pk = pk.filter((p) => p.u < 1);
    for (const p of pk) {
      p.u += p.s * dt * 0.06;
      const x = p.a.x + (p.b.x - p.a.x) * p.u,
        y = p.a.y + (p.b.y - p.a.y) * p.u,
        g = ctx.createRadialGradient(x, y, 0, x, y, 9);
      g.addColorStop(0, "rgba(255,255,255,.95)");
      g.addColorStop(0.35, "rgba(23,180,245,.55)");
      g.addColorStop(1, "rgba(23,180,245,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, 9, 0, 7);
      ctx.fill();
    }
    /* titik */
    for (const a of N) {
      const pulse = 0.65 + 0.35 * Math.sin(t / 700 + a.p);
      if (a.hub) {
        ctx.strokeStyle = "rgba(108,203,247," + (0.35 * pulse).toFixed(3) + ")";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.r + 4 + pulse * 3, 0, 7);
        ctx.stroke();
      }
      ctx.fillStyle = a.hub ? "#BFE6FF" : "rgba(220,240,255," + (0.55 + 0.4 * pulse).toFixed(3) + ")";
      ctx.beginPath();
      ctx.arc(a.x, a.y, a.hub ? a.r + 1.2 : a.r, 0, 7);
      ctx.fill();
    }
  }
  function loop(t) {
    if (!document.body.contains(cv)) return;
    const dt = Math.min(t - last, 50);
    last = t;
    draw(t, dt);
    requestAnimationFrame(loop);
  }
  const host = cv.parentElement || cv;
  host.addEventListener("pointermove", (e) => {
    const r = cv.getBoundingClientRect();
    mouse.x = e.clientX - r.left;
    mouse.y = e.clientY - r.top;
    mouse.on = true;
  });
  host.addEventListener("pointerleave", () => (mouse.on = false));
  layout();
  addEventListener("resize", () => {
    if (document.body.contains(cv)) layout();
  });
  if (still) draw(performance.now(), 0);
  else requestAnimationFrame(loop);
}

let me = null,
  CSRF = "",
  db = { users: [], kategori: [], dokumen: [], disposisi: [], arsip: [] };
let view = "dash",
  editId = null,
  msg = sessionStorage.getItem("msg") || "",
  filt = {
    q: sessionStorage.getItem("q") || "",
    st: sessionStorage.getItem("st") || "",
    jn: "",
    kt: "",
  };
const SUB = sessionStorage.getItem("sub") || "",
  SUBJ = sessionStorage.getItem("jn") || "";
sessionStorage.removeItem("jn");
sessionStorage.removeItem("msg");
sessionStorage.removeItem("q");
sessionStorage.removeItem("st");
const Q = new URLSearchParams(location.search);
const ROUTE = {
  login: "login.html",
  dash: "dashboard.html",
  docs: "dokumen.html",
  upload: "upload.html",
  users: "user.html",
  useredit: "user.html",
  kat: "kategori.html",
  rekap: "rekap.html",
  agenda: "agenda.html",
  disp: "disposisi.html",
  arsip: "arsip.html",
  retensi: "retensi.html",
  dmasuk: "surat-masuk.html",
  dkeluar: "surat-keluar.html",
  konsep: "buat-surat.html",
  log: "log.html",
  sampah: "sampah.html",
  akun: "akun.html",
  laporan: "laporan.html",
  bantuan: "bantuan.html",
};
const go = (v, id = null) => {
  showLoading();
  sessionStorage.removeItem("sub");
  sessionStorage.setItem("msg", msg);
  location.href =
    ROUTE[v] + (id ? (v == "useredit" ? "?edit=" : "?id=") + id : "");
};
/* menu bertingkat: buka halaman dengan filter status / jenis surat dan tandai submenu aktif */
const nav = (v, st = "", jn = "") => {
  go(v);
  sessionStorage.setItem("st", st);
  sessionStorage.setItem("jn", jn);
  sessionStorage.setItem("sub", [v, st, jn].join("|"));
};
const kn = (id) =>
  (db.kategori.find((x) => x.id == id) || {}).nama || "(akun dihapus)";
const un = (id) =>
  (db.users.find((x) => x.id == id) || {}).nama || "(akun dihapus)";
