// Hộp chi tiết 1 việc (tự lưu), hộp sửa nhóm, hộp Cài đặt
import { h, $, hinh } from "./dom.js";
import { T, vungNgay } from "./chu.js";
import { kho, lam, buocCua, dsNhom, cotViec, luuCaiDat, coReview, tenCot, goi, nhacXem, nhacCho } from "./kho.js";
import { suaViec, datKet, themBuoc, suaBuoc, luuNhom, xoaNhom, boDo, uuid, ngayMay, gioMay, chuyenViec } from "./viec.js";
import { moHop, nutDong, hoi, bao, baoLoi } from "./hop.js";
import { nhanCot, khiNhac } from "./the.js";
import { spanLinhVat, boCua, boDay, BO_DO } from "./linh-vat.js";
import { apDungMuc } from "./hoat-hinh.js";
import { coAm } from "./lich.js";

export const MAU = ["#4a8be0", "#ee6352", "#8a6ae0", "#3fae6a", "#e8619a", "#f0ab25", "#2aa7a7", "#a0714a", "#7d8796", "#c2467e"];
const chonDoan = (ten, ds, gt, khi) => h("div.doan", { role: "radiogroup", "aria-label": ten }, ds.map(([k, chu]) => h("button", { type: "button", role: "radio", "aria-checked": String(k === gt), onclick: (e) => { e.currentTarget.parentNode.querySelectorAll("button").forEach((x) => x.setAttribute("aria-checked", x === e.currentTarget)); khi(k); } }, chu)));
const o = (nhan, con) => h("label.o", {}, h("span", {}, nhan), con);

const sau = (phut) => gioMay(new Date(Date.now() + phut * 60000));
const luc = (ngay, gio) => { const d = new Date(); d.setDate(d.getDate() + ngay); return `${ngayMay(d)}T${gio}`; };
const cacGio = () => [[T("in1h"), sau(60)], ...(gioMay() < luc(0, "19:30") ? [[T("tonight"), luc(0, "20:00")]] : []), [T("tomorrow9"), luc(1, "09:00")]];

/* Hộp nhắc: các việc đã tới giờ hoặc đã lỡ mà chưa xem */
let hopNhac = null;
export function moNhac() {
  const con = () => nhacCho().map((c) => ({ ...c, v: kho.viec.get(c.id) })).filter((c) => c.v && c.v.nhac === c.nhac && !["done", "huy"].includes(c.v.trang_thai));
  const thua = nhacCho().map((c) => c.id).filter((id) => !con().some((c) => c.id === id)); if (thua.length) nhacXem(thua).catch(baoLoi); // đã xong, đã dời giờ, đã hủy
  if (!con().length) return hopNhac?.close();
  if (hopNhac) return hopNhac.ve();
  const than = h("div.trong"), xem = (id) => nhacXem([id]).catch(baoLoi);
  const lamRoi = async (id, tt, chu) => { try { const k = await lam(tt); await xem(id); bao(chu, { id: k }); } catch (e) { baoLoi(e); } moNhac(); };
  const d = moHop("nhacGio", than, { khiDong: () => { hopNhac = null; const ids = con().map((c) => c.id); if (ids.length) nhacXem(ids).catch(baoLoi); } });
  hopNhac = d;
  d.ve = () => { const ds = con(); than.replaceChildren(h("div.dauHop", {}, h("h2", { id: "hopTen" }, ds.length > 1 ? T("remindN", ds.length) : T("remindNow")), nutDong()),
    h("div.dsNhac", {}, ds.map(({ v, lo }) => { const hoan = (chu, g) => h("button", { type: "button", onclick: () => lamRoi(v.id, () => suaViec(kho.viec.get(v.id), { nhac: g() }), T("tRemind", khiNhac(g()))) }, chu);
      return h("article", {}, h("button.ten", { type: "button", onclick: () => { d.close(); moTuNhac(v.id); } }, v.ten), h(`p.mo${lo ? ".lo" : ""}`, {}, lo ? T("missedAt", khiNhac(v.nhac)) : khiNhac(v.nhac)),
        h("div.nut", {}, h("button.chinh", { type: "button", onclick: () => lamRoi(v.id, () => chuyenViec(kho.viec.get(v.id), "done", cotViec("done", v.id)), T("tDone")) }, T("done")), hoan(T("in10m"), () => sau(10)), hoan(T("in1h"), () => sau(60)), hoan(T("tomorrow9"), () => luc(1, "09:00")))); })),
    h("div.cuoi", {}, h("button", { type: "button", onclick: () => d.close() }, T("gotIt")))); };
  d.ve(); d.tabIndex = -1; d.focus(); // không đặt sẵn vào nút nào: đang gõ dở mà Enter thì không bấm nhầm Done
}
let moTuNhac = () => {}; // app.js gắn vào: mở hộp chi tiết
export const khiMoTuNhac = (f) => (moTuNhac = f);

let dangMo = null; // {id, ve}
export const veLaiChiTiet = () => dangMo?.ve();

export function moViec(id, { chuyen, huyViec }) {
  const lay = () => kho.viec.get(id), v = lay(); if (!v) return;
  const lamViec = async (tt, chu) => { try { const k = await lam(tt); if (k && chu) bao(chu, { id: k }); } catch (e) { baoLoi(e); d.ve(); } };
  const ten = h("textarea.ten", { rows: 1, maxlength: 300, "aria-label": T("title"), id: "hopTen" }, v.ten);
  const cao = () => { ten.style.height = "auto"; ten.style.height = `${ten.scrollHeight}px`; };
  ten.oninput = cao;
  ten.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); ten.blur(); } };
  ten.onblur = () => { const m = ten.value.replace(/\s+/g, " ").trim(), cu = lay(); if (!cu) return; if (!m) ten.value = cu.ten; else if (m !== cu.ten) lamViec(suaViec(cu, { ten: m })); ten.value = m || cu.ten; cao(); };
  const ghiChu = h("textarea.ghiChu", { rows: 4, maxlength: 20000, value: v.ghi_chu });
  ghiChu.onblur = () => { const cu = lay(); if (cu && ghiChu.value !== cu.ghi_chu) lamViec(suaViec(cu, { ghi_chu: ghiChu.value })); };
  const than = h("div.cot2"), dsBuoc = h("div.buoc"), dau = h("div.dauHop"), cuoi = h("div.cuoi");
  const them = h("input", { placeholder: T("addStep"), maxlength: 300, "aria-label": T("addStep") });
  them.onkeydown = (e) => { if (e.key !== "Enter") return; e.preventDefault(); const c = them.value.replace(/\s+/g, " ").trim(); if (!c) return; them.value = ""; lamViec(() => themBuoc({ id }, c, buocCua(id))); };
  them.onblur = () => { const c = them.value.replace(/\s+/g, " ").trim(); if (c) { them.value = ""; lamViec(() => themBuoc({ id }, c, buocCua(id))); } }; // gõ xong bấm ra ngoài vẫn lưu

  const veBuoc = () => {
    const co = dsBuoc.contains(document.activeElement) && document.activeElement.dataset.b;
    dsBuoc.replaceChildren(...buocCua(id).map((b) => {
      const i = h("input.chuBuoc", { value: b.ten, maxlength: 300, "aria-label": b.ten, "data-b": b.id });
      const luu = () => { const m = i.value.replace(/\s+/g, " ").trim(); if (!m) i.value = b.ten; else if (m !== b.ten && kho.buoc.has(b.id)) lamViec(suaBuoc(b, { ten: m })); };
      i.onblur = luu; i.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); i.blur(); } };
      return h(`div.dong${b.xong ? ".xong" : ""}`, {}, h("input", { type: "checkbox", checked: !!b.xong, "aria-label": b.ten, onchange: () => lamViec(suaBuoc(b, { xong: b.xong ? 0 : 1 })) }), i,
        h("button.vuong", { type: "button", "aria-label": T("removeStep", b.ten), onmousedown: (e) => e.preventDefault(), onclick: () => lamViec(suaBuoc(b, null), T("tSaved")) }, hinh("dong")));
    }));
    if (co) $(`[data-b="${co}"]`, dsBuoc)?.focus();
  };
  const veKhac = () => {
    const x = lay(), n = kho.nhom.get(x.nhom_id);
    (dau.firstChild ?? dau.appendChild(h("span"))).replaceWith(spanLinhVat(n ? boCua(n) : "", x.ket ? "ngu" : x.trang_thai === "done" ? "xong" : x.trang_thai === "prog" ? "lam" : "dung", 1.5));
    const coTrong = than.contains(document.activeElement); if (coTrong && ["date", "datetime-local"].includes(document.activeElement.type)) return; // đang gõ ngày thì không vẽ lại
    const cot = ["backlog", "todo", "prog", ...(coReview() || x.trang_thai === "rev" ? ["rev"] : []), "done"], mai = new Date(); mai.setDate(mai.getDate() + 1);
    const datHan = (g) => g !== lay().han && lamViec(suaViec(lay(), { han: g || null }));
    const datNhac = (g) => { // g: "yyyy-mm-ddThh:mm" hoặc null
      g = g ? g.slice(0, 16) : null; if (g === lay().nhac) return;
      if (g && g <= gioMay()) return bao(T("pastTime"), { loi: true });
      lamViec(suaViec(lay(), { nhac: g }), g ? T(kho.caiDat.chayNen === "0" ? "remindOff" : "tRemind", khiNhac(g)) : T("tNoRemind"));
    };
    than.replaceChildren(
      o(T("status"), h("select", { onchange: (e) => chuyen(id, e.target.value) }, cot.map((c) => h("option", { value: c, selected: c === x.trang_thai }, nhanCot(c))))),
      o(T("group"), h("select", { onchange: (e) => lamViec(suaViec(lay(), { nhom_id: e.target.value || null })) }, h("option", { value: "" }, T("noGroup")), dsNhom().map((g) => h("option", { value: g.id, selected: g.id === x.nhom_id }, g.ten)))),
      h("div.o", {}, h("span", {}, T("priority")), chonDoan(T("priority"), [0, 1, 2, 3].map((i) => [i, T("p" + i)]), x.uu_tien, (i) => lamViec(suaViec(lay(), { uu_tien: i })))),
      h("div.o", {}, h("span", {}, T("due")), h("div.han", {}, h("input", { type: "date", value: x.han || "", min: "2000-01-01", max: "2099-12-31", "aria-label": T("due"), onblur: (e) => { if (e.target.validity.valid) datHan(e.target.value); setTimeout(veKhac); }, onkeydown: (e) => { if (e.key === "Enter") { e.preventDefault(); e.target.blur(); } } }),
        h("button", { type: "button", onclick: () => datHan(ngayMay()) }, T("today")), h("button", { type: "button", onclick: () => datHan(ngayMay(mai)) }, T("tomorrow")), x.han && h("button", { type: "button", onclick: () => datHan(null) }, T("clear")))),
      h("div.o", {}, h("span", {}, T("remind")), h("div.han", {}, h("input", { type: "datetime-local", value: x.nhac || "", min: "2000-01-01T00:00", max: "2099-12-31T23:59", "aria-label": T("remind"), onblur: (e) => { if (e.target.validity.valid && (e.target.value || !x.nhac)) datNhac(e.target.value); setTimeout(veKhac); }, onkeydown: (e) => { if (e.key === "Enter") { e.preventDefault(); e.target.blur(); } } }),
        cacGio().map(([chu, g]) => h("button", { type: "button", onclick: () => datNhac(g) }, chu)), x.nhac && h("button", { type: "button", onclick: () => datNhac(null) }, T("clear")))));
    const ket = async () => { const l = await hoi({ ten: T("whyPending"), nhap: x.ly_do, goiY: T("whyPh"), dongY: T("setPending") }); if (l !== null) lamViec(() => datKet(lay(), l), T("tPending")); };
    cuoi.replaceChildren(
      x.trang_thai === "done" ? "" : x.ket ? h("div.dangKet", {}, h("button.ket", { type: "button", onclick: ket }, x.ly_do ? T("pendingBadge", x.ly_do) : T("pendingOnly")), h("button", { type: "button", onclick: () => lamViec(datKet(lay(), null), T("tResumed")) }, T("resume"))) : h("button", { type: "button", onclick: ket }, T("setPending")),
      h("button.nhe", { type: "button", onclick: () => { d.close(); huyViec(id); } }, T("cancelTodo")));
  };
  dau.append(h("span"), ten, nutDong());
  const d = moHop("viec", h("div.trong", {}, dau, than, h("section", {}, h("h3", {}, T("checklist")), dsBuoc, them), h("section", {}, h("h3", {}, T("notes")), ghiChu), cuoi), { khiDong: () => (dangMo = null) });
  ghiChu.setAttribute("aria-label", T("notes"));
  // Đóng bằng Esc: chữ đang gõ dở vẫn được lưu
  d.addEventListener("cancel", () => document.activeElement?.blur?.());
  d.ve = () => { const x = lay(); if (!x || x.trang_thai === "huy") return d.close(); if (document.activeElement !== ten) { ten.value = x.ten; cao(); } if (document.activeElement !== ghiChu) ghiChu.value = x.ghi_chu; veBuoc(); veKhac(); };
  dangMo = d; d.ve(); cao(); $(".vuong", dau).focus({ focusVisible: false });
}

export function moNhom(id) {
  const n = id ? kho.nhom.get(id) : null, dung = new Set(dsNhom().map((x) => x.mau));
  let mau = n?.mau || MAU.find((m) => !dung.has(m)) || MAU[0], bo = n ? BO_DO.find((b) => boDay(b) === boCua(n)) : BO_DO[kho.nhom.size % BO_DO.length];
  const ten = h("input", { value: n?.ten || "", maxlength: 60, required: true });
  const chon = (e, lop) => { e.currentTarget.parentNode.querySelectorAll("button").forEach((x) => x.setAttribute("aria-checked", x === e.currentTarget)); };
  const xoa = async () => {
    const ds = [...kho.viec.values()].filter((v) => v.nhom_id === id);
    if (await hoi({ ten: `${T("deleteGroup")}: ${n.ten}`, noi: T("delGroupBody", ds.length), dongY: T("deleteGroup"), nguyHiem: true })) { d.close(); try { bao(T("tGroupDel"), { id: await lam(() => xoaNhom(n, [...kho.viec.values()].filter((v) => v.nhom_id === id))) }); } catch (e) { baoLoi(e); } }
  };
  const f = h("form.trong", { method: "dialog", onsubmit: async (e) => {
    e.preventDefault(); const t = ten.value.replace(/\s+/g, " ").trim(); if (!t) return ten.focus();
    try { const k = await lam(luuNhom(id || uuid(), { ten: t, mau, trang_phuc: bo ? boDo(bo) : n.trang_phuc, ...(n ? {} : { thu_tu: (dsNhom().at(-1)?.thu_tu ?? 0) + 1 }) })); d.close(); bao(T("tSaved"), { id: k }); } catch (x) { baoLoi(x); }
  } }, h("div.dauHop", {}, h("h2", { id: "hopTen" }, T(n ? "editGroup" : "newGroup")), nutDong()), o(T("name"), ten),
    h("div.o", {}, h("span", {}, T("color")), h("div.mau", { role: "radiogroup", "aria-label": T("color") }, [...new Set([...MAU, mau])].map((m) => h("button", { type: "button", role: "radio", "aria-checked": String(m === mau), "aria-label": m, style: `--m:${m}`, onclick: (e) => { mau = m; chon(e); } })))),
    h("div.o", {}, h("span", {}, T("outfit")), h("div.boDo", { role: "radiogroup", "aria-label": T("outfit") }, BO_DO.map((b) => h("button", { type: "button", role: "radio", "aria-checked": String(b === bo), "aria-label": b, onclick: (e) => { bo = b; chon(e); } }, spanLinhVat(boDay(b), "dung", 2))))),
    h("div.cuoi", {}, n ? h("button.nhe", { type: "button", onclick: xoa }, T("deleteGroup")) : "", h("button.chinh", { type: "submit" }, T("save"))));
  const d = moHop("nhom", f); ten.focus();
}

export async function moCaiDat(veLai) {
  const nen = await goi("nen_tt").catch(() => null);
  const dat = async (k, v) => { try { await luuCaiDat(k, v); veLai(); } catch (e) { baoLoi(e); } };
  const cot = tenCot(), doi = (g) => { d.close(); moCaiDat(veLai); return g; };
  const review = h("input", { type: "checkbox", checked: coReview(), onchange: async (e) => {
    const n = cotViec("rev").length; if (!e.target.checked && n) { e.target.checked = true; return bao(T("reviewBusy", n), { loi: true }); } dat("coReview", e.target.checked ? 1 : 0); } });
  const d = moHop("caiDat", h("div.trong", {}, h("div.dauHop", {}, h("h2", { id: "hopTen" }, T("settings")), nutDong()),
    h("div.o", {}, h("span", {}, T("language")), chonDoan(T("language"), [["en", "English"], ["vi", "Tiếng Việt"]], kho.caiDat.ngonNgu || "en", async (x) => { await dat("ngonNgu", x); doi(); })),
    h("div.o", {}, h("span", {}, T("look")), chonDoan(T("look"), [["may", T("system")], ["toi", T("dark")], ["sang", T("light")]], kho.caiDat.nen || "may", (x) => dat("nen", x))),
    h("div.o", {}, h("span", {}, T("effects")), chonDoan(T("effects"), [["", T("fxAuto")], ["day", T("fxFull")], ["nhe", T("fxLight")], ["tat", T("fxOff")]], kho.caiDat.hieuUng || "", async (x) => { await dat("hieuUng", x); apDungMuc(); }), h("p.mo", {}, T("fxHint"))),
    h("div.o", {}, h("span", {}, T("columns")), h("div.tenCot", {}, ["todo", "prog", "rev", "done"].map((c) => h("input", { value: cot[c] || "", placeholder: T(c), maxlength: 24, "aria-label": T(c), onchange: (e) => { const m = { ...tenCot(), [c]: e.target.value.trim() }; if (!m[c]) delete m[c]; dat("tenCot", JSON.stringify(m)); } })))),
    h("label.bat", {}, review, T("useReview")),
    h("div.o", {}, h("span", {}, T("calendar")), h("label.bat", {}, h("input", { type: "checkbox", checked: coAm(), onchange: (e) => dat("amLich", e.target.checked ? 1 : 0) }), T("showLunar"))),
    nen?.coKhay && h("div.o", {}, h("span", {}, T("background")), h("label.bat", {}, h("input", { type: "checkbox", checked: kho.caiDat.chayNen !== "0", onchange: (e) => dat("chayNen", e.target.checked ? 1 : 0) }), T("keepRun")),
      h("label.bat", {}, h("input", { type: "checkbox", checked: nen.moCungMay, onchange: (e) => goi("nen_mo_cung_may", { bat: e.target.checked }).catch((x) => { e.target.checked = !e.target.checked; baoLoi(x); }) }), T("withPc")), h("p.mo", {}, T("keepHint"))),
    h("div.o", {}, h("span", {}, T("keys")), h("p.mo", {}, T("keysBody"))),
    h("div.o", {}, h("span", {}, T("dataFile")), h("p.mo.chonDuoc", {}, T("dataBody"), h("br"), kho.file))));
}
