# Tài liệu đặc tả hệ thống — Quản lý phòng tập Gym

**Phiên bản tài liệu:** 1.3  
**Ngày:** 04/04/2026  
**Trạng thái:** Chuẩn bị phát triển  
**Nguồn:** Tổng hợp và chuẩn hóa từ `DOCUMENT.md`

---

## 1. Tóm tắt điều hành

### 1.1 Mục tiêu sản phẩm

Xây dựng nền tảng web quản lý phòng tập gym, số hóa quy trình: **cổng web công khai** (xem lịch/sự kiện gói tập do admin đăng, đăng ký online, thanh toán VNPAY), **bài viết theo chủ đề** (lưu CSDL + ảnh/file), **chatbot tư vấn (Google Gemini 2.5 Flash)**, xác thực **OTP qua email**, hội viên, gói & loại gói, huấn luyện viên (PT) được **phân công bởi admin**, **check-in** (kèm phê duyệt PT khi áp dụng), thông báo và báo cáo. Giảm thao tác thủ công, tăng độ chính xác dữ liệu và trải nghiệm người dùng.

### 1.2 Phạm vi (Scope)

| Trong phạm vi | Ngoài phạm vi (giai đoạn sau, trừ khi bổ sung) |
|---------------|-----------------------------------------------|
| Web app quản trị + **website cổng hội viên** (xem lịch gói/sự kiện, ĐK online, VNPAY) | Ứng dụng mobile native |
| **Bài viết** (chủ đề do admin quản lý), **chatbot tư vấn** (theo nhu cầu hội viên) | — |
| Thanh toán online (VNPAY môi trường thử nghiệm) | — |
| **Xác thực OTP qua email** (đăng ký/đăng nhập hoặc bước bổ sung theo chính sách), reset mật khẩu qua email | — |
| **Lịch sử thanh toán** (LSTT) cho hội viên; check-in (gym thường + **yêu cầu check-in buổi PT → PT duyệt**) | — |
| Admin quản lý người dùng (HV/HLV), **loại gói & gói**, bài viết, **thông báo chung**, thống kê | — |
| Phân công HLV theo gói/khóa do admin tạo; HLV **phê duyệt** HV thuộc nhóm mình & gửi thông báo tập/nghỉ | — |
| Lớp nhóm, báo cáo nâng cao (theo backlog) | Tích hợp phần cứng cổng tự động (nếu có) |

### 1.3 Định nghĩa thành công (gợi ý)

- **Quản trị viên** quản lý người dùng (hội viên + HLV), loại gói & gói, đăng tải lịch/sự kiện gói tập công khai, bài viết, thông báo chung; xem thống kê/báo cáo.
- **Hội viên** xem trên web các gói/sự kiện đã đăng → đăng ký vé gym thường → thanh toán VNPAY (sandbox); xem bài viết theo chủ đề; dùng chatbot tư vấn; đăng nhập/đăng ký có OTP email; xem LSTT; check-in theo quy định (buổi PT: gửi yêu cầu → PT duyệt); đến phòng tập với thông tin gói hợp lệ trên hệ thống để **bảo vệ/lễ tân đối chiếu**.
- **HLV** nhận học viên theo gói/khóa được admin phân công; phê duyệt HV là thành viên nhóm mình; gửi thông báo tập/nghỉ.
- Báo cáo doanh thu và lượt check-in theo kỳ có dữ liệu thật từ hệ thống (theo phạm vi triển khai).

---

## 2. Kiến trúc & công nghệ

### 2.1 Ngăn xếp công nghệ (đã chốt)

| Lớp | Công nghệ |
|-----|-----------|
| Front-end | React, React Router DOM, Tailwind CSS, Ant Design (hoặc tương đương trong hệ sinh thái React) |
| Back-end | Node.js, Express.js |
| ORM / truy cập CSDL | ORM (ví dụ Sequelize / Prisma / TypeORM — chọn một và thống nhất) |
| Xác thực | JWT (access/refresh theo chín sách bảo mật dự án) |
| CSDL | MySQL |
| Email | OTP (đăng ký/đăng nhập hoặc reset mật khẩu theo chính sách), thông báo (SMTP hoặc dịch vụ email) |
| Thanh toán | VNPAY — **môi trường sandbox / thử nghiệm** trước khi production |
| Chatbot tư vấn | **Google Gemini API**, mô hình **`gemini-2.5-flash`** (Gemini 2.5 Flash); backend gọi API, không lộ key ra client |

### 2.2 Ràng buộc kỹ thuật

- API REST (hoặc GraphQL nếu team quyết định — mặc định REST).
- Phân tách rõ vai trò: `ADMIN`, `STAFF`, `TRAINER`, `MEMBER` (RBAC).
- Môi trường: tách `development`, `staging` (sandbox VNPAY), `production`.
- Chatbot: biến môi trường `GEMINI_API_KEY` (hoặc Vertex nếu dùng GCP); có thể cấu hình `GEMINI_MODEL=gemini-2.5-flash` để đổi bản snapshot khi Google cập nhật.

---

## 3. Tác nhân hệ thống

### 3.1 Tác nhân chính

| Mã | Tác nhân | Mô tả |
|----|----------|--------|
| A01 | Admin (quản trị viên) | Quản trị toàn hệ thống: người dùng (HV/HLV), loại gói & gói, tin/sự kiện công khai, bài viết, thông báo chung, báo cáo; phân công HLV |
| A02 | Huấn luyện viên (Trainer/PT) | Lịch dạy, học viên, buổi PT |
| A03 | Hội viên (Member) | Sử dụng dịch vụ phòng tập |

### 3.2 Tác nhân phụ

| Mã | Tác nhân | Mô tả |
|----|----------|--------|
| A05 | Cổng thanh toán | VNPAY (và có thể mở rộng MoMo, Stripe) |
| A06 | Email / SMS | Thông báo, nhắc lịch (ưu tiên email + OTP) |
| A07 | Báo cáo / Export | Xuất Excel/PDF, thống kê |
| A08 | Chatbot tư vấn (Gemini) | Hỗ trợ hội viên qua **Google Gemini 2.5 Flash**; phản hồi trong phạm vi chính sách & ngữ cảnh được cấp cho prompt |
| A09 | Bảo vệ / lễ tân cổng | Đối chiếu thông tin gói/hội viên hợp lệ từ hệ thống (không nhất thiết là tài khoản phần mềm — có thể hỗ trợ bằng tra cứu STAFF/ADMIN) |

### 3.3 Vai trò nghiệp vụ (mapping RBAC)

- **Staff** xuất hiện trong use case (lễ tân/cổng): hỗ trợ hội viên, thanh toán tiền mặt, **đối chiếu gói tại cổng**, điểm danh/check-in theo nghiệp vụ — map vào `STAFF` hoặc gộp với quyền Admin tùy chính sách; cần matrix quyền chi tiết khi implement.

---

## 4. Luồng nghiệp vụ tổng quan

### 4.1 Hội viên

**Luồng chủ đạo qua website**

1. Truy cập website **xem lịch / thông tin các gói tập & sự kiện** do quản trị viên đăng tải (ví dụ: “Khai giảng khóa tập gym với Nguyễn Văn A — 03/04/2026 — đăng ký online”).  
2. **Đăng ký vé tập gym thường** trên web → **thanh toán online VNPAY** (sandbox khi thử nghiệm) → kích hoạt quyền lợi gói theo chính sách.  
3. **Xem bài viết** lọc/theo **chủ đề** do admin biên tập.  
4. Sử dụng **chatbot tư vấn** (backend dùng **Gemini 2.5 Flash**) theo nhu cầu (trong phạm vi kiến thức/dữ liệu được cấu hình).  
5. **Xác thực:** đăng ký/đăng nhập có bước **OTP qua email** (theo chính sách dự án); xem **lịch sử thanh toán (LSTT)**.  
6. **Check-in:**  
   - Gym thường: ghi nhận lượt vào theo ngày/quy tắc nghiệp vụ (thẻ/QR/ứng dụng — tùy triển khai).  
   - **Buổi PT:** hội viên **gửi yêu cầu check-in** trong ngày tập → **HLV được phân công xem và phê duyệt** → hệ thống cập nhật trạng thái.  
7. **Đến phòng tập:** hội viên đã đăng ký & thanh toán trên web; tại cổng **bảo vệ/lễ tân đối chiếu** thông tin gói/hồ sơ hợp lệ trên hệ thống (không bắt buộc lại thủ tục đăng ký tại quầy nếu đã hoàn tất online).

**Luồng bổ sung (tùy chính sách phòng tập):** tiếp nhận tại quầy → tạo hồ sơ → chọn gói → thanh toán tiền mặt/chuyển khoản; gần hết hạn → thông báo gia hạn.

**Dữ liệu cốt lõi:** họ tên, ngày sinh, giới tính, CCCD, địa chỉ, SĐT, email; ảnh đại diện (nếu có); lịch sử gói, thanh toán (LSTT), check-in/yêu cầu check-in PT; chỉ số cơ thể (nếu module được bật).

### 4.2 Gói tập & loại gói

- **Quản trị viên** quản lý **loại gói** và **gói** (giá, thời hạn, quyền lợi); khuyến mãi/mã giảm giá (nếu có).  
- **Đăng tải nội dung công khai** trên website: lịch khai giảng, khóa tập, gói kèm HLV, CTA “đăng ký online” — liên kết tới gói/thanh toán.  
- Loại gói gợi ý: Day pass, tháng, 3/6/12 tháng; gói kèm PT; gói lớp nhóm (Yoga, Zumba, Aerobic…) — theo cấu hình thực tế.

### 4.3 Huấn luyện viên

- Hồ sơ HLV: chứng chỉ, chuyên môn, giá/buổi (theo thiết kế hệ thống).  
- **Phân công từ quản trị viên:** admin tạo **khóa/gói tập** (hoặc lịch PT) và **gán HLV** phụ trách; HLV thấy danh sách học viên thuộc phạm vi được phân công.  
- **Phê duyệt thành viên:** HLV **chấp nhận/từ chối** hội viên là **thành viên nhóm/học viên của mình** (theo rule nghiệp vụ).  
- **Thông báo:** HLV gửi thông báo **lịch tập / nghỉ** tới nhóm học viên được phê duyệt (kênh in-app/email tùy triển khai).  
- Đặt lịch PT / xác nhận buổi → **yêu cầu check-in PT do hội viên gửi → HLV duyệt**; điểm danh/hoa hồng (nếu module tính lương được bật).  
- Kế hoạch tập, theo dõi tiến độ (theo backlog).

### 4.4 Lớp học nhóm

- Tạo lịch (thời gian, phòng, số chỗ tối đa).  
- Đăng ký / hủy; nhắc lịch; điểm danh; hủy lớp khi không đủ học viên (theo rule).

### 4.5 Thanh toán

- Hóa đơn khi đăng ký/gia hạn (đăng ký web hoặc tại quầy).  
- **Ưu tiên cổng hội viên:** thanh toán **VNPAY** (sandbox); bổ sung tiền mặt/chuyển khoản cho STAFF/ADMIN khi cần.  
- **Lịch sử thanh toán (LSTT)** cho hội viên; lịch sử giao dịch đầy đủ cho quản trị; hóa đơn PDF/email; hoàn tiền khi hủy (theo chính sách); nhắc thanh toán.

### 4.6 Quản trị viên (tổng hợp nghiệp vụ)

- **Người dùng:** quản lý tài khoản **hội viên** và **huấn luyện viên** (CRUD, khóa/mở, phân quyền theo RBAC).  
- **Loại gói & gói:** cấu hình danh mục, giá, hiển thị/đăng tải lịch sự kiện công khai.  
- **Bài viết:** quản lý chủ đề/nội dung hiển thị cho cổng hội viên.  
- **Thông báo chung:** phát hành thông báo toàn hệ thống hoặc theo nhóm (theo thiết kế).  
- **Thống kê & báo cáo:** dashboard, báo cáo doanh thu, check-in, HLV, v.v. (theo UC-09).

---

## 5. Yêu cầu chức năng (theo nhóm Use Case)

### 5.1 UC-01 — Xác thực & phân quyền

| Mã | Tên | Actor | Mô tả ngắn |
|----|-----|-------|------------|
| UC-01-01 | Đăng nhập | Tất cả | Email/password + JWT; có thể bổ sung **OTP qua email** theo chính sách |
| UC-01-01b | Đăng ký hội viên (web) | Khách / Member | Thu thập thông tin, **xác thực OTP email**, tạo tài khoản/hồ sơ |
| UC-01-02 | Đăng xuất | Tất cả | Invalidate token / session |
| UC-01-03 | RBAC | Admin | ADMIN, STAFF, TRAINER, MEMBER |
| UC-01-04 | Đổi mật khẩu | Tất cả | — |
| UC-01-05 | Quên mật khẩu | Tất cả | Reset qua email OTP |
| UC-01-06 | Quản lý tài khoản | Admin | CRUD, khóa/mở |

### 5.2 UC-02 — Hội viên

UC-02-01 đến UC-02-10: CRUD (admin/staff), tìm kiếm/lọc/phân trang, **lịch sử check-in** và **yêu cầu check-in buổi PT** (gửi → PT duyệt), chỉ số cơ thể, xuất Excel/PDF, thông báo (email/SMS theo khả năng tích hợp). **Tra cứu tại cổng** cho bảo vệ/lễ tân (theo quyền STAFF/ADMIN).

### 5.3 UC-03 — Gói tập & loại gói

UC-03-01 đến UC-03-10: CRUD **loại gói** & **gói**, **đăng tải lịch/sự kiện công khai** trên website (khai giảng, khóa tập, CTA đăng ký online), đăng ký/gia hạn/hủy/nâng cấp, khuyến mãi và áp dụng mã.

### 5.4 UC-05 — Huấn luyện viên

UC-05-01 đến UC-05-11: Hồ sơ HLV; **danh sách học viên theo phân công admin**; **phê duyệt** hội viên vào nhóm học viên của HLV; **gửi thông báo tập/nghỉ**; đặt/xác nhận lịch PT; **duyệt yêu cầu check-in buổi PT**; điểm danh; kế hoạch tập; lịch sử dạy & thu nhập; đánh giá; tính lương/hoa hồng (theo cấu hình).

### 5.5 UC-06 — Lớp học nhóm

UC-06-01 đến UC-06-07: Lịch lớp, đăng ký/hủy, điểm danh, hủy buổi, lịch sử tham gia.

### 5.6 UC-07 — Thanh toán

UC-07-01 đến UC-07-08: Hóa đơn, tiền mặt, **online VNPAY** (ưu tiên luồng web), **LSTT (lịch sử thanh toán)** cho hội viên, PDF, hoàn tiền, báo cáo doanh thu, nhắc thanh toán.

### 5.7 UC-09 — Thống kê & báo cáo

Dashboard tổng quan; báo cáo hội viên, doanh thu, check-in theo giờ; HLV; lớp nhóm; xuất Excel/PDF.

### 5.8 UC-10 — Thông báo

**Quản trị viên:** quản lý **thông báo chung** (toàn hệ thống / theo nhóm tùy thiết kế). **HLV:** thông báo tập/nghỉ tới học viên được phê duyệt. Bổ sung: nhắc gia hạn; nhắc lớp; nhắc PT; inbox trong app.

### 5.9 UC-11 — Bài viết & chủ đề

- Admin CRUD **chủ đề** và **bài viết**; xuất bản/ẩn / lên lịch xuất bản (tuỳ triển khai).  
- **Lưu trữ bài viết (bắt buộc có chỗ lưu trong hệ thống):**  
  - **CSDL (MySQL):** mỗi bài viết lưu tối thiểu: `topicId`, tiêu đề, **slug** (URL thân thiện), tóm tắt, **nội dung** (Markdown hoặc HTML đã sanitize), **ảnh bìa** (URL hoặc key file), trạng thái (`draft` / `published` / `archived`), `authorId`, `publishedAt`, `createdAt` / `updatedAt`, thứ tự hiển thị (tuỳ cần).  
  - **Tệp đính kèm / media (tuỳ nhu cầu):** lưu **đường dẫn hoặc object key** (S3-compatible, thư mục `uploads` trên server, v.v.) và metadata trong bảng phụ `ArticleAttachment` hoặc cột JSON — tránh chỉ lưu trong RAM; giới hạn dung lượng/loại file.  
- Hội viên/khách (tuỳ chính sách) **xem danh sách & chi tiết** theo chủ đề trên website (đọc từ CSDL + URL ảnh/file).

### 5.10 UC-12 — Chatbot tư vấn

- **Công nghệ chốt:** **Google Gemini**, mô hình **`gemini-2.5-flash`** (Gemini 2.5 Flash). Luồng: client → API nội bộ backend → Gemini API → trả lời; **API key chỉ trên server**.  
- Hội viên (đã đăng nhập hoặc theo policy) **đặt câu hỏi**; chatbot trả lời trong phạm vi **system instruction / ngữ cảnh được cấu hình** (FAQ, tóm tắt gói tập, lịch công khai — không thay thế tư vấn y tế).  
- Ghi log phiên (tuỳ NFR bảo mật); giới hạn rate abuse; timeout & xử lý lỗi khi Gemini không phản hồi.

---

## 6. Yêu cầu phi chức năng (NFR)

| ID | Hạng mục | Yêu cầu gợi ý |
|----|----------|----------------|
| NFR-SEC-01 | Bảo mật | HTTPS; JWT hết hạn; không lộ secret; hash mật khẩu (bcrypt/argon2) |
| NFR-SEC-02 | Dữ liệu nhạy cảm | CCCD/SĐT — phân quyền xem; log truy cập admin |
| NFR-PERF-01 | Hiệu năng | API phản hồi danh sách có phân trang; tránh N+1 query |
| NFR-AVA-01 | Sẵn sàng | Backup MySQL định kỳ (chiến lược do vận hành quyết định) |
| NFR-UX-01 | Giao diện | Responsive; Ant Design + Tailwind thống nhất design token |
| NFR-SEC-03 | Chatbot (Gemini) | API key Gemini chỉ trên server; không đẩy CCCD/token JWT vào prompt; chống prompt injection; rate limit; log tối thiểu theo chính sách bảo mật |

---

## 7. Mô hình dữ liệu (khái niệm — để thiết kế DB)

Các thực thể chính cần có quan hệ rõ (chi tiết ở bước ERD):

- `User`, `Role`, `Member`, `Trainer`  
- `PackageCategory` (loại gói), `MembershipPackage`, `MemberSubscription`, `Promotion` / `DiscountCode`  
- `PackageAnnouncement` / `PublicSchedule` (lịch khai giảng, sự kiện gói — công khai website)  
- `Invoice`, `Payment`, `PaymentMethod`  
- `CheckIn`, `PtCheckInRequest` (yêu cầu check-in buổi PT — chờ duyệt HLV)  
- `TrainerAssignment` / `PackageTrainer` (admin gán HLV cho gói/khóa), `TrainerMemberApproval` (HLV phê duyệt HV)  
- `PtBooking`, `PtSession`, `TrainerCommission` (hoặc tương đương)  
- `GroupClass`, `ClassSchedule`, `ClassEnrollment`, `Attendance`  
- **Bài viết (lưu trong DB + file):** `ArticleTopic` / `ArticleCategory`; `Article` (các trường nội dung & metadata như mục UC-11); tùy chọn `ArticleAttachment` (file đính kèm: tên, MIME, kích thước, `storageUrl` hoặc `storageKey`).  
- `Notification` (thông báo chung + cá nhân)  
- `BodyMetric`, `ChatSession` / `ChatMessage` (lưu hội thoại tùy policy; có thể chỉ lưu phía client/session ngắn hạn)  
- `Equipment` (nếu báo cáo thiết bị được triển khai)

---

## 8. Tích hợp bên ngoài

| Dịch vụ | Mục đích | Ghi chú |
|---------|----------|---------|
| VNPAY | Thanh toán online | Sandbox cho dev/test |
| SMTP / Email API | OTP đăng ký/đăng nhập (nếu bật), reset mật khẩu, thông báo | Cấu hình biến môi trường |
| **Google Gemini API** | Chatbot tư vấn | Model **`gemini-2.5-flash`**; API key (AI Studio hoặc Vertex AI tùy hạ tầng); chỉ gọi từ backend |

---

## 9. Ưu tiên triển khai (đề xuất MVP)

**Giai đoạn 1 (MVP):** UC-01 (JWT, RBAC, **OTP email** theo scope), cổng web xem **lịch/sự kiện gói** + UC-03 (loại gói, gói, đăng ký), UC-07 (**VNPAY** + **LSTT**), UC-02 (check-in cơ bản + **yêu cầu check-in PT → duyệt**), UC-11 (bài viết), dashboard đơn giản (UC-09-01).

**Giai đoạn 2:** UC-05 đầy đủ (**phân công admin**, phê duyệt HV, thông báo tập/nghỉ), UC-10 thông báo chung, UC-12 chatbot (**Gemini 2.5 Flash**), lớp nhóm (UC-06) nếu cần.

**Giai đoạn 3:** Báo cáo nâng cao, xuất file, tối ưu hoa hồng HLV, mở rộng cổng thanh toán nếu cần.

---

## 10. Thuật ngữ

| Thuật ngữ | Giải thích |
|-----------|------------|
| PT | Personal Training — huấn luyện cá nhân |
| RBAC | Role-Based Access Control |
| Churn | Tỷ lệ hội viên rời bỏ / không gia hạn |
| Sandbox | Môi trường thử nghiệm thanh toán, không dùng tiền thật |
| LSTT | Lịch sử thanh toán (của hội viên trên hệ thống) |
| OTP | Mã một lần gửi qua email để xác thực đăng ký/đăng nhập hoặc bước bảo mật |

---

## 11. Theo dõi thay đổi tài liệu

| Phiên bản | Ngày | Mô tả |
|-----------|------|--------|
| 1.0 | 29/03/2026 | Phiên bản đầu — chuẩn hóa từ `DOCUMENT.md` |
| 1.1 | 03/04/2026 | Bổ sung RBAC chi tiết & hợp đồng phân quyền UI |
| 1.2 | 04/04/2026 | Cập nhật nghiệp vụ: website công khai (lịch gói, ĐK+VNPAY), bài viết/chủ đề, chatbot, OTP email & LSTT, check-in PT có duyệt HLV, phân công & phê duyệt HV, quản trị viên quản lý loại gói/bài viết/thông báo chung |
| 1.3 | 04/04/2026 | Chốt chatbot **Google Gemini** model **`gemini-2.5-flash`**; bổ sung yêu cầu **lưu trữ bài viết** (CSDL + ảnh bìa/đính kèm), biến môi trường & NFR Gemini |

---

*Tài liệu này là cơ sở để phân rã backlog, thiết kế API, ERD và kế hoạch sprint. Khi nghiệp vụ thay đổi, cập nhật phiên bản và mục “Theo dõi thay đổi”.*


---

## 12. Thiết kế RBAC & Authorization (cho cả Backend & UI)

### 12.1 Vai trò (Roles)
- `ADMIN`: **quản trị viên** — quản lý người dùng (HV/HLV), loại gói & gói, **đăng tải lịch/sự kiện công khai**, **bài viết**, **thông báo chung**, thống kê/báo cáo; phân công HLV cho gói/khóa.
- `STAFF`: lễ tân/vận hành (hỗ trợ tại quầy, thanh toán tiền mặt, **đối chiếu gói tại cổng**, check-in theo nghiệp vụ...).
- `TRAINER`: HLV — học viên theo **phân công admin**; **phê duyệt** HV vào nhóm mình; **duyệt yêu cầu check-in buổi PT**; gửi thông báo tập/nghỉ; quản lý lịch PT/buổi PT trong phạm vi được giao.
- `MEMBER`: hội viên — xem **lịch/sự kiện gói** công khai, **đăng ký + VNPAY**, **LSTT**, **bài viết**, **chatbot**; gửi **yêu cầu check-in PT**; xem thông báo của mình.

### 12.2 Nguyên tắc phân quyền
- **Không tin UI**: UI chỉ giúp ẩn/khóa thao tác, còn Backend luôn kiểm tra quyền ở từng API (nguồn sự thật).
- **RBAC theo permission codes**: JWT/endpoint `/me` trả về danh sách quyền (`permissions`) để UI quyết định hiển thị.
- **Không rò rỉ dữ liệu**: truy vấn danh sách/hồ sơ phải lọc theo quyền (ví dụ MEMBER chỉ xem dữ liệu của chính họ).
- **Quy tắc nhất quán giữa menu & API**: nếu UI ẩn nút, API vẫn không cho phép qua direct request.

### 12.3 Mô hình Permission (đề xuất mã quyền)

Permission mã hoá theo dạng: `<resource>:<action>[:<scope>]`

Ví dụ:
- `members:view:any`, `members:create`, `members:lock`
- `packages:manage`
- `pt:booking:create:own`, `pt:booking:confirm:any`
- `classes:schedule:manage`, `classes:enroll:own`
- `payments:process:cash`, `payments:refund:any`
- `reports:view:any`, `reports:export:any`
- `notifications:send:any`, `notifications:read:own`
- `content:package-announcements:manage:any` (đăng lịch/sự kiện gói công khai)
- `articles:manage:any`, `articles:read:public` (xem công khai — có thể không cần đăng nhập)
- `chatbot:use:own`
- `checkin:request:own`, `checkin:pt:approve:assigned` (HLV duyệt yêu cầu PT được gán)
- `trainers:assignments:manage:any` (admin gán HLV cho gói/khóa)
- `trainers:members:approve:own` (HLV phê duyệt học viên của mình)

> Lưu ý: “`own`” nghĩa là scope chỉ dữ liệu thuộc người dùng hiện tại; “`any`” nghĩa là dữ liệu trên toàn hệ thống (cần quyền mạnh hơn).

### 12.4 Danh sách permission cốt lõi (mapping từ UC)

#### 12.4.1 UC-01 — Xác thực & Quản lý tài khoản
- `auth:change-password:own`
- `auth:otp:request` / `auth:otp:verify` (đăng ký/đăng nhập có OTP email — tùy implement đặt tên)
- `auth:reset-password:request`
- `auth:reset-password:confirm`
- `admin:users:manage` (CRUD người dùng **hội viên + HLV** / khóa/mở)

#### 12.4.2 UC-02 — Hội viên
- `members:view:any`
- `members:create`
- `members:update`
- `members:lock`
- `members:export`
- `members:view:own`
- `members:verify:gate` (STAFF — tra cứu hợp lệ gói tại cổng; có thể gộp `members:view:any`)
- `checkin:request:own` (member gửi yêu cầu check-in buổi PT)
- `members:body-metrics:view:own`

#### 12.4.3 UC-03 — Gói tập & đăng ký/gia hạn
- `packages:manage` (CRUD **loại gói**, gói, giá, thời hạn, quyền lợi, khuyến mãi/mã giảm giá)
- `content:package-announcements:manage:any` (tin tức/lịch khai giảng công khai website)
- `packages:apply-promo:any`
- `subscriptions:view:own`
- `subscriptions:create:own` (đăng ký)
- `subscriptions:update:own` (gia hạn/nâng cấp theo chính sách)
- `subscriptions:cancel:any` (hủy/thu hồi theo chính sách, thường dành cho ADMIN/STAFF)

#### 12.4.4 UC-05 — Huấn luyện viên (Trainer)
- `trainers:profile:view:any`
- `trainers:profile:manage`
- `trainers:assignments:manage:any` (admin gán HLV cho gói/khóa — chỉ ADMIN)
- `trainers:members:approve:own` (HLV phê duyệt học viên được đề xuất/phân bổ)
- Gửi thông báo tập/nghỉ tới HV (HLV): dùng permission thông báo có **scope theo nhóm được gán** (ví dụ mở rộng `notifications:send:any` hoặc mã riêng `notifications:send:trainer-group`)
- `pt:schedule:manage:any` (lịch PT của hệ thống/hoặc lịch thuộc trainer tùy thiết kế)
- `pt:booking:create:own` (member đặt)
- `pt:booking:confirm:any` (trainer xác nhận)
- `pt:booking:cancel:any`
- `checkin:pt:approve:assigned` (duyệt yêu cầu check-in buổi PT)
- `pt:attendance:mark:any` (điểm danh buổi PT)
- `pt:commission:view:any` (xem tính hoa hồng/lương)

#### 12.4.5 UC-06 — Lớp học nhóm
- `classes:schedule:manage:any` (tạo lịch lớp, phòng, giới hạn chỗ)
- `classes:enroll:create:own` (member đăng ký)
- `classes:enroll:cancel:own`
- `classes:attendance:mark:any` (điểm danh)
- `classes:schedule:cancel:any` (hủy lịch/buổi theo rule)
- `classes:enrollments:view:own`

#### 12.4.6 UC-07 — Thanh toán
- `payments:view:any`
- `payments:view:own`
- `payments:process:cash` (tiền mặt)
- `payments:create:vnpay` (tạo giao dịch online sandbox)
- `payments:refund:any`

#### 12.4.7 UC-09 — Báo cáo & Dashboard
- `reports:view:any`
- `reports:export:any`
- `reports:view:own` (tuỳ MVP, chủ yếu là dữ liệu của chính member)

#### 12.4.8 UC-10 — Thông báo
- `notifications:send:any` (admin/staff — **thông báo chung**)
- `notifications:read:own`

#### 12.4.9 UC-11 — Bài viết
- `articles:manage:any` (CRUD + upload ảnh bìa/đính kèm theo policy lưu trữ)
- `articles:read:public` (khách/member xem theo chủ đề)

#### 12.4.10 UC-12 — Chatbot
- `chatbot:use:own` (member; có thể cho phép khách với rate limit)
- Triển khai kỹ thuật: **Gemini API**, model **`gemini-2.5-flash`**

### 12.5 Ma trận phân quyền (Role -> quyền được phép)

> “✓” nghĩa là UI/Backend đều cho phép thao tác tương ứng.

| Nhóm nghiệp vụ | ADMIN | STAFF | TRAINER | MEMBER |
|---|---|---|---|---|
| Quản lý người dùng (`admin:users:manage`) | ✓ |  |  |  |
| Quản lý hội viên (`members:*:any`) | ✓ | ✓ |  |  |
| Hội viên xem/điều chỉnh dữ liệu của mình |  |  |  | ✓ (`members:view:own`, `members:body-metrics:view:own`) |
| Quản lý gói & loại gói (`packages:manage`) | ✓ |  |  |  |
| Đăng lịch/sự kiện gói công khai (`content:package-announcements:manage:any`) | ✓ |  |  |  |
| Quản lý bài viết (`articles:manage:any`) | ✓ |  |  |  |
| Xem bài viết công khai (`articles:read:public`) | ✓ | ✓ | ✓ | ✓ |
| Chatbot (`chatbot:use:own`) |  |  |  | ✓ |
| Phân công HLV cho gói/khóa (`trainers:assignments:manage:any`) | ✓ |  |  |  |
| Phê duyệt HV của HLV (`trainers:members:approve:own`) |  |  | ✓ |  |
| Duyệt check-in buổi PT (`checkin:pt:approve:assigned`) | ✓ |  | ✓ |  |
| Gửi yêu cầu check-in PT (`checkin:request:own`) |  |  |  | ✓ |
| Tra cứu hội viên tại cổng (`members:verify:gate` / `members:view:any`) | ✓ | ✓ |  |  |
| Áp dụng khuyến mãi & tạo subscription cho member | ✓ | ✓ |  | ✓ (`subscriptions:create/update:own`) |
| Quản lý hồ sơ trainer (`trainers:profile:manage`) | ✓ |  |  |  |
| Lịch PT (`pt:schedule:manage:any`) | ✓ |  | ✓ |  |
| Đặt PT (`pt:booking:create:own`) |  |  |  | ✓ |
| Xác nhận PT (`pt:booking:confirm:any`) | ✓ |  | ✓ |  |
| Điểm danh PT (`pt:attendance:mark:any`) | ✓ |  | ✓ |  |
| Quản lý lịch lớp nhóm (`classes:schedule:manage:any`) | ✓ | ✓ |  |  |
| Đăng ký/hủy lớp (`classes:enroll:*:own`) |  |  |  | ✓ |
| Điểm danh lớp (`classes:attendance:mark:any`) | ✓ | ✓ |  |  |
| Thanh toán tiền mặt (`payments:process:cash`) | ✓ | ✓ |  |  |
| Tạo giao dịch VNPAY sandbox (`payments:create:vnpay`) | ✓ | ✓ |  |  |
| Hoàn tiền (`payments:refund:any`) | ✓ |  |  |  |
| Xem báo cáo/export (`reports:*:any`) | ✓ | ✓ |  |  |
| Xem dữ liệu cá nhân (`reports:view:own`, `payments:view:own`) |  |  |  | ✓ |
| Gửi thông báo chung (`notifications:send:any`) | ✓ | ✓ |  |  |
| Gửi thông báo tập/nghỉ tới HV (scope HLV) |  |  | ✓ |  |
| Xem inbox/thông báo của mình (`notifications:read:own`) | ✓ | ✓ | ✓ | ✓ |

## 13. Hợp đồng Authorization cho UI (để giao diện phân quyền đầy đủ)

### 13.1 Chuẩn dữ liệu quyền mà UI phải dùng
UI lấy quyền theo 1 trong 2 cách (khuyến nghị 1):
1. `GET /auth/me` trả về:
   - `user`: thông tin cơ bản
   - `roles`: `[ADMIN|STAFF|TRAINER|MEMBER]` (hoặc 1 role)
   - `permissions`: danh sách permission codes
2. Decode JWT (nếu backend nhúng sẵn permissions trong claims).

Tất cả hiển thị/ẩn nút dựa trên `permissions` ở trên.

### 13.2 Quy tắc hiển thị/khóa thành phần UI theo permission
- **Route/Page Guard**: nếu thiếu quyền, điều hướng về trang `403` hoặc `401` (tùy tình huống) và không render phần nội dung nhạy cảm.
- **Menu/Nav**: mục menu chỉ hiển thị nếu có ít nhất 1 permission liên quan (khuyến nghị). Nếu không có, có thể ẩn hoàn toàn hoặc render “disabled” theo UI policy.
- **Button/Action**: nút hành động (Create/Update/Delete/Refund/Confirm/Mark Attendance/Export...) phải ẩn hoặc disable khi thiếu permission.
- **Form**: nếu permission chỉ cho phép xem nhưng không sửa, form phải readonly và không cho submit.
- **Bảng/list**: các cột nhạy cảm (ví dụ CCCD/SĐT) phải ẩn với role thiếu quyền `members:*` tương ứng.
- **Tải dữ liệu**: khi UI không có permission, không gọi API các endpoint nhạy cảm (tránh tốn tài nguyên). Dù vậy, backend vẫn phải chặn.

### 13.3 Chuẩn hành vi lỗi UI
- Backend trả `401` -> UI hiển thị “phiên đăng nhập hết hạn” và điều hướng login.
- Backend trả `403` -> UI hiển thị “không đủ quyền”.
- Backend trả `404` (tuỳ policy) -> UI hiển thị “không tìm thấy” để tránh suy đoán tồn tại.

### 13.4 Danh sách màn hình cần có guard phân quyền (gợi ý theo frontend MVP)

Với mỗi trang, phải có ít nhất 1 guard ở cấp route hoặc cấp page:
- `DashboardPage`: `reports:view:any` (hoặc subset MVP `reports:view:any` cho ADMIN/STAFF). Member có thể xem dashboard cá nhân nếu có `reports:view:own`.
- Trang **lịch/sự kiện gói công khai** (landing): hiển thị theo `articles:read:public` / public API; CTA đăng ký cần `subscriptions:create:own` hoặc luồng guest checkout tùy thiết kế.
- `ArticlesPage` / `AdminArticlesPage`: `articles:read:public` vs `articles:manage:any`.
- **Chatbot** (widget/trang): `chatbot:use:own`; gọi backend proxy tới **Gemini `gemini-2.5-flash`**.
- `ClassSchedulesPage`: theo role quản lý lịch lớp (ADMIN/STAFF) và theo role đăng ký/hủy (MEMBER).
- `PtBookingsPage`: theo role đặt PT (MEMBER) và theo role xác nhận/điểm danh/ **duyệt check-in PT** (TRAINER).
- `LoginPage` / đăng ký: không cần guard; UI xử lý **OTP email**, reset mật khẩu.
- Trang **LSTT** (hội viên): `payments:view:own`.
- `AdminLayout`/`AppLayout`: chỉ render menu/section theo `permissions`.

## 14. Hợp đồng Authorization cho Backend (để đảm bảo UI không bypass)

### 14.1 Kiểm tra permission tại controller/middleware
- Mỗi endpoint phải yêu cầu rõ permission code(s) tương ứng.
- Nếu thiếu permission: trả `403`.
- Nếu người dùng chưa đăng nhập: trả `401`.

### 14.2 Lọc dữ liệu theo scope
- `*:own`: lọc theo `currentUserId`.
- `*:any`: chỉ ADMIN/STAFF/TRAINER được chỉ định mới truy cập.
- Thiết lập rõ quy ước khi nhiều role cùng có quyền.

### 14.3 Audit log (tuỳ MVP nhưng khuyến nghị)
- Log các hành động nhạy cảm: `members:lock`, `payments:refund`, `classes:schedule:cancel`, `pt:attendance:mark`, `checkin:pt:approve:assigned`, `trainers:members:approve:own`, xuất bản `articles:manage`.
- Mỗi log ghi: `actorId`, `actorRole`, `action`, `targetId`, `timestamp`.

