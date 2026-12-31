// Tự thử app thật trên máy không có người bấm (máy Mac ảo của GitHub). Chỉ được nhúng khi build với --features tu_thu.
// Thêm việc → kéo → tick → hoàn tác → đọc lại dữ liệu → xuất 2 video → phát lại. Kết quả: file TU_THU_KQ.
(async () => {
  if (window.__tuThu) return; window.__tuThu = true;
  const goi = window.__TAURI__.core.invoke, $ = (s) => document.querySelector(s), muc = [], tt = {};
  const ghi = (ten, dat, them) => muc.push({ ten, dat: !!dat, giay: Math.round(performance.now() / 100) / 10, ...(them === undefined ? {} : { them }) });
  const nghi = (ms) => new Promise((r) => setTimeout(r, ms));
  const cho = async (f, giay = 10) => { const bat = Date.now(); while (Date.now() - bat < giay * 1000) { const x = await f(); if (x) return x; await nghi(50); } return null; };
  const cot = (c) => [...document.querySelectorAll(`.cot.${c} .ds .the`)], theTen = (t) => [...document.querySelectorAll(".the")].find((x) => x.querySelector(".ten")?.textContent.includes(t));
  // Màn hình ảo vẽ rất chậm lúc mới mở: đợi vẽ đều, và đợi thẻ trượt xong rồi mới thao tác
  const veDeu = () => cho(async () => { let n = 0, chay = true; const k = () => { n++; if (chay) requestAnimationFrame(k); }; requestAnimationFrame(k); await nghi(500); chay = false; return n >= 10; }, 30);
  const dungYen = () => cho(() => !$(".bong") && !document.getAnimations().some((a) => a.id === "don" && a.playState !== "finished"), 10);
  const thu = async (ten, f) => { try { await f(); } catch (e) { ghi(ten, false, String(e?.stack || e)); } };
  const tren = (dich, loai, x, y) => dich.dispatchEvent(new PointerEvent(loai, { bubbles: true, cancelable: true, composed: true, pointerId: 1, pointerType: "mouse", isPrimary: true, button: loai === "pointermove" ? -1 : 0, buttons: loai === "pointerup" ? 0 : 1, clientX: x, clientY: y }));
  addEventListener("error", (e) => ghi("lỗi script", false, `${e.message} ${e.filename}:${e.lineno}`));
  addEventListener("unhandledrejection", (e) => ghi("lỗi script", false, String(e.reason?.stack || e.reason)));

  if (window.__lan === 2) { // cửa sổ vừa được mở lại sau khi chạy nền, kèm lệnh "Thêm việc" từ khay
    ghi("mở lại từ khay", await cho(() => document.body.classList.contains("san"), 30));
    ghi("lệnh Thêm việc từ khay", await cho(() => $(".cot.todo .oThem input"), 10));
    ghi("mở lại vẫn đủ việc", document.querySelectorAll(".the").length === 3, document.querySelectorAll(".the").length);
    return goi("tu_thu_xong", { ketQua: { muc } });
  }

  await thu("mở app", async () => {
    ghi("app dựng xong giao diện", await cho(() => document.body.classList.contains("san"), 30) && !$(".hong"), $(".hong")?.textContent);
    Object.assign(tt, await goi("thong_tin_may"), { ua: navigator.userAgent, nenTang: navigator.platform, anToan: isSecureContext, videoEncoder: typeof VideoEncoder, tyLe: devicePixelRatio, cuaSo: [innerWidth, innerHeight], an: document.hidden });
    tt.veDeu = !!(await veDeu());
    tt.viTri = [screenX, screenY, outerWidth, outerHeight, screen.availWidth, screen.availHeight, innerWidth, innerHeight]; // WebKit trên Mac trả outerWidth = 0
    ghi("cửa sổ nằm gọn trong màn hình", screenX >= 0 && (outerWidth || innerWidth) <= screen.availWidth && (outerHeight || innerHeight) <= screen.availHeight + 30, tt.viTri);
    ghi("phông chữ Inter", document.fonts.check('600 20px "Inter Reel"', "Việc"));
    if (/^Mac/.test(navigator.platform)) ghi("nút nhận được phím Tab", [...document.querySelectorAll("button")].every((b) => b.hasAttribute("tabindex")));
  });
  await thu("thêm việc", async () => {
    $("#moi").click();
    for (const t of ["Việc một", "Việc hai", "Việc ba"]) {
      const o = await cho(() => $(".cot.todo .oThem input")); o.value = t;
      o.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
      await cho(() => theTen(t));
    }
    ghi("thêm 3 việc", cot("todo").length === 3, cot("todo").length);
    $(".cot.todo .oThem input")?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await nghi(300); ghi("thẻ xếp gọn, không chồng nhau", await dungYen() && new Set(cot("todo").map((e) => Math.round(e.getBoundingClientRect().top))).size === 3);
  });
  await thu("kéo thả", async () => {
    const t = theTen("Việc hai"), a = t.getBoundingClientRect(), b = $(".cot.prog").getBoundingClientRect(), x0 = a.left + 60, y0 = a.top + a.height / 2, x1 = b.left + b.width / 2, y1 = b.top + 120;
    const duoi = document.elementFromPoint(x0, y0); ghi("trỏ đúng thẻ cần kéo", t.contains(duoi), duoi?.closest(".the")?.textContent);
    tren(duoi || t, "pointerdown", x0, y0);
    for (let i = 1; i <= 12; i++) { tren(window, "pointermove", x0 + ((x1 - x0) * i) / 12, y0 + ((y1 - y0) * i) / 12); await nghi(16); }
    ghi("đang kéo có thẻ nổi", document.body.classList.contains("keo"));
    tren(window, "pointerup", x1, y1);
    ghi("kéo sang In Progress", await cho(() => cot("prog").length === 1, 5), cot("prog").length);
    await nghi(300); await dungYen();
  });
  await thu("tick, hoàn tác", async () => {
    theTen("Việc một").querySelector(".tick").click(); ghi("tick là xong", await cho(() => cot("done").length === 1, 5)); await nghi(300); await dungYen();
    theTen("Việc ba").querySelector(".tick").click(); await cho(() => cot("done").length === 2, 5); await nghi(300); await dungYen();
    const mac = /^Mac/.test(navigator.platform);
    document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "z", metaKey: mac, ctrlKey: !mac, bubbles: true, cancelable: true }));
    ghi("hoàn tác bằng phím", await cho(() => cot("done").length === 1 && cot("todo").length === 1, 5));
    const d = await goi("kho_tai", { ngay: new Date().toISOString().slice(0, 10) }), x = Object.fromEntries(d.viec.map((v) => [v.ten, v.trang_thai]));
    ghi("dữ liệu đã lưu đúng", x["Việc một"] === "done" && x["Việc hai"] === "prog" && x["Việc ba"] === "todo", x); tt.file = d.file;
  });
  await thu("nhắc giờ", async () => {
    tt.nen = await goi("nen_tt"); ghi("có biểu tượng khay", tt.nen.coKhay);
    theTen("Việc ba").querySelector(".ten").click();
    const o = await cho(() => $('dialog.viec input[type="datetime-local"]')); ghi("ô nhắc giờ là ô ngày giờ", o?.type === "datetime-local", o?.type);
    const d = new Date(Date.now() + (new Date().getSeconds() > 45 ? 120000 : 60000)), so = (n) => String(n).padStart(2, "0");
    o.focus(); o.value = `${d.getFullYear()}-${so(d.getMonth() + 1)}-${so(d.getDate())}T${so(d.getHours())}:${so(d.getMinutes())}`; o.blur(); o.onblur?.({ target: o }); await nghi(600);
    $("dialog.viec")?.close(); ghi("thẻ hiện giờ nhắc", await cho(() => theTen("Việc ba").querySelector(".nhac"), 5));
    const h = await cho(() => $("dialog.nhacGio"), 150); ghi("tới giờ thì hiện hộp nhắc", h && h.textContent.includes("Việc ba"), { hen: d.toString(), luc: new Date().toString() });
    [...(h?.querySelectorAll("button") || [])].find((b) => b.textContent === "Got it")?.click(); await nghi(300);
  });
  await thu("màn Lịch", async () => {
    document.querySelectorAll("#trai .muc")[1].click(); const l = await cho(() => $(".luoi .oNgay"), 5); ghi("mở Lịch", l && [28, 35, 42].includes(document.querySelectorAll(".oNgay").length), document.querySelectorAll(".oNgay").length);
    ghi("việc có giờ nhắc nằm ở hôm nay", $(".oNgay.nay .vn")?.textContent.includes("Việc ba"), $(".oNgay.nay")?.textContent);
    const v = $(".oNgay.nay .vn"), cac = [...document.querySelectorAll(".oNgay")], dich = cac[(cac.findIndex((e) => e.classList.contains("nay")) + 7) % cac.length], ng = dich.dataset.ngay, a = v.getBoundingClientRect(), b = dich.getBoundingClientRect();
    tren(v, "pointerdown", a.left + 20, a.top + 8); for (let i = 1; i <= 8; i++) { tren(window, "pointermove", a.left + 20 + ((b.left + b.width / 2 - a.left - 20) * i) / 8, a.top + 8 + ((b.top + b.height / 2 - a.top - 8) * i) / 8); await nghi(16); } tren(window, "pointerup", b.left + b.width / 2, b.top + b.height / 2);
    ghi("kéo sang ngày khác", await cho(() => $(`.oNgay[data-ngay="${ng}"] .vn`), 5), ng);
    document.querySelectorAll("#trai .muc")[0].click(); await cho(() => theTen("Việc ba"), 5);
  });
  await thu("bộ nén video", async () => {
    const { cachDungDuoc, HINH } = await import("/js/xuat.js");
    tt.boNen = {}; for (const h in HINH) tt.boNen[h] = (await cachDungDuoc(...HINH[h])).map((c) => c.ten);
    ghi("nén được H.264 cả 2 khung", Object.values(tt.boNen).every((d) => d.includes("H.264")), tt.boNen);
  });
  for (const hinh of ["ngang", "doc"]) await thu(`xuất video ${hinh}`, async () => {
    if (!$(".manVideo")) $('[data-dich="video"], .muc:nth-of-type(6)').click();
    await cho(() => $(".manVideo")); $(`.manVideo [data-gt="${hinh}"]`).click();
    if (!await cho(() => !$("#xuat").disabled, 20)) throw new Error($("#tinVideo").textContent);
    await nghi(500); window.__kq = null; $("#xuat").click();
    const k = await cho(() => window.__kq || $("#bao .loi, #bao.loi")?.textContent, 200);
    if (!k?.ten) return ghi(`xuất video ${hinh}`, false, k || `quá 200 giây; tin: ${$("#tinVideo")?.textContent}; tiến độ: ${$("#phanTram")?.textContent}; nút khoá: ${$("#xuat")?.disabled}; thông báo: ${$("#bao").className} ${$("#bao").textContent}`);
    ghi(`xuất video ${hinh}`, k.dat && k.soKhung === 450, { ten: k.ten, nen: k.cach.ten, giay: k.giayXuat, mb: window.__byte.byteLength / 1e6 });
    // hình trong file phải có nội dung, không phải khung đen
    const v = $("#phat"); v.currentTime = 7; await cho(() => !v.seeking && v.readyState >= 2, 10);
    const o = new OffscreenCanvas(64, 64).getContext("2d", { willReadFrequently: true }); let mau;
    await cho(() => { o.drawImage(v, 0, 0, 64, 64); const p = o.getImageData(0, 0, 64, 64).data; mau = new Set(); for (let i = 0; i < p.length; i += 4) mau.add((p[i] >> 4) * 256 + (p[i + 1] >> 4) * 16 + (p[i + 2] >> 4)); return mau.size > 8; }, 5);
    ghi(`video ${hinh} có hình, đúng khung`, mau.size > 8 && (hinh === "doc") === v.videoHeight > v.videoWidth, { soMau: mau.size, co: [v.videoWidth, v.videoHeight], dai: v.duration });
    // màu nền trong video phải đúng #17181c; nhãn dải màu sai thì nền thành xám. Hộp colr: byte cuối 0x00 = dải hẹp
    const n = o.getImageData(1, 1, 1, 1).data, b = new Uint8Array(window.__byte); let c = b.length - 4; while (c > 0 && !(b[c] === 99 && b[c + 1] === 111 && b[c + 2] === 108 && b[c + 3] === 114 && b[c + 4] === 110)) c--;
    ghi(`video ${hinh} đúng màu`, [23, 24, 28].every((x, i) => Math.abs(n[i] - x) <= 6) && (c <= 0 || b[c + 14] === 0), { nen: [...n].slice(0, 3), daiDayDu: c > 0 ? b[c + 14] : null });
    if (hinh === "doc") { await goi("mo_thu_muc", { ten: k.ten }); ghi("mở thư mục video", true); }
  });
  await goi("tu_thu_dong", { ketQua: { dat: muc.every((m) => m.dat), soDat: muc.filter((m) => m.dat).length, tong: muc.length, muc, may: tt } });
})();
