# Hướng dẫn hoàn thiện Báo cáo cá nhân – Ex3/Ex4 Fullstack RBAC (IT4409)

Tài liệu này ánh xạ trực tiếp sang mẫu Google Docs `Ex3-RBAC-MaSV-Vũ Quang Thắngdocx`, kèm dẫn chứng `file:dòng` chính xác từ mã nguồn đã tạo trong `rbac-app/`.

---

## 1. Thông tin nộp bài & Chuẩn bị trước khi nộp

1. **Cập nhật thông tin thật trong `backend/seed.js`**:
   - Đã điền `20235427@sis.hust.edu.vn` (`Vũ Quang Thắng`). Thay tên/email của các thành viên nhóm BTL (`user-manager`, `auditor`) và các bạn cùng lớp (`member`).
2. **Tạo file `backend/.env`** (copy từ `backend/.env.example`) và điền:
   - `MONGODB_URI`: chuỗi kết nối MongoDB Atlas (database `it4409_rbac`).
   - `JWT_SECRET`: chuỗi ngẫu nhiên >= 32 ký tự.
   - `CORS_ORIGINS`: origin thật của Frontend (local: `http://127.0.0.1:5500,http://localhost:5500`; khi deploy thêm URL Netlify/GitHub Pages).
3. **Seed dữ liệu lên Atlas**:
   ```bash
   cd rbac-app/backend
   npm run seed
   npm start
   ```
4. **Mở Frontend**: dùng VS Code Live Server mở `rbac-app/frontend/index.html` (`http://127.0.0.1:5500/...`), không mở bằng `file://`.
5. **Commit lên GitHub theo từng bước nhỏ** (đề yêu cầu tối thiểu 10 commit rõ ràng).

---

## 2. Mục 1.3 – Môi trường

| Thành phần | Phiên bản / Dịch vụ |
|---|---|
| Node.js (máy phát triển) | `v22.23.5` |
| Express / Mongoose | `express ^5.1.0`, `mongoose ^8.9.5` |
| CSDL | MongoDB Atlas (cluster M0, database `it4409_rbac`) |
| Nơi chạy Backend | Render – Web Service Free (gợi ý) |
| Nơi chạy Frontend | Netlify / GitHub Pages (gợi ý) |

---

## 3. Mục 3.3 – Cấu trúc thư mục thực tế

```text
rbac-app/
├── .gitignore
├── REPORT_GUIDE.md
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── server.js
│   ├── seed.js
│   ├── middleware/
│   │   └── auth.js
│   ├── models/
│   │   ├── Permission.js
│   │   ├── Role.js
│   │   └── User.js
│   ├── routes/
│   │   ├── auth.js
│   │   ├── permissions.js
│   │   ├── roles.js
│   │   └── users.js
│   ├── test/
│   │   └── run-tests.js
│   └── utils/
│       ├── http.js
│       └── rbac.js
├── frontend/
│   └── index.html
└── postman/
    └── RBAC-API-Tests.postman_collection.json
```

---

## 4. Mục 4.3 – Bản đồ endpoint → mã nguồn

| Endpoint | Vị trí trong mã nguồn | Permission kiểm tra |
|---|---|---|
| `POST /auth/tokens` | `backend/routes/auth.js:12` | công khai |
| `GET /me` | `backend/routes/auth.js:72` | đã đăng nhập (`authenticate`) |
| `GET /users` | `backend/routes/users.js:52` | `users:read` |
| `POST /users` | `backend/routes/users.js:110` | `users:create` (+ `roles:assign` nếu có `roleIds`) |
| `GET /users/:userId` | `backend/routes/users.js:215` | `users:read` |
| `PATCH /users/:userId` | `backend/routes/users.js:220` | `users:update` |
| `DELETE /users/:userId` | `backend/routes/users.js:297` | `users:delete` |
| `GET /users/:userId/roles` | `backend/routes/users.js:327` | `users:read` |
| `PUT /users/:userId/roles/:roleId` | `backend/routes/users.js:340` | `roles:assign` |
| `DELETE /users/:userId/roles/:roleId` | `backend/routes/users.js:364` | `roles:assign` |
| `GET /roles` | `backend/routes/roles.js:67` | `roles:read` |
| `POST /roles` | `backend/routes/roles.js:110` | `roles:create` |
| `GET /roles/:roleId` | `backend/routes/roles.js:169` | `roles:read` |
| `PATCH /roles/:roleId` | `backend/routes/roles.js:175` | `roles:update` |
| `DELETE /roles/:roleId` | `backend/routes/roles.js:202` | `roles:delete` |
| `GET /roles/:roleId/permissions` | `backend/routes/roles.js:230` | `roles:read` |
| `PUT /roles/:roleId/permissions` | `backend/routes/roles.js:249` | `roles:update` |
| `GET /permissions` | `backend/routes/permissions.js:9` | `permissions:read` |

---

## 5. Mục 7.1 – Kết quả kiểm thử T01–T24

Chạy tự động bằng `npm --prefix rbac-app/backend run test:api` (đã đạt **28/28**, gồm đủ **T01–T24** + 4 case bổ sung). Khi nộp báo cáo, import `postman/RBAC-API-Tests.postman_collection.json` vào Postman, đổi `baseUrl` sang Backend online và chạy Collection Runner để chụp ảnh **S15**.

| # | Kỳ vọng (theo đề) | Kết quả thực tế | Đạt? |
|---|---|---|---|
| T01 | `401 UNAUTHENTICATED` | `401 UNAUTHENTICATED` | Đạt |
| T02 | `403 FORBIDDEN` | `403 FORBIDDEN` | Đạt |
| T03 | `200`, `meta` đúng | `200`, `page=2, limit=3, totalItems=10, totalPages=4` | Đạt |
| T04 | `200`, chỉ bản ghi khớp | `200`, chỉ bản ghi `active` khớp `nguyen` | Đạt |
| T05 | `400 INVALID_QUERY_PARAMETER` | `400 INVALID_QUERY_PARAMETER` | Đạt |
| T06 | `201`, có `Location`, không có `passwordHash` | `201`, header `Location`, không có `passwordHash` | Đạt |
| T07 | `409 EMAIL_ALREADY_EXISTS` | `409 EMAIL_ALREADY_EXISTS` | Đạt |
| T08 | `400`, `issue: WEAK_PASSWORD` | `400 VALIDATION_ERROR` (`issue: WEAK_PASSWORD`) | Đạt |
| T09 | `403 PRIVILEGE_ESCALATION` | `403 PRIVILEGE_ESCALATION` | Đạt |
| T10 | `200`, các trường khác giữ nguyên | `200`, `phone` đổi, `fullName`/`email` giữ nguyên | Đạt |
| T11 | `400 FIELD_NOT_ALLOWED` | `400 VALIDATION_ERROR` (`issue: FIELD_NOT_ALLOWED`) | Đạt |
| T12 | `403 SELF_ACTION_FORBIDDEN` | `403 SELF_ACTION_FORBIDDEN` | Đạt |
| T13 | `204`, `204`, không trùng vai trò | `204`, `204`, `roles` chỉ có 1 `auditor` | Đạt |
| T14 | `403 PRIVILEGE_ESCALATION` | `403 PRIVILEGE_ESCALATION` | Đạt |
| T15 | `403` ngay sau khi gỡ vai trò | `403 FORBIDDEN` ngay lập tức (BR-07) | Đạt |
| T16 | `403 FORBIDDEN` | `403 FORBIDDEN` | Đạt |
| T17 | `204`; `GET → 404`; đăng nhập `→ 401` | `204`; `GET → 404`; đăng nhập `→ 401` | Đạt |
| T18 | `404 USER_NOT_FOUND` | `404 USER_NOT_FOUND` | Đạt |
| T19 | `409 ROLE_CODE_EXISTS` | `409 ROLE_CODE_EXISTS` | Đạt |
| T20 | `409 SYSTEM_ROLE_PROTECTED` | `409 SYSTEM_ROLE_PROTECTED` | Đạt |
| T21 | `409 ROLE_IN_USE` | `409 ROLE_IN_USE` | Đạt |
| T22 | `400 PERMISSION_NOT_FOUND` | `400 PERMISSION_NOT_FOUND` | Đạt |
| T23 | `403` (header `X-User-Role` không có tác dụng) | `403 FORBIDDEN` (BR-09) | Đạt |
| T24 | `400 MALFORMED_JSON` | `400 MALFORMED_JSON` | Đạt |

---

## 6. Gợi ý & Dẫn chứng mã nguồn cho Mục 8 (Phân tích & giải thích – để bạn tự viết và nắm vững khi vấn đáp)

- **Câu 1 (Lần theo `PUT /users/:userId/roles/:roleId`)**:
  1. `cors(...)` (`backend/server.js:16-23`) – kiểm tra Origin trong `CORS_ORIGINS`, xử lý preflight `OPTIONS`.
  2. `express.json({ limit: "100kb" })` (`backend/server.js:24`) – parse body JSON (nếu có).
  3. `authenticate` (`backend/middleware/auth.js:6-45`) – đọc `Bearer <token>`, verify JWT bằng `JWT_SECRET`, truy vấn `User.findById(payload.sub).populate("roles")`, kiểm tra `status === "active"`, tính tập `req.permissions`.
  4. `requirePermission("roles:assign")` (`backend/middleware/auth.js:48-59`) – kiểm tra `req.permissions.has("roles:assign")`.
  5. `loadUser` (`backend/routes/users.js:26-38`) – kiểm tra `isObjectId(userId)`, nạp `req.target` (bỏ qua `deleted`).
  6. `loadRole` (`backend/routes/users.js:41-49`) – kiểm tra `isObjectId(roleId)`, nạp `req.role`.
  7. Route handler (`backend/routes/users.js:340-361`) – gọi `missingPermissions(req.role.permissions, req.permissions)` (`backend/utils/rbac.js:5-6`); nếu thay `auditor` bằng `super-admin`, bước này phát hiện `user-manager` thiếu các quyền `users:delete, roles:create, roles:update, roles:delete` nên dừng tại dòng `348-354` và trả `403 PRIVILEGE_ESCALATION`. Nếu hợp lệ, chạy `User.updateOne(..., { $addToSet: { roles: req.role._id } })` và trả `204`.
- **Câu 4 (401 vs 403)**:
  - `401` (chưa xác thực): `backend/middleware/auth.js:9-15` (`UNAUTHENTICATED`), `:21-28` (`TOKEN_EXPIRED`/`INVALID_TOKEN`), `:33-38` (`INVALID_TOKEN`), `backend/routes/auth.js:40-46` (`INVALID_CREDENTIALS`).
  - `403` (đã xác thực nhưng không đủ quyền / vi phạm quy tắc quyền): `backend/middleware/auth.js:51-56` (`FORBIDDEN`), `backend/routes/auth.js:50-56` (`ACCOUNT_LOCKED`), `backend/routes/users.js:161, 177, 250, 305, 349, 372, 381` (`FORBIDDEN`, `PRIVILEGE_ESCALATION`, `SELF_ACTION_FORBIDDEN`), `backend/routes/roles.js:140, 290` (`PRIVILEGE_ESCALATION`).
  - Frontend: `frontend/index.html` response interceptor bắt `401` (trừ `/auth/tokens`) -> xóa `sessionStorage` + phát sự kiện `auth:expired` để quay về màn hình đăng nhập; còn `403` do `handleError` trong `UsersPage`/`RolesPage` hiển thị toast lỗi và gọi `reloadMe()` để đồng bộ lại quyền trên giao diện.
- **Câu 5 (Thu hồi quyền có hiệu lực ngay)**:
  - `backend/middleware/auth.js:31-43` luôn truy vấn lại `User.findById(payload.sub).populate("roles")` và tính `req.permissions` ở **mỗi request** (BR-07). JWT chỉ lưu `{ sub: userId }` (`backend/routes/auth.js:63`). Nếu nhúng `permissions` vào JWT, token cũ vẫn có quyền cho đến khi hết hạn (`ACCESS_TOKEN_TTL = 3600s`).
- **Câu 7 (Quyết định thiết kế)**:
  - Ví dụ: lưu token ở `sessionStorage` (mất khi đóng tab, giảm rủi ro rò rỉ lâu dài so với `localStorage`, nhưng vẫn cần phòng XSS; để an toàn cao hơn nữa dùng `HttpOnly; Secure; SameSite` cookie), hoặc dùng `Promise.allSettled` trong `RoleAssignModal` để báo lỗi từng vai trò độc lập thay vì thất bại toàn bộ như `Promise.all`.

---

## 7. Danh sách ảnh cần tự chụp khi đưa lên bản online

- `S00`: Sơ đồ triển khai (tự vẽ trên draw.io / Excalidraw, đánh dấu preflight CORS).
- `S01`–`S02`: Trang quản lý Backend trên Render/host + MongoDB Atlas (Network Access & collection `users`).
- `S03`–`S04`: Màn hình đăng nhập lỗi 401 + Đăng nhập thành công bằng `super-admin`.
- `S05`–`S06`: Giao diện `user-manager` + Giao diện `member` (chỉ có tab Hồ sơ của tôi).
- `S07`–`S09`: Tab Người dùng (lọc/tìm kiếm/phân trang) + Modal Thêm người dùng (validation + trùng email) + Modal Gán vai trò (role vượt quyền bị disabled).
- `S10`–`S11`: Tab Vai trò + Modal Vai trò + lỗi `409 ROLE_IN_USE` khi xóa vai trò đang dùng.
- `S12`–`S14`: DevTools Network (preflight `OPTIONS` + `Access-Control-Allow-*`), header `Authorization: Bearer ...` (che bớt token), và giao diện mobile `< 768px`.
- `S15`: Kết quả Postman Collection Runner `T01–T24` trên bản online.
- `S16`–`S19`: Thí nghiệm bảo mật Console (`member` gọi `POST /users` -> `403`), log `req.permissions`, thí nghiệm "phá" code, và thí nghiệm 2 cửa sổ thu hồi quyền tức thì.
