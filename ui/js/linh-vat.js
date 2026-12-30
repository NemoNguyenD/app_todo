// Ảnh linh vật: 1 tấm, mỗi ô 40×44, hàng = bộ đồ, cột = tư thế. Vẽ phóng đúng số nguyên lần cho nét.
export const O_RONG = 40, O_CAO = 44;
export const BO_DO = ["Work", "Family", "Study", "Health", "Shopping", "Side project"];
const COT = { dung: [0, 1], nhay: [2], lam: [3, 4], ngu: [5, 6], xong: [7, 8], om: [9, 10] };
const HANG_CHAN = 7;
export const MEP_THE = 25; // từ dòng này trở xuống của tư thế "om" nằm trước thẻ (2 bàn tay)

let anh = null;
export async function napLinhVat(duongDan = "anh/linh-vat.png") {
  const im = new Image();
  im.src = duongDan;
  await im.decode();
  anh = im;
}
const hang = (bo) => { const i = BO_DO.indexOf(bo); return i < 0 ? 6 : i; }; // 6: không mặc đồ

// t: giây, pha: lệch nhịp giữa các con. phan: "het" | "tren" | "duoi" (cắt ở mép thẻ)
export function veLinhVat(ctx, nhom, tuThe, x, y, phong, t, pha = 0, phan = "het") {
  let cot;
  const nhip = { dung: 1.6, lam: 5, ngu: 0.9, xong: 4.5, om: 6 }[tuThe];
  if (tuThe === "dung" && (t + pha * 1.7) % 3.1 < 0.13) cot = COT.nhay[0];
  else cot = COT[tuThe][Math.floor((t + pha) * nhip) % 2];
  const tu = phan === "duoi" ? MEP_THE : 0, den = phan === "tren" ? MEP_THE : O_CAO;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(anh, cot * O_RONG, hang(nhom) * O_CAO + tu, O_RONG, den - tu,
    Math.round(x), Math.round(y) + tu * phong, O_RONG * phong, (den - tu) * phong);
  ctx.imageSmoothingEnabled = true;
}
export function veChan(ctx, x, y, phong, t) {
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(anh, (Math.floor(t * 9) % 2) * O_RONG, HANG_CHAN * O_CAO, O_RONG, 9, Math.round(x), Math.round(y), O_RONG * phong, 9 * phong);
  ctx.imageSmoothingEnabled = true;
}

// Linh vật trong giao diện (thẻ span nền ảnh). Cỡ làm tròn theo màn hình 125%, 150% để pixel luôn nét.
export function spanLinhVat(bo, tuThe, k, lop = "soc") {
  const p = Math.max(1, Math.round(k * devicePixelRatio)) / devicePixelRatio, s = document.createElement("span");
  s.className = lop; s.setAttribute("aria-hidden", "true");
  s.style.cssText = `width:${O_RONG * p}px;height:${O_CAO * p}px;background-size:${O_RONG * 11 * p}px ${O_CAO * 8 * p}px;background-position:${-COT[tuThe][0] * O_RONG * p}px ${-hang(bo) * O_CAO * p}px`;
  return s;
}
export const boCua = (nhom) => { try { return JSON.parse(nhom.trang_phuc).mu; } catch { return ""; } };
