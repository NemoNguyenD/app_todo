// Linh vật tách lớp: thân, áo, mũ, kính, tay, đồ cầm. Mỗi ô 40×44, cột = tư thế, hàng = lớp (cong-cu/tao-anh.py).
// Bộ đồ ghi dạng "mũ|áo|kính|đồ cầm", ví dụ "Work|Work|Work|Work"; "" = không mặc gì.
export const O_RONG = 40, O_CAO = 44;
export const BO_DO = ["Work", "Family", "Study", "Health", "Shopping", "Side project"];
const COT = { dung: [0, 1], nhay: [2], lam: [3, 4], ngu: [5, 6], xong: [7, 8], om: [9, 10] }, SO_COT = 11;
const HANG = { nen: 0, tren: 1, chan: 2, ao: 3, mu: 9, kinh: 15, tay: 16, do: 23 };
export const MEP_THE = 25; // từ dòng này trở xuống của tư thế "om" nằm trước thẻ (2 bàn tay)

let anh = null, tamChan = null;
const kho = new Map(); // bộ đồ → { tam: canvas đã chồng lớp, lop: tên class CSS }
let bangCss = null;
export async function napLinhVat(duongDan = "anh/linh-vat.png") {
  const im = new Image();
  im.src = duongDan;
  await im.decode();
  anh = im;
  tamChan = tamMoi(O_RONG * 2, 9);
  tamChan.getContext("2d").drawImage(anh, 0, HANG.chan * O_CAO, O_RONG * 2, 9, 0, 0, O_RONG * 2, 9);
}
function tamMoi(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
export const boDay = (ten) => (BO_DO.includes(ten) ? `${ten}|${ten}|${ten}|${ten}` : "");
export const boCua = (nhom) => { try { const t = JSON.parse(nhom.trang_phuc); return `${t.mu}|${t.ao}|${t.kinh}|${t.doCam}`; } catch { return ""; } };

function tam(bo = "") {
  let k = kho.get(bo);
  if (k) return k;
  const [mu, ao, kinh, do_] = bo.split("|").map((x) => BO_DO.indexOf(x)), c = tamMoi(O_RONG * SO_COT, O_CAO), x = c.getContext("2d");
  const lop = (h) => x.drawImage(anh, 0, h * O_CAO, c.width, O_CAO, 0, 0, c.width, O_CAO);
  lop(HANG.nen); if (ao >= 0) lop(HANG.ao + ao); if (mu >= 0) lop(HANG.mu + mu); if (kinh === 0) lop(HANG.kinh);
  lop(HANG.tay + (ao >= 0 ? ao : 6)); if (do_ >= 0) lop(HANG.do + do_); lop(HANG.tren);
  k = { tam: c, lop: "" }; kho.set(bo, k);
  return k;
}

// t: giây, pha: lệch nhịp giữa các con. phan: "het" | "tren" | "duoi" (cắt ở mép thẻ)
export function veLinhVat(ctx, bo, tuThe, x, y, phong, t, pha = 0, phan = "het") {
  let cot;
  const nhip = { dung: 1.6, lam: 5, ngu: 0.9, xong: 4.5, om: 6 }[tuThe];
  if (tuThe === "dung" && (t + pha * 1.7) % 3.1 < 0.13) cot = COT.nhay[0];
  else cot = COT[tuThe][Math.floor((t + pha) * nhip) % 2];
  const tu = phan === "duoi" ? MEP_THE : 0, den = phan === "tren" ? MEP_THE : O_CAO;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tam(bo).tam, cot * O_RONG, tu, O_RONG, den - tu, Math.round(x), Math.round(y) + tu * phong, O_RONG * phong, (den - tu) * phong);
  ctx.imageSmoothingEnabled = true;
}
export function veChan(ctx, x, y, phong, t) {
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tamChan, (Math.floor(t * 9) % 2) * O_RONG, 0, O_RONG, 9, Math.round(x), Math.round(y), O_RONG * phong, 9 * phong);
  ctx.imageSmoothingEnabled = true;
}

/* ---------- Linh vật trong giao diện: thẻ span, chuyển khung bằng CSS (app.css: .soc.song) ---------- */
const NHIP = 0.21; // mọi con đổi khung trên cùng một lưới 0,21 giây: máy chỉ phải vẽ lại vài lần mỗi giây dù có bao nhiêu con
let coChan = false;
function lopCss(ten, c) { bangCss ??= document.head.appendChild(document.createElement("style")).sheet; bangCss.insertRule(`.${ten}{background-image:url(${c.toDataURL()})}`); }
export const coPixel = (k) => Math.max(1, Math.round(k * devicePixelRatio)) / devicePixelRatio; // làm tròn theo màn 125%, 150% để pixel luôn nét
export function spanLinhVat(bo, tuThe, k, lop = "soc", pha = "") {
  const p = coPixel(k), s = document.createElement("span"), b = tam(bo), [a, c = a] = COT[tuThe];
  if (!b.lop) lopCss((b.lop = `bo${kho.size}`), b.tam);
  s.className = `${lop} ${b.lop} song ${tuThe}`; s.setAttribute("aria-hidden", "true");
  // --a, --b: 2 khung; --n: khung nhắm mắt. Nhịp theo đồng hồ chung + lệch theo bộ đồ, theo việc: vẽ lại không bị giật, các con không cử động cùng lúc
  let l = 0; if (tuThe !== "om") for (const c of bo + pha) l = (l * 31 + c.charCodeAt(0)) % 997;
  s.style.cssText = `width:${O_RONG * p}px;height:${O_CAO * p}px;background-size:${O_RONG * SO_COT * p}px ${O_CAO * p}px;--a:${-a * O_RONG * p}px;--b:${-c * O_RONG * p}px;--n:${-COT.nhay[0] * O_RONG * p}px;animation-delay:${tuThe === "om" ? 0 : (-(performance.now() / 1000) - l * NHIP).toFixed(3)}s`;
  return s;
}
export function spanChan(k) {
  if (!coChan) { lopCss("anhChan", tamChan); coChan = true; }
  const p = coPixel(k), s = document.createElement("span");
  s.className = "soc anhChan song chan"; s.style.cssText = `width:${O_RONG * p}px;height:${9 * p}px;background-size:${O_RONG * 2 * p}px ${9 * p}px;--a:0px;--b:${-O_RONG * p}px`;
  return s;
}
