import { describe, it, expect } from "vitest";
import { db, jsonRequest } from "./mocks";
import { POST as verify } from "@/app/api/auth/new-verification/route";

const req = (body: unknown, ip = "1.1.1.1") =>
  jsonRequest("http://t/api/auth/new-verification", body, { headers: { "x-forwarded-for": ip } });

describe("E-posta doğrulama (POST /api/auth/new-verification)", () => {
  it("e-posta olmadan sadece kodla doğrulama yapılamaz", async () => {
    const res = await verify(req({ token: "123456" }));
    expect(res.status).toBe(400);
    expect(db.verificationToken.findFirst).not.toHaveBeenCalled();
  });

  it("kodu e-postayla birlikte arar", async () => {
    db.verificationToken.findFirst.mockResolvedValue(null);
    await verify(req({ email: "a@test.dev", token: "123456" }, "2.2.2.2"));
    const where = db.verificationToken.findFirst.mock.calls[0][0].where;
    expect(where.token).toBe("123456");
    expect(where.email.equals).toBe("a@test.dev");
  });

  it("aynı e-posta için 5 denemeden sonra 429 döner", async () => {
    db.verificationToken.findFirst.mockResolvedValue(null);
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) {
      const res = await verify(req({ email: "brute@test.dev", token: "000000" }, `3.3.3.${i}`));
      statuses.push(res.status);
    }
    expect(statuses.slice(0, 5).every((s) => s === 404)).toBe(true);
    expect(statuses[5]).toBe(429);
  });
});
