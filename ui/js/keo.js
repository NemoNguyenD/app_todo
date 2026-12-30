// Kéo thả thẻ bằng chuột hoặc giữ tay trên màn cảm ứng. Linh vật ôm thẻ trong lúc kéo.
import { $ } from "./dom.js";
import { spanLinhVat } from "./linh-vat.js";

// tuy: { boDo(id), tha(id, dich, truocId) }  dich: mã cột hoặc mục ở thanh trái; truocId: chèn trước thẻ này (null = cuối)
export function batKeo(goc, tuy) {
  let k = null;
  const huyHen = () => { clearTimeout(k?.hen); if (k && !k.bong) k = null; };
  goc.addEventListener("pointerdown", (e) => {
    const the = e.target.closest(".the");
    if (!the || e.button || k || e.target.closest(".tick")) return;
    k = { the, id: the.dataset.id, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, con: e.pointerId };
    if (e.pointerType === "touch") k.hen = setTimeout(() => k && !k.bong && batDau(), 280);
  });
  addEventListener("pointermove", (e) => {
    if (!k || e.pointerId !== k.con) return;
    k.x = e.clientX; k.y = e.clientY;
    if (!k.bong) {
      if (Math.hypot(k.x - k.x0, k.y - k.y0) < 6) return;
      if (e.pointerType === "touch") return huyHen();
      batDau();
    }
    e.preventDefault(); diChuyen();
  });
  addEventListener("touchmove", (e) => { if (k?.bong) e.preventDefault(); }, { passive: false });
  addEventListener("pointerup", (e) => { if (k && e.pointerId === k.con) k.bong ? ket(true) : huyHen(); });
  addEventListener("pointercancel", () => (k?.bong ? ket(false) : huyHen()));
  addEventListener("blur", () => k?.bong && ket(false));
  addEventListener("keydown", (e) => { if (e.key === "Escape" && k?.bong) { e.preventDefault(); e.stopPropagation(); ket(false); } }, true);

  function batDau() {
    clearTimeout(k.hen);
    const r = k.the.getBoundingClientRect(), b = document.createElement("div"), ban = k.the.cloneNode(true);
    k.dx = k.x0 - r.left; k.dy = k.y0 - r.top; k.cao = r.height;
    ban.querySelector(".soc")?.remove(); ban.removeAttribute("data-id");
    b.className = "bong"; b.style.width = `${r.width}px`; b.setAttribute("aria-hidden", "true");
    const bo = tuy.boDo(k.id), sau = spanLinhVat(bo, "om", 2, "soc om"), truoc = spanLinhVat(bo, "om", 2, "soc om tay");
    b.append(sau, ban, truoc); document.body.append(b);
    k.bong = b; k.cho = document.createElement("div"); k.cho.className = "cho"; k.cho.style.height = `${r.height}px`;
    k.the.before(k.cho); // chỗ trống nằm sẵn ở vị trí cũ, nhích nhẹ không làm đổi thứ tự
    k.the.classList.add("dangKeo"); document.body.classList.add("keo"); getSelection()?.removeAllRanges();
    k.cuon = setInterval(cuon, 16);
    diChuyen();
  }
  function diChuyen() {
    k.bong.style.transform = `translate(${k.x - k.dx}px,${k.y - k.dy}px) rotate(-2deg)`;
    const duoi = document.elementFromPoint(k.x, k.y), muc = duoi?.closest("[data-dich]"), ds = muc?.querySelector(".ds");
    document.querySelectorAll(".nhanTha").forEach((x) => x !== muc && x.classList.remove("nhanTha"));
    k.dich = muc?.dataset.dich ?? null; muc?.classList.add("nhanTha");
    if (!ds) return k.cho.remove();
    k.ds = ds;
    const giua = k.y - k.dy + k.cao / 2;
    const sau = [...ds.querySelectorAll(".the:not(.dangKeo)")].find((t) => { const r = t.getBoundingClientRect(); return giua < r.top + r.height / 2; });
    k.truoc = sau?.dataset.id ?? null;
    if (sau ? sau.previousElementSibling !== k.cho : ds.lastElementChild !== k.cho) ds.insertBefore(k.cho, sau ?? null);
  }
  function cuon() { // kéo tới mép trên/dưới cột thì cột tự cuộn
    const ds = k?.dich && k.ds; if (!ds?.isConnected) return;
    const r = ds.getBoundingClientRect(), v = k.y < r.top + 40 ? -9 : k.y > r.bottom - 40 ? 9 : 0;
    if (v) { ds.scrollTop += v; diChuyen(); }
  }
  function ket(tha) {
    const c = k; k = null; clearInterval(c.cuon);
    c.bong.remove(); c.cho.remove(); c.the.classList.remove("dangKeo"); document.body.classList.remove("keo");
    document.querySelectorAll(".nhanTha").forEach((x) => x.classList.remove("nhanTha"));
    // Chặn cú click sinh ra sau khi thả, để không mở thẻ
    const chan = (e) => { e.stopPropagation(); e.preventDefault(); };
    addEventListener("click", chan, { capture: true, once: true }); setTimeout(() => removeEventListener("click", chan, true), 0);
    if (tha && c.dich) tuy.tha(c.id, c.dich, c.truoc ?? null);
  }
}
