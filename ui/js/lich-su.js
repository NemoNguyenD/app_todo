// Lịch sử thao tác → kịch bản video. Thuần tính toán.
// Cách làm: tua ngược từ dữ liệu hiện tại về đầu kỳ, rồi phát lại từng thao tác trong kỳ.
import { COT, xep, ngayMay } from "./viec.js";
import { boCua } from "./linh-vat.js";

const ngayTu = (s) => { const [y, t, n] = s.split("-").map(Number); return new Date(y, t - 1, n); };
export function khoangNgay(loai, homNay = new Date()) { // tuần bắt đầu thứ Hai; đến hết hôm nay
  const d = new Date(homNay.getFullYear(), homNay.getMonth(), homNay.getDate());
  if (loai === "week") d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); else if (loai === "month") d.setDate(1); else d.setMonth(0, 1);
  return [ngayMay(d), ngayMay(homNay)];
}
export function tieuDe(loai, tu, den, vung) {
  const a = ngayTu(tu), b = ngayTu(den);
  if (loai === "month") { const s = new Intl.DateTimeFormat(vung, { month: "long", year: "numeric" }).format(a); return s[0].toUpperCase() + s.slice(1); }
  if (loai === "year") return String(a.getFullYear());
  const f = (d) => new Intl.DateTimeFormat(vung, { month: "short", day: "numeric", ...(a.getFullYear() !== b.getFullYear() ? { year: "numeric" } : {}) }).format(d);
  return tu === den ? f(a) : `${f(a)} – ${f(b)}`;
}

// ls: { suKien, viec, buoc, nhom } lấy cùng lúc. loc: id nhóm hoặc null. an: che tên việc
export function dungKichBan(ls, { tu, den, loc = null, an = false }) {
  const S = { viec: new Map(ls.viec), buoc: new Map(ls.buoc), nhom: new Map(ls.nhom) }, tenNhom = new Map(ls.nhom);
  const coId = new Set(ls.suKien.map((e) => e.id)), bo = new Set(); // cặp "làm rồi hoàn tác" không lên video
  for (const e of ls.suKien) if (e.hoanTac && coId.has(e.hoanTac)) { bo.add(e.id); bo.add(e.hoanTac); }
  const cuoi = new Map(ls.viec); // tên, nhóm, ưu tiên: luôn dùng bản mới nhất
  for (const e of [...ls.suKien].reverse()) for (const d of [...e.doi].reverse()) {
    if (d.bang === "nhom" && d.truoc && !tenNhom.has(d.id)) tenNhom.set(d.id, d.truoc);
    if (d.bang === "viec" && !cuoi.has(d.id) && (d.sau || d.truoc)) cuoi.set(d.id, d.sau || d.truoc);
    d.truoc ? S[d.bang].set(d.id, d.truoc) : S[d.bang].delete(d.id);
  }
  const hop = (id) => !loc || cuoi.get(id)?.nhom_id === loc;
  const demBuoc = (id) => { let x = 0, t = 0; for (const b of S.buoc.values()) if (b.viec_id === id) { t++; x += b.xong; } return [x, t]; };
  const V = (r) => {
    const c = cuoi.get(r.id) || r, n = tenNhom.get(c.nhom_id), [buoc, tong] = demBuoc(r.id);
    return { id: r.id, ten: an ? null : c.ten, nhom: n ? { ten: n.ten, mau: n.mau, bo: boCua(n) } : null, uuTien: c.uu_tien, buoc, tong, ket: !!r.ket, lyDo: an ? "" : r.ly_do };
  };
  const ds = [], tren = new Set(), them = (ngay, loai, id, gt) => ds.push({ ngay, loai, id, gt, v: V(S.viec.get(id) || cuoi.get(id)) });
  let dauKy = null;
  const chup = () => { // việc xong trước kỳ không đưa lên: cột Done bắt đầu từ 0
    dauKy = { todo: [], prog: [], rev: [], done: [] };
    for (const c of COT.slice(0, 3)) for (const r of xep([...S.viec.values()].filter((v) => v.trang_thai === c && hop(v.id)))) { dauKy[c].push(V(r)); tren.add(r.id); }
  };
  for (const e of ls.suKien) {
    if (bo.has(e.id) || e.ngay > den) continue;
    if (e.ngay >= tu && !dauKy) chup();
    for (const d of e.doi) {
      const cu = S[d.bang].get(d.id), moi = d.sau;
      moi ? S[d.bang].set(d.id, moi) : S[d.bang].delete(d.id);
      if (!dauKy) continue;
      if (d.bang === "buoc") { const id = (moi || cu)?.viec_id; if (tren.has(id)) them(e.ngay, moi && cu && moi.xong && !cu.xong ? "buoc" : "sua", id); continue; }
      if (d.bang !== "viec" || !hop(d.id)) continue;
      const co = tren.has(d.id), can = !!moi && COT.includes(moi.trang_thai);
      if (!co && can) {
        if (moi.trang_thai === "done") { if (cu?.trang_thai === "done") continue; them(e.ngay, "tao", d.id, "todo"); them(e.ngay, "chuyen", d.id, "done"); }
        else them(e.ngay, "tao", d.id, moi.trang_thai);
        tren.add(d.id);
      } else if (co && !can) { them(e.ngay, "roi", d.id); tren.delete(d.id); }
      else if (co && moi.trang_thai !== cu.trang_thai) them(e.ngay, "chuyen", d.id, moi.trang_thai);
      else if (co && (moi.ket !== cu.ket || moi.ly_do !== cu.ly_do)) them(e.ngay, moi.ket ? "ket" : "sua", d.id);
    }
  }
  if (!dauKy) chup();
  return { dauKy, suKien: ds, soThayDoi: ds.filter((e) => e.loai !== "sua").length };
}

// Quá nhiều thao tác so với độ dài video: làm "ngầm" bớt, từ loại ít quan trọng nhất. Việc xong bỏ sau cùng.
const UU = (e) => (e.loai === "chuyen" && e.gt === "done" ? 5 : e.loai === "tao" ? 4 : e.loai === "chuyen" ? 3 : e.loai === "roi" ? 2 : e.loai === "ket" ? 2 : 1);
export function giamBot(ds, nang, suc) {
  let du = ds.reduce((s, e) => s + nang(e), 0) - suc;
  const ngam = new Set();
  for (let b = 1; b <= 5 && du > 1e-9; b++) {
    const lop = ds.filter((e) => UU(e) === b && nang(e) > 0); if (!lop.length) continue;
    const m = Math.max(0, lop.length - Math.ceil(du / Math.min(...lop.map(nang)))); // số giữ lại, rải đều theo thời gian
    const giu = new Set(Array.from({ length: m }, (_, i) => lop[Math.floor(((i + 0.5) * lop.length) / m)]));
    for (const e of lop) if (!giu.has(e)) { ngam.add(e); du -= nang(e); }
  }
  return ds.map((e) => (ngam.has(e) ? { ...e, ngam: true } : e));
}
