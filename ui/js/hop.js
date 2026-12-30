// Hộp thoại + thông báo nhỏ có nút Hoàn tác
import { h, $, hinh } from "./dom.js";
import { T } from "./chu.js";
import { hoanTac } from "./kho.js";

export function moHop(lop, noiDung, { khiDong } = {}) {
  const d = h(`dialog.hop.${lop}`, { "aria-labelledby": "hopTen" }, noiDung);
  document.body.append(d);
  let nhan = false; // chỉ đóng khi bấm VÀ thả đều ở nền, tránh mất hộp lúc bôi đen chữ kéo ra ngoài
  d.addEventListener("pointerdown", (e) => (nhan = e.target === d));
  d.addEventListener("click", (e) => { if (e.target === d && nhan) d.close(); });
  d.addEventListener("close", () => { khiDong?.(d.returnValue); d.remove(); });
  d.showModal();
  return d;
}
export const nutDong = () => h("button.vuong", { type: "button", "aria-label": T("close"), onclick: (e) => e.target.closest("dialog").close() }, hinh("dong"));

// Hỏi 1 câu. nhap: có ô nhập → trả về chữ; không → trả về true. Bỏ qua → null
export function hoi({ ten, noi, nhap, goiY, dongY, bo = T("close"), nguyHiem }) {
  return new Promise((r) => {
    const o = nhap !== undefined && h("input", { value: nhap, placeholder: goiY, maxlength: 200, "aria-label": ten });
    let kq = null;
    const f = h("form", { method: "dialog", onsubmit: () => (kq = o ? o.value : true) }, h("h2", { id: "hopTen" }, ten), noi && h("p.mo", {}, noi), o,
      h("div.cuoi", {}, h("button", { type: "button", onclick: (e) => e.target.closest("dialog").close() }, bo), h(`button.${nguyHiem ? "nguy" : "chinh"}`, { type: "submit" }, dongY)));
    moHop("nho", f, { khiDong: () => r(kq) });
    if (o) o.select(); else $("button", f).focus();
  });
}

let hen = 0;
export function bao(chu, { id, loi } = {}) {
  const b = $("#bao"); clearTimeout(hen);
  b.replaceChildren(h("span", {}, chu)); b.className = loi ? "hien loi" : "hien";
  if (id) b.append(h("button", { onclick: () => lamHoanTac(id) }, T("undo")));
  // Hộp thoại đang mở thì nằm trên cùng của trang, phải chuyển thông báo vào trong mới thấy
  ([...document.querySelectorAll("dialog[open]")].at(-1) || document.body).append(b);
  hen = setTimeout(() => (b.className = ""), loi ? 9000 : 6000);
}
document.addEventListener("close", (e) => { if (e.target.contains?.($("#bao"))) document.body.append($("#bao")); }, true);
export async function lamHoanTac(id) {
  try { bao((await hoanTac(id)) ? T("tUndone") : T("tNothing")); } catch (e) { baoLoi(e); }
}
export const baoLoi = (e) => { console.warn(e); bao(`${T("errSave")}: ${e?.message || e}`, { loi: true }); };
