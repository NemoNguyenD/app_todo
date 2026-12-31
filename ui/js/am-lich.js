// Âm lịch Việt Nam: tính từ thiên văn (giờ trăng non, vị trí Mặt Trời) theo múi giờ +7, nên có vài năm lệch lịch Trung Quốc 1 ngày hoặc 1 tháng.
// Công thức: Jean Meeus, Astronomical Algorithms, chương 25 và 49. Đã đối chiếu từng ngày 2000–2099, xem cong-cu/kiem-thu-am-lich.py.
const R = Math.PI / 180, s = (d) => Math.sin(d * R);
const lechGio = (nam) => { const t = nam - 2000; return (nam < 2050 ? 62.92 + 0.32217 * t + 0.005589 * t * t : -20 + 32 * ((nam - 1820) / 100) ** 2 - 0.5628 * (2150 - nam)) / 86400; }; // giờ thiên văn − giờ thường, tính bằng ngày
const ngayVN = (jde) => Math.floor(jde - lechGio(2000 + (jde - 2451545) / 365.25) + 0.5 + 7 / 24); // số ngày Julius của ngày ở Việt Nam

function trangNon(k) { // trăng non thứ k kể từ 6/1/2000
  const T = k / 1236.85, T2 = T * T, T3 = T2 * T, E = 1 - 0.002516 * T - 0.0000074 * T2;
  const M = 2.5534 + 29.1053567 * k - 0.0000014 * T2, m = 201.5643 + 385.81693528 * k + 0.0107582 * T2 + 0.00001238 * T3, F = 160.7108 + 390.67050284 * k - 0.0016118 * T2 - 0.00000227 * T3, O = 124.7746 - 1.56375588 * k + 0.0020672 * T2;
  let j = 2451550.09766 + 29.530588861 * k + 0.00015437 * T2 - 0.00000015 * T3;
  j += -0.4072 * s(m) + 0.17241 * E * s(M) + 0.01608 * s(2 * m) + 0.01039 * s(2 * F) + 0.00739 * E * s(m - M) - 0.00514 * E * s(m + M) + 0.00208 * E * E * s(2 * M) - 0.00111 * s(m - 2 * F) - 0.00057 * s(m + 2 * F) + 0.00056 * E * s(2 * m + M)
    - 0.00042 * s(3 * m) + 0.00042 * E * s(M + 2 * F) + 0.00038 * E * s(M - 2 * F) - 0.00024 * E * s(2 * m - M) - 0.00017 * s(O) - 0.00007 * s(m + 2 * M) + 0.00004 * s(2 * m - 2 * F) + 0.00004 * s(3 * M) + 0.00003 * s(m + M - 2 * F) + 0.00003 * s(2 * m + 2 * F)
    - 0.00003 * s(m + M + 2 * F) + 0.00003 * s(m - M + 2 * F) - 0.00002 * s(m - M - 2 * F) - 0.00002 * s(3 * m + M) + 0.00002 * s(4 * m);
  for (const [h, a, b] of [[325, 299.77, 0.107408], [165, 251.88, 0.016321], [164, 251.83, 26.651886], [126, 349.42, 36.412478], [110, 84.66, 18.206239], [62, 141.74, 53.303771], [60, 207.14, 2.453732], [56, 154.84, 7.30686], [47, 34.52, 27.261239], [42, 207.19, 0.121824], [40, 291.34, 1.844379], [37, 161.72, 24.198154], [35, 239.56, 25.513099], [23, 331.55, 3.592518]]) j += h * 1e-6 * s(a + b * k);
  return j;
}
function kinhDoMatTroi(jde) {
  const T = (jde - 2451545) / 36525, M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
  const l = 280.46646 + 36000.76983 * T + 0.0003032 * T * T + (1.914602 - 0.004817 * T) * s(M) + (0.019993 - 0.000101 * T) * s(2 * M) + 0.000289 * s(3 * M) - 0.00569 - 0.00478 * s(125.04 - 1934.136 * T);
  return ((l % 360) + 360) % 360;
}
const cung = (ngay) => Math.floor(kinhDoMatTroi(ngay - 0.5 - 7 / 24 + lechGio(2000 + (ngay - 2451545) / 365.25)) / 30); // Mặt Trời ở cung nào lúc 0 giờ Việt Nam
const dauThang = (k) => ngayVN(trangNon(k));
function thang11(nam) { // k của tháng chứa Đông chí (tháng 11 âm) năm dương `nam`
  let k = Math.round((soNgay(nam, 12, 21) - 2451550.1) / 29.530588861) + 1;
  while (cung(dauThang(k)) >= 9 || dauThang(k) > soNgay(nam, 12, 31)) k--;
  return k;
}
export const soNgay = (n, t, d) => Math.round(Date.UTC(n, t - 1, d) / 86400000) + 2440588;

const nho = new Map(); // năm → các tháng âm từ tháng 11 năm trước tới trước tháng 11 năm nay
function namAm(nam) {
  if (nho.has(nam)) return nho.get(nam);
  const a = thang11(nam - 1), b = thang11(nam), ds = [];
  let nhuan = -1;
  if (b - a === 13) for (let i = 1; i < 13; i++) if (cung(dauThang(a + i)) === cung(dauThang(a + i + 1))) { nhuan = i; break; } // tháng không có trung khí
  for (let i = 0, t = 11; i < b - a; i++) { const la = i === nhuan; if (i && !la) t = (t % 12) + 1; ds.push({ dau: dauThang(a + i), thang: t, nhuan: la, nam: i < 2 + (nhuan > 0 && nhuan <= 2) && t >= 11 ? nam - 1 : nam }); }
  ds.push({ dau: dauThang(b) });
  nho.set(nam, ds); return ds;
}
// "2027-02-06" → { ngay, thang, nhuan, nam }
export function amLich(iso) {
  const [n, t, d] = iso.split("-").map(Number), j = soNgay(n, t, d);
  let ds = namAm(n); if (j >= ds.at(-1).dau) ds = namAm(n + 1);
  let i = ds.length - 2; while (i > 0 && ds[i].dau > j) i--;
  const m = ds[i]; return { ngay: j - m.dau + 1, thang: m.thang, nhuan: m.nhuan, nam: m.nam };
}
const CAN = ["Canh", "Tân", "Nhâm", "Quý", "Giáp", "Ất", "Bính", "Đinh", "Mậu", "Kỷ"], CHI = ["Thân", "Dậu", "Tuất", "Hợi", "Tý", "Sửu", "Dần", "Mão", "Thìn", "Tỵ", "Ngọ", "Mùi"];
export const canChi = (nam) => `${CAN[nam % 10]} ${CHI[nam % 12]}`;
