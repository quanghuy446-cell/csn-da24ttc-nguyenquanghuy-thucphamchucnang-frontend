# An Tâm Mart - Website bán thực phẩm chức năng

Đồ án Cơ sở ngành - Khoa Công nghệ Thông tin, Trường Kỹ thuật và Công nghệ, Trường Đại học Trà Vinh.

![Banner An Tâm Mart](src/assets/images/banner-1.jpg)

## Thông tin sinh viên

- **Đề tài:** Thiết kế front-end cho Website cửa hàng bán thực phẩm chức năng
- **Sinh viên thực hiện:** Nguyễn Quang Huy (MSSV: 110124073 - Lớp: DA24TTC)
- **Điện thoại:** 0914636372
- **Email:** 110124073@st.tvu.edu.vn
- **Giảng viên hướng dẫn:** ThS. Phạm Minh Đương
- **Thời gian thực hiện:** 12/10/2026 - 28/12/2026

## Giới thiệu website

An Tâm Mart là web cửa hàng bán thực phẩm chức năng làm ở phần front-end. Ngoài các chức năng mua hàng cơ bản, web hiển thị rõ thành phần, công dụng, cách dùng, xuất xứ của từng sản phẩm và có công cụ dự toán liệu trình (chọn số người dùng, liều/ngày, số ngày 30-180 để tự tính số hộp cần mua và chi phí mỗi ngày).

Dữ liệu hiện có 82 sản phẩm chia thành 11 danh mục: Tăng đề kháng và Miễn dịch, Bổ mắt và Sức khỏe thị lực, Bổ não và Tăng cường trí nhớ, Mẹ bầu và Em bé, Ngủ ngon và Giảm căng thẳng, Năng lượng và Thể lực, Thể thao và Kiểm soát cân nặng, Tim mạch và Tuần hoàn, Tiêu hóa và Sức khỏe đường ruột, Xương khớp và Cơ bắp, Đẹp da, Tóc và Móng.

Dữ liệu lưu bằng `localStorage` trên trình duyệt. Phần quên mật khẩu dùng EmailJS gửi mã OTP 6 số, còn thanh toán chuyển khoản VietQR có hỗ trợ chạy qua `src/payos_server.py` khi test trên máy.

## Chức năng chính

**Khách xem web**
- Xem trang chủ, duyệt 82 sản phẩm theo 11 danh mục.
- Tìm kiếm có gợi ý khi gõ, lọc theo danh mục, thương hiệu, xuất xứ, khoảng giá và sắp xếp.
- Xem chi tiết sản phẩm, thành phần, cách dùng và các sản phẩm đã xem.
- Dùng công cụ dự toán liệu trình.
- Xem 5 trang chính sách, trang giới thiệu và gửi form liên hệ.

**Khách hàng đã đăng nhập**
- Lưu sản phẩm yêu thích.
- Thêm vào giỏ hàng (có kiểm tra tồn kho), lưu và áp dụng mã giảm giá.
- Đặt hàng COD hoặc chuyển khoản VietQR.
- Xem lịch sử đơn, theo dõi trạng thái, hủy đơn hoặc yêu cầu trả hàng.
- Viết đánh giá (chỉ tài khoản đã mua sản phẩm đó mới đánh giá được).
- Quên mật khẩu, nhận OTP qua email bằng EmailJS.

**Quản trị viên (`src/html/quantri.html`)**
- Xem thống kê doanh thu và tình trạng đơn hàng bằng biểu đồ Chart.js.
- Thêm, sửa sản phẩm và cập nhật số lượng tồn kho.
- Cập nhật trạng thái đơn hàng (tự cộng lại tồn kho khi hủy hoặc trả hàng).
- Quản lý tài khoản, đánh giá và tin nhắn liên hệ.

## Các trang HTML (17 trang)

- `index.html`: Trang chủ
- `src/html/danhmuc.html`: Danh mục sản phẩm
- `src/html/sanpham.html`: Danh sách, tìm kiếm, lọc và sắp xếp sản phẩm
- `src/html/chitiet.html`: Chi tiết sản phẩm và đánh giá
- `src/html/giohang.html`: Giỏ hàng và mã giảm giá
- `src/html/thanhtoan.html`: Thanh toán COD / VietQR
- `src/html/donhang.html`: Lịch sử và theo dõi đơn hàng
- `src/html/dangnhap.html`: Đăng nhập, đăng ký, quên mật khẩu (OTP)
- `src/html/yeuthich.html`: Sản phẩm yêu thích
- `src/html/gioithieu.html`: Giới thiệu cửa hàng
- `src/html/lienhe.html`: Thông tin và form liên hệ
- `src/html/chinhsach.html`: Tổng hợp chính sách
- `src/html/chinhsach-baomat.html`: Chính sách bảo mật
- `src/html/chinhsach-doitra.html`: Chính sách đổi trả
- `src/html/chinhsach-thanhtoan.html`: Chính sách thanh toán
- `src/html/chinhsach-vanchuyen.html`: Chính sách vận chuyển
- `src/html/quantri.html`: Trang quản trị

## Công nghệ sử dụng

- HTML5, CSS3, JavaScript (ES6+)
- Bootstrap 5.3.0, Bootstrap Icons 1.10.5
- Chart.js
- `localStorage`
- EmailJS (gửi OTP)
- Python (`src/payos_server.py`, tùy chọn khi test thanh toán VietQR/payOS cục bộ)

## Cấu trúc thư mục

```text
.
├── README.md
├── index.html
├── docker/
├── setup/
├── soft/
├── progress-report/           # Báo cáo tiến độ (.docx, .pdf)
├── src/
│   ├── assets/images/         # Banner và ảnh QR
│   ├── css/                   # 4 file CSS
│   ├── html/                  # 16 trang con
│   ├── js/                    # 15 file JS dữ liệu và xử lý
│   └── payos_server.py        # Server local hỗ trợ payOS/VietQR
└── thesis/
    ├── abs/                   # Slide báo cáo (.pptx)
    ├── doc/                   # Báo cáo và đề cương chi tiết (.docx)
    ├── html/
    ├── pdf/                   # Báo cáo, đề cương, slide, poster (.pdf)
    └── refs/                  # 17 file tài liệu tham khảo (.pdf) và .bib
```

## Cách chạy trên máy

**Chạy bằng Live Server (VS Code)**
1. Tải hoặc clone repo về máy.
2. Mở thư mục bằng VS Code, cài extension Live Server.
3. Chuột phải vào `index.html`, chọn **Open with Live Server**.

**Test thêm thanh toán payOS/VietQR (không bắt buộc)**
Tạo file `.env.payos` ở thư mục gốc (đã ignore trong `.gitignore`), điền key rồi chạy:
```bash
python3 src/payos_server.py
```

## Hạn chế hiện tại

- Chỉ làm phần front-end nên dữ liệu lưu trên `localStorage`, đổi trình duyệt hoặc thiết bị là không đồng bộ.
- EmailJS bản miễn phí giới hạn số mail OTP gửi mỗi tháng.

## Tài liệu kèm theo trong repo

- Báo cáo đồ án: `thesis/doc/` và `thesis/pdf/`
- Đề cương chi tiết: `thesis/doc/` và `thesis/pdf/`
- Báo cáo tiến độ: `progress-report/`
- Slide báo cáo: `thesis/abs/` (`.pptx`) và `thesis/pdf/` (`.pdf`)
- Poster: `thesis/pdf/Poster_DoAnCoSoNganh_AnTamMart.pdf`
- Tài liệu tham khảo: `thesis/refs/` (17 file `.pdf` và `tai_lieu_tham_khao.bib`)
