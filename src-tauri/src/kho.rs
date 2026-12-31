//! Kho dữ liệu: 1 file SQLite. Mỗi thao tác ghi dữ liệu + lịch sử trong cùng 1 giao dịch.
//! Lịch sử (bảng su_kien) chỉ ghi thêm: nguồn của Undo, video và phần đồng bộ sau này.
use rusqlite::{params, params_from_iter, types::ValueRef, Connection, OptionalExtension, Transaction};
use serde::{Deserialize, Serialize};
use serde_json::{json, Map, Value};
use std::path::{Path, PathBuf};

pub type KetQua<T> = Result<T, String>;
const PHIEN_BAN: i64 = 1;
const GIU_BAN_SAO: usize = 14;

const TAO_BANG: &str = "
CREATE TABLE nhom (
  id TEXT PRIMARY KEY, ten TEXT NOT NULL CHECK(length(ten) BETWEEN 1 AND 60), mau TEXT NOT NULL CHECK(mau GLOB '#[0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f]'),
  trang_phuc TEXT NOT NULL CHECK(json_valid(trang_phuc)), thu_tu REAL NOT NULL) STRICT;
CREATE TABLE viec (
  id TEXT PRIMARY KEY, ten TEXT NOT NULL CHECK(length(ten) BETWEEN 1 AND 300), ghi_chu TEXT NOT NULL DEFAULT '' CHECK(length(ghi_chu) <= 20000),
  nhom_id TEXT REFERENCES nhom(id), trang_thai TEXT NOT NULL CHECK(trang_thai IN ('backlog','todo','prog','rev','done','huy')),
  tu_cot TEXT CHECK(tu_cot IN ('backlog','todo','prog','rev','done')),
  ket INTEGER NOT NULL DEFAULT 0 CHECK(ket IN (0,1)), ly_do TEXT NOT NULL DEFAULT '' CHECK(length(ly_do) <= 200),
  uu_tien INTEGER NOT NULL DEFAULT 0 CHECK(uu_tien BETWEEN 0 AND 3),
  han TEXT CHECK(han GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'), nhac TEXT,
  thu_tu REAL NOT NULL, tao_luc INTEGER NOT NULL, xong_luc INTEGER) STRICT;
CREATE TABLE buoc (
  id TEXT PRIMARY KEY, viec_id TEXT NOT NULL REFERENCES viec(id), ten TEXT NOT NULL CHECK(length(ten) BETWEEN 1 AND 300),
  xong INTEGER NOT NULL DEFAULT 0 CHECK(xong IN (0,1)), thu_tu REAL NOT NULL) STRICT;
CREATE TABLE su_kien (
  stt INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, luc INTEGER NOT NULL, ngay TEXT NOT NULL,
  nguoi TEXT NOT NULL, may TEXT NOT NULL, loai TEXT NOT NULL, viec_id TEXT, hoan_tac TEXT, du_lieu TEXT NOT NULL CHECK(json_valid(du_lieu))) STRICT;
CREATE TABLE cai_dat (khoa TEXT PRIMARY KEY, gia_tri TEXT NOT NULL) STRICT;
CREATE INDEX buoc_viec ON buoc(viec_id);
CREATE INDEX su_kien_viec ON su_kien(viec_id);
CREATE INDEX su_kien_ngay ON su_kien(ngay);
CREATE UNIQUE INDEX su_kien_hoan_tac ON su_kien(hoan_tac) WHERE hoan_tac IS NOT NULL;
";
const NHOM_DAU: [(&str, &str); 6] = [("Work", "#4a8be0"), ("Family", "#ee6352"), ("Study", "#8a6ae0"), ("Health", "#3fae6a"), ("Shopping", "#e8619a"), ("Side project", "#f0ab25")];

fn cot_cua(bang: &str) -> KetQua<&'static [&'static str]> {
    Ok(match bang {
        "nhom" => &["id", "ten", "mau", "trang_phuc", "thu_tu"],
        "viec" => &["id", "ten", "ghi_chu", "nhom_id", "trang_thai", "tu_cot", "ket", "ly_do", "uu_tien", "han", "nhac", "thu_tu", "tao_luc", "xong_luc"],
        "buoc" => &["id", "viec_id", "ten", "xong", "thu_tu"],
        _ => return Err(format!("Bảng lạ: {bang}")),
    })
}
fn loi<E: std::fmt::Display>(viec: &'static str) -> impl Fn(E) -> String {
    move |e| format!("{viec}: {e}")
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ThayDoi {
    pub bang: String,
    pub id: String,
    /// Các cột cần đổi; None = xoá dòng
    pub gia: Option<Map<String, Value>>,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ThaoTac {
    pub id: String,
    pub loai: String,
    pub viec_id: Option<String>,
    pub luc: i64,
    pub ngay: String,
    pub thay_doi: Vec<ThayDoi>,
}
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct DaDoi {
    pub bang: String,
    pub id: String,
    pub truoc: Option<Value>,
    pub sau: Option<Value>,
}

/// 1 việc đã tới giờ nhắc. `lo` = trễ hơn 2 phút (máy ngủ, app tắt)
#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct Nhac {
    pub id: String,
    pub ten: String,
    pub nhac: String,
    pub lo: bool,
}

pub struct Kho {
    db: Connection,
    duong: PathBuf,
}

impl Kho {
    pub fn mo(duong: &Path) -> KetQua<Kho> {
        if let Some(d) = duong.parent() {
            std::fs::create_dir_all(d).map_err(loi("Không tạo được thư mục dữ liệu"))?;
        }
        let mut db = Connection::open(duong).map_err(loi("Không mở được dữ liệu"))?;
        db.busy_timeout(std::time::Duration::from_secs(5)).map_err(loi("Không mở được dữ liệu"))?;
        // WAL + FULL: mất điện vẫn giữ thao tác đã báo xong. secure_delete: xoá hẳn là ghi đè nội dung.
        db.execute_batch("PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON; PRAGMA secure_delete=ON;").map_err(loi("File dữ liệu hỏng"))?;
        let pb: i64 = db.query_row("PRAGMA user_version", [], |r| r.get(0)).map_err(loi("File dữ liệu hỏng"))?;
        if pb > PHIEN_BAN {
            return Err(format!("Dữ liệu được tạo bởi bản Todo Reel mới hơn (kiểu {pb}). Hãy cài bản mới nhất."));
        }
        if pb == 0 {
            let tx = db.transaction().map_err(loi("Không tạo được dữ liệu"))?;
            tx.execute_batch(TAO_BANG).map_err(loi("Không tạo được dữ liệu"))?;
            for (i, (ten, mau)) in NHOM_DAU.iter().enumerate() {
                let tp = json!({"mu": ten, "ao": ten, "kinh": ten, "doCam": ten}).to_string();
                tx.execute("INSERT INTO nhom VALUES (?,?,?,?,?)", params![uuid(), ten, mau, tp, (i + 1) as f64]).map_err(loi("Không tạo được dữ liệu"))?;
            }
            for k in ["nguoi", "may"] {
                tx.execute("INSERT INTO cai_dat VALUES (?,?)", params![k, uuid()]).map_err(loi("Không tạo được dữ liệu"))?;
            }
            tx.pragma_update(None, "user_version", PHIEN_BAN).map_err(loi("Không tạo được dữ liệu"))?;
            tx.commit().map_err(loi("Không tạo được dữ liệu"))?;
        }
        Ok(Kho { db, duong: duong.to_path_buf() })
    }

    /// Mỗi ngày 1 bản sao trong sao-luu\, giữ 14 bản mới nhất. `ngay` = yyyy-mm-dd theo giờ máy.
    pub fn sao_luu_ngay(&self, ngay: &str) -> KetQua<Option<PathBuf>> {
        kiem_ngay(ngay)?;
        let d = self.duong.with_file_name("sao-luu");
        std::fs::create_dir_all(&d).map_err(loi("Không tạo được thư mục sao lưu"))?;
        let dich = d.join(format!("todo-{ngay}.db"));
        if dich.exists() {
            return Ok(None);
        }
        let tam = d.join("dang-ghi.tmp");
        let _ = std::fs::remove_file(&tam);
        self.db.execute("VACUUM INTO ?", [tam.to_string_lossy()]).map_err(loi("Không sao lưu được"))?;
        std::fs::rename(&tam, &dich).map_err(loi("Không sao lưu được"))?;
        let la_ban_sao = |p: &PathBuf| p.file_name().and_then(|n| n.to_str()).is_some_and(|n| n.len() == 18 && n.starts_with("todo-") && n.ends_with(".db"));
        let mut ds: Vec<PathBuf> = std::fs::read_dir(&d).map_err(loi("Không đọc được thư mục sao lưu"))?.flatten().map(|f| f.path()).filter(la_ban_sao).collect();
        ds.sort();
        for cu in ds.iter().rev().skip(GIU_BAN_SAO) {
            let _ = std::fs::remove_file(cu);
        }
        Ok(Some(dich))
    }

    pub fn tai(&self) -> KetQua<Value> {
        let tat_ca = |bang: &str| -> KetQua<Vec<Value>> {
            let cot = cot_cua(bang)?;
            let mut st = self.db.prepare(&format!("SELECT {} FROM {bang}", cot.join(","))).map_err(loi("Không đọc được dữ liệu"))?;
            let ds = st.query_map([], |r| Ok(dong(r, cot))).map_err(loi("Không đọc được dữ liệu"))?;
            ds.collect::<Result<_, _>>().map_err(loi("Không đọc được dữ liệu"))
        };
        let mut st = self.db.prepare("SELECT khoa, gia_tri FROM cai_dat").map_err(loi("Không đọc được cài đặt"))?;
        let cd: Map<String, Value> = st.query_map([], |r| Ok((r.get::<_, String>(0)?, Value::String(r.get(1)?)))).map_err(loi("Không đọc được cài đặt"))?.flatten().collect();
        Ok(json!({ "nhom": tat_ca("nhom")?, "viec": tat_ca("viec")?, "buoc": tat_ca("buoc")?, "caiDat": cd }))
    }

    /// Lịch sử từ ngày `tu` trở đi, đúng thứ tự ghi (để tua ngược từ hiện tại về đầu kỳ rồi phát lại).
    pub fn lich_su(&self, tu: &str) -> KetQua<Value> {
        kiem_ngay(tu)?;
        let ngay_dau: Option<String> = self.db.query_row("SELECT min(ngay) FROM su_kien", [], |r| r.get(0)).map_err(loi("Không đọc được lịch sử"))?;
        let mut st = self.db.prepare("SELECT id, ngay, hoan_tac, du_lieu FROM su_kien WHERE stt >= (SELECT min(stt) FROM su_kien WHERE ngay >= ?) ORDER BY stt").map_err(loi("Không đọc được lịch sử"))?;
        let ds = st.query_map([tu], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?, r.get::<_, Option<String>>(2)?, r.get::<_, String>(3)?))).map_err(loi("Không đọc được lịch sử"))?;
        let mut kq = Vec::new();
        for d in ds {
            let (id, ngay, hoan_tac, dl) = d.map_err(loi("Không đọc được lịch sử"))?;
            kq.push(json!({ "id": id, "ngay": ngay, "hoanTac": hoan_tac, "doi": serde_json::from_str::<Value>(&dl).map_err(loi("Lịch sử hỏng"))? }));
        }
        Ok(json!({ "ngayDau": ngay_dau, "suKien": kq }))
    }

    /// Làm 1 thao tác. Lỗi ở đâu thì không có gì được ghi.
    pub fn ghi(&mut self, tt: ThaoTac) -> KetQua<Vec<DaDoi>> {
        kiem_ngay(&tt.ngay)?;
        if tt.thay_doi.is_empty() || tt.loai == "hoan_tac" {
            return Err("Thao tác không hợp lệ".into());
        }
        let tx = self.db.transaction().map_err(loi("Không ghi được"))?;
        let mut kq = Vec::new();
        for td in &tt.thay_doi {
            let truoc = doc_dong(&tx, &td.bang, &td.id)?;
            match (&td.gia, &truoc) {
                (None, None) => return Err("Mục này không còn nữa".into()),
                (None, Some(_)) => xoa_dong(&tx, &td.bang, &td.id)?,
                (Some(g), Some(_)) => sua_dong(&tx, &td.bang, &td.id, g)?,
                (Some(g), None) => them_dong(&tx, &td.bang, &td.id, g)?,
            }
            kq.push(DaDoi { bang: td.bang.clone(), id: td.id.clone(), sau: doc_dong(&tx, &td.bang, &td.id)?, truoc });
        }
        ghi_su_kien(&tx, &tt.id, tt.luc, &tt.ngay, &tt.loai, tt.viec_id.as_deref(), None, &kq)?;
        tx.commit().map_err(loi("Không ghi được"))?;
        Ok(kq)
    }

    /// Hoàn tác 1 thao tác: chỉ khi các dòng đó chưa bị đổi tiếp. Lịch sử cũ giữ nguyên, thêm 1 dòng "hoan_tac".
    pub fn hoan_tac(&mut self, su_kien: &str, luc: i64, ngay: &str) -> KetQua<Vec<DaDoi>> {
        kiem_ngay(ngay)?;
        let tx = self.db.transaction().map_err(loi("Không hoàn tác được"))?;
        let (loai, viec, dl): (String, Option<String>, String) = tx
            .query_row("SELECT loai, viec_id, du_lieu FROM su_kien WHERE id=?", [su_kien], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))
            .optional().map_err(loi("Không hoàn tác được"))?.ok_or("Không còn thao tác này để hoàn tác")?;
        if loai == "hoan_tac" {
            return Err("Không hoàn tác được thao tác này".into());
        }
        let cu: Vec<DaDoi> = serde_json::from_str(&dl).map_err(loi("Lịch sử hỏng"))?;
        let mut kq = Vec::new();
        for d in cu.iter().rev() {
            if doc_dong(&tx, &d.bang, &d.id)? != d.sau {
                return Err("Mục này đã thay đổi sau đó, không hoàn tác được".into());
            }
            match &d.truoc {
                None => xoa_dong(&tx, &d.bang, &d.id)?,
                Some(v) => {
                    let mut g = v.as_object().ok_or("Lịch sử hỏng")?.clone();
                    g.shift_remove("id");
                    if d.sau.is_some() { sua_dong(&tx, &d.bang, &d.id, &g)? } else { them_dong(&tx, &d.bang, &d.id, &g)? }
                }
            }
            kq.push(DaDoi { bang: d.bang.clone(), id: d.id.clone(), truoc: d.sau.clone(), sau: d.truoc.clone() });
        }
        ghi_su_kien(&tx, &uuid(), luc, ngay, "hoan_tac", viec.as_deref(), Some(su_kien), &kq).map_err(|e| if e.contains("UNIQUE") { "Thao tác này đã được hoàn tác".into() } else { e })?;
        tx.commit().map_err(loi("Không hoàn tác được"))?;
        Ok(kq)
    }

    /// Xoá hẳn 1 việc và mọi dấu vết trong lịch sử. Không hoàn tác được.
    pub fn xoa_han(&mut self, id: &str) -> KetQua<()> {
        let tx = self.db.transaction().map_err(loi("Không xoá được"))?;
        let tt: Option<String> = tx.query_row("SELECT trang_thai FROM viec WHERE id=?", [id], |r| r.get(0)).optional().map_err(loi("Không xoá được"))?;
        if tt.as_deref() != Some("huy") {
            return Err("Chỉ xoá hẳn được việc đã hủy".into());
        }
        let buoc: Vec<String> = tx.prepare("SELECT id FROM buoc WHERE viec_id=?").and_then(|mut s| s.query_map([id], |r| r.get(0))?.collect()).map_err(loi("Không xoá được"))?;
        tx.execute("DELETE FROM buoc WHERE viec_id=?", [id]).map_err(loi("Không xoá được"))?;
        tx.execute("DELETE FROM viec WHERE id=?", [id]).map_err(loi("Không xoá được"))?;
        tx.execute("DELETE FROM su_kien WHERE viec_id=?", [id]).map_err(loi("Không xoá được"))?;
        // Thao tác đụng nhiều việc (xoá nhóm, sắp lại cột): chỉ gỡ phần của việc này
        let con: Vec<(i64, String)> = tx.prepare("SELECT stt, du_lieu FROM su_kien WHERE instr(du_lieu, ?) > 0").and_then(|mut s| s.query_map([id], |r| Ok((r.get(0)?, r.get(1)?)))?.collect()).map_err(loi("Không xoá được"))?;
        for (stt, dl) in con {
            let mut ds: Vec<DaDoi> = serde_json::from_str(&dl).map_err(loi("Lịch sử hỏng"))?;
            ds.retain(|d| d.id != id && !buoc.contains(&d.id) && [&d.truoc, &d.sau].iter().all(|v| v.as_ref().and_then(|v| v.get("viec_id")).and_then(Value::as_str) != Some(id)));
            tx.execute("UPDATE su_kien SET du_lieu=? WHERE stt=?", params![serde_json::to_string(&ds).unwrap(), stt]).map_err(loi("Không xoá được"))?;
        }
        tx.commit().map_err(loi("Không xoá được"))?;
        self.db.execute_batch("PRAGMA wal_checkpoint(TRUNCATE)").map_err(loi("Không xoá được"))
    }

    pub fn cai_dat(&mut self, khoa: &str, gia_tri: &str) -> KetQua<()> {
        if !["nen", "ngonNgu", "coReview", "tenCot", "hieuUng", "chayNen", "amLich"].contains(&khoa) || gia_tri.len() > 2000 {
            return Err(format!("Cài đặt lạ: {khoa}"));
        }
        self.db.execute("INSERT INTO cai_dat VALUES (?1,?2) ON CONFLICT(khoa) DO UPDATE SET gia_tri=?2", [khoa, gia_tri]).map(|_| ()).map_err(loi("Không lưu được cài đặt"))
    }
}

// Nhắc giờ. Giờ nhắc là giờ trên máy, dạng 2026-12-31T14:30. cai_dat.nhacToi = đã xét tới phút nào; nhacCho = đã nhắc nhưng người dùng chưa xem.
impl Kho {
    /// Giờ hiện tại trên máy, tới phút
    pub fn gio_may(&self) -> KetQua<String> {
        self.gio_sau(0)
    }
    fn gio_sau(&self, phut: i64) -> KetQua<String> {
        self.db.query_row("SELECT strftime('%Y-%m-%dT%H:%M','now','localtime',?)", [format!("{phut:+} minutes")], |r| r.get(0)).map_err(loi("Không đọc được giờ máy"))
    }
    pub fn doc_cai_dat(&self, khoa: &str) -> Option<String> {
        self.db.query_row("SELECT gia_tri FROM cai_dat WHERE khoa=?", [khoa], |r| r.get(0)).optional().ok().flatten()
    }
    /// Cài đặt do app tự ghi, giao diện không đổi được
    pub fn dat_noi_bo(&self, khoa: &str, gia_tri: &str) -> KetQua<()> {
        self.db.execute("INSERT INTO cai_dat VALUES (?1,?2) ON CONFLICT(khoa) DO UPDATE SET gia_tri=?2", [khoa, gia_tri]).map(|_| ()).map_err(loi("Không lưu được cài đặt"))
    }
    /// Các việc có giờ nhắc nằm giữa lần xét trước và `gio`. Mỗi giờ nhắc chỉ trả về 1 lần.
    pub fn nhac_toi_han(&mut self, gio: &str) -> KetQua<Vec<Nhac>> {
        kiem_gio(gio)?;
        let moc = self.doc_cai_dat("nhacToi");
        let moc = match moc {
            Some(m) if m.as_str() <= gio => m,
            _ => { self.dat_noi_bo("nhacToi", gio)?; return Ok(vec![]) } // lần đầu, hoặc đồng hồ máy bị chỉnh lùi
        };
        let ds: Vec<Nhac> = {
            let mut st = self.db.prepare("SELECT id, ten, nhac, nhac < strftime('%Y-%m-%dT%H:%M', ?2, '-2 minutes') FROM viec WHERE nhac > ?1 AND nhac <= ?2 AND trang_thai NOT IN ('done','huy') ORDER BY nhac, thu_tu").map_err(loi("Không đọc được giờ nhắc"))?;
            let ds = st.query_map([moc.as_str(), gio], |r| Ok(Nhac { id: r.get(0)?, ten: r.get(1)?, nhac: r.get(2)?, lo: r.get(3)? })).map_err(loi("Không đọc được giờ nhắc"))?;
            ds.collect::<Result<_, _>>().map_err(loi("Không đọc được giờ nhắc"))?
        };
        let mut cho = self.nhac_cho();
        for n in &ds {
            cho.retain(|c| c["id"] != n.id.as_str());
            cho.push(json!({ "id": n.id, "nhac": n.nhac, "lo": n.lo }));
        }
        let tx = self.db.transaction().map_err(loi("Không ghi được giờ nhắc"))?;
        for (k, v) in [("nhacToi", gio.to_string()), ("nhacCho", Value::from(cho).to_string())] {
            tx.execute("INSERT INTO cai_dat VALUES (?1,?2) ON CONFLICT(khoa) DO UPDATE SET gia_tri=?2", [k, v.as_str()]).map_err(loi("Không ghi được giờ nhắc"))?;
        }
        tx.commit().map_err(loi("Không ghi được giờ nhắc"))?;
        Ok(ds)
    }
    pub fn nhac_cho(&self) -> Vec<Value> {
        self.doc_cai_dat("nhacCho").and_then(|s| serde_json::from_str(&s).ok()).unwrap_or_default()
    }
    /// Người dùng đã xem các nhắc này
    pub fn nhac_xem(&mut self, ids: &[String]) -> KetQua<()> {
        let mut cho = self.nhac_cho();
        cho.retain(|c| !ids.iter().any(|i| c["id"] == i.as_str()));
        self.dat_noi_bo("nhacCho", &Value::from(cho).to_string())
    }
    /// Nút "Xong" trên thông báo: như bấm tick trên bảng (đứng đầu cột Done, nhớ cột cũ)
    pub fn nhac_xong(&mut self, id: &str) -> KetQua<()> {
        let tt: Option<String> = self.db.query_row("SELECT trang_thai FROM viec WHERE id=?", [id], |r| r.get(0)).optional().map_err(loi("Không ghi được"))?;
        if let Some(cot) = tt.filter(|t| t != "done" && t != "huy") {
            let dau: Option<f64> = self.db.query_row("SELECT min(thu_tu) FROM viec WHERE trang_thai='done'", [], |r| r.get(0)).map_err(loi("Không ghi được"))?;
            let luc = bay_gio();
            let gia = json!({ "trang_thai": "done", "thu_tu": dau.map_or(1.0, |d| d - 1.0), "tu_cot": cot, "xong_luc": luc, "ket": 0, "ly_do": "" });
            self.tu_ghi("chuyen", id, luc, gia)?;
        }
        self.nhac_xem(&[id.to_string()])
    }
    /// Nút "nhắc lại sau" trên thông báo
    pub fn nhac_hoan(&mut self, id: &str, phut: i64) -> KetQua<()> {
        let gio = self.gio_sau(phut)?;
        self.tu_ghi("sua", id, bay_gio(), json!({ "nhac": gio }))?;
        self.nhac_xem(&[id.to_string()])
    }
    fn tu_ghi(&mut self, loai: &str, id: &str, luc: i64, gia: Value) -> KetQua<()> {
        if doc_dong(&self.db.unchecked_transaction().map_err(loi("Không ghi được"))?, "viec", id)?.is_none() {
            return Err("Việc này không còn nữa".into());
        }
        let ngay = self.gio_may()?[..10].to_string();
        let Value::Object(gia) = gia else { return Err("Kiểu dữ liệu sai".into()) };
        self.ghi(ThaoTac { id: uuid(), loai: loai.into(), viec_id: Some(id.into()), luc, ngay, thay_doi: vec![ThayDoi { bang: "viec".into(), id: id.into(), gia: Some(gia) }] }).map(|_| ())
    }
}
fn bay_gio() -> i64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_millis() as i64).unwrap_or(0)
}

fn uuid() -> String {
    uuid::Uuid::new_v4().to_string()
}
fn kiem_ngay(s: &str) -> KetQua<()> {
    let b = s.as_bytes();
    let dung = b.len() == 10 && b.iter().enumerate().all(|(i, c)| if i == 4 || i == 7 { *c == b'-' } else { c.is_ascii_digit() });
    if dung { Ok(()) } else { Err(format!("Ngày sai: {s}")) }
}
fn kiem_gio(s: &str) -> KetQua<()> {
    let b = s.as_bytes();
    let dung = b.len() == 16 && s.is_ascii() && kiem_ngay(&s[..10]).is_ok() && b[10] == b'T' && b[13] == b':' && [11, 12, 14, 15].iter().all(|i| b[*i].is_ascii_digit()) && &s[11..13] < "24" && &s[14..16] < "60";
    if dung { Ok(()) } else { Err(format!("Giờ nhắc sai: {s}")) }
}
fn dong(r: &rusqlite::Row, cot: &[&str]) -> Value {
    let mut m = Map::new();
    for (i, c) in cot.iter().enumerate() {
        m.insert(c.to_string(), match r.get_ref_unwrap(i) {
            ValueRef::Null => Value::Null,
            ValueRef::Integer(n) => json!(n),
            ValueRef::Real(f) => json!(f),
            ValueRef::Text(t) => Value::String(String::from_utf8_lossy(t).into_owned()),
            ValueRef::Blob(_) => Value::Null,
        });
    }
    Value::Object(m)
}
fn doc_dong(tx: &Transaction, bang: &str, id: &str) -> KetQua<Option<Value>> {
    let cot = cot_cua(bang)?;
    tx.query_row(&format!("SELECT {} FROM {bang} WHERE id=?", cot.join(",")), [id], |r| Ok(dong(r, cot))).optional().map_err(loi("Không đọc được dữ liệu"))
}
fn gia_sql(v: &Value) -> KetQua<rusqlite::types::Value> {
    use rusqlite::types::Value as V;
    Ok(match v {
        Value::Null => V::Null,
        Value::Bool(b) => V::Integer(*b as i64),
        Value::Number(n) => n.as_i64().map(V::Integer).or(n.as_f64().map(V::Real)).ok_or("Số sai")?,
        Value::String(s) => V::Text(s.clone()),
        _ => return Err("Kiểu dữ liệu sai".into()),
    })
}
fn tach(bang: &str, id: &str, g: &Map<String, Value>) -> KetQua<(Vec<String>, Vec<rusqlite::types::Value>)> {
    let cho = cot_cua(bang)?;
    if id.is_empty() || id.len() > 64 {
        return Err("Mã sai".into());
    }
    let (mut c, mut v) = (vec![], vec![]);
    for (k, x) in g {
        if k == "id" || !cho.contains(&k.as_str()) {
            return Err(format!("Cột lạ: {k}"));
        }
        if k == "nhac" {
            if let Some(s) = x.as_str() { kiem_gio(s)? } else if !x.is_null() { return Err("Giờ nhắc sai".into()) }
        }
        c.push(k.clone());
        v.push(gia_sql(x)?);
    }
    v.push(id.to_string().into());
    Ok((c, v))
}
fn sua_dong(tx: &Transaction, bang: &str, id: &str, g: &Map<String, Value>) -> KetQua<()> {
    let (c, v) = tach(bang, id, g)?;
    if c.is_empty() {
        return Err("Không có gì để sửa".into());
    }
    let dat: Vec<String> = c.iter().map(|k| format!("{k}=?")).collect();
    tx.execute(&format!("UPDATE {bang} SET {} WHERE id=?", dat.join(",")), params_from_iter(v)).map(|_| ()).map_err(loi("Không sửa được"))
}
fn them_dong(tx: &Transaction, bang: &str, id: &str, g: &Map<String, Value>) -> KetQua<()> {
    let (mut c, v) = tach(bang, id, g)?;
    c.push("id".into());
    let hoi = vec!["?"; c.len()].join(",");
    tx.execute(&format!("INSERT INTO {bang} ({}) VALUES ({hoi})", c.join(",")), params_from_iter(v)).map(|_| ()).map_err(loi("Không thêm được"))
}
fn xoa_dong(tx: &Transaction, bang: &str, id: &str) -> KetQua<()> {
    cot_cua(bang)?;
    tx.execute(&format!("DELETE FROM {bang} WHERE id=?"), [id]).map(|_| ()).map_err(loi("Không xoá được"))
}
#[allow(clippy::too_many_arguments)]
fn ghi_su_kien(tx: &Transaction, id: &str, luc: i64, ngay: &str, loai: &str, viec: Option<&str>, hoan_tac: Option<&str>, dl: &[DaDoi]) -> KetQua<()> {
    tx.execute(
        "INSERT INTO su_kien (id,luc,ngay,nguoi,may,loai,viec_id,hoan_tac,du_lieu) VALUES (?1,?2,?3,(SELECT gia_tri FROM cai_dat WHERE khoa='nguoi'),(SELECT gia_tri FROM cai_dat WHERE khoa='may'),?4,?5,?6,?7)",
        params![id, luc, ngay, loai, viec, hoan_tac, serde_json::to_string(dl).map_err(loi("Không ghi được lịch sử"))?],
    ).map(|_| ()).map_err(loi("Không ghi được lịch sử"))
}

#[cfg(test)]
mod kiem_thu {
    use super::*;
    fn moi(ten: &str) -> (Kho, PathBuf) {
        let d = std::env::temp_dir().join(format!("todoreel-{ten}-{}", uuid()));
        let f = d.join("todo.db");
        (Kho::mo(&f).unwrap(), f)
    }
    fn tt(id: &str, loai: &str, viec: &str, td: Value) -> ThaoTac {
        serde_json::from_value(json!({"id":id,"loai":loai,"viecId":viec,"luc":1,"ngay":"2026-12-30","thayDoi":td})).unwrap()
    }
    fn tao(k: &mut Kho, id: &str) {
        k.ghi(tt(&format!("tao-{id}"), "tao", id, json!([{"bang":"viec","id":id,"gia":{"ten":"Việc bí mật","trang_thai":"todo","thu_tu":1.5,"tao_luc":1}}]))).unwrap();
    }
    fn dem(k: &Kho, sql: &str) -> i64 { k.db.query_row(sql, [], |r| r.get(0)).unwrap() }

    #[test]
    fn tao_sua_hoan_tac() {
        let (mut k, _) = moi("a");
        tao(&mut k, "v1");
        k.ghi(tt("s1", "chuyen", "v1", json!([{"bang":"viec","id":"v1","gia":{"trang_thai":"done","xong_luc":5,"thu_tu":2}}]))).unwrap();
        let kq = k.hoan_tac("s1", 9, "2026-12-30").unwrap();
        assert_eq!(kq[0].sau.as_ref().unwrap()["trang_thai"], "todo");
        assert_eq!(kq[0].sau.as_ref().unwrap()["xong_luc"], Value::Null);
        assert!(k.hoan_tac("s1", 9, "2026-12-30").is_err(), "hoàn tác 2 lần");
        k.hoan_tac("tao-v1", 9, "2026-12-30").unwrap();
        assert_eq!(k.tai().unwrap()["viec"].as_array().unwrap().len(), 0);
        assert_eq!(dem(&k, "SELECT count(*) FROM su_kien"), 4);
    }
    #[test]
    fn khong_hoan_tac_khi_da_doi_tiep() {
        let (mut k, _) = moi("b");
        tao(&mut k, "v1");
        k.ghi(tt("s1", "sua", "v1", json!([{"bang":"viec","id":"v1","gia":{"ten":"A"}}]))).unwrap();
        k.ghi(tt("s2", "sua", "v1", json!([{"bang":"viec","id":"v1","gia":{"ten":"B"}}]))).unwrap();
        assert!(k.hoan_tac("s1", 9, "2026-12-30").is_err());
        k.hoan_tac("s2", 9, "2026-12-30").unwrap();
        k.hoan_tac("s1", 9, "2026-12-30").unwrap();
    }
    #[test]
    fn loi_giua_chung_khong_ghi_gi() {
        let (mut k, _) = moi("c");
        tao(&mut k, "v1");
        for xau in [json!({"trang_thai":"linh tinh"}), json!({"ten":""}), json!({"uu_tien":9}), json!({"han":"30/12"}), json!({"nhom_id":"khong-co"}), json!({"ten; DROP TABLE viec":1})] {
            let kq = k.ghi(tt("x", "sua", "v1", json!([{"bang":"viec","id":"v1","gia":{"ten":"Đã đổi"}},{"bang":"viec","id":"v1","gia":xau}])));
            assert!(kq.is_err(), "{xau}");
        }
        assert!(k.ghi(tt("x", "sua", "v1", json!([{"bang":"su_kien","id":"1","gia":null}]))).is_err());
        assert_eq!(k.tai().unwrap()["viec"][0]["ten"], "Việc bí mật");
        assert_eq!(dem(&k, "SELECT count(*) FROM su_kien"), 1);
    }
    #[test]
    fn xoa_han_sach_dau_vet() {
        let (mut k, f) = moi("d");
        tao(&mut k, "v1");
        tao(&mut k, "v2");
        assert!(k.xoa_han("v1").is_err(), "chưa hủy");
        k.ghi(tt("b1", "buoc", "v1", json!([{"bang":"buoc","id":"b1","gia":{"viec_id":"v1","ten":"bước bí mật","thu_tu":1}}]))).unwrap();
        k.ghi(tt("x1", "xep", "v2", json!([{"bang":"viec","id":"v1","gia":{"thu_tu":3}},{"bang":"viec","id":"v2","gia":{"thu_tu":4,"ten":"Việc thường"}}]))).unwrap();
        k.ghi(tt("h1", "chuyen", "v1", json!([{"bang":"viec","id":"v1","gia":{"trang_thai":"huy"}}]))).unwrap();
        k.xoa_han("v1").unwrap();
        assert_eq!(dem(&k, "SELECT count(*) FROM su_kien WHERE instr(du_lieu,'v1')>0"), 0);
        assert_eq!(dem(&k, "SELECT count(*) FROM viec"), 1);
        drop(k);
        let byte = std::fs::read(&f).unwrap();
        let co = |s: &str| byte.windows(s.len()).any(|w| w == s.as_bytes());
        assert!(!co("bước bí mật"), "còn chữ trong file");
        assert!(co("Việc thường"));
    }
    #[test]
    fn mo_lai_va_sao_luu() {
        let (mut k, f) = moi("e");
        tao(&mut k, "v1");
        k.cai_dat("nen", "sang").unwrap();
        assert!(k.cai_dat("nguoi", "x").is_err());
        for i in 1..=20 { assert!(k.sao_luu_ngay(&format!("2026-12-{i:02}")).unwrap().is_some()); }
        assert!(k.sao_luu_ngay("2026-12-20").unwrap().is_none());
        assert!(k.sao_luu_ngay("../../x").is_err());
        let ds = std::fs::read_dir(f.with_file_name("sao-luu")).unwrap().count();
        assert_eq!(ds, 14);
        let b = Kho::mo(&f.with_file_name("sao-luu").join("todo-2026-12-20.db")).unwrap();
        assert_eq!(b.tai().unwrap()["viec"], k.tai().unwrap()["viec"]);
        drop(k);
        let k = Kho::mo(&f).unwrap();
        let t = k.tai().unwrap();
        assert_eq!((t["viec"].as_array().unwrap().len(), t["nhom"].as_array().unwrap().len(), t["caiDat"]["nen"].as_str()), (1, 6, Some("sang")));
    }
    #[test]
    fn lich_su_tu_ngay() {
        let (mut k, _) = moi("h");
        assert_eq!(k.lich_su("2026-12-01").unwrap()["suKien"], json!([]));
        for (i, ng) in ["2026-12-01", "2026-12-15", "2026-12-20"].iter().enumerate() {
            let mut t = tt(&format!("e{i}"), "tao", &format!("v{i}"), json!([{"bang":"viec","id":format!("v{i}"),"gia":{"ten":"A","trang_thai":"todo","thu_tu":1,"tao_luc":1}}]));
            t.ngay = ng.to_string();
            k.ghi(t).unwrap();
        }
        let l = k.lich_su("2026-12-10").unwrap();
        assert_eq!((l["ngayDau"].as_str(), l["suKien"].as_array().unwrap().len()), (Some("2026-12-01"), 2));
        assert_eq!(l["suKien"][0]["doi"][0]["sau"]["ten"], "A");
        assert_eq!(k.lich_su("2027-01-01").unwrap()["suKien"], json!([]));
        assert!(k.lich_su("x").is_err());
    }
    #[test]
    fn nhac_dung_1_lan() {
        let (mut k, _) = moi("n");
        assert_eq!(k.nhac_toi_han("2026-12-31T08:00").unwrap(), vec![], "lần đầu chỉ đặt mốc");
        for (id, gio) in [("v1", "2026-12-31T09:00"), ("v2", "2026-12-31T07:00"), ("v3", "2026-12-31T09:30"), ("v4", "2026-12-31T09:00")] {
            tao(&mut k, id);
            k.ghi(tt(&format!("n-{id}"), "sua", id, json!([{"bang":"viec","id":id,"gia":{"nhac":gio}}]))).unwrap();
        }
        k.ghi(tt("x4", "chuyen", "v4", json!([{"bang":"viec","id":"v4","gia":{"trang_thai":"done"}}]))).unwrap();
        assert_eq!(k.nhac_toi_han("2026-12-31T08:59").unwrap().len(), 0);
        let a = k.nhac_toi_han("2026-12-31T09:00").unwrap();
        assert_eq!((a.len(), a[0].id.as_str(), a[0].lo), (1, "v1", false), "v2 đặt vào quá khứ, v4 đã xong: không nhắc");
        assert_eq!(k.nhac_toi_han("2026-12-31T09:00").unwrap().len(), 0, "không nhắc lại");
        let b = k.nhac_toi_han("2027-01-02T08:00").unwrap(); // máy ngủ 2 ngày
        assert_eq!((b.len(), b[0].id.as_str(), b[0].lo), (1, "v3", true));
        assert_eq!(k.nhac_cho().len(), 2);
        k.nhac_xem(&["v1".into()]).unwrap();
        assert_eq!(k.nhac_cho(), vec![json!({"id":"v3","nhac":"2026-12-31T09:30","lo":true})]);
        assert_eq!(k.nhac_toi_han("2026-12-31T10:00").unwrap().len(), 0, "đồng hồ chỉnh lùi");
        k.ghi(tt("n5", "sua", "v1", json!([{"bang":"viec","id":"v1","gia":{"nhac":"2026-12-31T10:05"}}]))).unwrap();
        assert_eq!(k.nhac_toi_han("2026-12-31T10:05").unwrap().len(), 1, "sau khi chỉnh lùi vẫn nhắc được");
        for xau in [json!("2026-12-31"), json!("2026-12-31T25:00"), json!("2026-12-31 09:00"), json!(5), json!("2026-12-31T0é:0")] {
            assert!(k.ghi(tt("x", "sua", "v1", json!([{"bang":"viec","id":"v1","gia":{"nhac":xau}}]))).is_err());
        }
    }
    #[test]
    fn nut_tren_thong_bao() {
        let (mut k, _) = moi("m");
        for id in ["v1", "v2"] { tao(&mut k, id); }
        k.ghi(tt("c1", "chuyen", "v2", json!([{"bang":"viec","id":"v2","gia":{"trang_thai":"done","thu_tu":4}}]))).unwrap();
        k.nhac_hoan("v1", 10).unwrap();
        let t = k.tai().unwrap();
        let v = t["viec"].as_array().unwrap().iter().find(|v| v["id"] == "v1").unwrap().clone();
        assert!(v["nhac"].as_str().unwrap() > k.gio_may().unwrap().as_str());
        k.nhac_xong("v1").unwrap();
        k.nhac_xong("v1").unwrap(); // bấm 2 lần: không ghi thêm
        let t = k.tai().unwrap();
        let v = t["viec"].as_array().unwrap().iter().find(|v| v["id"] == "v1").unwrap().clone();
        assert_eq!((v["trang_thai"].as_str(), v["tu_cot"].as_str(), v["thu_tu"].as_f64()), (Some("done"), Some("todo"), Some(3.0)));
        assert_eq!(dem(&k, "SELECT count(*) FROM su_kien"), 5);
        assert!(k.nhac_hoan("khong-co", 10).is_err());
        k.nhac_xong("khong-co").unwrap();
    }
    #[test]
    fn file_hong_bao_loi() {
        let (k, f) = moi("g");
        drop(k);
        std::fs::write(&f, b"khong phai sqlite, noi dung linh tinh dai hon mot chut de chac an").unwrap();
        let _ = std::fs::remove_file(f.with_extension("db-wal"));
        assert!(Kho::mo(&f).is_err());
    }
}
