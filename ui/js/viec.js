// Quy tắc của việc: thuần tính toán, không đụng màn hình. Mỗi hàm trả về danh sách thay đổi để kho ghi.
export const COT = ["todo", "prog", "rev", "done"];
export const uuid = () => crypto.randomUUID();
export const ngayMay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const gioMay = (d = new Date()) => `${ngayMay(d)}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; // cùng dạng với cột nhac
const V = (id, gia) => ({ bang: "viec", id, gia });

// ds: các việc của 1 cột đã xếp theo thứ tự (không gồm việc đang chuyển). viTri: chèn trước phần tử này.
// Trả về [thứ tự mới, các thay đổi phụ khi phải đánh số lại]
export function chen(ds, viTri) {
  const a = ds[viTri - 1]?.thu_tu, b = ds[viTri]?.thu_tu;
  if (a === undefined && b === undefined) return [1, []];
  if (a === undefined) return [b - 1, []];
  if (b === undefined) return [a + 1, []];
  if (b - a > 1e-6) return [(a + b) / 2, []];
  return [viTri + 0.5, ds.map((v, i) => V(v.id, { thu_tu: i < viTri ? i : i + 1 }))];
}
export const xep = (ds) => ds.sort((x, y) => x.thu_tu - y.thu_tu || x.tao_luc - y.tao_luc || (x.id < y.id ? -1 : 1));

export function taoViec(ten, trangThai, dsCot, { nhom = null, han = null, luc = Date.now() } = {}) {
  const [thuTu, phu] = chen(dsCot, 0), id = uuid();
  return { loai: "tao", viecId: id, thayDoi: [...phu, V(id, { ten, trang_thai: trangThai, nhom_id: nhom, ...(han ? { han } : {}), thu_tu: thuTu, tao_luc: luc, ...(trangThai === "done" ? { xong_luc: luc, tu_cot: "todo" } : {}) })] };
}
export function chuyenViec(v, den, dsDich, viTri = 0, luc = Date.now()) {
  const [thuTu, phu] = chen(dsDich, viTri);
  if (v.trang_thai === den) return { loai: "xep", viecId: v.id, thayDoi: [...phu, V(v.id, { thu_tu: thuTu })] };
  const g = { trang_thai: den, thu_tu: thuTu }, ket = den === "done" || den === "huy";
  // Nhớ cột cũ để bỏ tick / khôi phục thì về đúng chỗ
  g.tu_cot = ket ? (v.trang_thai === "huy" ? v.tu_cot : v.trang_thai) : null;
  if (den === "done") Object.assign(g, { xong_luc: luc, ket: 0, ly_do: "" });
  else if (v.trang_thai === "done" && den !== "huy") g.xong_luc = null;
  return { loai: "chuyen", viecId: v.id, thayDoi: [...phu, V(v.id, g)] };
}
// Cột để quay về khi bỏ tick hoặc khôi phục
export const cotCu = (v, coReview = true) => { const c = v.tu_cot && !(v.trang_thai === "done" && v.tu_cot === "done") ? v.tu_cot : "todo"; return c === "rev" && !coReview ? "prog" : c; };
export const datKet = (v, lyDo) => ({ loai: "ket", viecId: v.id, thayDoi: [V(v.id, lyDo === null ? { ket: 0, ly_do: "" } : { ket: 1, ly_do: lyDo.trim().slice(0, 200) })] });
export const suaViec = (v, gia) => ({ loai: "sua", viecId: v.id, thayDoi: [V(v.id, gia)] });
export const themBuoc = (v, ten, dsBuoc) => ({ loai: "buoc", viecId: v.id, thayDoi: [{ bang: "buoc", id: uuid(), gia: { viec_id: v.id, ten, thu_tu: (dsBuoc.at(-1)?.thu_tu ?? 0) + 1 } }] });
export const suaBuoc = (b, gia) => ({ loai: "buoc", viecId: b.viec_id, thayDoi: [{ bang: "buoc", id: b.id, gia }] });
export const xoaNhom = (n, dsViec) => ({ loai: "nhom", viecId: null, thayDoi: [...dsViec.map((v) => V(v.id, { nhom_id: null })), { bang: "nhom", id: n.id, gia: null }] });
export const luuNhom = (id, gia) => ({ loai: "nhom", viecId: null, thayDoi: [{ bang: "nhom", id, gia }] });
export const boDo = (ten) => JSON.stringify({ mu: ten, ao: ten, kinh: ten, doCam: ten });
