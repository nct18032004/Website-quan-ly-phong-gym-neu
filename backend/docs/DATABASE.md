# Phân tích & thiết kế cơ sở dữ liệu MySQL

Tài liệu mô tả **ERD khái niệm**, **bảng**, **khóa**, **quan hệ** và **mapping use case** theo `SPECIFICATION.md`. Schema vật lý được quản lý bằng **Prisma** (`backend/prisma/schema.prisma`).

---

## 1. Nguyên tắc thiết kế

- **Chuẩn hóa:** Tách `User` (đăng nhập/JWT) khỏi `Member` / `Trainer` (hồ sơ nghiệp vụ) — một `User` chỉ có một vai trò (`UserRole`).
- **Tiền tệ:** Dùng `Decimal` cho giá, thanh toán, hoa hồng (tránh `Float`).
- **Thời gian:** `DateTime` (UTC trong DB); ngày thuần (`startDate`/`endDate` subscription) dùng `@db.Date` khi cần so sánh theo ngày.
- **Thanh toán online:** `Payment.transactionRef` + `gatewayPayload` (JSON) phục vụ VNPAY callback / đối soát.
- **Bảo mật:** Mật khẩu bcrypt; refresh token lưu **hash SHA-256**; OTP reset lưu bcrypt của mã OTP.

---

## 2. Sơ đồ quan hệ (khái niệm)

```mermaid
erDiagram
  User ||--o| Member : "1-1 (MEMBER)"
  User ||--o| Trainer : "1-1 (TRAINER)"
  User ||--o{ Notification : has
  User ||--o{ RefreshToken : has
  User ||--o{ PasswordResetToken : has

  Member ||--o{ MemberSubscription : has
  MembershipPackage ||--o{ MemberSubscription : defines
  DiscountCode ||--o{ MemberSubscription : optional

  Member ||--o{ Invoice : billed
  MemberSubscription ||--o{ Invoice : optional
  Invoice ||--o{ Payment : has

  Member ||--o{ CheckIn : has
  Member ||--o{ PtBooking : books
  Trainer ||--o{ PtBooking : teaches
  PtBooking ||--o| PtSession : completes

  Member ||--o{ ClassEnrollment : enrolls
  ClassSchedule ||--o{ ClassEnrollment : has
  GroupClass ||--o{ ClassSchedule : scheduled_as

  Trainer ||--o{ ClassSchedule : may_lead
  Trainer ||--o{ TrainerPayroll : periodic
```

---

## 3. Danh sách bảng & mục đích

| Bảng (Prisma `@@map`) | Mô tả ngắn |
|----------------------|------------|
| `users` | Tài khoản đăng nhập: email, hash mật khẩu, `UserRole`, trạng thái. |
| `refresh_tokens` | Phiên refresh JWT (hash token, hết hạn). |
| `password_reset_tokens` | OTP/reset mật khẩu (hash OTP, hết hạn, đã dùng). |
| `members` | Hồ sơ hội viên: mã thẻ, CCCD, địa chỉ, ảnh thẻ… FK `user_id`. |
| `trainers` | Hồ sơ HLV: giá/buổi, hoa hồng %, chuyên môn… FK `user_id`. |
| `membership_packages` | Gói tập: loại, thời hạn ngày, giá, PT kèm, lớp nhóm. |
| `discount_codes` | Mã giảm giá (% hoặc số tiền), hạn, số lần dùng. |
| `member_subscriptions` | Đăng ký gói: ngày bắt đầu/kết thúc, trạng thái, buổi PT còn lại. |
| `invoices` | Hóa đơn: số INV, tổng tiền, trạng thái, FK subscription (tuỳ chọn). |
| `payments` | Giao dịch: tiền mặt / VNPAY / CK, `transaction_ref`, payload gateway. |
| `check_ins` | Lượt vào/ra: thời điểm, nguồn (thẻ/QR/thủ công). |
| `pt_bookings` | Đặt lịch PT: khung giờ, trạng thái duyệt. |
| `pt_sessions` | Buổi PT hoàn thành: đánh giá HLV, feedback (1-1 với booking). |
| `workout_plans` | Kế hoạch tập (JSON `content`) theo HLV–hội viên. |
| `trainer_payroll` | Tổng hợp hoa hồng/lương theo tháng (unique trainer+year+month). |
| `group_classes` | Loại lớp (Yoga, Zumba…). |
| `class_schedules` | Buổi cụ thể: phòng, giờ, sức chứa, HLV, trạng thái. |
| `class_enrollments` | Đăng ký chỗ; trạng thái điểm danh / hủy. |
| `body_metrics` | Cân nặng, chiều cao, BMI theo thời điểm. |
| `equipment` | Thiết bị phục vụ báo cáo bảo trì (MVP). |
| `notifications` | In-app: tiêu đề, nội dung, loại, đã đọc. |

---

## 4. Enum nghiệp vụ (ràng buộc miền)

- **`UserRole`:** `ADMIN`, `STAFF`, `TRAINER`, `MEMBER` — RBAC API.
- **`SubscriptionStatus`:** vòng đời gói (`PENDING_PAYMENT` → `ACTIVE` → `EXPIRED` / `CANCELLED`…).
- **`InvoiceStatus` / `PaymentStatus`:** phục vụ hóa đơn, hoàn tiền (mở rộng workflow).
- **`PtBookingStatus` / `ClassScheduleStatus` / `EnrollmentStatus`:** quy trình PT & lớp nhóm.

Chi tiết xem `schema.prisma`.

---

## 5. Mapping tới Use Case (tham chiếu SPEC)

| Nhóm UC | Bảng chính |
|---------|------------|
| UC-01 Auth | `users`, `refresh_tokens`, `password_reset_tokens` |
| UC-02 Hội viên | `users`, `members`, `check_ins`, `body_metrics` |
| UC-03 Gói tập | `membership_packages`, `discount_codes`, `member_subscriptions` |
| UC-07 Thanh toán | `invoices`, `payments` |
| UC-05 PT | `trainers`, `pt_bookings`, `pt_sessions`, `workout_plans`, `trainer_payroll` |
| UC-06 Lớp nhóm | `group_classes`, `class_schedules`, `class_enrollments` |
| UC-09 Báo cáo | tổng hợp từ `payments`, `check_ins`, `member_subscriptions`, `pt_sessions`… |
| UC-10 Thông báo | `notifications` (+ job gửi email tách khỏi DB) |

---

## 6. Chỉ mục & hiệu năng gợi ý

- `members.member_code` (unique) — tra cứu thẻ/QR.
- `check_ins (member_id, checked_in_at)` — báo cáo giờ cao điểm.
- `payments (transaction_ref)` — đối soát VNPAY.
- `notifications (user_id, is_read)` — inbox.

Sau khi có khối lượng dữ liệu lớn, cân nhắc thêm index theo query báo cáo (theo `paid_at`, `status`).

---

## 7. Triển khai

1. Tạo database MySQL (utf8mb4).
2. Copy `backend/.env.example` → `.env`, chỉnh `DATABASE_URL`.
3. `cd backend && npm install && npx prisma migrate dev --name init`
4. `npx prisma db seed` (tài khoản admin mẫu — xem `prisma/seed.ts`).

Schema là **nguồn sự thật**; cập nhật ERD khi thêm migration mới.
