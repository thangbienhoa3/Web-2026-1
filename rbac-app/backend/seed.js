require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const Permission = require("./models/Permission");
const Role = require("./models/Role");
const User = require("./models/User");

const PERMISSIONS = [
  ["users:read", "Xem danh sách và chi tiết người dùng"],
  ["users:create", "Tạo người dùng"],
  ["users:update", "Sửa thông tin, khóa/mở khóa người dùng"],
  ["users:delete", "Xóa người dùng"],
  ["roles:read", "Xem vai trò và quyền của vai trò"],
  ["roles:create", "Tạo vai trò"],
  ["roles:update", "Sửa vai trò, thay bộ quyền của vai trò"],
  ["roles:delete", "Xóa vai trò"],
  ["roles:assign", "Gán / gỡ vai trò cho người dùng"],
  ["permissions:read", "Xem danh mục quyền"],
].map(([code, description]) => ({
  code,
  resource: code.split(":")[0],
  action: code.split(":")[1],
  description,
}));

// Ma trận quyền mặc định theo mục II.1.5 + 1 vai trò tự tạo theo mục III.1.11
const ROLES = [
  {
    code: "super-admin",
    name: "Quản trị viên tối cao",
    description: "Toàn quyền quản trị hệ thống",
    isSystem: true,
    permissions: PERMISSIONS.map((p) => p.code),
  },
  {
    code: "user-manager",
    name: "Quản lý người dùng",
    description: "Quản lý tài khoản và gán vai trò trong phạm vi quyền",
    isSystem: true,
    permissions: [
      "users:read",
      "users:create",
      "users:update",
      "roles:read",
      "roles:assign",
      "permissions:read",
    ],
  },
  {
    code: "auditor",
    name: "Kiểm toán viên",
    description: "Chỉ xem danh sách người dùng, vai trò và danh mục quyền",
    isSystem: true,
    permissions: ["users:read", "roles:read", "permissions:read"],
  },
  {
    code: "member",
    name: "Thành viên",
    description: "Người dùng thông thường, chỉ xem hồ sơ cá nhân",
    isSystem: true,
    permissions: [],
  },
  {
    code: "tro-giang",
    name: "Trợ giảng",
    description: "Vai trò tùy chỉnh hỗ trợ xem danh sách người dùng và vai trò",
    isSystem: false,
    permissions: ["users:read", "roles:read"],
  },
];

// Dữ liệu mẫu tối thiểu (mục III.1.11):
// Thay <MSSV> và tên/email nhóm BTL bằng thông tin thật trước khi chạy seed lên Atlas
const USERS = [
  {
    email: "20235427@sis.hust.edu.vn",
    fullName: "Vũ Quang Thắng",
    phone: "+84912345678",
    password: "Admin@2026",
    roles: ["super-admin"],
  },
  {
    email: "thanhvien1@sis.hust.edu.vn",
    fullName: "Trần Thị Thành Viên",
    phone: "+84912345671",
    password: "UserMgr@2026",
    roles: ["user-manager"],
  },
  {
    email: "thanhvien2@sis.hust.edu.vn",
    fullName: "Nguyễn Minh Kiểm Toán",
    phone: "+84912345672",
    password: "Auditor@2026",
    roles: ["auditor"],
  },
  {
    email: "trogiang@sis.hust.edu.vn",
    fullName: "Phạm Quốc Trợ Giảng",
    phone: "+84912345673",
    password: "TroGiang@2026",
    roles: ["tro-giang"],
  },
  {
    email: "an.nguyen@sis.hust.edu.vn",
    fullName: "Nguyễn Văn An",
    phone: "+84912345674",
    password: "Member@2026",
    roles: ["member"],
  },
  {
    email: "binh.tran@sis.hust.edu.vn",
    fullName: "Trần Đức Bình",
    phone: "+84912345675",
    password: "Member@2026",
    roles: ["member"],
  },
  {
    email: "chi.le@sis.hust.edu.vn",
    fullName: "Lê Thị Chi",
    phone: null,
    password: "Member@2026",
    roles: ["member"],
  },
  {
    email: "dung.pham@sis.hust.edu.vn",
    fullName: "Phạm Hoàng Dũng",
    phone: "+84912345677",
    password: "Member@2026",
    roles: ["member"],
  },
  {
    email: "em.hoang@sis.hust.edu.vn",
    fullName: "Hoàng Thị Em",
    phone: null,
    password: "Member@2026",
    roles: ["member"],
  },
  {
    email: "giang.vu@sis.hust.edu.vn",
    fullName: "Vũ Trường Giang",
    phone: "+84912345679",
    password: "Member@2026",
    roles: ["member"],
  },
];

async function seedDatabase() {
  await Promise.all([
    Permission.deleteMany({}),
    Role.deleteMany({}),
    User.deleteMany({}),
  ]);
  await Promise.all([Permission.init(), Role.init(), User.init()]);

  await Permission.insertMany(PERMISSIONS);
  const roles = await Role.insertMany(ROLES);
  const roleId = Object.fromEntries(roles.map((r) => [r.code, r._id]));

  for (const u of USERS) {
    await User.create({
      email: u.email,
      fullName: u.fullName,
      phone: u.phone ?? null,
      passwordHash: await bcrypt.hash(u.password, 10),
      roles: u.roles.map((code) => roleId[code]),
    });
  }

  return {
    permissionsCount: PERMISSIONS.length,
    rolesCount: roles.length,
    usersCount: USERS.length,
  };
}

if (require.main === module) {
  (async () => {
    try {
      await mongoose.connect(process.env.MONGODB_URI);
      const res = await seedDatabase();
      console.log(
        `Đã tạo ${res.permissionsCount} quyền, ${res.rolesCount} role, ${res.usersCount} người dùng.`
      );
    } catch (err) {
      console.error("Seed error:", err.message);
      process.exitCode = 1;
    } finally {
      await mongoose.disconnect();
    }
  })();
}

module.exports = { seedDatabase, PERMISSIONS, ROLES, USERS };
