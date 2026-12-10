/* ===== Notifikasi, toast, dialog, pratinjau ===== */
const toastErr = (m) => toast(m, "err");
function toast(m, t) {
  let c = $("#toasts");
  if (!c) {
    c = document.createElement("div");
    c.id = "toasts";
    document.body.appendChild(c);
  }
  const e = document.createElement("div");
  e.className = "toast" + (t == "err" ? " err" : "");
  e.textContent = m;
  c.appendChild(e);
  setTimeout(() => e.classList.add("hide"), t == "err" ? 5000 : 2800);
  setTimeout(() => e.remove(), 5400);
}
function konfirm(m, ok = "Ya, lanjutkan") {
  return new Promise((res) => {
    const o = document.createElement("div");
    o.className = "ov";
    o.innerHTML = `<div class="dlg"><p>${esc(m)}</p><div class="row"><button class="gray" id="kb">Batal</button><button class="red" id="ky">${esc(ok)}</button></div></div>`;
    document.body.appendChild(o);
    const done = (v) => {
      o.remove();
      res(v);
    };
    o.querySelector("#kb").onclick = () => done(false);
    o.querySelector("#ky").onclick = () => done(true);
    o.onclick = (e) => {
      if (e.target == o) done(false);
    };
  });
}
/* Disposisi: hanya manajer; berlaku untuk surat masuk maupun keluar; dokumen draft belum boleh didisposisikan */
function bisaDisp(d) {
  return !!d && me.role == "manajer" && d.status != "draft" && d.jenis != "keluar";
}
function pratinjau(id) {
  const d = db.dokumen.find((x) => x.id == id),
    o = document.createElement("div");
  o.className = "ov";
  const ap =
    me.role == "manajer" && d && d.status == "diajukan"
      ? `<div class="pvf"><input id="pc" placeholder="Catatan keputusan (opsional)"><button class="green" onclick="decide(${id},'disetujui','pc')">Setujui</button><button class="red" onclick="decide(${id},'ditolak','pc')">Tolak</button></div>`
      : "";
  const bt =
    me.role == "manajer" && d && d.status == "disetujui"
      ? `<div class="pvf"><small style="flex:1;align-self:center">Dokumen ini sudah disetujui.</small><button class="red" onclick="batal(${id})">Batal setuju</button></div>`
      : "";
  const ds = bisaDisp(d)
    ? `<div class="pvf"><small style="flex:1;align-self:center">Teruskan surat ini ke admin/karyawan (disposisi).</small><button onclick="this.closest('.ov').remove();go('disp',${id})">Disposisi</button></div>`
    : "";
  o.innerHTML = `<div class="pv"><div class="pvh"><b>${esc(d ? d.nomor + " - " + d.judul : "Dokumen")}</b><span><button class="gray" onclick="window.open('api.php?a=view&id=${id}','_blank')">Buka di tab baru</button> <button id="pvx">Tutup</button></span></div><iframe src="api.php?a=view&id=${id}"></iframe>${ap}${bt}${ds}<div class="pvf" id="pvl" style="flex-wrap:wrap;max-height:28vh;overflow:auto"></div></div>`;
  document.body.appendChild(o);
  lampiranPanel(o, id);
  if (d && d.rev)
    api("revisi&id=" + id).then((j) => {
      if (!j.ok || !j.revisi.length) return;
      const sl = document.createElement("select");
      sl.style.width = "auto";
      sl.innerHTML = '<option value="">Versi terbaru</option>' + j.revisi.map((r) => `<option value="${r.id}">Versi lama ke-${r.no} (diganti ${fmtWkt(r.tgl)}${r.oleh ? " oleh " + esc(r.oleh) : ""})</option>`).join("");
      sl.onchange = () => {
        o.querySelector("iframe").src = "api.php?a=view&id=" + id + (sl.value ? "&rev=" + sl.value : "");
      };
      o.querySelector(".pvh span").prepend(sl);
    });
  o.querySelector("#pvx").onclick = () => o.remove();
  o.onclick = (e) => {
    if (e.target == o) o.remove();
  };
}

/* ===== Lonceng notifikasi ===== */
let NI = [];
function notifItems() {
  const r = me.role,
    o = [];
  if (r == "manajer")
    db.dokumen
      .filter((d) => d.status == "diajukan")
      .sort((a, b) => b.id - a.id)
      .forEach((d) =>
        o.push({
          i: "⏳",
          t: "Menunggu persetujuan: " + d.nomor,
          s: d.judul + " · diajukan oleh " + un(d.dibuat),
          go: "docs",
          st: "diajukan",
        }),
      );
  if (r == "admin" || r == "karyawan")
    db.dokumen
      .filter((d) => d.dibaca === false && d.dibuat == me.id)
      .sort((a, b) => b.id - a.id)
      .forEach((d) =>
        o.push({
          i:
            d.status == "disetujui" ? "✅" : d.status == "ditolak" ? "❌" : "↩",
          t:
            (d.status == "disetujui"
              ? "Dokumen disetujui: "
              : d.status == "ditolak"
                ? "Dokumen ditolak: "
                : "Persetujuan dibatalkan: ") + d.nomor,
          s: d.judul + (d.catatan ? " · " + d.catatan : ""),
          go: "docs",
          q: d.nomor,
        }),
      );
  if (r != "superadmin")
    db.disposisi
      .filter((p) => p.ke_id == me.id && p.status == "baru")
      .forEach((p) =>
        o.push({
          i: p.sifat == "biasa" ? "📨" : "🚨",
          t: "Disposisi baru: " + p.nomor,
          s:
            "Dari " + (p.dari || "-") +
            (p.sifat != "biasa" ? " · " + (SIFAT_LBL[p.sifat] || "") : "") +
            (p.batas ? " · batas " + fmtTgl(p.batas) : "") +
            (p.catatan ? " · " + p.catatan : ""),
          go: "disp",
        }),
      );
  if (r == "manajer") {
    const seen = dispSeen();
    db.disposisi
      .filter((p) => p.status == "selesai" && p.dari_id == me.id && (p.selesai_pada || 0) > seen)
      .forEach((p) =>
        o.push({
          i: "✅",
          t: "Disposisi selesai: " + p.nomor,
          s: (p.ke || "-") + (p.tanggapan ? " · " + p.tanggapan : ""),
          go: "disp",
        }),
      );
  }
  const hr = tglIni();
  db.disposisi
    .filter((p) => ["baru", "dibaca", "diproses"].includes(p.status) && p.batas && p.batas < hr && (r == "manajer" ? p.dari_id == me.id : r != "superadmin" && p.ke_id == me.id))
    .forEach((p) =>
      o.push({
        i: "⏰",
        t: "Disposisi terlambat: " + p.nomor,
        s: (r == "manajer" ? "Penerima: " + (p.ke || "-") : "Dari " + (p.dari || "-")) + " · batas " + fmtTgl(p.batas),
        go: "disp",
      }),
    );
  return o;
}
function bell() {
  NI = notifItems();
  const n = NI.length;
  return `<div class="bell"><button type="button" class="bell-btn" onclick="toggleBell(event)" aria-label="Notifikasi${n ? " (" + n + " baru)" : ""}" aria-haspopup="true" aria-expanded="false"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 01-3.4 0"/></svg>${n ? `<b class="bdg">${n > 99 ? "99+" : n}</b>` : ""}</button>
  <div class="bell-pop" id="bellpop" hidden><div class="bell-h">Notifikasi${n ? ` <span>${n} baru</span>` : ""}</div>${
    NI.slice(0, 8)
      .map(
        (x, i) =>
          `<button type="button" class="ni" onclick="bellGo(${i})"><span class="ni-i">${x.i}</span><span><b>${esc(x.t)}</b><small>${esc(x.s)}</small></span></button>`,
      )
      .join("") || '<p class="bell-e">Tidak ada notifikasi baru.</p>'
  }${n > 8 ? `<p class="bell-e">+${n - 8} notifikasi lainnya</p>` : ""}</div></div>`;
}
function tutupBell() {
  const p = $("#bellpop");
  if (p && !p.hidden) {
    p.hidden = true;
    const b = $(".bell-btn");
    if (b) b.setAttribute("aria-expanded", "false");
    return b;
  }
}
function toggleBell(e) {
  e.stopPropagation();
  const p = $("#bellpop"),
    show = p.hidden;
  p.hidden = !show;
  e.currentTarget.setAttribute("aria-expanded", show);
}
document.addEventListener("click", (e) => {
  if (!e.target.closest(".bell")) tutupBell();
});
document.addEventListener("keydown", (e) => {
  if (e.key == "Escape") {
    const b = tutupBell();
    if (b) b.focus();
  }
});
function bellGo(i) {
  const x = NI[i];
  if (!x) return;
  if (x.q) sessionStorage.setItem("q", x.q);
  if (x.st) sessionStorage.setItem("st", x.st);
  go(x.go);
}

/* ===== Dashboard: filter periode + grafik surat masuk vs keluar per bulan ===== */
let DF = { thn: "", bln: "" },
  PG = { page: 1, per: 10, sort: "id", dir: "desc" },
  RP = { page: 1, per: 10 },
  LP = { page: 1, per: 25 },
  LG = [],
  CH = { m: "7" };
const PGS = { docs: PG, rekap: RP, log: LP, retensi: { page: 1, per: 10 } };
const BLN = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];
function dashFiltered() {
  return db.dokumen.filter(
    (d) =>
      (!DF.thn || (d.tgl_surat || "").slice(0, 4) == DF.thn) &&
      (!DF.bln || (d.tgl_surat || "").slice(5, 7) == DF.bln),
  );
}
function dashFilter() {
  const ys = [
    ...new Set([
      new Date().getFullYear(),
      ...db.dokumen
        .map((d) => +(d.tgl_surat || "").slice(0, 4))
        .filter(Boolean),
    ]),
  ].sort((a, b) => b - a);
  return `<form class="fbar" onsubmit="event.preventDefault();DF={thn:this.thn.value,bln:this.bln.value};render()"><span class="fb-l">${ico("cal", 17)}Periode</span>
  <select name="thn" onchange="this.form.requestSubmit()"><option value="">Semua tahun</option>${ys.map((y) => `<option ${DF.thn == y ? "selected" : ""}>${y}</option>`).join("")}</select>
  <select name="bln" onchange="this.form.requestSubmit()"><option value="">Semua bulan</option>${BLN.map((b, i) => {
    const v = String(i + 1).padStart(2, "0");
    return `<option value="${v}" ${DF.bln == v ? "selected" : ""}>${b}</option>`;
  }).join("")}</select>
  ${DF.thn || DF.bln ? `<button type="button" class="gray sm" onclick="DF={thn:'',bln:''};render()">Reset</button>` : ""}</form>`;
}
const HR = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"],
  isoD = (d) =>
    new Date(d.getTime() - d.getTimezoneOffset() * 6e4)
      .toISOString()
      .slice(0, 10);
function gbar(lab, A, B, ttl) {
  const n = lab.length,
    W = Math.max(380, Math.round(innerWidth <= 960 ? innerWidth - 28 - 44 : (innerWidth - 272 - 68 - 18) * 0.6 - 44)),
    H = 250,
    L = 34,
    T = 22,
    Bm = 48,
    pw = W - L - 10,
    ph = H - T - Bm,
    mx = Math.max(4, Math.ceil(Math.max(...A, ...B) / 4) * 4),
    st = pw / n,
    bw = Math.min(28, st / 2 - 4),
    y = (v) => T + ph - (v / mx) * ph;
  let o = `<svg viewBox="0 0 ${W} ${H}" class="gb" role="img" aria-label="${esc(ttl)}">`;
  for (let i = 0; i <= 4; i++) {
    const v = (mx / 4) * i;
    o += `<line x1="${L}" x2="${W - 10}" y1="${y(v)}" y2="${y(v)}" stroke="#e3eaf9"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" font-size="12" fill="#5B6B85">${v}</text>`;
  }
  lab.forEach((t, i) => {
    const x0 = L + st * i + st / 2;
    [
      [A[i], -bw - 1, "#2f6bff", "#1a3fd1", "Surat masuk"],
      [B[i], 1, "#22d3ee", "#0e7490", "Surat keluar"],
    ].forEach(([v, dx, c, tc, nm]) => {
      o +=
        `<rect x="${x0 + dx}" y="${y(v)}" width="${bw}" height="${(v / mx) * ph}" rx="3" fill="${c}"><title>${nm}: ${v}</title></rect>` +
        (v
          ? `<text x="${x0 + dx + bw / 2}" y="${y(v) - 5}" text-anchor="middle" font-size="12" font-weight="700" fill="${tc}">${v}</text>`
          : "");
    });
    String(t)
      .split("|")
      .forEach((l, k) => {
        o += `<text x="${x0}" y="${T + ph + 18 + k * 15}" text-anchor="middle" font-size="12" fill="#10213F">${esc(l)}</text>`;
      });
  });
  return o + "</svg>";
}
function chartSurat() {
  const y = DF.thn || String(new Date().getFullYear()),
    D = db.dokumen;
  let lab, A, B, sub;
  if (CH.m == "7") {
    const hari = [...Array(7)].map((_, i) => {
      const d = new Date();
      d.setHours(12, 0, 0, 0);
      d.setDate(d.getDate() - 6 + i);
      return d;
    });
    lab = hari.map(
      (d) =>
        HR[d.getDay()] + "|" + isoD(d).slice(8) + "/" + isoD(d).slice(5, 7),
    );
    A = hari.map(
      (d) =>
        D.filter((x) => x.jenis != "keluar" && x.tgl_surat == isoD(d)).length,
    );
    B = hari.map(
      (d) =>
        D.filter((x) => x.jenis == "keluar" && x.tgl_surat == isoD(d)).length,
    );
    sub = "7 hari terakhir (termasuk hari ini), berdasarkan tanggal surat.";
  } else {
    const Y = D.filter((d) => (d.tgl_surat || "").slice(0, 4) == y),
      mm = (i) => String(i + 1).padStart(2, "0");
    lab = BLN;
    A = BLN.map(
      (_, i) =>
        Y.filter((d) => d.jenis != "keluar" && d.tgl_surat.slice(5, 7) == mm(i))
          .length,
    );
    B = BLN.map(
      (_, i) =>
        Y.filter((d) => d.jenis == "keluar" && d.tgl_surat.slice(5, 7) == mm(i))
          .length,
    );
    sub =
      "Tahun " +
      y +
      ", berdasarkan tanggal surat. Ganti tahun lewat filter di atas.";
  }
  const sum = (a) => a.reduce((p, q) => p + q, 0);
  return `<div class="card"><div class="ch-h"><h3>Surat Masuk dan Surat Keluar</h3><div class="tabs"><button class="${CH.m == "7" ? "on" : ""}" onclick="CH.m='7';render()">7 Hari Terakhir</button><button class="${CH.m == "y" ? "on" : ""}" onclick="CH.m='y';render()">Per Bulan (${y})</button></div></div>
  ${gbar(lab, A, B, "Grafik batang surat masuk dan surat keluar")}<div class="leg"><span><i style="background:#2f6bff"></i>Surat masuk (${sum(A)})</span><span><i style="background:#22d3ee"></i>Surat keluar (${sum(B)})</span></div><small>${sub}</small></div>`;
}
function hbar(cm) {
  const mx = Math.max(1, ...cm.map((x) => x.v)),
    pal = ["#0048A0", "#17B4F5", "#1A9B6C", "#F2A516", "#5B6EE1"];
  return `<div class="hb">${
    [...cm]
      .sort((a, b) => b.v - a.v || a.n.localeCompare(b.n))
      .map(
        (x, i) =>
          `<div class="hb-r"><span class="hb-l">${esc(x.n)}</span><span class="hb-t"><i style="width:${(x.v / mx) * 100}%;background:linear-gradient(90deg,#2f6bff,#22d3ee)"></i></span><b>${x.v}</b></div>`,
      )
      .join("") || "<small>Belum ada kategori.</small>"
  }</div>`;
}
