/* Pembuat QR Code mandiri (mode byte, koreksi kesalahan level M, versi 1-10).
   Dipakai untuk QR verifikasi tanda tangan dan QR 2FA. Tanpa pustaka luar.
   Pemakaian: const m = QRBuat("https://..."); -> array 2D boolean (true = modul gelap) */
(function (g) {
  /* kapasitas data (byte) dan blok koreksi level M untuk versi 1..10: [ecPerBlok, [jumlahBlok, dataPerBlok], ...] */
  const VER = [
    null,
    [10, [1, 16]],
    [16, [1, 28]],
    [26, [1, 44]],
    [18, [2, 32]],
    [24, [2, 43]],
    [16, [4, 27]],
    [18, [4, 31]],
    [22, [2, 38], [2, 39]],
    [22, [3, 36], [2, 37]],
    [26, [4, 43], [1, 44]],
  ];
  const ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
  const EXP = new Array(512), LOG = new Array(256);
  (function () {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 256) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  })();
  const gmul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
  function rsGen(n) {
    let p = [1];
    for (let i = 0; i < n; i++) {
      const q = new Array(p.length + 1).fill(0);
      for (let j = 0; j < p.length; j++) {
        q[j] ^= p[j];
        q[j + 1] ^= gmul(p[j], EXP[i]);
      }
      p = q;
    }
    return p;
  }
  function rsEnc(data, n) {
    const gen = rsGen(n), res = new Array(n).fill(0);
    for (const d of data) {
      const f = d ^ res[0];
      res.shift();
      res.push(0);
      if (f) for (let i = 0; i < n; i++) res[i] ^= gmul(gen[i + 1], f);
    }
    return res;
  }
  function utf8(s) {
    return Array.from(new TextEncoder().encode(s));
  }
  function kapasitas(v) {
    const [ec, ...bl] = VER[v];
    return bl.reduce((a, b) => a + b[0] * b[1], 0);
  }
  function pilihVersi(n) {
    for (let v = 1; v <= 10; v++) {
      const bitLen = v < 10 ? 8 : 16;
      if (4 + bitLen + n * 8 <= kapasitas(v) * 8) return v;
    }
    throw new Error("Data QR terlalu panjang");
  }
  function bitsData(bytes, v) {
    const bits = [];
    const put = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };
    put(4, 4);
    put(bytes.length, v < 10 ? 8 : 16);
    bytes.forEach((b) => put(b, 8));
    const cap = kapasitas(v) * 8;
    put(0, Math.min(4, cap - bits.length));
    while (bits.length % 8) bits.push(0);
    const out = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      out.push(b);
    }
    for (let p = 0; out.length < kapasitas(v); p++) out.push(p % 2 ? 0x11 : 0xec);
    return out;
  }
  function susunBlok(data, v) {
    const [ecn, ...bl] = VER[v];
    const blocks = [];
    let pos = 0;
    bl.forEach(([jml, dl]) => {
      for (let i = 0; i < jml; i++) {
        const d = data.slice(pos, pos + dl);
        pos += dl;
        blocks.push({ d, e: rsEnc(d, ecn) });
      }
    });
    const out = [];
    const maxD = Math.max(...blocks.map((b) => b.d.length));
    for (let i = 0; i < maxD; i++) blocks.forEach((b) => i < b.d.length && out.push(b.d[i]));
    for (let i = 0; i < ecn; i++) blocks.forEach((b) => out.push(b.e[i]));
    return out;
  }
  function kosong(n) {
    return { m: Array.from({ length: n }, () => new Array(n).fill(false)), f: Array.from({ length: n }, () => new Array(n).fill(false)) };
  }
  function setF(o, r, c, val) {
    o.m[r][c] = val;
    o.f[r][c] = true;
  }
  function pola(o, v) {
    const n = o.m.length;
    const finder = (r0, c0) => {
      for (let r = -1; r <= 7; r++)
        for (let c = -1; c <= 7; c++) {
          const rr = r0 + r, cc = c0 + c;
          if (rr < 0 || cc < 0 || rr >= n || cc >= n) continue;
          const dalam = r >= 0 && r <= 6 && c >= 0 && c <= 6;
          const gelap = dalam && (r == 0 || r == 6 || c == 0 || c == 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
          setF(o, rr, cc, gelap);
        }
    };
    finder(0, 0);
    finder(0, n - 7);
    finder(n - 7, 0);
    for (let i = 8; i < n - 8; i++) {
      setF(o, 6, i, i % 2 == 0);
      setF(o, i, 6, i % 2 == 0);
    }
    const al = ALIGN[v];
    al.forEach((r) =>
      al.forEach((c) => {
        if ((r == 6 && c == 6) || (r == 6 && c == al[al.length - 1]) || (c == 6 && r == al[al.length - 1])) return;
        for (let dr = -2; dr <= 2; dr++)
          for (let dc = -2; dc <= 2; dc++) setF(o, r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) != 1);
      }),
    );
    setF(o, n - 8, 8, true); /* modul gelap tetap */
    for (let i = 0; i < 9; i++) {
      if (!o.f[8][i]) setF(o, 8, i, false);
      if (!o.f[i][8]) setF(o, i, 8, false);
    }
    for (let i = 0; i < 8; i++) {
      if (!o.f[8][n - 1 - i]) setF(o, 8, n - 1 - i, false);
      if (!o.f[n - 1 - i][8]) setF(o, n - 1 - i, 8, false);
    }
    if (v >= 7) {
      let rem = v;
      for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >> 11) * 0x1f25);
      const bits = (v << 12) | rem;
      for (let i = 0; i < 18; i++) {
        const b = ((bits >> i) & 1) == 1, a = Math.floor(i / 3), c = (i % 3) + n - 11;
        setF(o, a, c, b);
        setF(o, c, a, b);
      }
    }
  }
  function isiData(o, bytes) {
    const n = o.m.length;
    const bits = [];
    bytes.forEach((b) => {
      for (let i = 7; i >= 0; i--) bits.push((b >> i) & 1);
    });
    let k = 0, naik = true;
    for (let c = n - 1; c >= 1; c -= 2) {
      if (c == 6) c--;
      for (let i = 0; i < n; i++) {
        const r = naik ? n - 1 - i : i;
        for (let d = 0; d < 2; d++) {
          const cc = c - d;
          if (!o.f[r][cc]) {
            o.m[r][cc] = k < bits.length ? bits[k] == 1 : false;
            k++;
          }
        }
      }
      naik = !naik;
    }
  }
  const MASK = [
    (r, c) => (r + c) % 2 == 0,
    (r, c) => r % 2 == 0,
    (r, c) => c % 3 == 0,
    (r, c) => (r + c) % 3 == 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 == 0,
    (r, c) => ((r * c) % 2) + ((r * c) % 3) == 0,
    (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 == 0,
    (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 == 0,
  ];
  function formatBits(mask) {
    const data = (0 << 3) | mask; /* level M = 00 */
    let rem = data;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >> 9) * 0x537);
    return ((data << 10) | rem) ^ 0x5412;
  }
  function pasangFormat(o, mask) {
    const n = o.m.length, bits = formatBits(mask);
    const b = (i) => ((bits >> i) & 1) == 1;
    for (let i = 0; i <= 5; i++) o.m[i][8] = b(i);
    o.m[7][8] = b(6);
    o.m[8][8] = b(7);
    o.m[8][7] = b(8);
    for (let i = 9; i < 15; i++) o.m[8][14 - i] = b(i);
    for (let i = 0; i < 8; i++) o.m[8][n - 1 - i] = b(i);
    for (let i = 8; i < 15; i++) o.m[n - 15 + i][8] = b(i);
    o.m[n - 8][8] = true;
  }
  function penalti(m) {
    const n = m.length;
    let p = 0;
    for (let r = 0; r < n; r++)
      for (const arah of [0, 1]) {
        let run = 1;
        for (let i = 1; i < n; i++) {
          const a = arah ? m[i][r] : m[r][i], b = arah ? m[i - 1][r] : m[r][i - 1];
          if (a == b) run++;
          else {
            if (run >= 5) p += run - 2;
            run = 1;
          }
        }
        if (run >= 5) p += run - 2;
      }
    for (let r = 0; r < n - 1; r++)
      for (let c = 0; c < n - 1; c++) if (m[r][c] == m[r][c + 1] && m[r][c] == m[r + 1][c] && m[r][c] == m[r + 1][c + 1]) p += 3;
    let gelap = 0;
    m.forEach((r) => r.forEach((x) => x && gelap++));
    p += Math.floor(Math.abs((gelap * 100) / (n * n) - 50) / 5) * 10;
    return p;
  }
  g.QRBuat = function (teks) {
    const bytes = utf8(teks), v = pilihVersi(bytes.length), n = 17 + 4 * v;
    const kode = susunBlok(bitsData(bytes, v), v);
    let terbaik = null, skor = 1e9;
    for (let mk = 0; mk < 8; mk++) {
      const o = kosong(n);
      pola(o, v);
      isiData(o, kode);
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (!o.f[r][c] && MASK[mk](r, c)) o.m[r][c] = !o.m[r][c];
      pasangFormat(o, mk);
      const s = penalti(o.m);
      if (s < skor) {
        skor = s;
        terbaik = o.m;
      }
    }
    return terbaik;
  };
  /* SVG siap tempel (untuk layar) */
  g.QRSvg = function (teks, ukuran) {
    const m = g.QRBuat(teks), n = m.length, t = 4;
    let d = "";
    m.forEach((row, r) => row.forEach((x, c) => x && (d += `M${c + t} ${r + t}h1v1h-1z`)));
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + 2 * t} ${n + 2 * t}" width="${ukuran || 180}" height="${ukuran || 180}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
  };
})(typeof window !== "undefined" ? window : globalThis);
