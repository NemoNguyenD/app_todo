//! Máy chủ nhỏ để kiểm thử giao diện bằng trình duyệt với kho dữ liệu THẬT.
//! cargo run --example may_thu -- <file.db> <cổng>. Chỉ nghe 127.0.0.1, không có trong bộ cài.
use serde_json::{json, Value};
use std::io::{BufRead, BufReader, Read, Write};
use todo_reel_lib::kho::Kho;
fn main() {
    let a: Vec<String> = std::env::args().collect();
    let f = std::path::PathBuf::from(&a[1]);
    let mut kho = Kho::mo(&f).unwrap();
    let mut cung_may = false;
    let l = std::net::TcpListener::bind(("127.0.0.1", a[2].parse().unwrap())).unwrap();
    println!("san sang");
    for s in l.incoming().flatten() {
        let mut r = BufReader::new(s);
        let (mut dau, mut dai) = (String::new(), 0usize);
        if r.read_line(&mut dau).is_err() { continue; }
        loop {
            let mut h = String::new();
            if r.read_line(&mut h).unwrap_or(0) <= 2 { break; }
            if let Some(v) = h.to_lowercase().strip_prefix("content-length:") { dai = v.trim().parse().unwrap_or(0); }
        }
        let mut b = vec![0; dai];
        if r.read_exact(&mut b).is_err() { continue; }
        let v: Value = serde_json::from_slice(&b).unwrap_or(json!({}));
        let c = |k: &str| v[k].as_str().unwrap_or("").to_string();
        let lenh = dau.split(' ').nth(1).unwrap_or("").trim_start_matches('/').to_string();
        let kq: Result<Value, String> = match lenh.as_str() {
            "kho_tai" => kho.tai(),
            "kho_ghi" => serde_json::from_value(v["thaoTac"].clone()).map_err(|e| e.to_string()).and_then(|t| kho.ghi(t)).map(|x| json!(x)),
            "kho_hoan_tac" => kho.hoan_tac(&c("id"), v["luc"].as_i64().unwrap_or(0), &c("ngay")).map(|x| json!(x)),
            "kho_lich_su" => kho.lich_su(&c("tu")),
            "kho_xoa_han" => kho.xoa_han(&c("id")).map(|_| Value::Null),
            "kho_cai_dat" => kho.cai_dat(&c("khoa"), &c("giaTri")).map(|_| Value::Null),
            "nhac_xem" => { let ids: Vec<String> = serde_json::from_value(v["ids"].clone()).unwrap_or_default(); kho.nhac_xem(&ids).map(|_| Value::Null) }
            "thu_nhac" => kho.nhac_toi_han(&c("gio")).map(|_| json!(kho.nhac_cho())), // thay cho luồng nhắc của app
            "nen_tt" => Ok(json!({"coKhay": true, "moCungMay": cung_may})),
            "nen_mo_cung_may" => { cung_may = v["bat"] == true; Ok(Value::Null) }
            "lay_lenh" => Ok(Value::Null),
            _ => Err("lệnh lạ".into()),
        };
        let t = match kq { Ok(x) => json!({"ok": x}), Err(e) => json!({"loi": e}) }.to_string();
        let _ = write!(r.get_mut(), "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nAccess-Control-Allow-Origin: *\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{t}", t.len());
    }
}
