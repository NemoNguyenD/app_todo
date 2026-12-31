// Màn History video: chọn khoảng ngày, xem thử, xuất video từ lịch sử thật
import { h, $ } from "./dom.js";
import { T, vungNgay } from "./chu.js";
import { goi, trongApp, layLichSu, dsNhom } from "./kho.js";
import { Canh } from "./canh.js";
import { xuatVideo, HINH, HINH_MOI_GIAY } from "./xuat.js";
import { dungKichBan, khoangNgay, tieuDe } from "./lich-su.js";
import { ngayMay } from "./viec.js";
import { nhanCot } from "./the.js";
import { boCua } from "./linh-vat.js";
import { bao } from "./hop.js";

const chon = { ky: "month", tu: "", den: "", nhom: "", hinh: "ngang", giay: 15, nen: "toi", an: false }; // nhớ trong lần mở app này
let goc = null, kb = null, huy = null, chieu = 0, linkVideo = "", lan = 0;
const so = (x) => new Intl.NumberFormat(vungNgay(), { maximumFractionDigits: 1 }).format(x);
const ngayF = (s, o) => { const [y, t, n] = s.split("-").map(Number); return new Intl.DateTimeFormat(vungNgay(), o).format(new Date(y, t - 1, n)); };
const chu = () => ({ cot: Object.fromEntries(["todo", "prog", "rev", "done"].map((c) => [c, nhanCot(c)])), xong: T("vDone"), tong: (t) => T("vTotal", t), nhom: (t, n) => T("vTop", t, n), ngay: (t, n) => T("vBusy", t, n), lamBang: T("vMade"),
  buoc: (a, b) => T("steps", a, b), rev: T("ready"), lam: T("working"), ngayDai: (s) => ngayF(s, { weekday: "short", month: "short", day: "numeric" }), ngayNgan: (s) => ngayF(s, { month: "short", day: "numeric" }) });
const taoCanh = (rong, cao) => new Canh({ ...kb, chu: chu(), rong, cao, giay: chon.giay, nen: chon.nen });

function ngungChieu() { cancelAnimationFrame(chieu); chieu = 0; const n = goc && $("#chieu", goc); if (n) n.textContent = T("play"); }
function hienCanvas() { const v = $("#phat", goc); v.pause(); v.hidden = true; $("#xem", goc).hidden = false; }
function veXem(nguon) { const c = $("#xem", goc); if (!c) return; const [w, hh] = HINH[chon.hinh]; if (c.width !== w / 2 || c.height !== hh / 2) { c.width = w / 2; c.height = hh / 2; } c.getContext("2d").drawImage(nguon, 0, 0, c.width, c.height); }
function veTinh() { // ảnh tĩnh giữa video
  const [r, c] = HINH[chon.hinh], o = new OffscreenCanvas(r, c), k = taoCanh(r, c);
  for (let i = 0; i < chon.giay * 0.45 * HINH_MOI_GIAY; i++) k.buoc(1 / HINH_MOI_GIAY);
  k.ve(o.getContext("2d", { alpha: false })); hienCanvas(); veXem(o);
  return k;
}
function chieuThu() {
  if (chieu) return ngungChieu(), veTinh();
  const [r, c] = HINH[chon.hinh], o = new OffscreenCanvas(r, c), x = o.getContext("2d", { alpha: false }), k = taoCanh(r, c), bat = performance.now(); let i = 0;
  hienCanvas(); $("#chieu", goc).textContent = T("stop");
  const khung = () => {
    const can = Math.min(Math.floor(((performance.now() - bat) / 1000) * HINH_MOI_GIAY), chon.giay * HINH_MOI_GIAY);
    if (can > i) { for (; i < can; i++) k.buoc(1 / HINH_MOI_GIAY); k.ve(x); veXem(o); }
    if (i >= chon.giay * HINH_MOI_GIAY) return ngungChieu();
    chieu = requestAnimationFrame(khung);
  };
  chieu = requestAnimationFrame(khung);
}

async function tinhLai() { // đọc lịch sử theo lựa chọn hiện tại
  const l = ++lan, man = goc; ngungChieu(); $("#kq", goc).hidden = true;
  let tu = chon.tu, den = chon.den;
  if (chon.ky !== "custom") [tu, den] = khoangNgay(chon.ky);
  const tb = (c, loi) => { const b = $("#tinVideo", goc); b.textContent = c; b.className = loi ? "tre" : "mo"; };
  const tat = (x) => { for (const n of ["#xuat", "#chieu"]) $(n, goc).disabled = x; $(".khungXem", goc).classList.toggle("trongRong", x); };
  if (!tu || !den || den < tu) { kb = null; tat(true); return tb(tu && den ? T("badDates") : "", true); }
  try {
    const ls = await layLichSu(tu);
    if (l !== lan || goc !== man) return;
    const kich = dungKichBan(ls, { tu, den, loc: chon.nhom || null, an: chon.an });
    const dau = ls.ngayDau && ls.ngayDau > tu && ls.ngayDau <= den ? ls.ngayDau : tu; // app mới dùng: mốc trái là ngày bắt đầu ghi
    const doan = [...new Set((chon.nhom ? [ls.nhom.get(chon.nhom)] : dsNhom()).filter(Boolean).map(boCua))].slice(0, 6);
    kb = { kichBan: kich, tuNgay: dau, denNgay: den, tieuDe: tieuDe(chon.ky, tu, den, vungNgay()), doan }; kb.ten = `${tu}_${den}`;
    if (!kich.soThayDoi) { kb = null; tat(true); hienCanvas(); return tb(T("noHistory") + (ls.ngayDau ? ` ${T("since", ngayF(ls.ngayDau, { dateStyle: "medium" }))}` : "")); }
    tat(false);
    const k = veTinh(); for (let i = 0; i < chon.giay * HINH_MOI_GIAY; i++) if (k.t < k.giay) k.buoc(1 / HINH_MOI_GIAY);
    tb([T("sumVideo", k.soXong, kich.soThayDoi), k.daGop ? T("many") : kich.soThayDoi < 8 ? T("few") : "", dau !== tu ? T("since", ngayF(dau, { dateStyle: "medium" })) : ""].filter(Boolean).join(" "));
    window.__video = { soXong: k.soXong, daGop: k.daGop, soThayDoi: kich.soThayDoi, nhom: [...k.demNhom], ngay: [...k.demNgay], tieuDe: kb.tieuDe };
  } catch (e) { if (goc === man) { kb = null; tat(true); tb(String(e?.message || e), true); } }
}

// Phát lại thử file vừa tạo: đúng độ dài thì mới coi là đạt.
// WebKit thỉnh thoảng báo lỗi oan khi mở video thứ hai: mỗi lần dùng khung phát mới, trượt thì thử lại, 3 lần đều trượt mới là hỏng.
const phatThu = (nguon, giay) => new Promise((r) => {
  const cu = $("#phat", goc), v = cu.cloneNode(); v.removeAttribute("src"); cu.onloadeddata = cu.onerror = null; cu.removeAttribute("src"); cu.load(); cu.replaceWith(v);
  URL.revokeObjectURL(linkVideo); linkVideo = URL.createObjectURL(nguon);
  const han = setTimeout(() => r(false), 10000);
  v.onloadeddata = () => { clearTimeout(han); r(Math.abs(v.duration - giay) < 0.2); }; v.onerror = () => { clearTimeout(han); r(false); }; v.src = linkVideo;
});
async function kiemPhat(byte, kieu, giay) {
  const man = goc, nguon = new Blob([byte], { type: kieu });
  for (let i = 0; i < 3 && goc === man; i++) { if (await phatThu(nguon, giay)) return true; await new Promise((r) => setTimeout(r, 300)); }
  return false;
}
async function luu(byte, ten) {
  if (!trongApp) return ten;
  const DOAN = 4 * 1024 * 1024, inv = window.__TAURI__.core.invoke;
  for (let i = 0; i < byte.byteLength; i += DOAN) await inv("video_ghi", new Uint8Array(byte, i, Math.min(DOAN, byte.byteLength - i)), { headers: { ten, "vi-tri": String(i) } });
  return inv("video_xong", { ten, soByte: byte.byteLength });
}
async function xuat() {
  const man = goc, giay = chon.giay, hinh = chon.hinh, $g = (s) => $(s, man), con = () => goc === man; // người dùng có thể rời màn lúc đang xuất
  ngungChieu(); hienCanvas(); huy = new AbortController();
  $g("#chon").disabled = $g("#xuat").disabled = $g("#chieu").disabled = true; $g("#chay").hidden = false; $g("#kq").hidden = true;
  const bat = performance.now();
  try {
    const kq = await xuatVideo({ taoCanh, hinh, giay, huy: huy.signal, xem: veXem, tienDo: (u) => {
      $g("#tienDo").value = u; const qua = (performance.now() - bat) / 1000;
      $g("#phanTram").textContent = `${Math.round(u * 100)}%` + (u > 0.05 && u < 1 ? `, ${T("left", Math.ceil((qua / u) * (1 - u)))}` : "");
    } });
    $g("#phanTram").textContent = T("saving"); $g("#dung").disabled = true;
    const d = new Date(), p = (n) => String(n).padStart(2, "0"), ten = `todo-reel_${kb.ten}_${hinh}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.${kq.cach.duoi}`;
    const duong = await luu(kq.byte, ten);
    if (!con()) return bao(T("exported"));
    const dat = await kiemPhat(kq.byte, `video/${kq.cach.duoi}`, giay);
    if (!con()) return;
    $g("#kq").hidden = false; $g("#kq h3").textContent = T(dat ? "exported" : "errCheck");
    $g("#kq p").textContent = `${kq.rong}×${kq.cao}, ${kq.cach.ten}, ${so(kq.byte.byteLength / 1e6)} MB. ${T("took", so(kq.giayXuat))}\n${duong}`;
    $g("#moThuMuc").onclick = () => goi("mo_thu_muc", { ten }).catch((e) => bao(`${T("errFolder")}: ${e}`, { loi: true }));
    if (dat) { $g("#xem").hidden = true; $g("#phat").hidden = false; }
    window.__kq = { cach: kq.cach, soKhung: kq.soKhung, soXong: kq.soXong, giayXuat: kq.giayXuat, dat, ten }; window.__byte = kq.byte;
  } catch (e) {
    if (e.name !== "AbortError") bao(`${T("errVideo")}: ${e?.message || e}`, { loi: true });
    if (con() && kb) veTinh();
  } finally {
    huy = null;
    if (con()) { $g("#chon").disabled = $g("#xuat").disabled = $g("#chieu").disabled = $g("#dung").disabled = false; $g("#chay").hidden = true; }
  }
}

export function moVideo(noi) {
  const homNay = ngayMay(); if (!chon.den) [chon.tu, chon.den] = khoangNgay("month");
  if (!dsNhom().some((n) => n.id === chon.nhom)) chon.nhom = "";
  const doan = (k, ds) => h("div.doan", { role: "radiogroup", "aria-label": T({ ky: "period", hinh: "shape", giay: "length", nen: "look" }[k]) }, ds.map(([g, c]) => h("button", { type: "button", role: "radio", "data-gt": String(g), "aria-checked": String(chon[k] === g), onclick: (e) => {
    chon[k] = g; e.currentTarget.parentNode.querySelectorAll("button").forEach((x) => x.setAttribute("aria-checked", x === e.currentTarget)); if (k === "ky") $("#tuChon", goc).hidden = g !== "custom"; tinhLai(); } }, c)));
  const o = (n, ...c) => h("div.o", {}, h("span", {}, T(n)), c), ngay = (k, n) => h("label.o", {}, h("span", {}, T(n)), h("input", { type: "date", value: chon[k], max: homNay, min: "2000-01-01", onchange: (e) => { chon[k] = e.target.value; tinhLai(); } }));
  goc = h("div.manVideo", {}, h("div.khungXem", {}, h("canvas", { width: 960, height: 540, id: "xem" }), h("video", { id: "phat", preload: "auto", controls: true, playsinline: true, hidden: true })),
    h("div.bangChon", {}, h("fieldset", { id: "chon" }, o("period", doan("ky", [["week", T("week")], ["month", T("month")], ["year", T("year")], ["custom", T("custom")]])),
      h("div.cot2", { id: "tuChon", hidden: chon.ky !== "custom" }, ngay("tu", "from"), ngay("den", "to")),
      h("label.o", {}, h("span", {}, T("group")), h("select", { onchange: (e) => { chon.nhom = e.target.value; tinhLai(); } }, h("option", { value: "" }, T("allGroups")), dsNhom().map((n) => h("option", { value: n.id, selected: n.id === chon.nhom }, n.ten)))),
      o("shape", doan("hinh", [["ngang", T("wide")], ["doc", T("tall")]])), o("length", doan("giay", [15, 30, 60].map((g) => [g, T("secs", g)]))), o("look", doan("nen", [["toi", T("dark")], ["sang", T("light")]])),
      h("label.bat", { title: T("hideHint") }, h("input", { type: "checkbox", id: "an", checked: chon.an, onchange: (e) => { chon.an = e.target.checked; tinhLai(); } }), T("hideTitles"))),
      h("p.mo", { id: "tinVideo", role: "status" }),
      h("div.haiNut", {}, h("button", { type: "button", id: "chieu", onclick: chieuThu }, T("play")), h("button.chinh", { type: "button", id: "xuat", onclick: xuat }, T("export"))),
      h("div", { id: "chay", hidden: true }, h("progress", { id: "tienDo", max: 1, value: 0 }), h("div.cuoi", {}, h("span.mo", { id: "phanTram" }), h("button", { type: "button", id: "dung", onclick: () => huy?.abort() }, T("stop")))),
      h("div", { id: "kq", role: "status", hidden: true }, h("h3"), h("p.mo.chonDuoc"), h("button", { type: "button", id: "moThuMuc" }, T("openFolder")))));
  noi.append(goc); tinhLai();
}
// Rời màn: dừng xuất dở, nhả bộ nhớ video
export function dongVideo() { if (!goc) return; huy?.abort(); huy = null; ngungChieu(); lan++; goc = kb = null; if (linkVideo) { URL.revokeObjectURL(linkVideo); linkVideo = ""; } }
