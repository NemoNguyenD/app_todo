// 1 thẻ việc trên bảng
import { h, hinh } from "./dom.js";
import { T, vungNgay } from "./chu.js";
import { kho, buocCua, tenCot } from "./kho.js";
import { ngayMay, gioMay } from "./viec.js";
import { spanLinhVat, boCua, coPixel, O_RONG } from "./linh-vat.js";

export const nhanCot = (c) => tenCot()[c] || T(c);
export function han(s) { // {chu, tre}
  const n = new Date(), hn = ngayMay(n), mai = ngayMay(new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1)), qua = ngayMay(new Date(n.getFullYear(), n.getMonth(), n.getDate() - 1));
  const [y, t, d] = s.split("-").map(Number);
  const chu = s === hn ? T("today") : s === mai ? T("tomorrow") : s === qua ? T("yesterday") : new Intl.DateTimeFormat(vungNgay(), { month: "short", day: "numeric", ...(y !== n.getFullYear() ? { year: "numeric" } : {}) }).format(new Date(y, t - 1, d));
  return { chu, tre: s < hn };
}
export const khiNhac = (s) => { const [d, g] = s.split("T"); return d === ngayMay() ? g : `${han(d).chu} ${g}`; };
export const conNhac = (v) => !!v.nhac && !["done", "huy"].includes(v.trang_thai) && v.nhac > gioMay();
export const cotUuTien = (n) => { const s = h("span.uu", { role: "img", "aria-label": `${T("priority")}: ${T("p" + n)}` }); for (let i = 1; i <= 3; i++) s.append(h("i", i <= n ? { class: "co" } : {})); return s; };
export const nutTick = (v) => { const x = v.trang_thai === "done"; return h("button.tick", { "data-lam": "tick", "aria-label": T(x ? "markUndone" : "markDone", v.ten) }, h(`i.tt.${v.trang_thai}`)); };

// Cột hẹp thì linh vật nhỏ lại, nhường chỗ cho chữ
export const coSoc = () => ((innerWidth - (innerWidth <= 1020 ? 196 : 226) - 72) / 4 - O_RONG * coPixel(1.5) >= 163 ? 1.5 : 1);
export function dauThe(v) { const b = buocCua(v.id), n = kho.nhom.get(v.nhom_id); return JSON.stringify([v.ten, v.trang_thai, v.ket, v.ly_do, v.uu_tien, v.han, (v.han || v.nhac) && ngayMay(), conNhac(v) && v.nhac, n?.ten, n?.mau, n?.trang_phuc, coSoc(), b.length, b.filter((x) => x.xong).length, document.documentElement.lang, devicePixelRatio]); }
export function veThe(v) {
  const n = kho.nhom.get(v.nhom_id), b = buocCua(v.id), xong = b.filter((x) => x.xong).length, lam = v.trang_thai === "prog" || v.trang_thai === "rev";
  const e = h(`article.the.${v.trang_thai}`, { "data-id": v.id });
  const chu = b.length ? T("steps", xong, b.length) : v.trang_thai === "rev" ? T("ready") : lam ? T("working") : "";
  const tl = b.length ? xong / b.length : 0, d = v.han && v.trang_thai !== "done" ? han(v.han) : null;
  e.append(nutTick(v), h("div.than", {},
    h("button.ten", { "data-lam": "mo", title: v.ten }, v.ten),
    chu && v.trang_thai !== "done" && h("div.phu", {}, chu),
    b.length && v.trang_thai !== "done" ? h("div.thanh", {}, h("i", { style: `width:${tl * 100}%` })) : null,
    v.ket ? h("div.ket", {}, v.ly_do ? T("pendingBadge", v.ly_do) : T("pendingOnly")) : null,
    h("div.duoi", {}, v.uu_tien ? cotUuTien(v.uu_tien) : null, n && h("span.nhom", { style: `--m:${n.mau}` }, n.ten), d && h(`span${d.tre ? ".tre" : ""}`, {}, d.chu), conNhac(v) && h("span.nhac", { title: T("remind") }, hinh("chuong"), khiNhac(v.nhac)))));
  if (lam || v.ket) {
    const s = spanLinhVat(n ? boCua(n) : "", v.ket ? "ngu" : v.trang_thai === "prog" ? "lam" : "dung", coSoc(), "soc", v.id);
    e.classList.add("coSoc"); e.style.setProperty("--sw", s.style.width); e.style.setProperty("--sh", s.style.height); e.append(s);
  }
  if (!$duoi(e)) e.classList.add("gon");
  return e;
}
const $duoi = (e) => e.querySelector(".duoi").childNodes.length;
