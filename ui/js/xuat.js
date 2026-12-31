// Xuất video: vẽ từng khung → nén bằng bộ mã hoá có sẵn của WebView2 (Windows) hoặc WebKit (Mac) → gói MP4 (H.264), không được thì WebM.
import { Output, BufferTarget, Mp4OutputFormat, WebMOutputFormat, CanvasSource, canEncodeVideo } from "../lib/mediabunny.min.mjs";
import { tMac } from "./dom.js";

export const HINH = { ngang: [1920, 1080], doc: [1080, 1920] };
const CACH = [
  { ma: "avc", ten: "H.264", duoi: "mp4" },
  { ma: "vp9", ten: "VP9", duoi: "webm" },
  { ma: "vp8", ten: "VP8", duoi: "webm" },
];
export const HINH_MOI_GIAY = 30;
const TOC_DO_BIT = 8e6;

export async function cachDungDuoc(rong, cao) {
  const kq = [];
  for (const c of CACH) if (await canEncodeVideo(c.ma, { width: rong, height: cao, bitrate: TOC_DO_BIT }).catch(() => false)) kq.push(c);
  return kq;
}
// WebKit trên Mac nén ra dải màu hẹp (16–235) nhưng khai là dải đầy đủ, để nguyên thì video bị bạc màu: ghi lại nhãn cho đúng dữ liệu
const suaNhanMau = (goi, m) => { const d = tMac && m?.decoderConfig; if (d) d.colorSpace = { primaries: "bt709", transfer: "bt709", matrix: "bt709", ...d.colorSpace, fullRange: false }; };
// Nhường máy để cửa sổ không bị đơ; không dùng setTimeout vì bị chậm khi thu nhỏ cửa sổ
const nhuong = () => new Promise((r) => { const k = new MessageChannel(); k.port1.onmessage = () => { k.port1.close(); r(); }; k.port2.postMessage(0); });

async function thuXuat(cach, { taoCanh, hinh, giay, tienDo, huy, xem }) {
  const [rong, cao] = HINH[hinh], tam = new OffscreenCanvas(rong, cao), c = tam.getContext("2d", { alpha: false });
  const canh = taoCanh(rong, cao);
  const dich = new BufferTarget();
  const out = new Output({ format: cach.duoi === "mp4" ? new Mp4OutputFormat({ fastStart: "in-memory" }) : new WebMOutputFormat(), target: dich });
  const nguon = new CanvasSource(tam, { codec: cach.ma, bitrate: TOC_DO_BIT, keyFrameInterval: 2, latencyMode: "quality", onEncodedPacket: suaNhanMau });
  out.addVideoTrack(nguon, { frameRate: HINH_MOI_GIAY });
  const bat = performance.now(), n = Math.round(giay * HINH_MOI_GIAY);
  let msVe = 0;
  try {
    await out.start();
    for (let i = 0; i < n; i++) {
      if (huy?.aborted) throw new DOMException("Đã dừng", "AbortError");
      const a = performance.now();
      canh.buoc(1 / HINH_MOI_GIAY); canh.ve(c);
      msVe += performance.now() - a;
      await nguon.add(i / HINH_MOI_GIAY, 1 / HINH_MOI_GIAY);
      if (i % 6 === 0) { xem?.(tam); tienDo?.((i + 1) / n); await nhuong(); }
    }
    await out.finalize();
  } catch (e) {
    await out.cancel().catch(() => {});
    throw e;
  }
  tienDo?.(1);
  return { cach, byte: dich.buffer, giayXuat: (performance.now() - bat) / 1000, soKhung: n, msVe: msVe / n, rong, cao, soXong: canh.soXong };
}

// Thử lần lượt: H.264 → VP9 → VP8. loiTruoc: vì sao cách trước hỏng.
export async function xuatVideo(tuyChon) {
  const ds = await cachDungDuoc(...HINH[tuyChon.hinh]), loiTruoc = [];
  if (!ds.length) throw new Error("Máy này không có bộ nén video nào dùng được.");
  for (const cach of ds) {
    try { return { ...(await thuXuat(cach, tuyChon)), loiTruoc }; }
    catch (e) { if (e.name === "AbortError") throw e; loiTruoc.push(`${cach.ten}: ${e.message || e}`); }
  }
  throw new Error(`Không xuất được video. ${loiTruoc.join(" | ")}`);
}
