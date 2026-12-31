export const $ = (s, g = document) => g.querySelector(s);
export const tMac = /^Mac/.test(navigator.platform);
// WebKit trên Mac chỉ cho nút nhận tiêu điểm (bấm chuột, phím Tab) khi có tabindex ghi rõ; Windows vốn đã vậy
export const nhanPhim = (e) => { if (tMac && e.matches("button, select, input") && !e.hasAttribute("tabindex")) e.tabIndex = 0; return e; };
// h("button.lop", {onclick, "aria-label"}, con...). Chữ luôn vào dạng text, không bao giờ thành HTML.
export function h(the, tt = {}, ...con) {
  const [ten, ...lop] = the.split("."), e = document.createElement(ten || "div");
  if (lop.length) e.className = lop.join(" ");
  for (const [k, v] of Object.entries(tt)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith("on") || k === "value" || k === "checked" || k === "disabled") e[k] = v;
    else if (k === "style") e.style.cssText = v;
    else e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...con.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return nhanPhim(e);
}
const HINH = {
  bang: '<rect x="2" y="2" width="4" height="11" rx="1"/><rect x="9" y="2" width="4" height="7" rx="1"/>', backlog: '<path d="M2 4h11M2 8h11M2 12h7"/>',
  pending: '<path d="M5 3v9M10 3v9"/>', huy: '<circle cx="7.5" cy="7.5" r="5.5"/><path d="M3.8 11.2l7.4-7.4"/>', video: '<rect x="1.5" y="3" width="8.5" height="9" rx="1.5"/><path d="M10 7l3.5-2.5v6z"/>',
  caiDat: '<path d="M2 4.5h6M11 4.5h2M2 10.5h2M7 10.5h6"/><circle cx="9.5" cy="4.5" r="1.6"/><circle cx="5.5" cy="10.5" r="1.6"/>', cong: '<path d="M7.5 3v9M3 7.5h9"/>', dong: '<path d="M4 4l7 7M11 4l-7 7"/>', nen: '<circle cx="7.5" cy="7.5" r="5.5"/><path d="M7.5 2a5.5 5.5 0 010 11z" fill="currentColor"/>',
  lich: '<rect x="2" y="3" width="11" height="10" rx="1.5"/><path d="M2 6.4h11M5 1.6v2.6M10 1.6v2.6"/>',
  chuong: '<path d="M7.5 2.2a3.4 3.4 0 00-3.4 3.4c0 3-1.4 4-1.4 4.6h9.6c0-.6-1.4-1.6-1.4-4.6a3.4 3.4 0 00-3.4-3.4zM6.2 12.3a1.4 1.4 0 002.6 0"/>',
  but: '<path d="M3 12l.6-2.6 6.9-6.9 2 2-6.9 6.9z"/>',
};
export function hinh(ten) { const s = document.createElement("span"); s.className = "ic"; s.innerHTML = `<svg viewBox="0 0 15 15" aria-hidden="true">${HINH[ten]}</svg>`; return s; }
