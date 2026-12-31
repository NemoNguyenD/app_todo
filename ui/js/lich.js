// Màn Lịch: tháng hoặc tuần, danh sách của ngày đang chọn, khung việc chưa xếp ngày. Kéo việc sang ngày khác để đổi hạn.
import { h, $, hinh } from "./dom.js";
import { T, vungNgay } from "./chu.js";
import { kho, lam, cotViec } from "./kho.js";
import { taoViec, suaViec, ngayMay, gioMay } from "./viec.js";
import { nutTick, nhanCot, khiNhac, conNhac } from "./the.js";
import { amLich, canChi } from "./am-lich.js";
import { bao, baoLoi } from "./hop.js";

const nho = { ky: "thang", chon: "", hien: 30 }; // nhớ trong lần mở app này
let goc = null, tuy = null; // tuy: { khop(v), mo(id), tick(id), nhom() }
const tach = (s) => s.split("-").map(Number), ngay = (s) => { const [n, t, d] = tach(s); return new Date(n, t - 1, d); };
const cong = (s, n) => { const d = ngay(s); d.setDate(d.getDate() + n); return ngayMay(d); };
const congThang = (s, n) => { const [y, t, d] = tach(s), cuoi = new Date(y, t + n, 0); return ngayMay(new Date(cuoi.getFullYear(), cuoi.getMonth(), Math.min(d, cuoi.getDate()))); };
const thuHai = (s) => cong(s, -((ngay(s).getDay() + 6) % 7));
const viet = (s, o) => { const c = new Intl.DateTimeFormat(vungNgay(), o).format(ngay(s)); return c[0].toUpperCase() + c.slice(1); };
const tiengViet = () => vungNgay() === "vi-VN";
export const coAm = () => (kho.caiDat.amLich ? kho.caiDat.amLich === "1" : tiengViet() || /Ho_Chi_Minh|Saigon/.test(Intl.DateTimeFormat().resolvedOptions().timeZone));
function chuAm(s) { // "Mùng 6 tháng Chạp, năm Bính Ngọ" | "Lunar 6/12, Bính Ngọ"
  const a = amLich(s), t = a.thang + (a.nhuan ? T("leap") : "");
  if (!tiengViet()) return T("lunar", `${a.ngay}/${t}`, canChi(a.nam));
  return `${a.ngay === 15 ? "Rằm" : a.ngay <= 10 ? `Mùng ${a.ngay}` : `Ngày ${a.ngay}`} tháng ${{ 1: "Giêng", 12: "Chạp" }[a.thang] ?? a.thang}${a.nhuan ? " nhuận" : ""}, năm ${canChi(a.nam)}`;
}

/* Việc nằm ở ngày hạn chót; không có hạn mà có giờ nhắc thì nằm ở ngày nhắc */
export const ngayCua = (v) => v.han || v.nhac?.slice(0, 10) || null;
const gioCua = (v) => (v.nhac && v.nhac.slice(0, 10) === ngayCua(v) ? v.nhac.slice(11) : "");
const xepNgay = (a, b) => (a.trang_thai === "done") - (b.trang_thai === "done") || (gioCua(a) || "99").localeCompare(gioCua(b) || "99") || b.uu_tien - a.uu_tien || a.thu_tu - b.thu_tu;
function theoNgay() {
  const m = new Map();
  for (const v of kho.viec.values()) { const d = v.trang_thai !== "huy" && ngayCua(v); if (d && tuy.khop(v)) (m.get(d) ?? m.set(d, []).get(d)).push(v); }
  for (const ds of m.values()) ds.sort(xepNgay);
  return m;
}
// Đổi ngày của 1 việc. Giờ nhắc đi theo hạn nếu đang cùng ngày. den = null: bỏ ngày
export function doiNgay(v, den) {
  if (den === null) return { han: null, nhac: null };
  const g = {}, nhac = v.nhac && `${den}T${v.nhac.slice(11)}`, cung = v.nhac && v.nhac.slice(0, 10) === ngayCua(v);
  if (v.han || !v.nhac) g.han = den;
  if (cung) { if (nhac > gioMay()) g.nhac = nhac; else { g.nhac = null; g.han = den; } } // giờ mới đã qua thì chỉ giữ ngày
  return g;
}
async function chuyenNgay(id, den) {
  const v = kho.viec.get(id); if (!v || ngayCua(v) === den) return;
  try { const k = await lam(() => suaViec(kho.viec.get(id), doiNgay(kho.viec.get(id), den))); bao(den ? T("tDay", viet(den, { weekday: "short", month: "short", day: "numeric" })) : T("tNoDay"), { id: k }); } catch (e) { baoLoi(e); }
}

export function moLich(g, t) {
  goc = g; tuy = t; nho.chon ||= ngayMay();
  const nut = (chu, f, nhan) => h("button", { onclick: f, "aria-label": nhan, title: nhan }, chu), di = (n) => () => chonNgay(nho.ky === "thang" ? congThang(nho.chon, n) : cong(nho.chon, 7 * n));
  const them = h("input.themNgay", { maxlength: 300 });
  const luu = () => { const ten = them.value.replace(/\s+/g, " ").trim(); if (!ten) return; them.value = ""; const d = nho.chon;
    lam(() => taoViec(ten, "todo", cotViec("todo"), { nhom: tuy.nhom(), han: d })).then((id) => bao(T("tAddedDay", viet(d, { weekday: "short", month: "short", day: "numeric" })), { id }), (e) => { if (!them.value) them.value = ten; baoLoi(e); }); };
  them.onkeydown = (e) => { if (e.isComposing) return; if (e.key === "Enter") { e.preventDefault(); luu(); } if (e.key === "Escape") { e.stopPropagation(); them.value = ""; them.blur(); } };
  them.onblur = () => document.hasFocus() && luu();
  g.replaceChildren(h("section.khungLich", {}, h("div.thanhLich", {}, h("h2", { "aria-live": "polite" }), nut("‹", di(-1), T("prev")), h("button.homNay", { onclick: () => chonNgay(ngayMay()) }), nut("›", di(1), T("next")), h("div.doan", { role: "radiogroup" })), h("div.thu", { "aria-hidden": "true" }), h("div.luoi", { role: "grid" })),
    h("aside.benLich", {}, h("div.dauNgay"), h("div.dsNgay"), them, h("div.chuaXep", { "data-ngay": "" })));
  const l = $(".luoi", g);
  l.addEventListener("click", (e) => { const v = e.target.closest(".vn"), o = e.target.closest(".oNgay"); if (v) return tuy.mo(v.dataset.id); if (o) chonNgay(o.dataset.ngay, true); });
  l.addEventListener("dblclick", (e) => { if (e.target.closest(".oNgay") && !e.target.closest(".vn")) them.focus(); });
  l.addEventListener("keydown", (e) => {
    const b = { ArrowLeft: (s) => cong(s, -1), ArrowRight: (s) => cong(s, 1), ArrowUp: (s) => cong(s, -7), ArrowDown: (s) => cong(s, 7), PageUp: (s) => congThang(s, -1), PageDown: (s) => congThang(s, 1), Home: () => ngayMay() }[e.key];
    if (b && !e.ctrlKey && !e.altKey && !e.metaKey) { e.preventDefault(); chonNgay(b(nho.chon), true); }
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); them.focus(); }
  });
  $(".benLich", g).addEventListener("click", (e) => { const d = e.target.closest(".dongNgay"); if (!d) return; if (e.target.closest(".tick")) tuy.tick(d.dataset.id); else tuy.mo(d.dataset.id); });
  batKeoNgay(g);
  new ResizeObserver(() => { if (goc === g && l.isConnected) veLuoi(); }).observe(l);
  veLich();
}
export function dongLich() { goc = null; }
export const goThem = () => $(".themNgay", goc)?.focus();
function chonNgay(s, giuPhim) { const n = tach(s)[0]; if (n < 2000 || n > 2099) return; nho.chon = s; veLich(); if (giuPhim) $(".oNgay.chon", goc)?.focus({ preventScroll: true }); }

export function veLich() {
  if (!goc) return;
  $(".thanhLich h2", goc).textContent = nho.ky === "thang" ? viet(nho.chon, { month: "long", year: "numeric" }) : ((a) => new Intl.DateTimeFormat(vungNgay(), { month: "short", day: "numeric", year: "numeric" }).formatRange(ngay(a), ngay(cong(a, 6))))(thuHai(nho.chon));
  $(".homNay", goc).textContent = T("today");
  $(".thanhLich .doan", goc).replaceChildren(...[["thang", T("month")], ["tuan", T("week")]].map(([k, c]) => h("button", { type: "button", role: "radio", "aria-checked": String(k === nho.ky), onclick: () => { nho.ky = k; veLich(); } }, c)));
  const t2 = thuHai(nho.chon);
  $(".thu", goc).replaceChildren(...[0, 1, 2, 3, 4, 5, 6].map((i) => h("span", {}, tiengViet() ? ["T2", "T3", "T4", "T5", "T6", "T7", "CN"][i] : viet(cong(t2, i), { weekday: "short" }))));
  veLuoi(); veBen();
}

function veLuoi() {
  const l = $(".luoi", goc), hn = ngayMay(), viecNgay = theoNgay(), th = nho.chon.slice(0, 7), am = coAm(), thang = nho.ky === "thang";
  const dau = thang ? thuHai(`${th}-01`) : thuHai(nho.chon), cuoi = thang ? cong(thuHai(cong(congThang(`${th}-01`, 1), -1)), 6) : cong(dau, 6);
  const ds = []; for (let s = dau; s <= cuoi; s = cong(s, 1)) ds.push(s);
  const hang = ds.length / 7, cao = (l.clientHeight - 6 * (hang - 1)) / hang, vua = Math.max(1, Math.floor((cao - 36) / 24));
  const coPhim = l.contains(document.activeElement);
  l.className = `luoi ${nho.ky}`; l.style.gridTemplateRows = `repeat(${hang}, minmax(0, 1fr))`;
  l.replaceChildren(...ds.map((s) => {
    const ds1 = viecNgay.get(s) || [], a = am && amLich(s), con = ds1.length > vua ? ds1.length - (vua - 1) : 0, hien = con && thang ? ds1.slice(0, vua - 1) : ds1;
    return h(`div.oNgay${thang && s.slice(0, 7) !== th ? ".ngoai" : ""}${s === hn ? ".nay" : ""}${s === nho.chon ? ".chon" : ""}`, { "data-ngay": s, role: "gridcell", tabindex: s === nho.chon ? 0 : -1, "aria-selected": String(s === nho.chon), "aria-label": `${viet(s, { weekday: "long", month: "long", day: "numeric" })}${a ? `, ${chuAm(s)}` : ""}, ${T("todosN", ds1.length)}` },
      h("div.so", {}, h("b", {}, tach(s)[2]), a && h(`span.am${a.ngay === 1 || a.ngay === 15 ? ".dacBiet" : ""}`, {}, a.ngay === 1 || s === ds[0] ? `${a.ngay}/${a.thang}${a.nhuan ? T("leap") : ""}` : a.ngay)),
      hien.map((v) => veViec(v, hn)), con && thang ? h("div.conNua", {}, l.clientWidth < 760 ? `+${con}` : T("moreN", con)) : null);
  }));
  if (coPhim) $(".oNgay.chon", l)?.focus({ preventScroll: true });
}
const mauNhom = (v) => `--m:${kho.nhom.get(v.nhom_id)?.mau || "var(--todo)"}`;
const tre = (v, hn = ngayMay()) => v.trang_thai !== "done" && v.han && v.han < hn;
const veViec = (v, hn) => h(`div.vn${v.trang_thai === "done" ? ".xong" : ""}${tre(v, hn) ? ".tre" : ""}`, { "data-id": v.id, style: mauNhom(v), title: v.ten }, gioCua(v) && h("i", {}, gioCua(v)), v.ten);
function veDong(v) {
  const n = kho.nhom.get(v.nhom_id), phu = [nhanCot(v.trang_thai), n?.ten].filter(Boolean).join(" · ");
  return h(`article.dongNgay${v.trang_thai === "done" ? ".xong" : ""}`, { "data-id": v.id, style: mauNhom(v) }, nutTick(v), h("div", {}, h("button.ten", {}, v.ten), h("small", {}, phu, conNhac(v) && h("span.nhac", {}, hinh("chuong"), gioCua(v) || khiNhac(v.nhac)), tre(v) && h("span.tre", {}, T("overdue")))));
}
function veBen() {
  const ds = theoNgay().get(nho.chon) || [], am = coAm();
  $(".dauNgay", goc).replaceChildren(h("h2", {}, viet(nho.chon, { weekday: "long", month: "long", day: "numeric" })), am ? h("p.mo", {}, chuAm(nho.chon)) : "");
  $(".dsNgay", goc).replaceChildren(...(ds.length ? ds.map(veDong) : [h("p.mo", {}, T("emptyDay"))]));
  const i = $(".themNgay", goc); i.placeholder = T("addDay"); i.setAttribute("aria-label", T("addDay"));
  const chua = ["prog", "rev", "todo"].flatMap((c) => cotViec(c)).filter((v) => !ngayCua(v) && tuy.khop(v));
  $(".chuaXep", goc).replaceChildren(h("h3", {}, T("noDate"), h("span.mo", {}, ` ${chua.length}`)), h("p.mo", {}, T(chua.length ? "dragDay" : "allDated")), ...chua.slice(0, nho.hien).map(veDong), ...(chua.length > nho.hien ? [h("button", { onclick: () => { nho.hien += 30; veBen(); } }, T("more", Math.min(30, chua.length - nho.hien)))] : []));
}

/* ---------- Kéo việc sang ngày khác ---------- */
function batKeoNgay(g) {
  let k = null;
  g.addEventListener("pointerdown", (e) => { const v = e.target.closest(".vn, .dongNgay"); if (v && !e.button && !k && !e.target.closest(".tick")) k = { v, id: v.dataset.id, x0: e.clientX, y0: e.clientY, con: e.pointerId, cham: e.pointerType === "touch" }; if (k?.cham) k.hen = setTimeout(() => k && !k.bong && nhac(k.x0, k.y0), 280); });
  const nhac = (x, y) => { const r = k.v.getBoundingClientRect(); k.dx = Math.min(k.x0 - r.left, 150); k.dy = k.y0 - r.top; k.bong = k.v.cloneNode(true); k.bong.classList.add("bongNgay"); k.bong.style.width = `${Math.min(r.width, 230)}px`; document.body.append(k.bong); k.v.classList.add("dangKeo"); document.body.classList.add("keo"); getSelection()?.removeAllRanges(); di(x, y); };
  const di = (x, y) => { k.bong.style.transform = `translate(${x - k.dx}px,${y - k.dy}px) rotate(-1.5deg)`; const o = document.elementFromPoint(x, y)?.closest("[data-ngay]"); if (o !== k.o) { k.o?.classList.remove("nhanNgay"); (k.o = o)?.classList.add("nhanNgay"); } };
  const ket = (tha) => { const c = k; k = null; clearTimeout(c?.hen); if (!c?.bong) return; c.bong.remove(); c.v.classList.remove("dangKeo"); c.o?.classList.remove("nhanNgay"); document.body.classList.remove("keo");
    const chan = (e) => { e.stopPropagation(); e.preventDefault(); }; addEventListener("click", chan, { capture: true, once: true }); setTimeout(() => removeEventListener("click", chan, true), 0); // thả xong không bị tính là bấm
    if (tha && c.o) chuyenNgay(c.id, c.o.dataset.ngay || null); };
  const nghe = (t, f, o) => addEventListener(t, (e) => k && f(e), { ...o, signal: ngung.signal });
  ngung?.abort(); ngung = new AbortController();
  nghe("pointermove", (e) => { if (e.pointerId !== k.con) return; if (!k.bong) { if (Math.hypot(e.clientX - k.x0, e.clientY - k.y0) < 6) return; if (k.cham) return ket(false); nhac(e.clientX, e.clientY); } e.preventDefault(); di(e.clientX, e.clientY); });
  nghe("touchmove", (e) => k.bong && e.preventDefault(), { passive: false });
  nghe("pointerup", (e) => e.pointerId === k.con && ket(true)); nghe("pointercancel", () => ket(false)); nghe("blur", () => ket(false));
  nghe("keydown", (e) => { if (e.key === "Escape" && k.bong) { e.preventDefault(); e.stopPropagation(); ket(false); } }, { capture: true });
}
let ngung = null;
