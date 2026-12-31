// Trạng thái trong bộ nhớ, luôn lấy theo kết quả kho trả về. Ghi lỗi thì màn hình giữ nguyên dữ liệu cũ.
import { ngayMay, uuid, xep } from "./viec.js";
const thu = new URLSearchParams(location.search).get("thu"); // cổng máy thử khi kiểm thử bằng trình duyệt
export const trongApp = !!window.__TAURI__;
export async function goi(lenh, dl = {}) {
  if (trongApp) return window.__TAURI__.core.invoke(lenh, dl);
  if (!thu) throw "Chỉ chạy trong app Todo Reel.";
  const r = await (await fetch(`http://127.0.0.1:${Number(thu)}/${lenh}`, { method: "POST", body: JSON.stringify(dl) })).json();
  if (r.loi) throw r.loi;
  return r.ok;
}
export const kho = { viec: new Map(), buoc: new Map(), nhom: new Map(), caiDat: {}, file: "" };
const hoan = []; // các thao tác làm trong lần mở app này, để Ctrl+Z
let bao = () => {}, hang = Promise.resolve();
export const khiDoi = (f) => (bao = f);
const xepHang = (f) => (hang = hang.then(f, f)); // từng thao tác một, đúng thứ tự bấm

export async function taiKho() {
  const d = await goi("kho_tai", { ngay: ngayMay() });
  for (const b of ["viec", "buoc", "nhom"]) kho[b] = new Map(d[b].map((x) => [x.id, x]));
  kho.caiDat = d.caiDat; kho.file = d.file || "";
  return d;
}
function ap(ds, hoan) { for (const d of ds) d.sau ? kho[d.bang].set(d.id, d.sau) : kho[d.bang].delete(d.id); bao(ds, hoan); }
export function lam(tt) { // tt: {loai, viecId, thayDoi} hoặc hàm trả về tt (tính theo dữ liệu mới nhất)
  return xepHang(async () => {
    const t = typeof tt === "function" ? tt() : tt;
    if (!t) return null;
    const id = uuid();
    ap(await goi("kho_ghi", { thaoTac: { id, luc: Date.now(), ngay: ngayMay(), ...t } }));
    hoan.push(id); if (hoan.length > 200) hoan.shift();
    return id;
  });
}
export function hoanTac(id) { // không có id: thao tác gần nhất
  return xepHang(async () => {
    const k = id ?? hoan.at(-1);
    if (!k || !hoan.includes(k)) return false;
    ap(await goi("kho_hoan_tac", { id: k, luc: Date.now(), ngay: ngayMay() }), true);
    hoan.splice(hoan.indexOf(k), 1);
    return true;
  });
}
// Tin từ phần lõi (nhắc giờ, khay). Khi thử bằng trình duyệt thì dùng sự kiện của trang.
export const nghe = (ten, f) => (trongApp ? window.__TAURI__.event.listen(ten, (e) => f(e.payload)) : addEventListener(ten, (e) => f(e.detail)));
export const xongHang = () => xepHang(() => {}); // đợi mọi thao tác đang chờ ghi xong
export const taiLai = () => xepHang(async () => { await taiKho(); bao([]); });
export const nhacCho = () => { try { return JSON.parse(kho.caiDat.nhacCho || "[]"); } catch { return []; } };
export const nhacXem = (ids) => { kho.caiDat.nhacCho = JSON.stringify(nhacCho().filter((x) => !ids.includes(x.id))); return goi("nhac_xem", { ids }); };
// Lịch sử + ảnh chụp dữ liệu cùng 1 thời điểm (không có thao tác nào chen giữa)
export const layLichSu = (tu) => xepHang(async () => ({ ...(await goi("kho_lich_su", { tu })), viec: new Map(kho.viec), buoc: new Map(kho.buoc), nhom: new Map(kho.nhom) }));
export const xoaHan = (id) => xepHang(async () => {
  await goi("kho_xoa_han", { id });
  for (const b of [...kho.buoc.values()]) if (b.viec_id === id) kho.buoc.delete(b.id);
  kho.viec.delete(id); hoan.length = 0; bao([]);
});
export const luuCaiDat = (khoa, giaTri) => xepHang(async () => { await goi("kho_cai_dat", { khoa, giaTri: String(giaTri) }); kho.caiDat[khoa] = String(giaTri); bao([]); });

export const cotViec = (tt, tru) => xep([...kho.viec.values()].filter((v) => v.trang_thai === tt && v.id !== tru));
export const buocCua = (id) => [...kho.buoc.values()].filter((b) => b.viec_id === id).sort((a, b) => a.thu_tu - b.thu_tu);
export const dsNhom = () => [...kho.nhom.values()].sort((a, b) => a.thu_tu - b.thu_tu);
export const coReview = () => kho.caiDat.coReview !== "0";
export function tenCot() { try { return JSON.parse(kho.caiDat.tenCot || "{}"); } catch { return {}; } }
