# Hệ thống quản lý phòng tập Gym — Giới thiệu & hướng dẫn cài đặt

| Thông tin | Chi tiết |
|-----------|----------|
| **Tác giả** | Nguyễn Chí Thanh |
| **Phiên bản tài liệu** | 1.0 |
| **Ngày cập nhật** | 10/04/2026 |

---

## 1. Giới thiệu dự án

Đây là **ứng dụng web** phục vụ quản lý hoạt động một phòng tập gym: từ cổng thông tin công khai, đăng ký gói tập, thanh toán trực tuyến, đến vận hành nội bộ (lễ tân, huấn luyện viên, quản trị). Hệ thống tách **frontend** (giao diện người dùng) và **backend** (API, nghiệp vụ, cơ sở dữ liệu), giao tiếp qua REST API và xác thực bằng JWT.

**Đối tượng sử dụng chính:**

- **Quản trị viên (ADMIN):** người dùng, gói dịch vụ, bài viết, thông báo, báo cáo, phân công huấn luyện viên, v.v.
- **Nhân viên / lễ tân (STAFF):** hỗ trợ hội viên, tạo gói cho hội viên, đối chiếu tại quầy, các thao tác vận hành theo phân quyền.
- **Huấn luyện viên (TRAINER):** học viên được gán, lịch PT, lớp nhóm, phê duyệt thành viên, yêu cầu check-in PT, v.v.
- **Hội viên (MEMBER):** xem gói, đăng ký, thanh toán, lịch tập, check-in, bài viết, trợ lý chat (khi cấu hình API), v.v.

Tài liệu đặc tả chi tiết nghiệp vụ và phạm vi có thể tham khảo thêm file **`SPECIFICATION.md`** trong cùng kho mã nguồn.

---

## 2. Công nghệ sử dụng

| Thành phần | Công nghệ |
|------------|-----------|
| Frontend | React 18, React Router, Vite, TypeScript, Ant Design, Tailwind CSS |
| Backend | Node.js (≥ 18), Express.js, TypeScript |
| Cơ sở dữ liệu | MySQL |
| ORM | Prisma |
| Xác thực | JWT (access / refresh) |
| Thanh toán | VNPAY (sandbox / production tùy cấu hình) |
| Email / OTP | Nodemailer (SMTP); môi trường dev có thể xem OTP trên console backend |
| Trợ lý ảo (tùy chọn) | Google Gemini API (khóa chỉ đặt trên server) |

---

## 3. Cấu trúc thư mục (tóm tắt)

```
Web-site-quan-ly-phong-gym-neu/
├── backend/          # API Node.js + Prisma + MySQL
│   ├── prisma/       # schema, migrations, seed
│   └── src/          # mã nguồn server (controllers, services, routes, ...)
├── frontend/         # Ứng dụng React (Vite)
│   └── src/          # trang, component, gọi API
├── SPECIFICATION.md  # Đặc tả hệ thống
└── Readme.md  # Tài liệu này
```

---

## 4. Yêu cầu môi trường

- **Node.js** phiên bản **18 trở lên** (khuyến nghị LTS).
- **MySQL** (phiên bản tương thích với driver Prisma trong dự án).
- Trình soạn thảo / IDE và **npm** (hoặc **pnpm** / **yarn** nếu bạn chủ động đổi — tài liệu mặc định dùng **npm**).

Trên Windows, nên cài Node từ trang chủ Node.js và đảm bảo `mysql` đang chạy (local hoặc máy chủ nội bộ).

---

## 5. Hướng dẫn cài đặt từng bước

### 5.1. Lấy mã nguồn

Clone hoặc giải nén dự án vào thư mục làm việc, ví dụ:

`d:\workspace\Web\Web-site-quan-ly-phong-gym-neu`

Link github: `https://github.com/nct18032004/Website-quan-ly-phong-gym-neu`


Lệnh clone:
`git clone https://github.com/nct18032004/Website-quan-ly-phong-gym-neu.git`



### 5.2. Tạo cơ sở dữ liệu MySQL

1. Tạo một database trống (ví dụ tên `gym_management`).
2. Ghi nhớ **user**, **mật khẩu**, **host**, **cổng** để điền vào `DATABASE_URL`.

### 5.3. Cấu hình backend

1. Vào thư mục `backend`.
2. Sao chép file mẫu môi trường:
   - Copy `backend/.env.example` thành `backend/.env`.
3. Chỉnh **`DATABASE_URL`** trỏ đúng tới MySQL vừa tạo, ví dụ:

   ```env
   DATABASE_URL="mysql://USER:PASSWORD@localhost:3306/gym_management"
   ```

4. Đặt **`JWT_ACCESS_SECRET`** và **`JWT_REFRESH_SECRET`** là chuỗi bí mật đủ dài (tối thiểu khuyến nghị 32 ký tự), **không dùng giá trị mẫu trên môi trường thật**.

5. (Tùy chọn) Cấu hình **SMTP** để gửi email OTP; nếu chưa có SMTP, khi đăng ký/OTP có thể xem log ở **console backend** (theo logic dự án). Có biến `OTP_RETURN_IN_RESPONSE` chỉ dùng khi debug — **không bật trên production**.

6. (Tùy chọn) **`GEMINI_API_KEY`**: bật tính năng trợ lý chat; để trống nếu không dùng.

7. (Tùy chọn) **VNPAY**: điền `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET`, URL cổng và `VNPAY_BACKEND_RETURN_URL` / `FRONTEND_URL` theo hướng dẫn trong `backend/.env.example`. Thanh toán sandbox cần tài khoản thử nghiệm từ phía VNPAY.

### 5.4. Cài đặt gói và khởi tạo database (backend)

Trong thư mục `backend`, chạy lần lượt:

```bash
npm install
npx prisma generate
npx prisma migrate dev
```

- Lệnh `migrate dev` áp dụng các migration có sẵn và đồng bộ schema.
- Nếu chỉ muốn đẩy schema nhanh trong môi trường dev (không khuyến nghị thay thế hoàn toàn migrate trên team), có thể tham khảo script `prisma db push` trong `package.json` — cần hiểu rủi ro trước khi dùng.

### 5.5. Nạp dữ liệu mẫu (seed)

Vẫn trong `backend`:

```bash
npm run seed
```

Lệnh này tạo người dùng demo, gói, lịch, bài viết mẫu, v.v. (xem mục 7 bên dưới về tài khoản đăng nhập).

### 5.6. Cấu hình frontend

1. Vào thư mục `frontend`.
2. Sao chép `frontend/.env.example` thành `frontend/.env` (hoặc `.env.local` tùy thói quen — Vite ưu tiên file env theo tài liệu Vite).
3. Ở chế độ **phát triển**, giữ mặc định:

   ```env
   VITE_API_BASE=/api/v1
   ```

   Vite đã cấu hình **proxy** `/api` → `http://localhost:4000`, nên frontend gọi API qua đường dẫn tương đối, tránh lỗi CORS khi dev.

4. Khi **triển khai production**, đặt `VITE_API_BASE` thành URL đầy đủ tới API, ví dụ:

   ```env
   VITE_API_BASE=https://api.ten-mien-cua-ban.com/api/v1
   ```

### 5.7. Cài dependency frontend

```bash
cd frontend
npm install
```

---

## 6. Chạy ứng dụng ở chế độ phát triển

Cần **hai terminal** (hoặc hai tiến trình):

**Terminal 1 — Backend** (thư mục `backend`):

```bash
npm run dev
```

Mặc định API lắng nghe cổng **4000** (theo `PORT` trong `.env`).

**Terminal 2 — Frontend** (thư mục `frontend`):

```bash
npm run dev
```

Mặc định Vite phục vụ ở **http://localhost:5173**. Mở trình duyệt tại địa chỉ này để sử dụng giao diện.

---

## 7. Tài khoản demo sau khi seed

Các mật khẩu sau lấy từ `backend/prisma/seed.ts` (chỉ dùng cho môi trường thử — **đổi hoặc xóa user demo trước khi đưa lên production**).

| Vai trò | Email (ví dụ) | Mật khẩu |
|---------|----------------|----------|
| Admin | `admin@gym.local` | `Admin@123456` |
| Staff | `staff1@gym.local`, `staff2@gym.local` | `Staff@123456` |
| Trainer | `trainer1@gym.local`, … | `Trainer@123456` |
| Member | `member1@gym.local`, … | `Member@123456` |

---

## 8. Build cho môi trường production (tham khảo)

**Backend:**

```bash
cd backend
npm run build
npm start
```

**Frontend:**

```bash
cd frontend
npm run build
```

Thư mục build của Vite nằm trong `frontend/dist`. Cần phục vụ file tĩnh bằng nginx, IIS, hoặc dịch vụ tương đương, và cấu hình reverse proxy tới API nếu cần.

---

## 9. Công cụ hỗ trợ phát triển

- **Prisma Studio** (xem/sửa dữ liệu nhanh): trong `backend` chạy `npm run prisma:studio` (hoặc `npx prisma studio`).

---

## 10. Xử lý sự cố thường gặp

- **Không kết nối được database:** kiểm tra MySQL đã chạy, `DATABASE_URL` đúng user/mật khẩu/tên DB, firewall.
- **Frontend gọi API lỗi 404 / network:** khi dev, đảm bảo backend chạy cổng 4000 và `VITE_API_BASE=/api/v1`; kiểm tra proxy trong `frontend/vite.config.ts`.
- **JWT lỗi sau khi đổi secret:** xóa token cũ (đăng xuất / xóa localStorage theo cơ chế app) và đăng nhập lại.
- **Thanh toán VNPAY không quay về đúng:** `VNPAY_BACKEND_RETURN_URL` phải là URL **backend** mà VNPAY gọi được (không nhầm với URL chỉ có frontend).

---

## 11. Liên hệ & đóng góp

Mọi góp ý cải tiến tài liệu hoặc mã nguồn có thể phối hợp qua chủ sở hữu kho mã hoặc nhóm phát triển dự án.

*Tài liệu được biên soạn bởi **Nguyễn Chí Thanh** nhằm giúp người mới nhanh chóng nắm tổng quan dự án và triển khai môi trường cục bộ.*
