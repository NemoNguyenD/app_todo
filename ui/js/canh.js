// Dựng cảnh video từ lịch sử thao tác. Chạy từng khung: moi buoc(dt) rồi ve(ctx). Cùng dữ liệu = cùng video.
import { veLinhVat, veChan, O_RONG, MEP_THE } from "./linh-vat.js";
import { giamBot } from "./lich-su.js";

const COT = ["todo", "prog", "rev", "done"];
const NEN = {
  toi: { nen: "#17181c", cot: "#1f2127", the: "#2a2d35", vien: "#3a3f49", chu: "#f1f2f5", mo: "#a3a9b6", ketNen: "#5a4312", ketChu: "#ffdc8a",
    mau: { todo: "#8b92a1", prog: "#f0a92e", rev: "#5aa9f5", done: "#4cc38f" } },
  sang: { nen: "#f4f5f8", cot: "#e7e9ef", the: "#ffffff", vien: "#d5d9e2", chu: "#1b1e26", mo: "#5f6675", ketNen: "#ffe9b3", ketChu: "#6a4a00",
    mau: { todo: "#7b8291", prog: "#c27a00", rev: "#2673c8", done: "#1f8a5b" } },
};
const PHAO = ["#f0a92e", "#5aa9f5", "#e88bb0", "#4cc38f", "#8f7be8"];
const F = (dam, co) => `${dam} ${co}px "Inter Reel", "Segoe UI", system-ui, sans-serif`;
const kep = (x, a, b) => Math.min(b, Math.max(a, x));
const muot = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const nay = (u) => 1 + 2.2 * Math.pow(u - 1, 3) + 1.2 * Math.pow(u - 1, 2);
function ngauNhien(hat) { // mulberry32: cố định theo hạt giống để video luôn giống nhau
  return () => { hat |= 0; hat = (hat + 0x6d2b79f5) | 0; let t = Math.imul(hat ^ (hat >>> 15), 1 | hat);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const VAO = 1.3, KET = 2.8;              // giây mở đầu, giây tổng kết
const NANG = { chuyen: 1, tao: 0.6, buoc: 0.45, ket: 0.6, roi: 0.6, sua: 0 };
const NHIP_NHO = 0.25;                   // giây giữa 2 thẻ bay: mỗi thẻ bay 0,75 giây → tối đa 3 thẻ cùng lúc
const DONE_TOI_DA = 24;                  // cột Done chỉ cần giữ phần nhìn thấy

// kichBan: { dauKy, suKien } từ lich-su.js. chu: chữ trong video + tên cột. doan: danh sách bộ đồ ở màn tổng kết
export class Canh {
  constructor({ kichBan, tuNgay, denNgay, tieuDe, doan, chu, rong, cao, giay, nen = "toi" }) {
    Object.assign(this, { rong, cao, giay, tuNgay, denNgay, tieuDe, doan: doan.length ? doan : [""], chu, m: NEN[nen], t: 0, soXong: 0, nayXong: -9, phao: [], gop: null, kho: new Map(), khoAnh: new Map() });
    this.doc = cao > rong;
    this.rnd = ngauNhien(26);
    this.boCuc();
    this.the = new Map();
    this.cot = { todo: [], prog: [], rev: [], done: [] };
    for (const c of COT) for (const v of kichBan.dauKy[c]) { this.nhet(v, c); this.cot[c].push(v.id); }
    this.xepCho(1e9);
    // Chia thời gian cho từng thao tác theo độ quan trọng; quá nhiều thì gộp bớt
    const than = giay - VAO - KET - 1.7, nang = (e) => (e.ngam ? 0 : NANG[e.loai]), ds = giamBot(kichBan.suKien, nang, than / NHIP_NHO);
    this.daGop = ds.some((e) => e.ngam);
    this.nhip = Math.min(than / Math.max(ds.reduce((s, e) => s + nang(e), 0), 1), 2.4);
    this.dai = kep(this.nhip * 2.4, 0.75, 1.7);
    let t = VAO;
    this.lich = ds.map((e) => { const x = { ...e, t }; t += nang(e) * this.nhip; return x; });
    this.hetViec = Math.max(t, VAO + 0.1);
    this.ke = 0;
    this.ngay = this.lich[0]?.ngay ?? tuNgay;
    this.demNhom = new Map(); this.demNgay = new Map(); this.xong = new Map();
  }
  nhet(v, cot) { // đưa 1 việc vào cảnh (chưa xếp vào cột)
    const x = { ...v, cot, x: 0, y: 0, hien: 1, tienDo: cot === "rev" || cot === "done" ? 1 : v.tong ? v.buoc / v.tong : 0.35, pha: this.rnd() * 3, bay: null, mung: -9, ngayXong: null };
    this.the.set(v.id, x);
    return x;
  }

  boCuc() {
    const { rong: W, cao: H, doc } = this, le = doc ? 48 : 60, khe = 22;
    this.le = le;
    this.o = {};
    if (doc) {
      const w = (W - le * 2 - khe) / 2, h = 716, y = 270;
      COT.forEach((c, i) => (this.o[c] = { x: le + (i % 2) * (w + khe), y: y + (i > 1 ? h + khe : 0), w, h }));
    } else {
      const w = (W - le * 2 - khe * 3) / 4, y = 176, h = H - y - 104;
      COT.forEach((c, i) => (this.o[c] = { x: le + i * (w + khe), y, w, h }));
    }
    this.wThe = this.o.todo.w - 36;
    this.phong = 3;
  }

  /* ---------- Thẻ: đo + vẽ sẵn vào ảnh nhỏ cho nhanh ---------- */
  chiaDong(chu, rongToiDa, toiDa = 2) {
    if (chu === null) return [null];
    const khoa = `d|${chu}|${rongToiDa}`;
    if (this.kho.has(khoa)) return this.kho.get(khoa);
    const c = (this.do ??= new OffscreenCanvas(8, 8).getContext("2d"));
    c.font = F(600, 27);
    const dong = [""];
    for (const tu of chu.split(/\s+/)) {
      const thu = dong.at(-1) ? `${dong.at(-1)} ${tu}` : tu;
      if (c.measureText(thu).width <= rongToiDa || !dong.at(-1)) dong[dong.length - 1] = thu; else dong.push(tu);
    }
    let kq = dong.slice(0, toiDa);
    if (dong.length > toiDa) kq[toiDa - 1] += "…";
    kq = kq.map((d) => { while (c.measureText(d).width > rongToiDa && d.length > 2) d = d.replace(/.…?$/u, "…"); return d; });
    this.kho.set(khoa, kq);
    return kq;
  }
  coLinhVat(v) { return v.cot === "prog" || v.cot === "rev"; }
  caoThe(v) {
    const n = this.chiaDong(v.ten, this.wThe - 78).length;
    if (!this.coLinhVat(v)) return 88 + n * 34 - 4;
    return 154 + n * 34 + (v.ket ? 32 : 0);
  }
  anhThe(v) {
    const xong = v.cot === "done", h = this.caoThe(v), w = this.wThe;
    const khoa = `${v.id}|${v.cot}|${v.ket}|${v.lyDo}|${v.buoc}/${v.tong}`;
    let a = this.khoAnh.get(khoa);
    if (a) { this.khoAnh.delete(khoa); this.khoAnh.set(khoa, a); return a; }
    const V = 26; // chừa lề cho bóng đổ
    a = { h, V, anh: new OffscreenCanvas(w + V * 2, h + V * 2) };
    if (this.khoAnh.size > 90) this.khoAnh.delete(this.khoAnh.keys().next().value); // bỏ ảnh cũ nhất, video cả năm không ngốn bộ nhớ
    const c = a.anh.getContext("2d"), m = this.m, mau = m.mau[v.cot];
    c.translate(V, V);
    c.shadowColor = "rgba(0,0,0,.28)"; c.shadowBlur = 10; c.shadowOffsetY = 4;
    c.fillStyle = m.the; c.beginPath(); c.roundRect(0, 0, w, h, 17); c.fill();
    c.shadowColor = "transparent";
    veTrangThai(c, v.cot, 33, 38, 12, mau, m.the);
    c.fillStyle = xong ? m.mo : m.chu; c.font = F(600, 27); c.textBaseline = "alphabetic";
    const dong = this.chiaDong(v.ten, w - 78);
    dong.forEach((d, i) => {
      if (d !== null) return c.fillText(d, 58, 47 + i * 34);
      let s = 0; for (const k of v.id) s = (s * 31 + k.charCodeAt(0)) % 97; // tên bị che: vạch mờ, dài ngắn khác nhau
      c.globalAlpha = xong ? 0.3 : 0.5; c.fillStyle = m.mo; c.beginPath(); c.roundRect(58, 29, (w - 84) * (0.5 + s / 210), 19, 9); c.fill(); c.globalAlpha = 1;
    });
    let y = 47 + (dong.length - 1) * 34;
    c.font = F(500, 22); c.fillStyle = m.mo;
    if (this.coLinhVat(v)) {
      y += 33;
      c.fillText(v.tong ? this.chu.buoc(v.buoc, v.tong) : v.cot === "rev" ? this.chu.rev : this.chu.lam, 58, y);
      a.yThanh = y + 16;
      y += 24;
      if (v.ket) {
        let chu = v.lyDo ? `Pending: ${v.lyDo}` : "Pending"; const het = w - 58 - 128 - 20;
        c.font = F(500, 20);
        while (c.measureText(chu).width > het) chu = chu.replace(/.…?$/u, "…");
        c.fillStyle = m.ketNen; c.beginPath(); c.roundRect(58, y + 12, c.measureText(chu).width + 20, 34, 9); c.fill();
        c.fillStyle = m.ketChu; c.fillText(chu, 68, y + 36); c.font = F(500, 22);
        y += 46;
      }
    }
    y += 36;
    [5, 10, 15].forEach((cao, i) => { c.globalAlpha = i < v.uuTien ? 1 : 0.32; c.fillStyle = m.mo; c.fillRect(58 + i * 8, y - cao, 5, cao); });
    c.globalAlpha = 1;
    if (v.nhom) {
      c.fillStyle = v.nhom.mau; c.beginPath(); c.arc(101, y - 8, 6.5, 0, 7); c.fill();
      let n = v.nhom.ten; const het = w - 115 - (this.coLinhVat(v) ? 132 : 16);
      while (n.length > 2 && c.measureText(n).width > het) n = n.replace(/.…?$/u, "…");
      c.fillStyle = m.mo; c.fillText(n, 115, y);
    }
    this.khoAnh.set(khoa, a);
    return a;
  }

  /* ---------- Chuyển động ---------- */
  choCua(cot, viTri) { // toạ độ đích của thẻ thứ viTri trong cột
    const o = this.o[cot];
    let y = o.y + 70;
    for (let i = 0; i < viTri; i++) y += this.caoThe(this.the.get(this.cot[cot][i])) + 13;
    return { x: o.x + 18, y };
  }
  xepCho(dt) {
    const k = 1 - Math.exp(-dt * 11);
    for (const c of COT) {
      let y = this.o[c].y + 70; const day = this.o[c].y + this.o[c].h + 260;
      for (const id of this.cot[c]) {
        const v = this.the.get(id), x = this.o[c].x + 18;
        v.dx = x; v.dy = y;
        if (y > day) { if (!v.bay) { v.x = x; v.y = y; } continue; } // khuất dưới đáy cột: khỏi tính
        if (!v.bay) { v.x += (x - v.x) * k; v.y += (y - v.y) * k; }
        y += this.caoThe(v) + 13;
      }
    }
  }
  chay(e) {
    this.ngay = e.ngay;
    let v = this.the.get(e.id);
    if (e.loai === "tao") {
      if (v) this.bo(v);
      v = this.nhet(e.v, e.gt); v.hien = e.ngam ? 1 : 0;
      this.cot[e.gt].unshift(v.id);
      const p = this.choCua(e.gt, 0); v.x = p.x; v.y = p.y;
      return;
    }
    if (e.loai === "roi" || e.loai === "chuyen") this.truXong(e.id);
    if (!v) { if (e.loai !== "chuyen") return; v = this.nhet(e.v, "done"); const p = this.choCua("done", 0); v.x = p.x; v.y = p.y; } // thẻ Done cũ đã khuất, giờ được mở lại
    Object.assign(v, { buoc: e.v.buoc, tong: e.v.tong, ket: e.v.ket, lyDo: e.v.lyDo });
    if (e.loai === "roi") { v.bay = null; this.cot[v.cot] = this.cot[v.cot].filter((id) => id !== v.id); e.ngam ? this.the.delete(v.id) : (v.roi = this.t); return; }
    if (e.loai !== "chuyen") return;
    this.cot[v.cot] = this.cot[v.cot].filter((id) => id !== v.id);
    this.cot[e.gt].unshift(v.id);
    v.cot = e.gt; v.ngayXong = e.gt === "done" ? e.ngay : null;
    if (e.ngam) { v.bay = null; const p = this.choCua(e.gt, 0); v.x = p.x; v.y = p.y; if (e.gt === "done") { this.congXong(v); this.gop = this.gop && this.t - this.gop.t < 0.4 ? { n: this.gop.n + 1, t: this.gop.t } : { n: 1, t: this.t }; } }
    else { const o = Object.values(this.o).find((k) => v.x >= k.x && v.x < k.x + k.w && v.y >= k.y); v.bay = { t: this.t, x: v.x, y: o ? Math.min(v.y, o.y + o.h - 110) : v.y }; } // thẻ khuất dưới đáy cột thì bay lên từ đáy cột
    for (const id of this.cot.done.slice(DONE_TOI_DA)) { const c = this.the.get(id); if (c.bay) continue; this.the.delete(id); this.cot.done.splice(this.cot.done.indexOf(id), 1); }
  }
  bo(v) { this.cot[v.cot] = this.cot[v.cot].filter((id) => id !== v.id); this.the.delete(v.id); }
  cong(m, k, n) { m.set(k, (m.get(k) || 0) + n); if (!m.get(k)) m.delete(k); }
  // Số việc xong đếm theo từng việc: tick, bỏ tick, tick lại vẫn chỉ là 1
  congXong(v) { if (this.xong.has(v.id)) return; const x = { ngay: v.ngayXong, nhom: v.nhom?.ten }; this.xong.set(v.id, x); this.soXong++; this.nayXong = this.t; if (x.nhom) this.cong(this.demNhom, x.nhom, 1); this.cong(this.demNgay, x.ngay, 1); }
  truXong(id) { const x = this.xong.get(id); if (!x) return; this.xong.delete(id); this.soXong--; if (x.nhom) this.cong(this.demNhom, x.nhom, -1); this.cong(this.demNgay, x.ngay, -1); }
  banPhao(x, y, n, rong) {
    for (let i = 0; i < n; i++) {
      const g = -Math.PI / 2 + (this.rnd() - 0.5) * 2.4, v = 260 + this.rnd() * 420;
      this.phao.push({ x: x + (this.rnd() - 0.5) * rong, y, vx: Math.cos(g) * v, vy: Math.sin(g) * v, q: this.rnd() * 6, vq: (this.rnd() - 0.5) * 14, c: PHAO[i % 5], s: 9 + this.rnd() * 7, t: this.t, d: 1.1 + this.rnd() * 0.7 });
    }
  }
  buoc(dt) {
    this.t += dt;
    while (this.ke < this.lich.length && this.lich[this.ke].t <= this.t) this.chay(this.lich[this.ke++]);
    this.xepCho(dt);
    for (const v of this.the.values()) {
      v.hien = Math.min(1, v.hien + dt * 3.2);
      const dich = v.cot === "rev" || v.cot === "done" ? 1 : v.tong ? v.buoc / v.tong : 0.35;
      v.tienDo += (dich - v.tienDo) * (1 - Math.exp(-dt * 5));
      if (v.roi !== undefined && this.t - v.roi > 0.45) this.the.delete(v.id);
      if (!v.bay) continue;
      const u = kep((this.t - v.bay.t) / this.dai, 0, 1), e = muot(u);
      v.x = v.bay.x + (v.dx - v.bay.x) * e;
      v.y = v.bay.y + (v.dy - v.bay.y) * e - Math.sin(Math.PI * u) * 46;
      v.goc = Math.sin(Math.PI * u) * 0.06 * (v.dx >= v.bay.x ? 1 : -1);
      if (u >= 1) {
        v.bay = null;
        if (v.cot === "done") { v.mung = this.t; this.congXong(v); this.banPhao(v.x + this.wThe / 2, v.y + 20, 26, this.wThe * 0.7); }
      }
    }
    for (const p of this.phao) { p.vy += 900 * dt; p.vx *= 1 - 1.2 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.q += p.vq * dt; }
    this.phao = this.phao.filter((p) => this.t - p.t < p.d);
    const tk = this.giay - KET;
    if (this.t >= tk && !this.daMung) { this.daMung = true; for (let i = 0; i < 5; i++) this.banPhao(this.rong * (0.1 + 0.2 * i), this.cao * 0.5, 26, 200); }
  }

  /* ---------- Vẽ ---------- */
  ve(c) {
    const { rong: W, cao: H, m, t } = this;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1;
    c.fillStyle = m.nen; c.fillRect(0, 0, W, H);
    // Máy quay: mở đầu gần rồi lùi ra
    const z = 1 + 0.055 * (1 - muot(kep(t / 1.6, 0, 1)));
    c.setTransform(z, 0, 0, z, (W / 2) * (1 - z), H * 0.42 * (1 - z));
    this.veDau(c);
    for (const k of COT) this.veCot(c, k);
    const bay = [...this.the.values()].filter((v) => v.bay).sort((a, b) => a.bay.t - b.bay.t);
    for (const v of this.the.values()) if (v.roi !== undefined) { const u = kep((t - v.roi) / 0.45, 0, 1); v.hien = 1; c.save(); c.globalAlpha = 1 - u; c.translate(0, u * 46); c.drawImage(this.anhThe(v).anh, v.x - 26, v.y - 26); c.restore(); }
    for (const v of bay) this.veBay(c, v);
    this.veGop(c);
    this.vePhao(c);
    this.veChanTrang(c);
    c.setTransform(1, 0, 0, 1, 0, 0);
    const u = kep((t - (this.giay - KET)) / 0.55, 0, 1);
    if (u > 0) this.veTongKet(c, u);
  }
  veDau(c) {
    const { m, le, rong: W, doc } = this;
    c.textBaseline = "alphabetic"; c.textAlign = "left";
    let coChu = doc ? 60 : 54; c.fillStyle = m.chu;
    do c.font = F(800, coChu); while (c.measureText(this.tieuDe).width > W - le * 2 - 330 && (coChu -= 2) > 24);
    c.fillText(this.tieuDe, le, doc ? 160 : 92);
    c.fillStyle = m.mo; c.font = F(500, 31); c.fillText(this.chu.ngayDai(this.ngay), le, doc ? 212 : 138);
    const p = 1 + 0.22 * Math.max(0, 1 - (this.t - this.nayXong) / 0.35), co = doc ? 112 : 88, y = doc ? 172 : 104;
    c.save(); c.textAlign = "right"; c.fillStyle = m.mau.done;
    c.translate(W - le, y); c.scale(p, p); c.font = F(800, co); c.fillText(String(this.soXong), 0, 0); c.restore();
    c.textAlign = "right"; c.fillStyle = m.mo; c.font = F(500, 29); c.fillText(this.chu.xong, W - le, doc ? 216 : 143); c.textAlign = "left";
  }
  veCot(c, k) {
    const o = this.o[k], m = this.m;
    c.fillStyle = m.cot; c.beginPath(); c.roundRect(o.x, o.y, o.w, o.h, 22); c.fill();
    veTrangThai(c, k, o.x + 34, o.y + 37, 12, m.mau[k], m.cot);
    c.font = F(600, 28); c.fillStyle = m.chu; let ten = this.chu.cot[k]; while (ten.length > 2 && c.measureText(ten).width > o.w - 160) ten = ten.replace(/.…?$/u, "…");
    c.fillText(ten, o.x + 58, o.y + 47);
    const w = c.measureText(ten).width;
    c.fillStyle = m.mo; c.font = F(500, 28); c.fillText(String(k === "done" ? this.soXong : this.cot[k].length), o.x + 72 + w, o.y + 47);
    c.save(); c.beginPath(); c.roundRect(o.x, o.y, o.w, o.h, 22); c.clip();
    c.beginPath(); c.rect(o.x, o.y + 58, o.w, o.h); c.clip();
    for (const id of [...this.cot[k]].reverse()) {
      const v = this.the.get(id);
      if (!v.bay && v.y < o.y + o.h) this.veThe(c, v);
    }
    const g = c.createLinearGradient(0, o.y + o.h - 70, 0, o.y + o.h);
    g.addColorStop(0, m.cot + "00"); g.addColorStop(1, m.cot);
    c.fillStyle = g; c.fillRect(o.x, o.y + o.h - 70, o.w, 70);
    c.restore();
  }
  veThe(c, v) {
    const a = this.anhThe(v), m = this.m;
    c.save(); c.globalAlpha = v.hien;
    if (v.hien < 1) { const s = nay(v.hien); c.translate(v.x + this.wThe / 2, v.y + a.h / 2); c.scale(s, s); c.translate(-v.x - this.wThe / 2, -v.y - a.h / 2); }
    c.drawImage(a.anh, v.x - a.V, v.y - a.V);
    this.veThanh(c, v, a, v.x, v.y);
    const x = v.x + this.wThe - O_RONG * this.phong - 6, y = v.y + a.h - 44 * this.phong - 3;
    if (this.coLinhVat(v)) veLinhVat(c, v.nhom?.bo, v.ket ? "ngu" : v.cot === "prog" ? "lam" : "dung", x, y, this.phong, this.t, v.pha);
    const s = this.t - v.mung;
    if (v.cot === "done" && s < 1.1) { c.globalAlpha = kep((1.1 - s) / 0.3, 0, 1); veLinhVat(c, v.nhom?.bo, "xong", x, y - Math.abs(Math.sin(s * 9)) * 16, this.phong, this.t, 0); }
    c.restore();
  }
  veThanh(c, v, a, x, y) {
    if (!a.yThanh) return;
    const w = this.wThe - 58 - 142;
    c.fillStyle = this.m.vien; c.beginPath(); c.roundRect(x + 58, y + a.yThanh, w, 8, 4); c.fill();
    c.fillStyle = this.m.mau[v.cot]; c.beginPath(); c.roundRect(x + 58, y + a.yThanh, Math.max(8, w * v.tienDo), 8, 4); c.fill();
  }
  veBay(c, v) { // linh vật đứng sau thẻ, 2 tay vịn mép trên, chân chạy phía dưới
    const a = this.anhThe(v), p = 4, w = this.wThe, lx = w / 2 - (O_RONG * p) / 2, ly = -MEP_THE * p - 4;
    c.save();
    c.translate(v.x + w / 2, v.y + a.h / 2); c.rotate(v.goc || 0); c.scale(1.03, 1.03); c.translate(-w / 2, -a.h / 2);
    veChan(c, lx, a.h - 12, p, this.t);
    veLinhVat(c, v.nhom?.bo, "om", lx, ly, p, this.t, v.pha, "tren");
    c.fillStyle = "rgba(0,0,0,.22)"; c.beginPath(); c.roundRect(6, 16, w - 6, a.h, 18); c.fill();
    c.drawImage(a.anh, -a.V, -a.V);
    this.veThanh(c, v, a, 0, 0);
    veLinhVat(c, v.nhom?.bo, "om", lx, ly, p, this.t, v.pha, "duoi");
    c.restore();
  }
  veGop(c) { // "+12": nhiều việc xong cùng lúc được gộp
    if (!this.gop || this.gop.n < 2) return;
    const u = (this.t - this.gop.t) / 1.3; if (u > 1) return;
    const o = this.o.done, chu = `+${this.gop.n}`;
    c.save(); c.globalAlpha = kep((1 - u) / 0.3, 0, 1); c.font = F(800, 40); c.textAlign = "center";
    const w = c.measureText(chu).width + 36, x = o.x + o.w - w / 2 - 14, y = o.y + 34 - nay(kep(u * 4, 0, 1)) * 18;
    c.fillStyle = this.m.mau.done; c.beginPath(); c.roundRect(x - w / 2, y - 30, w, 56, 28); c.fill();
    c.fillStyle = this.m.nen; c.fillText(chu, x, y + 12); c.restore();
  }
  vePhao(c) {
    for (const p of this.phao) {
      c.save(); c.globalAlpha = kep((p.d - (this.t - p.t)) / 0.35, 0, 1);
      c.translate(p.x, p.y); c.rotate(p.q); c.fillStyle = p.c; c.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 0.7); c.restore();
    }
  }
  veChanTrang(c) {
    const { m, le, rong: W, cao: H, doc } = this, y = H - (doc ? 118 : 66), w = W - le * 2;
    const u = kep((this.t - VAO) / (this.hetViec - VAO), 0, 1);
    c.fillStyle = m.vien; c.beginPath(); c.roundRect(le, y, w, 10, 5); c.fill();
    c.fillStyle = m.mau.done; c.beginPath(); c.roundRect(le, y, Math.max(10, w * u), 10, 5); c.fill();
    c.font = F(500, 25); c.fillStyle = m.mo; const y2 = y + 42;
    c.fillText(this.chu.ngayNgan(this.tuNgay), le, y2);
    c.textAlign = "right"; c.fillText(this.chu.ngayNgan(this.denNgay), W - le, y2);
    c.textAlign = "center"; c.fillText(this.chu.lamBang, W / 2, y2); c.textAlign = "left";
  }
  veTongKet(c, u) {
    const { m, rong: W, cao: H, doc } = this, e = nay(u);
    c.globalAlpha = 0.93 * u; c.fillStyle = m.nen; c.fillRect(0, 0, W, H); c.globalAlpha = u;
    const p = doc ? 6 : 7, ds = this.doan, moiHang = Math.min(doc ? 3 : 6, ds.length), rong = O_RONG * p + (doc ? 60 : 14), soHang = Math.ceil(ds.length / moiHang);
    const y0 = doc ? 420 + (2 - soHang) * 260 : 150;
    ds.forEach((bo, i) => {
      const hang = Math.floor(i / moiHang), trongHang = Math.min(moiHang, ds.length - hang * moiHang), x = W / 2 + ((i % moiHang) - (trongHang - 1) / 2) * rong - (O_RONG * p) / 2;
      veLinhVat(c, bo, "xong", x, y0 + hang * 300 + (1 - e) * 160 - Math.abs(Math.sin(this.t * 6 + i * 0.7)) * 26, p, this.t, i * 0.2);
    });
    const y = doc ? 1240 : 640, top = (o) => [...o].sort((a, b) => b[1] - a[1])[0];
    c.textAlign = "center"; c.fillStyle = m.mau.done; c.font = F(800, doc ? 170 : 150); c.fillText(String(this.soXong), W / 2, y);
    const dong = this.chu.tong(this.tieuDe); let coChu = 50; c.fillStyle = m.chu;
    do c.font = F(600, coChu); while (c.measureText(dong).width > W - 120 && (coChu -= 2) > 22);
    c.fillText(dong, W / 2, y + 76);
    const nh = top(this.demNhom), ng = top(this.demNgay);
    c.fillStyle = m.mo; c.font = F(500, 34);
    [nh?.[1] > 1 && this.chu.nhom(...nh), ng?.[1] > 1 && this.demNgay.size > 1 && this.chu.ngay(this.chu.ngayDai(ng[0]), ng[1])].filter(Boolean).forEach((x, i) => c.fillText(x, W / 2, y + 140 + i * 48));
    c.fillStyle = m.chu; c.font = F(800, 40); c.fillText("Todo Reel", W / 2, y + (doc ? 300 : 260)); c.textAlign = "left";
    c.globalAlpha = 1;
    this.vePhao(c);
  }
}

function veTrangThai(c, k, x, y, r, mau, nen) {
  c.lineWidth = 4; c.strokeStyle = mau; c.fillStyle = mau;
  c.beginPath(); c.arc(x, y, r - 2, 0, Math.PI * 2);
  if (k === "done") {
    c.fill(); c.stroke();
    c.strokeStyle = nen; c.lineWidth = 3.4; c.lineCap = "round"; c.lineJoin = "round";
    c.beginPath(); c.moveTo(x - 5, y + 0.5); c.lineTo(x - 1.5, y + 4.2); c.lineTo(x + 5.2, y - 4); c.stroke();
    return;
  }
  c.stroke();
  if (k === "prog") { c.beginPath(); c.arc(x, y, r - 3, Math.PI / 2, -Math.PI / 2); c.fill(); }
  if (k === "rev") { c.beginPath(); c.arc(x, y, r * 0.38, 0, 7); c.fill(); }
}
