# Todo Reel

App todo nhẹ cho Windows, có sóc đất marmot làm việc cùng bạn. Cuối tuần, cuối tháng, cuối năm: bấm một nút để có **video** kể lại bạn đã làm được những gì.

**[Tải về cho Windows](https://github.com/NemoNguyenD/app_todo/releases/latest/download/Cai-dat-TodoReel.exe)** (2,3 MB) · Windows 10 (bản 1803 trở lên) hoặc 11, 64-bit

![Video lịch sử do Todo Reel xuất ra](tai-lieu/video-mau.gif)

## Có gì
- **Bảng 4 cột** To-Do, In Progress, Review, Done: thêm nhanh, kéo thả, tick là xong.
- **Sóc cùng làm với bạn:** bê thẻ sang cột mới, gõ laptop khi việc đang làm, ngủ khi việc phải chờ, ăn mừng khi xong. Máy yếu thì giảm hoặc tắt hoạt hình trong Settings.
- **Backlog, Pending, Cancelled** để riêng, không làm rối bảng. Việc Pending ghi được đang chờ gì.
- **Video lịch sử** MP4 ngang hoặc dọc, 15/30/60 giây, có thể che tên việc để đăng công khai.
- **6 nhóm việc, 6 bộ trang phục** cho sóc; tự thêm nhóm, đổi màu.
- Tiếng Anh và tiếng Việt, nền tối và sáng, hoàn tác nhiều bước, tìm không cần gõ dấu.
- **Dữ liệu chỉ nằm trên máy bạn.** Không cần tài khoản, không gửi gì lên mạng.

![Sóc bê thẻ trên bảng](tai-lieu/bang-dong.gif)

## Cài đặt
1. Tải `Cai-dat-TodoReel.exe` ở link trên rồi mở.
2. Windows hiện "Windows protected your PC" thì bấm **More info → Run anyway** (Thông tin thêm → Vẫn chạy). Lý do: app chưa mua chữ ký số. Mã SHA-256 của file có ở trang [Releases](https://github.com/NemoNguyenD/app_todo/releases) để bạn đối chiếu.
3. Bấm Next đến hết. Không cần quyền quản trị.

Máy Windows 10 chưa có WebView2 thì bộ cài tự tải thêm, cần mạng ở lần cài đầu. Cài bản mới đè lên bản cũ không mất dữ liệu.

Giao diện tiếng Việt: **Settings → Language → Tiếng Việt**.

## Cách dùng
| Muốn | Làm |
|---|---|
| Thêm việc | Phím `N`, gõ tên, Enter. Gõ tiếp để thêm nhiều việc, Esc để thôi |
| Xong việc | Bấm ô tròn. Bấm lại thì việc về cột cũ |
| Chuyển cột, xếp thứ tự | Kéo thẻ, hoặc chọn thẻ rồi bấm ← → |
| Đặt nhóm, hạn chót, ưu tiên, các bước nhỏ, ghi chú | Bấm vào thẻ. Tự lưu |
| Việc đang phải chờ | Kéo thẻ vào **Pending** ở thanh trái, ghi lý do |
| Để sau, hoặc bỏ | Kéo thẻ vào **Backlog** hoặc **Cancelled** |
| Bấm nhầm | **Undo** ở thông báo dưới màn hình, hoặc Ctrl+Z |
| Tìm | Phím `/` |
| Xem hoặc sửa 1 nhóm | Bấm tên nhóm; di chuột vào nhóm rồi bấm bút chì để sửa |

![Chi tiết việc](tai-lieu/chi-tiet.png)

## Xuất video
1. Bấm **History video**, chọn Week, Month, Year hoặc Custom.
2. Chọn nhóm việc, khung **Wide** (YouTube) hoặc **Tall** (Reels, TikTok), độ dài, nền.
3. Tick **Hide todo titles** nếu đăng công khai: tên việc và lý do Pending bị che, tên nhóm vẫn hiện.
4. **Play preview** để xem thử, **Export video** để xuất. File nằm ở `Videos\Todo Reel\`.

Quá nhiều việc thì video gộp bớt (hiện `+7`), tổng số việc xong vẫn đúng. Thao tác đã Undo không lên video.

![Màn xuất video](tai-lieu/video.png)

## Hoạt hình
**Settings → Animation**: Auto (tự giảm khi máy chạy không mượt hoặc Windows đang tắt hiệu ứng), Full, Light (thẻ chỉ trượt, sóc ngồi yên), Off.

## Dữ liệu
- File: `%APPDATA%\TodoReel\todo.db`. Mỗi ngày mở app tự tạo 1 bản sao trong thư mục `sao-luu`, giữ 14 bản.
- **Delete forever** xóa việc khỏi cả lịch sử và video. Các bản sao cũ còn giữ tối đa 14 ngày.
- Gỡ app không xóa dữ liệu. Muốn xóa hết thì tự xóa thư mục `%APPDATA%\TodoReel`.

## Sắp có
Nhắc giờ, khôi phục bản sao, tủ đồ tự phối trang phục, chia sẻ bảng với người khác.

![Sóc đất marmot](tai-lieu/soc-dat.gif)

## Cho người viết code
Tauri 2 (Rust) + HTML/CSS/JS thuần, dữ liệu SQLite. Giao diện không có bước build.

| Thư mục | Nội dung |
|---|---|
| `ui/js/viec.js` | Quy tắc của việc (thuần tính toán) |
| `ui/js/kho.js` | Gọi kho dữ liệu, hoàn tác |
| `ui/js/app.js`, `chi-tiet.js`, `keo.js` | Bảng, hộp chi tiết, kéo thả |
| `ui/js/hoat-hinh.js` | Hoạt hình trên bảng, 3 mức hiệu ứng |
| `ui/js/linh-vat.js` | Linh vật tách lớp trang phục |
| `ui/js/lich-su.js` | Lịch sử thao tác → kịch bản video |
| `ui/js/canh.js`, `xuat.js` | Vẽ từng khung hình, nén MP4 (H.264), dự phòng WebM |
| `src-tauri/src/kho.rs` | SQLite: ghi việc và lịch sử trong cùng 1 giao dịch |
| `cong-cu/` | Vẽ linh vật, kiểm thử, đóng gói trên Linux |
| `.github/workflows/` | Đóng gói bản Mac trên GitHub Actions |

- Chạy và build trên Windows: cài [Rust](https://rustup.rs), rồi `npx @tauri-apps/cli@2 dev` hoặc `npx @tauri-apps/cli@2 build`. Bản phát hành hiện tại được build trên Linux bằng `cong-cu/dong-goi.sh`.
- **Bản Mac đang thử, chưa phát hành.** Đóng gói (chip M và Intel, macOS 13.3 trở lên): trang repo → **Actions → Đóng gói bản Mac → Run workflow**, xong thì tải ở mục Artifacts. Máy Mac ảo cũng tự thử app bằng `cong-cu/tu-thu.js`; phần này không nằm trong bộ cài. Có máy Mac thì chạy `npx @tauri-apps/cli@2 build`.
- Kiểm thử dữ liệu: `cargo test --manifest-path src-tauri/Cargo.toml`.
- Kiểm thử giao diện: `cargo build --example may_thu`, đặt biến `MAY_THU` trỏ tới file vừa build, rồi chạy `python cong-cu/kiem-thu-bang.py`, `kiem-thu-hoat-hinh.py`, `kiem-thu.py` (cần Playwright).

## Giấy phép
Mã nguồn và linh vật sóc đất: [MIT](LICENSE), © 2026 NemoNguyenD. Bạn được dùng, sửa, chia sẻ lại, chỉ cần giữ dòng bản quyền.

Hai phần của bên thứ ba giữ giấy phép riêng: [Mediabunny](https://mediabunny.dev) (MPL-2.0, `ui/lib/`) và phông [Inter](https://github.com/rsms/inter) (OFL-1.1, `ui/phong/`).
