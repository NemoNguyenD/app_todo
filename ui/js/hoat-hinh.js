// Hoạt hình trên bảng. Dữ liệu đã lưu xong mới diễn, nên bấm tiếp lúc đang diễn không sao.
// 3 mức: day (sóc bê thẻ, pháo giấy) · nhe (thẻ trượt, sóc ngồi yên) · tat (không chuyển động)
import { $ } from "./dom.js";
import { kho } from "./kho.js";
import { spanLinhVat, spanChan } from "./linh-vat.js";

const itChuyenDong = matchMedia("(prefers-reduced-motion: reduce)"); // Windows: Settings → Accessibility → Animation effects
let tuGiam = false, khiGiam = () => {};
export function mucHieuUng() { const m = kho.caiDat.hieuUng; return ["day", "nhe", "tat"].includes(m) ? m : itChuyenDong.matches ? "tat" : tuGiam ? "nhe" : "day"; }
export const apDungMuc = () => (document.documentElement.dataset.hieu = mucHieuUng());
export function theoDoi(f) { khiGiam = f; itChuyenDong.addEventListener("change", apDungMuc); }

/* ---------- Đo độ mượt: 2 lần diễn liền dưới 24 khung/giây thì tự xuống mức nhẹ ---------- */
let cham = 0, dangDo = false;
function doMuot(ms) {
  if (dangDo || kho.caiDat.hieuUng || mucHieuUng() !== "day") return;
  dangDo = true; let n = 0; const bat = performance.now();
  const khung = () => {
    const qua = performance.now() - bat; n++;
    if (qua < ms) return requestAnimationFrame(khung);
    dangDo = false;
    if (document.hidden) return;
    danhGiaMuot((n * 1000) / qua);
  };
  requestAnimationFrame(khung);
}
export function danhGiaMuot(fps) { cham = fps < 24 ? cham + 1 : 0; if (cham >= 2 && !tuGiam) { tuGiam = true; apDungMuc(); khiGiam(); } }

/* ---------- Chụp vị trí trước khi vẽ lại, rồi diễn từ vị trí cũ sang mới ---------- */
const bay = new Map(); // id → hàm kết thúc ngay
const cacThe = () => document.querySelectorAll("#giua.bang .the[data-id]");
export function chup() { const m = new Map(); for (const e of cacThe()) { const r = e.getBoundingClientRect(); if (r.width) m.set(e.dataset.id, { r, e, cot: e.closest(".cot").dataset.dich }); } return m; }
const thay = (r) => r.bottom > 0 && r.top < innerHeight;
// Thẻ nằm khuất trong cột đã cuộn: coi như ở mép trên/dưới của cột
function kepVaoCot(r, cot) { const o = $(`.cot[data-dich="${cot}"] .ds`)?.getBoundingClientRect(); if (!o) return r; const top = Math.min(Math.max(r.top, o.top), Math.max(o.top, innerHeight - 70)); return { left: r.left, top, width: r.width, height: r.height }; }

// ds: các thay đổi kho vừa ghi. tha: { id, r } nếu vừa thả chuột. boDo(id) → bộ đồ
export function dien(truoc, ds, { tha, hoan, boDo }) {
  const muc = mucHieuUng(); if (muc === "tat") return;
  const doi = new Map(); for (const d of ds) if (d.bang === "viec") doi.set(d.id, d);
  for (const id of doi.keys()) { bay.get(id)?.(); $(`.mung[data-cua="${id}"]`)?.remove(); }
  const moi = new Map(); for (const e of cacThe()) { e.getAnimations().forEach((a) => a.id === "don" && a.cancel()); moi.set(e.dataset.id, e); }
  for (const [id, e] of moi) {
    const cu = truoc.get(id), d = doi.get(id);
    if (bay.has(id)) { e.style.opacity = "0"; continue; }
    const r = e.getBoundingClientRect(); if (!r.width) continue;
    const cot = e.closest(".cot").dataset.dich;
    if (tha?.id === id) { truot(e, tha.r, r, 170); if (d && xong(d) && !hoan) an(e, id, boDo(id)); continue; }
    if (d && cu && cu.cot !== cot) { be(id, e, kepVaoCot(cu.r, cu.cot), kepVaoCot(r, cot), boDo(id), () => xong(d) && !hoan && an(e, id, boDo(id))); continue; }
    if (cu && cu.cot === cot) { if (Math.abs(cu.r.top - r.top) > 1 && (thay(cu.r) || thay(r))) truot(e, cu.r, r, 210); continue; }
    if (d && !cu && !truocCo(d)) e.animate([{ opacity: 0, transform: "scale(.92)" }, { opacity: 1, transform: "none" }], { duration: 170, easing: "ease-out", id: "don" });
  }
  // Rời bảng (Backlog, Cancelled): sóc bê về mục ở thanh trái
  for (const [id, d] of doi) {
    const cu = truoc.get(id), dich = d.sau && $(`.muc[data-dich="${d.sau.trang_thai}"]`);
    if (cu && !moi.has(id) && dich && tha?.id !== id && thay(cu.r)) { const m = dich.getBoundingClientRect(); be(id, null, kepVaoCot(cu.r, cu.cot), { left: m.left, top: m.top, width: cu.r.width, height: cu.r.height }, boDo(id), null, cu.e, true); }
  }
}
const truocCo = (d) => !!d.truoc && ["todo", "prog", "rev", "done"].includes(d.truoc.trang_thai);
const xong = (d) => d.sau?.trang_thai === "done" && d.truoc?.trang_thai !== "done";
function truot(e, tu, den, ms) { e.animate([{ transform: `translate(${tu.left - den.left}px,${tu.top - den.top}px)` }, { transform: "none" }], { duration: ms, easing: "cubic-bezier(.2,.8,.3,1)", id: "don" }); }

// Dựng thẻ nổi: sóc đứng sau, 2 tay vịn mép trên, chân chạy phía dưới. Dùng chung với kéo thả
export function dungBong(the, bo, rong, coSoc = true) {
  const b = document.createElement("div"), ban = the.cloneNode(true);
  ban.querySelectorAll(".soc").forEach((s) => s.remove()); ban.removeAttribute("data-id"); ban.classList.remove("coSoc", "dangKeo"); ban.style.opacity = "";
  b.className = "bong"; b.style.width = `${rong}px`; b.setAttribute("aria-hidden", "true"); b.inert = true;
  b.append(...(coSoc ? [spanChan(2), spanLinhVat(bo, "om", 2, "soc om"), ban, spanLinhVat(bo, "om", 2, "soc om tay")] : [ban]));
  document.body.append(b);
  return b;
}
function be(id, e, tu, den, bo, khiToi, banThe = e, thuNho = false) {
  const day = mucHieuUng() === "day", b = dungBong(banThe, bo, tu.width, day), ms = day ? Math.min(760, 420 + Math.hypot(den.left - tu.left, den.top - tu.top) * 0.45) : 240, nga = den.left >= tu.left ? 3 : -3;
  if (e) e.style.opacity = "0";
  const v = (r, x) => `translate(${r.left}px,${r.top}px) ${x}`, giua = { left: (tu.left + den.left) / 2, top: (tu.top + den.top) / 2 - (day ? 34 : 0) };
  const a = b.animate(thuNho ? [{ transform: v(tu, "scale(1)"), opacity: 1 }, { transform: v(giua, "scale(.8)"), opacity: 1 }, { transform: v(den, "scale(.25)"), opacity: 0 }]
    : day ? [{ transform: v(tu, "rotate(0)") }, { transform: v(giua, `rotate(${nga}deg)`) }, { transform: v(den, "rotate(0)") }] : [{ transform: v(tu, "") }, { transform: v(den, "") }], { duration: ms, easing: "ease-in-out", fill: "both" });
  let het = false;
  const ket = (tuNhien) => {
    if (het) return; het = true; bay.delete(id); a.cancel(); b.remove();
    if (!e) return;
    e.style.opacity = ""; const nay = $(`#giua .the[data-id="${id}"]`); if (nay) nay.style.opacity = ""; // thẻ có thể đã được dựng lại lúc đang bay
    // Trong lúc bay, thẻ khác có thể đã chen vào: trượt nốt về đúng chỗ
    if (tuNhien === true && e.isConnected) { const r = e.getBoundingClientRect(); if (r.width && Math.abs(r.top - den.top) > 2 && thay(r)) truot(e, den, r, 170); khiToi?.(); }
  };
  bay.set(id, ket); a.onfinish = () => ket(true);
  setTimeout(() => ket(true), ms + 400); // phòng khi cửa sổ thu nhỏ, trình duyệt ngưng báo xong
  if (day) doMuot(ms);
}
export function dungHet() { for (const k of [...bay.values()]) k(); $("#phao")?.remove(); document.querySelectorAll(".mung").forEach((s) => s.remove()); }

/* ---------- Ăn mừng khi xong việc: sóc giơ tay + pháo giấy ---------- */
const MAU = ["#f0a92e", "#5aa9f5", "#e88bb0", "#4cc38f", "#8f7be8"];
let hat = [], ve = 0;
function an(e, id, bo) {
  if (mucHieuUng() !== "day" || !e.isConnected) return;
  const r = e.getBoundingClientRect(); if (!thay(r)) return;
  const s = spanLinhVat(bo, "xong", 1.5, "soc mung"); s.style.animationDelay = "0s"; s.style.left = `${r.right - parseFloat(s.style.width) - 8}px`; s.style.top = `${r.bottom - parseFloat(s.style.height) - 4}px`; s.dataset.cua = id;
  $(`.mung[data-cua="${id}"]`)?.remove(); document.body.append(s); setTimeout(() => s.remove(), 1500);
  for (let i = 0; i < 34; i++) { const g = -Math.PI / 2 + (Math.random() - 0.5) * 2.5, v = 190 + Math.random() * 330; hat.push({ x: r.left + r.width * (0.2 + Math.random() * 0.6), y: r.top + 16, vx: Math.cos(g) * v, vy: Math.sin(g) * v, q: Math.random() * 6, w: (Math.random() - 0.5) * 14, c: MAU[i % 5], s: 6 + Math.random() * 5, t: 0, d: 1 + Math.random() * 0.6 }); }
  if (!ve) vePhao();
}
function vePhao() {
  let c = $("#phao"); if (!c) { c = document.createElement("canvas"); c.id = "phao"; c.setAttribute("aria-hidden", "true"); document.body.append(c); }
  c.width = innerWidth; c.height = innerHeight;
  const x = c.getContext("2d"); let cu = performance.now();
  const khung = (nay) => {
    const dt = Math.min(0.05, (nay - cu) / 1000); cu = nay; x.clearRect(0, 0, c.width, c.height);
    for (const p of hat) { p.t += dt; p.vy += 780 * dt; p.vx *= 1 - 1.2 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.q += p.w * dt; x.save(); x.globalAlpha = Math.min(1, Math.max(0, (p.d - p.t) / 0.3)); x.translate(p.x, p.y); x.rotate(p.q); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * 0.66); x.restore(); }
    hat = hat.filter((p) => p.t < p.d);
    if (hat.length && c.isConnected) ve = requestAnimationFrame(khung); else { ve = 0; hat = []; c.remove(); }
  };
  ve = requestAnimationFrame(khung);
}
