const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");

process.env.JWT_SECRET = "test-secret-key-for-rbac-verification-2026";
process.env.ACCESS_TOKEN_TTL = "3600";
process.env.CORS_ORIGINS = "http://127.0.0.1:5500,http://localhost:5500";

const { app } = require("../server");
const { seedDatabase } = require("../seed");

async function request(baseUrl, method, path, { token, body, rawBody, headers = {} } = {}) {
  const h = { ...headers };
  if (token) h.Authorization = `Bearer ${token}`;
  if (body !== undefined || rawBody !== undefined) {
    h["Content-Type"] = "application/json";
  }
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: h,
    body: rawBody !== undefined ? rawBody : body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: res.status, headers: res.headers, json, text };
}

async function login(baseUrl, email, password) {
  const res = await request(baseUrl, "POST", "/api/v1/auth/tokens", {
    body: { grantType: "password", email, password },
  });
  assert.equal(res.status, 200, `Login failed for ${email}: ${res.text}`);
  return res.json.accessToken;
}

async function run() {
  const mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  await seedDatabase();

  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  let passed = 0;
  async function test(id, name, fn) {
    await fn();
    passed++;
    console.log(`  [PASS] ${id}: ${name}`);
  }

  try {
    await test("WEB", "GET / phục vụ giao diện RBAC", async () => {
      const res = await request(baseUrl, "GET", "/");
      assert.equal(res.status, 200);
      assert.match(res.headers.get("content-type"), /^text\/html\b/);
      assert.match(res.text, /<div id="root"><\/div>/);
    });

    const adminToken = await login(baseUrl, "20235427@sis.hust.edu.vn", "Admin@2026");
    const mgrToken = await login(baseUrl, "thanhvien1@sis.hust.edu.vn", "UserMgr@2026");
    const auditorToken = await login(baseUrl, "thanhvien2@sis.hust.edu.vn", "Auditor@2026");
    const memberToken = await login(baseUrl, "an.nguyen@sis.hust.edu.vn", "Member@2026");

    const rolesRes = await request(baseUrl, "GET", "/api/v1/roles?limit=100", { token: adminToken });
    const roleByCode = Object.fromEntries(rolesRes.json.data.map((r) => [r.code, r]));

    const mgrMe = (await request(baseUrl, "GET", "/api/v1/me", { token: mgrToken })).json;

    // T01
    await test("T01", "GET /users không có token -> 401 UNAUTHENTICATED", async () => {
      const r = await request(baseUrl, "GET", "/api/v1/users");
      assert.equal(r.status, 401);
      assert.equal(r.json.error.code, "UNAUTHENTICATED");
    });

    // T02
    await test("T02", "GET /users với member -> 403 FORBIDDEN", async () => {
      const r = await request(baseUrl, "GET", "/api/v1/users", { token: memberToken });
      assert.equal(r.status, 403);
      assert.equal(r.json.error.code, "FORBIDDEN");
    });

    // T03
    await test("T03", "GET /users?page=2&limit=3&sort=fullName với auditor -> 200, meta đúng", async () => {
      const r = await request(baseUrl, "GET", "/api/v1/users?page=2&limit=3&sort=fullName", { token: auditorToken });
      assert.equal(r.status, 200);
      assert.equal(r.json.meta.page, 2);
      assert.equal(r.json.meta.limit, 3);
      assert.equal(r.json.meta.totalItems, 10);
      assert.equal(r.json.meta.totalPages, 4);
      assert.equal(r.json.data.length, 3);
    });

    // T04
    await test("T04", "GET /users?q=nguyen&status=active với auditor -> 200, chỉ bản ghi khớp", async () => {
      const r = await request(baseUrl, "GET", "/api/v1/users?q=nguyen&status=active", { token: auditorToken });
      assert.equal(r.status, 200);
      assert.ok(r.json.data.length >= 1);
      for (const u of r.json.data) {
        assert.equal(u.status, "active");
        const hay = `${u.fullName} ${u.email}`.toLowerCase();
        assert.ok(hay.includes("nguyen") || hay.includes("nguyễn"));
      }
    });

    // T05
    await test("T05", "GET /users?limit=500 -> 400 INVALID_QUERY_PARAMETER", async () => {
      const r = await request(baseUrl, "GET", "/api/v1/users?limit=500", { token: auditorToken });
      assert.equal(r.status, 400);
      assert.equal(r.json.error.code, "INVALID_QUERY_PARAMETER");
    });

    // T06
    let createdUserId;
    await test("T06", "POST /users hợp lệ -> 201 + Location + không có passwordHash", async () => {
      const r = await request(baseUrl, "POST", "/api/v1/users", {
        token: mgrToken,
        body: {
          email: "le.cuong@sis.hust.edu.vn",
          fullName: "Lê Văn Cường",
          phone: "+84901112233",
          password: "Init@2026",
        },
      });
      assert.equal(r.status, 201);
      assert.ok(r.headers.get("location")?.includes(`/api/v1/users/${r.json.id}`));
      assert.equal(r.json.passwordHash, undefined);
      assert.equal(r.json.roles[0].code, "member");
      createdUserId = r.json.id;
    });

    // T07
    await test("T07", "POST /users trùng email -> 409 EMAIL_ALREADY_EXISTS", async () => {
      const r = await request(baseUrl, "POST", "/api/v1/users", {
        token: mgrToken,
        body: {
          email: "le.cuong@sis.hust.edu.vn",
          fullName: "Lê Văn Cường 2",
          password: "Init@2026",
        },
      });
      assert.equal(r.status, 409);
      assert.equal(r.json.error.code, "EMAIL_ALREADY_EXISTS");
    });

    // T08
    await test("T08", "POST /users mật khẩu 123 -> 400 WEAK_PASSWORD", async () => {
      const r = await request(baseUrl, "POST", "/api/v1/users", {
        token: mgrToken,
        body: {
          email: "weak@sis.hust.edu.vn",
          fullName: "Weak Pass",
          password: "123",
        },
      });
      assert.equal(r.status, 400);
      assert.equal(r.json.error.code, "VALIDATION_ERROR");
      assert.ok(r.json.error.details.some((d) => d.issue === "WEAK_PASSWORD"));
    });

    // T09
    await test("T09", "POST /users kèm roleIds:[super-admin] bởi user-manager -> 403 PRIVILEGE_ESCALATION", async () => {
      const r = await request(baseUrl, "POST", "/api/v1/users", {
        token: mgrToken,
        body: {
          email: "escalate@sis.hust.edu.vn",
          fullName: "Escalate Test",
          password: "Init@2026",
          roleIds: [roleByCode["super-admin"].id],
        },
      });
      assert.equal(r.status, 403);
      assert.equal(r.json.error.code, "PRIVILEGE_ESCALATION");
    });

    // T10
    await test("T10", "PATCH /users/:id { phone } -> 200, giữ nguyên các trường khác", async () => {
      const r = await request(baseUrl, "PATCH", `/api/v1/users/${createdUserId}`, {
        token: mgrToken,
        body: { phone: "+84911222333" },
      });
      assert.equal(r.status, 200);
      assert.equal(r.json.phone, "+84911222333");
      assert.equal(r.json.fullName, "Lê Văn Cường");
      assert.equal(r.json.email, "le.cuong@sis.hust.edu.vn");
    });

    // T11
    await test("T11", "PATCH /users/:id { roles: [...] } -> 400 FIELD_NOT_ALLOWED", async () => {
      const r = await request(baseUrl, "PATCH", `/api/v1/users/${createdUserId}`, {
        token: mgrToken,
        body: { roles: [roleByCode["super-admin"].id] },
      });
      assert.equal(r.status, 400);
      assert.ok(r.json.error.details.some((d) => d.issue === "FIELD_NOT_ALLOWED"));
    });

    // T12
    await test("T12", "PATCH /users/<self> { status: locked } -> 403 SELF_ACTION_FORBIDDEN", async () => {
      const r = await request(baseUrl, "PATCH", `/api/v1/users/${mgrMe.id}`, {
        token: mgrToken,
        body: { status: "locked" },
      });
      assert.equal(r.status, 403);
      assert.equal(r.json.error.code, "SELF_ACTION_FORBIDDEN");
    });

    // T13
    await test("T13", "PUT /users/:id/roles/<auditor> gọi 2 lần -> 204, 204, không trùng", async () => {
      const r1 = await request(baseUrl, "PUT", `/api/v1/users/${createdUserId}/roles/${roleByCode["auditor"].id}`, {
        token: mgrToken,
      });
      const r2 = await request(baseUrl, "PUT", `/api/v1/users/${createdUserId}/roles/${roleByCode["auditor"].id}`, {
        token: mgrToken,
      });
      assert.equal(r1.status, 204);
      assert.equal(r2.status, 204);
      const rolesOfUser = await request(baseUrl, "GET", `/api/v1/users/${createdUserId}/roles`, { token: mgrToken });
      const auditorMatches = rolesOfUser.json.data.filter((x) => x.code === "auditor");
      assert.equal(auditorMatches.length, 1);
    });

    // T14
    await test("T14", "PUT /users/:id/roles/<super-admin> bởi user-manager -> 403 PRIVILEGE_ESCALATION", async () => {
      const r = await request(baseUrl, "PUT", `/api/v1/users/${createdUserId}/roles/${roleByCode["super-admin"].id}`, {
        token: mgrToken,
      });
      assert.equal(r.status, 403);
      assert.equal(r.json.error.code, "PRIVILEGE_ESCALATION");
    });

    // T15
    await test("T15", "Gỡ user-manager của A -> token cũ của A bị 403 ngay lập tức (BR-07)", async () => {
      const del = await request(baseUrl, "DELETE", `/api/v1/users/${mgrMe.id}/roles/${roleByCode["user-manager"].id}`, {
        token: adminToken,
      });
      assert.equal(del.status, 204);
      const check = await request(baseUrl, "GET", "/api/v1/users", { token: mgrToken });
      assert.equal(check.status, 403);
      assert.equal(check.json.error.code, "FORBIDDEN");
      // Gán lại user-manager để chạy tiếp các test sau
      const restore = await request(baseUrl, "PUT", `/api/v1/users/${mgrMe.id}/roles/${roleByCode["user-manager"].id}`, {
        token: adminToken,
      });
      assert.equal(restore.status, 204);
    });

    // T16
    await test("T16", "DELETE /users/:id bởi user-manager -> 403 FORBIDDEN", async () => {
      const r = await request(baseUrl, "DELETE", `/api/v1/users/${createdUserId}`, { token: mgrToken });
      assert.equal(r.status, 403);
      assert.equal(r.json.error.code, "FORBIDDEN");
    });

    // T17
    await test("T17", "DELETE /users/:id bởi super-admin -> 204; GET -> 404; đăng nhập -> 401", async () => {
      const del = await request(baseUrl, "DELETE", `/api/v1/users/${createdUserId}`, { token: adminToken });
      assert.equal(del.status, 204);
      const getRes = await request(baseUrl, "GET", `/api/v1/users/${createdUserId}`, { token: adminToken });
      assert.equal(getRes.status, 404);
      const loginRes = await request(baseUrl, "POST", "/api/v1/auth/tokens", {
        body: { grantType: "password", email: "le.cuong@sis.hust.edu.vn", password: "Init@2026" },
      });
      assert.equal(loginRes.status, 401);
    });

    // T18
    await test("T18", "GET /users/abc -> 404 USER_NOT_FOUND (không phải 500)", async () => {
      const r = await request(baseUrl, "GET", "/api/v1/users/abc", { token: adminToken });
      assert.equal(r.status, 404);
      assert.equal(r.json.error.code, "USER_NOT_FOUND");
    });

    // T19
    await test("T19", "POST /roles mã trùng -> 409 ROLE_CODE_EXISTS", async () => {
      const r = await request(baseUrl, "POST", "/api/v1/roles", {
        token: adminToken,
        body: { code: "auditor", name: "Auditor Trùng", permissions: ["users:read"] },
      });
      assert.equal(r.status, 409);
      assert.equal(r.json.error.code, "ROLE_CODE_EXISTS");
    });

    // T20
    await test("T20", "PUT /roles/<member>/permissions -> 409 SYSTEM_ROLE_PROTECTED", async () => {
      const r = await request(baseUrl, "PUT", `/api/v1/roles/${roleByCode["member"].id}/permissions`, {
        token: adminToken,
        body: { permissions: ["users:read"] },
      });
      assert.equal(r.status, 409);
      assert.equal(r.json.error.code, "SYSTEM_ROLE_PROTECTED");
    });

    // T21
    await test("T21", "DELETE /roles/<role đang dùng> -> 409 ROLE_IN_USE", async () => {
      const r = await request(baseUrl, "DELETE", `/api/v1/roles/${roleByCode["tro-giang"].id}`, {
        token: adminToken,
      });
      assert.equal(r.status, 409);
      assert.equal(r.json.error.code, "ROLE_IN_USE");
    });

    // T22
    await test("T22", "PUT /roles/:id/permissions có users:fly -> 400 PERMISSION_NOT_FOUND", async () => {
      const r = await request(baseUrl, "PUT", `/api/v1/roles/${roleByCode["tro-giang"].id}/permissions`, {
        token: adminToken,
        body: { permissions: ["users:read", "users:fly"] },
      });
      assert.equal(r.status, 400);
      assert.equal(r.json.error.code, "PERMISSION_NOT_FOUND");
    });

    // T23
    await test("T23", "Gửi kèm header tự đặt X-User-Role: admin với token member -> vẫn 403 (BR-09)", async () => {
      const r = await request(baseUrl, "GET", "/api/v1/users", {
        token: memberToken,
        headers: { "X-User-Role": "admin" },
      });
      assert.equal(r.status, 403);
      assert.equal(r.json.error.code, "FORBIDDEN");
    });

    // T24
    await test("T24", "POST /users body là JSON hỏng -> 400 MALFORMED_JSON", async () => {
      const r = await request(baseUrl, "POST", "/api/v1/users", {
        token: mgrToken,
        rawBody: "{ bad json",
      });
      assert.equal(r.status, 400);
      assert.equal(r.json.error.code, "MALFORMED_JSON");
    });

    // Extra checks: locked user login (BR-08), regex special chars, 404 endpoint JSON, permissions list
    await test("EXTRA-1", "Tài khoản locked đăng nhập -> 403 ACCOUNT_LOCKED", async () => {
      const users = (await request(baseUrl, "GET", "/api/v1/users?q=binh.tran", { token: adminToken })).json.data;
      const binh = users[0];
      const lockRes = await request(baseUrl, "PATCH", `/api/v1/users/${binh.id}`, {
        token: adminToken,
        body: { status: "locked" },
      });
      assert.equal(lockRes.status, 200);
      const loginRes = await request(baseUrl, "POST", "/api/v1/auth/tokens", {
        body: { grantType: "password", email: "binh.tran@sis.hust.edu.vn", password: "Member@2026" },
      });
      assert.equal(loginRes.status, 403);
      assert.equal(loginRes.json.error.code, "ACCOUNT_LOCKED");
    });

    await test("EXTRA-2", "GET /users?q=((( không gây 500 (escapeRegex)", async () => {
      const r = await request(baseUrl, "GET", "/api/v1/users?q=(((", { token: adminToken });
      assert.equal(r.status, 200);
    });

    await test("EXTRA-3", "GET /api/v1/khong-ton-tai -> 404 ENDPOINT_NOT_FOUND dạng JSON", async () => {
      const r = await request(baseUrl, "GET", "/api/v1/khong-ton-tai");
      assert.equal(r.status, 404);
      assert.equal(r.json.error.code, "ENDPOINT_NOT_FOUND");
    });

    await test("EXTRA-4", "GET /permissions?resource=users -> 200 đúng 4 quyền", async () => {
      const r = await request(baseUrl, "GET", "/api/v1/permissions?resource=users", { token: auditorToken });
      assert.equal(r.status, 200);
      assert.equal(r.json.meta.totalItems, 4);
    });

    console.log(`\nTất cả ${passed}/${passed} test cases PASSED!`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
    await mongod.stop();
  }
}

run().catch((err) => {
  console.error("TEST FAILED:", err);
  process.exit(1);
});
