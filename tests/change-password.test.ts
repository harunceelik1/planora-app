import { describe, it, expect, beforeAll } from "vitest";
import bcrypt from "bcryptjs";
import { db, signInAs, jsonRequest } from "./mocks";
import { POST as changePassword } from "@/app/api/profile/password/route";

let currentHash: string;
beforeAll(async () => {
  currentHash = await bcrypt.hash("EskiSifre1", 4);
});

// Her test farklı kullanıcıyla çalışır; deneme sınırı kullanıcı başına tutulduğu için birbirini etkilemez.
const req = (body: unknown) => jsonRequest("http://t/api/profile/password", body);

describe("Şifre değiştirme (POST /api/profile/password)", () => {
  it("giriş gerektirir", async () => {
    signInAs(null);
    const res = await changePassword(req({ currentPassword: "x", newPassword: "YeniSifre1" }));
    expect(res.status).toBe(401);
  });

  it("mevcut şifre yanlışsa değiştirmez", async () => {
    signInAs("u-wrong");
    db.user.findUnique.mockResolvedValue({ password: currentHash });
    const res = await changePassword(req({ currentPassword: "Yanlis123", newPassword: "YeniSifre1" }));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ code: "wrongCurrentPassword" });
    expect(db.user.update).not.toHaveBeenCalled();
  });

  it("8 karakterden kısa yeni şifreyi reddeder", async () => {
    signInAs("u-short");
    const res = await changePassword(req({ currentPassword: "EskiSifre1", newPassword: "kisa" }));
    expect(res.status).toBe(400);
    expect(db.user.update).not.toHaveBeenCalled();
  });

  it("yeni şifre eskisiyle aynı olamaz", async () => {
    signInAs("u-same");
    db.user.findUnique.mockResolvedValue({ password: currentHash });
    const res = await changePassword(req({ currentPassword: "EskiSifre1", newPassword: "EskiSifre1" }));
    expect(await res.json()).toEqual({ code: "sameAsCurrent" });
    expect(db.user.update).not.toHaveBeenCalled();
  });

  it("Google ile giren (şifresiz) hesapta değiştirmez", async () => {
    signInAs("u-google");
    db.user.findUnique.mockResolvedValue({ password: null });
    const res = await changePassword(req({ currentPassword: "x", newPassword: "YeniSifre1" }));
    expect(await res.json()).toEqual({ code: "noPassword" });
  });

  it("doğru mevcut şifreyle yeni şifreyi hash'leyerek kaydeder", async () => {
    signInAs("u-ok");
    db.user.findUnique.mockResolvedValue({ password: currentHash });
    db.user.update.mockResolvedValue({});
    const res = await changePassword(req({ currentPassword: "EskiSifre1", newPassword: "YeniSifre1" }));
    expect(res.status).toBe(200);
    const { where, data } = db.user.update.mock.calls[0][0];
    expect(where).toEqual({ id: "u-ok" });
    expect(data.password).not.toBe("YeniSifre1");
    expect(await bcrypt.compare("YeniSifre1", data.password)).toBe(true);
    // Tüm cihazlardaki oturumları geçersiz kılmak için oturum sürümü artırılır.
    expect(data.sessionVersion).toEqual({ increment: 1 });
  });

  it("5 hatalı denemeden sonra 429 döner", async () => {
    signInAs("u-brute");
    db.user.findUnique.mockResolvedValue({ password: currentHash });
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) {
      const res = await changePassword(req({ currentPassword: `Tahmin${i}xx`, newPassword: "YeniSifre1" }));
      statuses.push(res.status);
    }
    expect(statuses.slice(0, 5).every((s) => s === 400)).toBe(true);
    expect(statuses[5]).toBe(429);
  });
});
