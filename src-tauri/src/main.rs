// Todo Reel: phần chạy trên Windows và macOS. Giao diện ở ../ui.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod nen;

use std::fs::{self, OpenOptions};
use std::io::{Seek, SeekFrom, Write};
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::{ipc::InvokeBody, ipc::Request, AppHandle, Manager, State};
use todo_reel_lib::kho::{DaDoi, Kho, ThaoTac};

type KetQua<T> = Result<T, String>;

fn loi<E: std::fmt::Display>(viec: &str) -> impl Fn(E) -> String + '_ {
    move |e| format!("{viec}: {e}")
}

/// Thư mục chứa video: Videos\Todo Reel (macOS: ~/Movies/Todo Reel)
fn thu_muc_video(app: &AppHandle) -> KetQua<PathBuf> {
    let goc = app.path().video_dir().or_else(|_| app.path().document_dir()).map_err(loi("Không tìm thấy thư mục Videos"))?;
    let d = goc.join("Todo Reel");
    fs::create_dir_all(&d).map_err(loi("Không tạo được thư mục video"))?;
    Ok(d)
}

/// Chỉ nhận tên file đơn giản do app tự đặt, không nhận đường dẫn
fn ten_hop_le(ten: &str) -> KetQua<&str> {
    let duoi = ten.ends_with(".mp4") || ten.ends_with(".webm");
    let ky_tu = ten.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_' | '.'));
    if duoi && ky_tu && ten.len() <= 80 && !ten.starts_with('.') && !ten.contains("..") {
        Ok(ten)
    } else {
        Err("Tên file video không hợp lệ".into())
    }
}

/// Ghi 1 đoạn video vào file tạm. Header: ten, vi-tri. Thân: byte thô.
#[tauri::command]
fn video_ghi(app: AppHandle, request: Request<'_>) -> KetQua<()> {
    let dau = |k: &str| request.headers().get(k).and_then(|v| v.to_str().ok()).map(str::to_owned);
    let ten = dau("ten").ok_or("Thiếu tên file")?;
    let vi_tri: u64 = dau("vi-tri").and_then(|v| v.parse().ok()).ok_or("Thiếu vị trí ghi")?;
    let InvokeBody::Raw(du_lieu) = request.body() else { return Err("Dữ liệu video sai kiểu".into()) };
    let tam = thu_muc_video(&app)?.join(format!("{}.tam", ten_hop_le(&ten)?));
    let mut f = OpenOptions::new().create(true).write(true).truncate(vi_tri == 0).open(&tam).map_err(loi("Không mở được file video"))?;
    f.seek(SeekFrom::Start(vi_tri)).map_err(loi("Không ghi được video"))?;
    f.write_all(du_lieu).map_err(loi("Không ghi được video (ổ đĩa đầy?)"))
}

/// Ghi xong: kiểm đủ dung lượng, đổi file tạm thành file thật. Trả về đường dẫn.
#[tauri::command]
fn video_xong(app: AppHandle, ten: String, so_byte: u64) -> KetQua<String> {
    let d = thu_muc_video(&app)?;
    let that = d.join(ten_hop_le(&ten)?);
    let tam = d.join(format!("{ten}.tam"));
    let co = fs::metadata(&tam).map_err(loi("Mất file video tạm"))?.len();
    if co != so_byte {
        return Err(format!("File video thiếu dữ liệu: {co}/{so_byte} byte"));
    }
    fs::rename(&tam, &that).map_err(loi("Không lưu được video"))?;
    Ok(that.to_string_lossy().into_owned())
}

/// Mở thư mục video trong File Explorer hoặc Finder, chọn sẵn file
#[tauri::command]
fn mo_thu_muc(app: AppHandle, ten: String) -> KetQua<()> {
    let f = thu_muc_video(&app)?.join(ten_hop_le(&ten)?);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        std::process::Command::new("explorer.exe").raw_arg(format!("/select,\"{}\"", f.display())).spawn().map_err(loi("Không mở được thư mục"))?;
    }
    #[cfg(target_os = "macos")]
    std::process::Command::new("/usr/bin/open").arg("-R").arg(&f).spawn().map_err(loi("Không mở được thư mục"))?;
    #[cfg(not(any(windows, target_os = "macos")))]
    std::process::Command::new("xdg-open").arg(f.parent().unwrap()).spawn().map_err(loi("Không mở được thư mục"))?;
    Ok(())
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct ThongTin {
    phien_ban: String,
    webview: String,
    he_dieu_hanh: String,
    so_nhan: usize,
}

#[tauri::command]
fn thong_tin_may(app: AppHandle) -> ThongTin {
    #[cfg(windows)]
    let hdh = {
        use std::os::windows::process::CommandExt;
        const AN_CUA_SO: u32 = 0x0800_0000;
        std::process::Command::new("cmd").args(["/C", "ver"]).creation_flags(AN_CUA_SO).output()
            .map(|o| String::from_utf8_lossy(&o.stdout).trim().to_string()).unwrap_or_default()
    };
    #[cfg(target_os = "macos")]
    let hdh = std::process::Command::new("/usr/bin/sw_vers").arg("-productVersion").output()
        .map(|o| format!("macOS {}", String::from_utf8_lossy(&o.stdout).trim())).unwrap_or_default();
    #[cfg(not(any(windows, target_os = "macos")))]
    let hdh = std::env::consts::OS.to_string();
    ThongTin {
        phien_ban: app.package_info().version.to_string(),
        webview: tauri::webview_version().unwrap_or_else(|_| "?".into()),
        he_dieu_hanh: hdh,
        so_nhan: std::thread::available_parallelism().map(|n| n.get()).unwrap_or(0),
    }
}

/// Kho mở 1 lần khi giao diện hỏi dữ liệu; mở lỗi thì giao diện hiện lỗi, không tạo đè file cũ.
pub struct KhoMo(Mutex<Option<Kho>>);
fn file_kho(app: &AppHandle) -> KetQua<PathBuf> {
    Ok(app.path().data_dir().map_err(loi("Không tìm thấy thư mục dữ liệu"))?.join("TodoReel").join("todo.db"))
}
pub fn mo_kho(app: &AppHandle) -> KetQua<Kho> {
    Kho::mo(&file_kho(app)?)
}
fn voi_kho<T>(s: &State<KhoMo>, f: impl FnOnce(&mut Kho) -> KetQua<T>) -> KetQua<T> {
    let mut g = s.0.lock().map_err(|_| "Kho dữ liệu bị kẹt, hãy mở lại app".to_string())?;
    f(g.as_mut().ok_or("Chưa mở được dữ liệu")?)
}
#[tauri::command]
fn kho_tai(app: AppHandle, s: State<KhoMo>, ngay: String) -> KetQua<serde_json::Value> {
    let mut g = s.0.lock().map_err(|_| "Kho dữ liệu bị kẹt, hãy mở lại app".to_string())?;
    if g.is_none() {
        *g = Some(mo_kho(&app)?);
    }
    let k = g.as_ref().unwrap();
    let mut dl = k.tai()?;
    dl["loiSaoLuu"] = k.sao_luu_ngay(&ngay).err().into(); // sao lưu lỗi không chặn mở app
    dl["file"] = file_kho(&app)?.to_string_lossy().into();
    Ok(dl)
}
#[tauri::command]
fn kho_ghi(s: State<KhoMo>, thao_tac: ThaoTac) -> KetQua<Vec<DaDoi>> {
    voi_kho(&s, |k| k.ghi(thao_tac))
}
#[tauri::command]
fn kho_hoan_tac(s: State<KhoMo>, id: String, luc: i64, ngay: String) -> KetQua<Vec<DaDoi>> {
    voi_kho(&s, |k| k.hoan_tac(&id, luc, &ngay))
}
#[tauri::command]
fn kho_lich_su(s: State<KhoMo>, tu: String) -> KetQua<serde_json::Value> {
    voi_kho(&s, |k| k.lich_su(&tu))
}
#[tauri::command]
fn kho_xoa_han(s: State<KhoMo>, id: String) -> KetQua<()> {
    voi_kho(&s, |k| k.xoa_han(&id))
}
#[tauri::command]
fn kho_cai_dat(app: AppHandle, s: State<KhoMo>, khoa: String, gia_tri: String) -> KetQua<()> {
    voi_kho(&s, |k| k.cai_dat(&khoa, &gia_tri))?;
    if khoa == "ngonNgu" { nen::ve_khay(&app); }
    Ok(())
}

/// Lần nạp trang thứ mấy, kết quả phần 1
#[cfg(feature = "tu_thu")]
static TU_THU: (std::sync::atomic::AtomicU32, Mutex<Option<serde_json::Value>>) = (std::sync::atomic::AtomicU32::new(0), Mutex::new(None));
/// Đóng cửa sổ như bấm X, đợi, kiểm app còn sống mà không còn cửa sổ, rồi mở lại
#[cfg(feature = "tu_thu")]
#[tauri::command]
fn tu_thu_dong(app: AppHandle, ket_qua: serde_json::Value) {
    *TU_THU.1.lock().unwrap() = Some(ket_qua);
    std::thread::spawn(move || {
        if let Some(w) = app.get_webview_window("main") { let _ = w.close(); }
        std::thread::sleep(std::time::Duration::from_secs(4));
        let con = app.webview_windows().len();
        if let Some(v) = TU_THU.1.lock().unwrap().as_mut() {
            if let Some(m) = v["muc"].as_array_mut() { m.push(serde_json::json!({ "ten": "bấm X: hết cửa sổ, app vẫn chạy", "dat": con == 0, "them": con })); }
        }
        nen::mo_cua_so(&app, Some("them"));
    });
}
/// Tự thử (chỉ có khi build với --features tu_thu, không nằm trong bộ cài): nhận kết quả từ cong-cu/tu-thu.js, ghi ra file rồi thoát
#[cfg(feature = "tu_thu")]
#[tauri::command]
fn tu_thu_xong(app: AppHandle, ket_qua: serde_json::Value) {
    let mut ket_qua = ket_qua;
    if let Some(truoc) = TU_THU.1.lock().unwrap().take() { // gộp phần chạy trước khi đóng cửa sổ
        let mut muc = truoc["muc"].as_array().cloned().unwrap_or_default();
        muc.extend(ket_qua["muc"].as_array().cloned().unwrap_or_default());
        let dat = muc.iter().filter(|m| m["dat"] == true).count();
        ket_qua = serde_json::json!({ "dat": dat == muc.len(), "soDat": dat, "tong": muc.len(), "muc": muc, "may": truoc["may"] });
    }
    let f = std::env::var("TU_THU_KQ").unwrap_or_else(|_| "tu-thu.json".into());
    let ghi = fs::write(f, serde_json::to_string_pretty(&ket_qua).unwrap_or_default());
    app.exit(if ghi.is_ok() && ket_qua["dat"] == true { 0 } else { 1 });
}

fn main() {
    let dung = tauri::Builder::default();
    #[cfg(feature = "tu_thu")]
    let dung = {
        std::thread::spawn(|| {
            std::thread::sleep(std::time::Duration::from_secs(600));
            eprintln!("Tự thử quá 10 phút, dừng");
            std::process::exit(2);
        });
        dung.on_page_load(|w, p| {
            if p.event() == tauri::webview::PageLoadEvent::Finished {
                let lan = TU_THU.0.fetch_add(1, std::sync::atomic::Ordering::SeqCst) + 1;
                let _ = w.eval(format!("window.__lan = {lan};{}", include_str!("../../cong-cu/tu-thu.js")));
            }
        })
    };
    dung
        // Mở lần 2 thì đưa cửa sổ đang chạy lên trước
        .plugin(tauri_plugin_single_instance::init(|app, args, _| {
            if !args.iter().any(|a| a == "--an") { nen::mo_cua_so(app, None); }
        }))
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_autostart::Builder::new().arg("--an").app_name("Todo Reel").build())
        .manage(nen::Nen::default())
        .manage(KhoMo(Mutex::new(None)))
        .invoke_handler(tauri::generate_handler![kho_tai, kho_ghi, kho_hoan_tac, kho_lich_su, kho_xoa_han, kho_cai_dat, video_ghi, video_xong, mo_thu_muc, thong_tin_may, nen::dong_tra_loi, nen::lay_lenh, nen::nhac_xem, nen::nen_tt, nen::nen_mo_cung_may, #[cfg(feature = "tu_thu")] tu_thu_xong, #[cfg(feature = "tu_thu")] tu_thu_dong])
        .setup(|app| {
            let app = app.handle();
            if let Err(e) = nen::tao_khay(app) { eprintln!("Không tạo được biểu tượng khay: {e}"); }
            // --an: máy vừa khởi động thì chỉ nằm ở khay
            if !(std::env::args().any(|a| a == "--an") && nen::chay_nen(app)) { nen::dung_cua_so(app)?; }
            nen::chay_nhac(app.clone());
            Ok(())
        })
        .on_window_event(|w, e| {
            match e {
                tauri::WindowEvent::CloseRequested { api, .. } => nen::bam_dong(w, api),
                tauri::WindowEvent::Destroyed => nen::da_bo(w.app_handle()),
                _ => {}
            }
        })
        .build(tauri::generate_context!())
        .expect("Không mở được Todo Reel")
        .run(|app, e| match e {
            // Hết cửa sổ mà không phải bấm Thoát: ở lại chạy nền
            tauri::RunEvent::ExitRequested { code: None, api, .. } if app.state::<nen::Nen>().o_lai.swap(false, std::sync::atomic::Ordering::SeqCst) => api.prevent_exit(),
            #[cfg(target_os = "macos")]
            tauri::RunEvent::Reopen { .. } => nen::mo_cua_so(app, None),
            _ => {}
        });
}

#[cfg(test)]
mod kiem_thu {
    use super::ten_hop_le;
    #[test]
    fn ten_file() {
        assert!(ten_hop_le("todo-reel_2026-12-30_071530_ngang.mp4").is_ok());
        for x in ["..\\a.mp4", "a/b.mp4", "C:a.mp4", ".mp4", "a..mp4", "a.exe", "a b.mp4", "a\".mp4"] {
            assert!(ten_hop_le(x).is_err(), "{x}");
        }
    }
}
