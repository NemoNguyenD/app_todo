// Khung app: thanh trái, bảng 4 cột, các danh sách Backlog / Pending / Cancelled
import { h, $, hinh, nhanPhim, tMac } from "./dom.js";
import { T, datNgonNgu } from "./chu.js";
import { kho, taiKho, lam, khiDoi, cotViec, dsNhom, coReview, xoaHan, luuCaiDat, nghe, taiLai, xongHang, goi } from "./kho.js";
import { COT, taoViec, chuyenViec, cotCu, datKet } from "./viec.js";
import { napLinhVat, spanLinhVat, boCua } from "./linh-vat.js";
import { veThe, dauThe, nhanCot, coSoc, conNhac } from "./the.js";
import { bao, baoLoi, hoi, lamHoanTac } from "./hop.js";
import { batKeo, donTha } from "./keo.js";
import { chup, dien, dungHet, apDungMuc, theoDoi, mucHieuUng } from "./hoat-hinh.js";
import { moViec, moNhom, moCaiDat, veLaiChiTiet, moNhac, khiMoTuNhac } from "./chi-tiet.js";
import { moVideo, dongVideo } from "./man-video.js";
import { moLich, veLich, dongLich, goThem } from "./lich.js";

const man = { xem: "bang", nhom: null, tim: "", them: null, hien: {} };
const MOI_LAN = 50;
const boDau = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();
const cacCot = () => COT.filter((c) => c !== "rev" || coReview());
const boCuaViec = (id) => { const n = kho.nhom.get(kho.viec.get(id)?.nhom_id); return n ? boCua(n) : ""; };

/* ---------- Thao tác ---------- */
async function chay(tt, chu) { try { const id = await lam(tt); if (id && chu) bao(chu, { id }); return id; } catch (e) { baoLoi(e); veLai(); return null; } }
function chuyen(id, den, truocId) {
  if (kho.viec.get(id)?.trang_thai === den && truocId === undefined) return;
  const cung = kho.viec.get(id)?.trang_thai === den;
  return chay(() => {
    const v = kho.viec.get(id); if (!v) return null;
    const ds = cotViec(den, id);
    let i = truocId ? ds.findIndex((x) => x.id === truocId) : 0;
    if (truocId === null) { // thả cuối danh sách đang thấy: đứng ngay sau thẻ cuối đang thấy
      const thay = ds.filter(khop).slice(0, man.hien[den] || MOI_LAN).at(-1); i = thay ? ds.indexOf(thay) + 1 : ds.length;
    }
    i = Math.max(0, i);
    if (cung && cotViec(den).findIndex((x) => x.id === id) === i) return null; // thả lại đúng chỗ cũ
    return chuyenViec(v, den, ds, i);
  }, cung ? null : den === "done" ? T("tDone") : T("tMoved", nhanCot(den)));
}
const tick = (id) => { const v = kho.viec.get(id); if (v) chuyen(id, v.trang_thai === "done" ? cotCu(v, coReview()) : "done"); };
const huyViec = (id) => chay(() => { const v = kho.viec.get(id); return v && chuyenViec(v, "huy", cotViec("huy", id)); }, T("tCancelled"));
async function ketViec(id) {
  const v = kho.viec.get(id); if (!v) return;
  const l = await hoi({ ten: T("whyPending"), nhap: v.ly_do, goiY: T("whyPh"), dongY: T("setPending") });
  if (l !== null) chay(() => datKet(kho.viec.get(id), l), T("tPending"));
}
const mo = (id) => moViec(id, { chuyen, huyViec });
async function xoa(id) {
  const v = kho.viec.get(id);
  if (await hoi({ ten: T("delTitle", v.ten), noi: T("delBody"), dongY: T("deleteForever"), bo: T("keep"), nguyHiem: true })) try { await xoaHan(id); bao(T("tDeleted")); } catch (e) { baoLoi(e); }
}

/* ---------- Vẽ ---------- */
function khop(v) {
  if (man.nhom && (man.nhom === "khong" ? v.nhom_id : v.nhom_id !== man.nhom)) return false;
  return !man.tim || boDau(`${v.ten} ${v.ghi_chu} ${v.ly_do}`).includes(boDau(man.tim));
}
const the = new Map(); // id → {dau, e}: thẻ không đổi thì dùng lại
function layThe(v) { const dau = dauThe(v), c = the.get(v.id); if (c?.dau === dau) return c.e; const e = veThe(v); the.set(v.id, { dau, e }); return e; }
function dongBo(o, moi) { moi.forEach((e, i) => { if (o.children[i] !== e) o.insertBefore(e, o.children[i] || null); }); while (o.children.length > moi.length) o.lastChild.remove(); }

function veTrai() {
  const dem = (f) => [...kho.viec.values()].filter(f).length, muc = (xem, ic, chu, so, dich) => h("button.muc", { "aria-current": man.xem === xem ? "page" : null, "data-dich": dich, onclick: () => { man.xem = xem; man.them = null; dungHet(); veLai(true); } }, hinh(ic), chu, so ? h("b", {}, so) : null);
  $("#trai").replaceChildren(h("div.hieu", {}, "Todo Reel"),
    h("nav", {}, muc("bang", "bang", T("board")), muc("lich", "lich", T("calendar")), muc("backlog", "backlog", T("backlog"), dem((v) => v.trang_thai === "backlog"), "backlog"), muc("pending", "pending", T("pending"), dem(dangKet), "pending"), muc("huy", "huy", T("cancelled"), dem((v) => v.trang_thai === "huy"), "huy"), muc("video", "video", T("video"))),
    h("div.nhanNhom", {}, T("groups"), h("button.vuong", { "aria-label": T("newGroup"), title: T("newGroup"), onclick: () => moNhom() }, hinh("cong"))),
    h("div.dsNhom", {}, dsNhom().map((n) => {
      const cua = cotViec("prog").concat(cotViec("rev")).filter((v) => v.nhom_id === n.id), lamDo = cua.find((v) => !v.ket), kt = cua.find((v) => v.ket) || [...kho.viec.values()].find((v) => v.nhom_id === n.id && dangKet(v));
      return h(`div.nhomMuc${man.nhom === n.id ? ".chon" : ""}`, {}, h("button", { "aria-pressed": String(man.nhom === n.id), onclick: () => { man.nhom = man.nhom === n.id ? null : n.id; if (man.xem === "video") man.xem = "bang"; veLai(); } },
        spanLinhVat(boCua(n), lamDo ? (lamDo.trang_thai === "prog" ? "lam" : "dung") : "ngu", 1), h("span.chu", {}, h("span", { style: `--m:${n.mau}` }, n.ten), h("small", {}, lamDo ? lamDo.ten : kt ? (kt.ly_do ? T("pendingBadge", kt.ly_do) : T("pendingOnly")) : T("resting")))),
        h("button.vuong.sua", { "aria-label": `${T("editGroup")}: ${n.ten}`, title: T("editGroup"), onclick: () => moNhom(n.id) }, hinh("but")));
    })),
    h("button.muc.cd", { onclick: () => moCaiDat(doiCaiDat) }, hinh("caiDat"), T("settings")));
}
const dangKet = (v) => v.ket && !["done", "huy"].includes(v.trang_thai);

function veDau() {
  const ten = { bang: "board", lich: "calendar", backlog: "backlog", pending: "pending", huy: "cancelled", video: "video" }[man.xem], n = kho.nhom.get(man.nhom);
  $("#tenMan").textContent = T(ten); $("#tim").placeholder = T("search"); $("#tim").setAttribute("aria-label", T("search"));
  $("#tim").hidden = man.xem === "video";
  $("#loc").replaceChildren(...(n && man.xem !== "video" ? [h("button.locNhom", { style: `--m:${n.mau}`, "aria-label": T("allGroups"), onclick: () => { man.nhom = null; veLai(); } }, n.ten, hinh("dong"))] : []));
  $("#dangLam").textContent = man.xem === "bang" ? T("inProgressN", cotViec("prog").length) : "";
  $("#nen").setAttribute("aria-label", T("theme")); $("#nen").title = T("theme"); $("#moi").textContent = T("newTodo");
}

let khung = ""; // khung cột chỉ dựng lại khi đổi màn hoặc đổi số cột
function veLai(doiMan) {
  veTrai(); veDau(); veLaiChiTiet();
  const g = $("#giua"), k = JSON.stringify([man.xem, cacCot()]);
  if (man.xem !== "video") dongVideo();
  if (man.xem !== "lich") dongLich();
  if (k !== khung || doiMan === "chu") {
    khung = k; g.className = man.xem;
    if (man.xem === "video") { g.replaceChildren(); moVideo(g); return; }
    if (man.xem === "lich") return moLich(g, { khop, mo, tick, nhom: () => (kho.nhom.has(man.nhom) ? man.nhom : null) });
    const o = (c) => h(`section.cot.${c}`, { "data-dich": c }, h("header", {}), h("div.oThem"), h("div.ds"), h("div.trong"));
    g.replaceChildren(...(man.xem === "bang" ? cacCot() : [man.xem]).map(o));
  }
  if (man.xem === "video") return;
  if (man.xem === "lich") return veLich();
  const coId = document.activeElement?.closest?.(".the")?.dataset.id, coLam = document.activeElement?.dataset?.lam;
  for (const o of g.children) veCot(o, o.dataset.dich);
  if (coId && document.activeElement === document.body) $(`.the[data-id="${coId}"] [data-lam="${coLam || "mo"}"]`)?.focus();
  for (const id of the.keys()) if (!kho.viec.has(id)) the.delete(id);
}
function veCot(o, c) {
  const tat = c === "pending" ? COT.concat("backlog").flatMap((x) => cotViec(x)).filter(dangKet) : cotViec(c), ds = tat.filter(khop), hien = man.hien[c] || MOI_LAN;
  if (man.xem === "bang") $("header", o).replaceChildren(h(`i.tt.${c}`), h("h2", {}, nhanCot(c)), h("span", {}, ds.length), h("button.vuong", { "aria-label": T("addTo", nhanCot(c)), title: T("addTo", nhanCot(c)), onclick: () => moThem(c) }, hinh("cong")));
  veOThem($(".oThem", o), c);
  dongBo($(".ds", o), ds.slice(0, hien).map((v) => (man.xem === "bang" ? layThe(v) : veHang(v))));
  const t = $(".trong", o), chu = ds.length ? "" : man.tim ? T("noMatch", man.tim) : T({ backlog: "emptyBacklog", pending: "emptyPending", huy: "emptyCancelled" }[c] || "emptyCol");
  t.replaceChildren(...(ds.length > hien ? [h("button", { onclick: () => { man.hien[c] = hien + MOI_LAN; veLai(); } }, T("more", Math.min(MOI_LAN, ds.length - hien)))] : chu && man.them !== c ? [chu] : []));
}
function veHang(v) { // 1 dòng trong Backlog / Pending / Cancelled
  const e = layThe(v).cloneNode(true); e.classList.add("hang"); e.querySelector(".soc")?.remove();
  if (v.trang_thai === "huy") e.querySelector(".tick").replaceWith(h("i.tt.huy"));
  if (man.xem === "pending") $(".duoi", e).prepend(h("span", {}, nhanCot(v.trang_thai)));
  const n = (chu, f, lop = "") => h(`button${lop}`, { onclick: f }, chu);
  e.append(h("div.nut", {}, man.xem === "backlog" ? n(T("moveTodo"), () => chuyen(v.id, "todo")) : man.xem === "pending" ? n(T("resume"), () => chay(datKet(v, null), T("tResumed")))
    : [n(T("restore"), () => chuyen(v.id, cotCu(v, coReview()))), n(T("deleteForever"), () => xoa(v.id), ".nhe")]));
  return e;
}

function veVaDien(ds, hoan) { // kho vừa đổi: vẽ lại rồi diễn hoạt hình từ vị trí cũ
  const co = man.xem === "bang" && ds.length && mucHieuUng() !== "tat" && !document.hidden, truoc = co ? chup() : null, tha = donTha();
  veLai();
  if (co) dien(truoc, ds, { tha, hoan, boDo: boCuaViec });
}

/* ---------- Thêm nhanh ---------- */
function moThem(c) { if (man.xem === "lich" && c === "todo") return goThem(); if (man.xem !== (c === "backlog" ? "backlog" : "bang")) man.xem = c === "backlog" ? "backlog" : "bang"; man.them = c; veLai(); $(`[data-dich="${c}"] .oThem input`)?.focus(); }
function veOThem(o, c) {
  const can = c === "backlog" || man.them === c;
  if (!can) return o.replaceChildren();
  if (o.firstChild) { o.firstChild.placeholder = T("addPh"); return; }
  const i = h("input", { placeholder: T("addPh"), maxlength: 300, "aria-label": T("addTo", nhanCot(c)) });
  const them = () => {
    const ten = i.value.replace(/\s+/g, " ").trim(); if (!ten) return false;
    i.value = ""; if (man.tim) { man.tim = ""; $("#tim").value = ""; }
    chay(() => taoViec(ten, c, cotViec(c), { nhom: kho.nhom.has(man.nhom) ? man.nhom : null }), T("tAdded", nhanCot(c))).then((k) => { if (!k && !i.value) i.value = ten; }); // ghi lỗi thì trả chữ lại
    return true;
  };
  i.onkeydown = (e) => { if (e.isComposing) return; if (e.key === "Enter") { e.preventDefault(); them(); } if (e.key === "Escape") { e.stopPropagation(); i.value = ""; man.them = null; veLai(); } };
  i.onblur = () => { if (!document.hasFocus()) return; them(); if (c !== "backlog" && man.them === c) { man.them = null; setTimeout(() => veLai()); } }; // bấm ra ngoài: chữ đã gõ vẫn được lưu
  o.replaceChildren(i);
}

/* ---------- Cài đặt, nền ---------- */
const mayToi = matchMedia("(prefers-color-scheme: dark)");
function doiCaiDat() { datNgonNgu(kho.caiDat.ngonNgu); apDungMuc(); const n = kho.caiDat.nen || "may"; document.documentElement.dataset.nen = n === "may" ? (mayToi.matches ? "toi" : "sang") : n; veLai("chu"); }
mayToi.addEventListener("change", doiCaiDat);

/* ---------- Bấm, phím ---------- */
function gan() {
  document.documentElement.classList.toggle("mac", tMac);
  document.querySelectorAll("#dau button, #dau input").forEach(nhanPhim);
  $("#giua").addEventListener("click", (e) => {
    const t = e.target.closest(".the"); if (!t || e.target.closest(".nut")) return;
    if (e.target.closest(".tick")) tick(t.dataset.id); else if (kho.viec.get(t.dataset.id)?.trang_thai !== "huy") mo(t.dataset.id);
  });
  $("#giua").addEventListener("keydown", (e) => {
    const t = e.target.closest(".the"), id = t?.dataset.id; if (!id || !e.target.matches(".ten") || e.ctrlKey || e.altKey) return;
    const v = kho.viec.get(id);
    if (e.key === " ") { e.preventDefault(); if (v.trang_thai !== "huy") tick(id); }
    const huong = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (huong && man.xem === "bang") { e.preventDefault(); const c = cacCot(), d = c[c.indexOf(v.trang_thai) + huong]; if (d) chuyen(id, d).then(() => $(`.the[data-id="${id}"] .ten`)?.focus()); }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); $(".ten", (e.key === "ArrowDown" ? t.nextElementSibling : t.previousElementSibling) || t)?.focus(); }
  });
  $("#tim").oninput = (e) => { man.tim = e.target.value.trim(); man.hien = {}; veLai(); };
  $("#tim").onkeydown = (e) => { if (e.key === "Escape") { e.target.value = man.tim = ""; veLai(); } };
  $("#moi").onclick = () => moThem(man.xem === "backlog" ? "backlog" : "todo");
  $("#nen").onclick = () => luuCaiDat("nen", document.documentElement.dataset.nen === "toi" ? "sang" : "toi").then(doiCaiDat, baoLoi);
  addEventListener("keydown", (e) => {
    const go = e.target.matches?.("input, textarea, select"), hop = $("dialog[open]");
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z" && !go) { e.preventDefault(); lamHoanTac(); }
    if (go || hop || e.ctrlKey || e.metaKey || e.altKey || document.body.classList.contains("keo")) return;
    if (e.key.toLowerCase() === "n") { e.preventDefault(); $("#moi").click(); }
    if (e.key === "/") { e.preventDefault(); $("#tim").focus(); }
  });
  batKeo($("#giua"), { boDo: boCuaViec, tha: (id, dich, truoc) => {
    const tt = kho.viec.get(id)?.trang_thai;
    if (dich === "huy") return tt !== "huy" && huyViec(id);
    if (dich === "pending") { if (man.xem !== "pending" && !["done", "huy"].includes(tt)) ketViec(id); return null; }
    return chuyen(id, dich, dich === "backlog" && man.xem !== "backlog" ? undefined : truoc);
  } });
  let co = coSoc(); addEventListener("resize", () => { if (co !== coSoc()) { co = coSoc(); veLai(); } });
  // Qua nửa đêm: "Today", "quá hạn" phải đổi theo
  const mocGio = () => `${new Date().toDateString()} ${[...kho.viec.values()].filter(conNhac).length}`; // giờ nhắc đã qua thì bỏ chuông trên thẻ
  let hn = mocGio(); setInterval(() => { const m = mocGio(); if (m !== hn) { hn = m; veLai(); } }, 20000);
  matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener("change", () => veLai("chu"));
}

/* ---------- Phần lõi gọi: nhắc giờ, khay, đóng cửa sổ ---------- */
async function lamLenh() { const l = await goi("lay_lenh"); if (l === "them") { document.querySelectorAll("dialog[open]").forEach((d) => d.close()); moThem("todo"); } if (l === "nhac") moNhac(); }
const dangBan = () => document.body.classList.contains("keo") || (document.hasFocus() && document.activeElement?.matches("input:not([type=checkbox]), textarea"));
const nhacKhiRanh = () => (dangBan() ? setTimeout(nhacKhiRanh, 1000) : moNhac()); // đang gõ hoặc đang kéo thì đợi xong mới hiện hộp nhắc
let xinO = 0; // đang xuất video mà bấm X: lần đầu chỉ nhắc
async function dongCuaSo() {
  if ($("#chay") && !$("#chay").hidden && Date.now() - xinO > 8000) { xinO = Date.now(); bao(T("exporting"), { loi: true }); return goi("dong_tra_loi", { dong: false }); }
  document.activeElement?.blur?.(); await xongHang(); // chữ đang gõ dở vẫn được lưu
  goi("dong_tra_loi", { dong: true });
}
async function ganLoi() {
  khiMoTuNhac(mo);
  await Promise.all([nghe("nhac", (ds) => { kho.caiDat.nhacCho = JSON.stringify(ds); veLai(); nhacKhiRanh(); }), nghe("tai_lai", () => taiLai().then(moNhac, baoLoi)), nghe("lenh", () => lamLenh().catch(baoLoi)), nghe("dong", dongCuaSo)]);
  moNhac(); await lamLenh();
}

try {
  await Promise.all([napLinhVat(), ...[500, 600, 800].map((d) => document.fonts.load(`${d} 20px "Inter Reel"`, "Việc"))]);
  const d = await taiKho();
  khiDoi(veVaDien); theoDoi(() => bao(T("tLighter"))); gan(); doiCaiDat();
  document.body.classList.add("san");
  ganLoi().catch(baoLoi);
  if (d.loiSaoLuu) bao(`${T("errBackup")}: ${d.loiSaoLuu}`, { loi: true });
} catch (e) {
  document.body.classList.add("san");
  $("#giua").replaceChildren(h("div.hong", { role: "alert" }, spanLinhVat("", "ngu", 3), h("h2", {}, T("errOpen")), h("p.mo.chonDuoc", {}, String(e?.message || e)), h("p.mo", {}, T("errOpenHint"))));
}
