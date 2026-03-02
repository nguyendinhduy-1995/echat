# eChat — Enterprise Chat PWA

Nền tảng truyền thông nội bộ doanh nghiệp với trợ lý AI, quản lý văn bản pháp luật và ký số.

## 🚀 Bắt đầu nhanh

```bash
npm install
cp .env.example .env    # Cấu hình biến môi trường
npm run db:generate
npm run db:push
npm run dev
```

Mở **http://localhost:3000** để truy cập ứng dụng.

## ✨ Tính năng

### 💬 Chat
- Nhắn tin 1-1 (DM) và nhóm
- Tìm kiếm tin nhắn trong cuộc trò chuyện
- Trả lời, ghim, đánh dấu ⭐, xóa tin nhắn
- Emoji picker (30 emoji phổ biến)
- Đính kèm file (ảnh, PDF, Word, Excel)
- Trạng thái gửi ✓✓ (read receipts)
- Quản lý nhóm: thêm/xóa thành viên, rời nhóm
- Tắt/bật thông báo cuộc trò chuyện

### 🛡️ Quản trị (Admin)
- **Bảng điều khiển** — Tổng quan hệ thống, thao tác nhanh
- **Nhân viên** — CRUD, khóa/mở khóa, reset mật khẩu, CSV import
- **Phòng ban** — Tạo, xóa
- **Nhật ký** — Audit log, lọc theo thời gian
- **Mẫu văn bản** — Tạo template
- **Văn bản PL** — Workflow trạng thái (soạn thảo → phê duyệt → ban hành)
- **Huấn luyện AI** — Cấu hình RAG
- **Kho tài liệu** — Tải lên, quản lý
- **Cài đặt hệ thống** — Export, cấu hình

### 👤 Cá nhân
- Sửa hồ sơ (tên, SĐT)
- Đổi mật khẩu
- Chế độ tối
- Thông báo toggle
- Về eChat (thông tin phiên bản)

### 🎨 UI/UX
- Mobile-first responsive design
- 12+ hiệu ứng GPU-accelerated (60fps)
- Glassmorphism design system
- 100% tiếng Việt
- PWA hỗ trợ cài đặt

## 🛠 Tech Stack

| Layer | Công nghệ |
|-------|-----------|
| Framework | Next.js 15 (App Router) |
| Frontend | React 19, Tailwind CSS |
| Database | PostgreSQL + Prisma ORM |
| Auth | JWT (access + refresh tokens), bcrypt |
| Styling | Tailwind CSS + Glassmorphism |
| PWA | Service Worker, Web Manifest |

## 📁 Cấu trúc

```
src/
├── app/
│   ├── (app)/           # Trang người dùng (inbox, chat, settings...)
│   ├── (admin)/admin/   # Trang quản trị
│   ├── api/             # 28+ API routes
│   └── login/           # Đăng nhập
├── contexts/            # AuthContext (JWT + RBAC)
├── lib/                 # Prisma, audit, helpers
└── middleware.ts        # Auth + role-based routing
```

## 📊 API Routes (28+)

- `POST /api/auth/login` — Đăng nhập
- `POST /api/auth/refresh` — Làm mới token
- `GET /api/auth/me` — Thông tin người dùng
- `PATCH /api/auth/profile` — Sửa hồ sơ
- `POST /api/auth/change-password` — Đổi mật khẩu
- `GET/POST /api/conversations` — Danh sách / Tạo cuộc trò chuyện
- `GET/POST /api/conversations/[id]/messages` — Tin nhắn
- `GET /api/admin/users` — Danh sách nhân viên
- `GET /api/admin/departments` — Phòng ban
- `GET /api/admin/audit` — Nhật ký hệ thống
- ...và nhiều hơn nữa

## 🔐 Biến môi trường

Sao chép `.env.example` sang `.env` và cấu hình:

```bash
DATABASE_URL="postgresql://user:pass@localhost:5432/echat"
JWT_SECRET="your-secret-key"
JWT_REFRESH_SECRET="your-refresh-secret"
```

## 📄 License

MIT
