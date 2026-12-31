//! Chạy nền: biểu tượng ở khay, đóng cửa sổ thì bỏ hẳn phần giao diện, luồng nhắc giờ và thông báo.
use crate::{mo_kho, KhoMo};
use std::sync::atomic::{AtomicBool, AtomicI32, Ordering::SeqCst};
use std::sync::Mutex;
use std::time::Duration;
use tauri::menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, WebviewWindowBuilder, Window};
use tauri_plugin_notification::{Action, ActionType, NotificationExt};
use todo_reel_lib::kho::{Kho, Nhac};

const HOAN_PHUT: i64 = 10;

#[derive(Default)]
pub struct Nen {
    pub co_khay: AtomicBool,
    tam_dung: AtomicBool,
    dang_dong: AtomicBool,
    dang_mo: AtomicBool,
    /// Đang bỏ cửa sổ; có người gọi mở đúng lúc đó thì mở lại ngay sau khi bỏ xong
    dang_bo: AtomicBool,
    mo_lai: AtomicBool,
    /// Vừa bỏ cửa sổ để chạy nền: yêu cầu thoát kế tiếp là do hết cửa sổ, không phải do người dùng
    pub o_lai: AtomicBool,
    so_bao: AtomicI32,
    /// Việc cần làm ngay khi giao diện mở xong: "them" | "nhac"
    lenh: Mutex<Option<String>>,
    cho_o: Mutex<Option<(PhysicalPosition<i32>, PhysicalSize<u32>, bool)>>,
}

fn kho<T>(app: &AppHandle, f: impl FnOnce(&mut Kho) -> T) -> Option<T> {
    let s = app.state::<KhoMo>();
    let mut g = s.0.lock().ok()?;
    if g.is_none() {
        *g = mo_kho(app).ok();
    }
    g.as_mut().map(f)
}
fn cai_dat(app: &AppHandle, khoa: &str) -> Option<String> {
    kho(app, |k| k.doc_cai_dat(khoa)).flatten()
}
/// Chữ theo ngôn ngữ đã chọn trong Settings
fn chu<'a>(app: &AppHandle, anh: &'a str, viet: &'a str) -> &'a str {
    if cai_dat(app, "ngonNgu").as_deref() == Some("vi") { viet } else { anh }
}
/// Bật chạy nền (mặc định) và có biểu tượng ở khay để mở lại
pub fn chay_nen(app: &AppHandle) -> bool {
    app.state::<Nen>().co_khay.load(SeqCst) && cai_dat(app, "chayNen").as_deref() != Some("0")
}

/* ---------- Khay ---------- */
fn lam_menu(app: &AppHandle) -> tauri::Result<Menu<tauri::Wry>> {
    let muc = |id: &str, t: &str| MenuItem::with_id(app, id, t, true, None::<&str>);
    Menu::with_items(app, &[
        &muc("mo", chu(app, "Open Todo Reel", "Mở Todo Reel"))?,
        &muc("them", chu(app, "New todo", "Thêm việc"))?,
        &PredefinedMenuItem::separator(app)?,
        &CheckMenuItem::with_id(app, "dung", chu(app, "Pause reminders", "Tạm dừng nhắc giờ"), true, app.state::<Nen>().tam_dung.load(SeqCst), None::<&str>)?,
        &PredefinedMenuItem::separator(app)?,
        &muc("thoat", chu(app, "Quit", "Thoát hẳn"))?,
    ])
}
pub fn tao_khay(app: &AppHandle) -> tauri::Result<()> {
    #[cfg(target_os = "macos")]
    let hinh = tauri::include_image!("icons/128x128.png");
    #[cfg(not(target_os = "macos"))]
    let hinh = tauri::include_image!("icons/32x32.png");
    TrayIconBuilder::with_id("khay")
        .icon(hinh)
        .tooltip("Todo Reel")
        .menu(&lam_menu(app)?)
        .show_menu_on_left_click(cfg!(target_os = "macos")) // Windows: bấm trái là mở, bấm phải ra menu
        .on_menu_event(|app, e| match e.id().as_ref() {
            "mo" => mo_cua_so(app, None),
            "them" => mo_cua_so(app, Some("them")),
            "dung" => {
                let n = app.state::<Nen>();
                n.tam_dung.store(!n.tam_dung.load(SeqCst), SeqCst);
                ve_khay(app);
            }
            "thoat" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|t, e| {
            if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = e {
                if !cfg!(target_os = "macos") { mo_cua_so(t.app_handle(), None); }
            }
        })
        .build(app)?;
    app.state::<Nen>().co_khay.store(true, SeqCst);
    Ok(())
}
/// Cập nhật chữ trong menu và dòng chữ khi trỏ vào biểu tượng
pub fn ve_khay(app: &AppHandle) {
    let Some(t) = app.tray_by_id("khay") else { return };
    if let Ok(m) = lam_menu(app) { let _ = t.set_menu(Some(m)); }
    let n = kho(app, |k| k.nhac_cho().len()).unwrap_or(0);
    let phu = if app.state::<Nen>().tam_dung.load(SeqCst) { chu(app, "reminders paused", "đang tạm dừng nhắc").to_string() }
        else if n > 0 { chu(app, "{n} to look at", "{n} việc cần xem").replace("{n}", &n.to_string()) } else { String::new() };
    let _ = t.set_tooltip(Some(if phu.is_empty() { "Todo Reel".into() } else { format!("Todo Reel: {phu}") }));
}

/* ---------- Cửa sổ ---------- */
/// Đưa cửa sổ lên trước; đang chạy nền thì dựng lại. Dựng ở luồng riêng: dựng trong lúc xử lý sự kiện làm Windows bị treo.
pub fn mo_cua_so(app: &AppHandle, lenh: Option<&str>) {
    if let Some(l) = lenh { *app.state::<Nen>().lenh.lock().unwrap() = Some(l.into()); }
    let n = app.state::<Nen>();
    if n.dang_bo.load(SeqCst) { return n.mo_lai.store(true, SeqCst); }
    n.dang_dong.store(false, SeqCst); // vừa bấm X mà gọi mở lại: thôi không đóng nữa
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
        let _ = w.emit("lenh", ());
        return;
    }
    if app.state::<Nen>().dang_mo.swap(true, SeqCst) { return; }
    let app = app.clone();
    std::thread::spawn(move || {
        if let Err(e) = dung_cua_so(&app) { eprintln!("Không mở được cửa sổ: {e}"); }
        app.state::<Nen>().dang_mo.store(false, SeqCst);
    });
}
pub fn dung_cua_so(app: &AppHandle) -> tauri::Result<()> {
    #[cfg(target_os = "macos")]
    let _ = app.set_activation_policy(tauri::ActivationPolicy::Regular);
    let n = app.state::<Nen>();
    n.dang_dong.store(false, SeqCst);
    let cho = n.cho_o.lock().unwrap().take();
    let w = WebviewWindowBuilder::from_config(app, &app.config().app.windows[0])?.visible(cho.is_none()).build()?;
    if let Some((vi_tri, co, to)) = cho { // mở lại đúng chỗ cũ
        let _ = w.set_size(co);
        let _ = w.set_position(vi_tri);
        if to { let _ = w.maximize(); }
        let _ = w.show();
    }
    let _ = w.set_focus();
    Ok(())
}
/// Bấm X: nhờ giao diện lưu chữ đang gõ rồi mới đóng. Giao diện không trả lời trong 2 giây thì đóng luôn.
pub fn bam_dong(w: &Window, api: &tauri::CloseRequestApi) {
    let n = w.state::<Nen>();
    api.prevent_close();
    if n.dang_dong.swap(true, SeqCst) { return; }
    let _ = w.emit("dong", ());
    let app = w.app_handle().clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_secs(2));
        if app.state::<Nen>().dang_dong.swap(false, SeqCst) { dong_that(&app); }
    });
}
fn dong_that(app: &AppHandle) {
    let Some(w) = app.get_webview_window("main") else { return };
    let to = w.is_maximized().unwrap_or(false);
    if !w.is_minimized().unwrap_or(false) {
        if let (Ok(p), Ok(c)) = (w.outer_position(), w.inner_size()) { *app.state::<Nen>().cho_o.lock().unwrap() = Some((p, c, to)); }
    }
    let nen = chay_nen(app);
    app.state::<Nen>().dang_bo.store(true, SeqCst);
    app.state::<Nen>().o_lai.store(nen, SeqCst);
    if w.destroy().is_err() { app.state::<Nen>().dang_bo.store(false, SeqCst); } // bỏ hẳn phần giao diện cho nhẹ máy
    if nen {
        #[cfg(target_os = "macos")]
        let _ = app.set_activation_policy(tauri::ActivationPolicy::Accessory);
        if cai_dat(app, "daBaoNen").is_none() {
            kho(app, |k| k.dat_noi_bo("daBaoNen", "1"));
            let cho = if cfg!(target_os = "macos") { chu(app, "Find the marmot in the menu bar to open it again or quit.", "Bấm con sóc trên thanh menu để mở lại hoặc thoát hẳn.") }
                else { chu(app, "Find the marmot next to the clock to open it again or quit.", "Bấm con sóc cạnh đồng hồ để mở lại hoặc thoát hẳn.") };
            let _ = app.notification().builder().title(chu(app, "Todo Reel is still running", "Todo Reel vẫn đang chạy")).body(cho).show();
        }
    }
}
/// Cửa sổ đã bỏ xong
pub fn da_bo(app: &AppHandle) {
    let app = app.clone();
    std::thread::spawn(move || {
        for _ in 0..100 { // đợi Tauri gỡ hẳn cửa sổ cũ khỏi danh sách
            if app.get_webview_window("main").is_none() { break; }
            std::thread::sleep(Duration::from_millis(20));
        }
        let n = app.state::<Nen>();
        n.dang_bo.store(false, SeqCst);
        if n.mo_lai.swap(false, SeqCst) { mo_cua_so(&app, None); }
    });
}
/// Giao diện trả lời: đóng được, hoặc xin ở lại (đang xuất video)
#[tauri::command]
pub fn dong_tra_loi(app: AppHandle, dong: bool) {
    if app.state::<Nen>().dang_dong.swap(false, SeqCst) && dong {
        std::thread::spawn(move || dong_that(&app));
    }
}
#[tauri::command]
pub fn lay_lenh(app: AppHandle) -> Option<String> {
    app.state::<Nen>().lenh.lock().unwrap().take()
}

/* ---------- Nhắc giờ ---------- */
pub fn chay_nhac(app: AppHandle) {
    let _ = app.notification().on_action({
        let app = app.clone();
        move |h| {
            let id = h.notification().and_then(|n| n.extra().get("viec")).and_then(|v| v.as_str()).map(str::to_owned);
            let Some(id) = id else { return mo_cua_so(&app, None) };
            let kq = match h.action_id() {
                "xong" => kho(&app, |k| k.nhac_xong(&id)),
                "hoan" => kho(&app, |k| k.nhac_hoan(&id, HOAN_PHUT)),
                _ => return mo_cua_so(&app, Some("nhac")),
            };
            if let Some(Err(e)) = kq { eprintln!("Không ghi được từ thông báo: {e}"); }
            let _ = app.emit("tai_lai", ());
            ve_khay(&app);
        }
    });
    std::thread::spawn(move || {
        let mut phut = String::new();
        loop {
            if !app.state::<Nen>().tam_dung.load(SeqCst) { xet(&app, &mut phut); }
            std::thread::sleep(Duration::from_secs(5));
        }
    });
}
fn xet(app: &AppHandle, phut: &mut String) {
    let ds = kho(app, |k| -> Result<Vec<Nhac>, String> {
        let gio = k.gio_may()?;
        if gio == *phut { return Ok(vec![]); }
        if phut.get(..10) != gio.get(..10) { let _ = k.sao_luu_ngay(&gio[..10]); } // app chạy nhiều ngày liền vẫn có bản sao mỗi ngày
        *phut = gio.clone();
        k.nhac_toi_han(&gio)
    });
    let Some(Ok(ds)) = ds else { return };
    if ds.is_empty() { return; }
    ve_khay(app);
    let _ = app.emit("nhac", kho(app, |k| k.nhac_cho()).unwrap_or_default());
    // Đang nhìn vào app thì hộp nhắc trong app là đủ
    if app.get_webview_window("main").is_some_and(|w| w.is_focused().unwrap_or(false)) { return; }
    thong_bao(app, &ds);
}
fn thong_bao(app: &AppHandle, ds: &[Nhac]) {
    let tb = app.notification();
    let nut = |id: &str, a: &str, v: &str| Action::builder(id, chu(app, a, v)).build();
    let _ = tb.register_action_types(vec![ActionType::builder("viec").actions(vec![nut("xong", "Done", "Xong"), nut("hoan", "In 10 minutes", "10 phút nữa")]).build()]);
    let so = || app.state::<Nen>().so_bao.fetch_add(1, SeqCst) + 1;
    let kq = if ds.len() > 3 {
        let ten: Vec<&str> = ds.iter().take(3).map(|n| n.ten.as_str()).collect();
        vec![tb.builder().id(so()).title(chu(app, "{n} reminders", "{n} việc cần nhắc").replace("{n}", &ds.len().to_string())).body(format!("{}…", ten.join(", "))).show()]
    } else {
        ds.iter().map(|n| {
            let (ngay, gio) = n.nhac.split_once('T').unwrap_or(("", ""));
            let khi = if n.lo { format!("{} {gio}, {}/{}", chu(app, "Missed at", "Đã lỡ lúc"), &ngay[8..], &ngay[5..7]) } else { format!("{} · {gio}", chu(app, "Reminder", "Đến giờ rồi")) };
            tb.builder().id(so()).title(&n.ten).body(khi).action_type_id("viec").extra("viec", &n.id).show()
        }).collect()
    };
    if kq.iter().any(|k| k.is_err()) { mo_cua_so(app, Some("nhac")); } // không hiện được thông báo thì mở app lên
}
#[tauri::command]
pub fn nhac_xem(app: AppHandle, ids: Vec<String>) -> Result<(), String> {
    kho(&app, |k| k.nhac_xem(&ids)).unwrap_or(Ok(()))?;
    ve_khay(&app);
    Ok(())
}

/* ---------- Cài đặt ---------- */
#[tauri::command]
pub fn nen_tt(app: AppHandle) -> serde_json::Value {
    use tauri_plugin_autostart::ManagerExt;
    serde_json::json!({ "coKhay": app.state::<Nen>().co_khay.load(SeqCst), "moCungMay": app.autolaunch().is_enabled().unwrap_or(false) })
}
#[tauri::command]
pub fn nen_mo_cung_may(app: AppHandle, bat: bool) -> Result<(), String> {
    use tauri_plugin_autostart::ManagerExt;
    let a = app.autolaunch();
    (if bat { a.enable() } else if a.is_enabled().unwrap_or(false) { a.disable() } else { Ok(()) }).map_err(|e| format!("Không đổi được: {e}"))
}
