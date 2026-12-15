import { describe, it, expect, vi } from "vitest";
import { db } from "./mocks";

// Diğer testler auth-options'ı sahte sürümle değiştirir; burada gerçek callback'ler test edilir.
vi.unmock("@/lib/auth-options");
const { authOptions } = await import("@/lib/auth-options");

const jwt = authOptions.callbacks!.jwt! as (args: any) => Promise<any>;
const redirect = authOptions.callbacks!.redirect! as (args: any) => Promise<string>;

const dbUser = (sessionVersion: number) => ({
  id: "u1",
  password: "hash",
  name: "Ada",
  email: "ada@test.dev",
  image: null,
  sessionVersion,
});

describe("Oturum sürümü (şifre değişince diğer cihazlardan çıkış)", () => {
  it("yeni girişte oturum, kullanıcının güncel sürümüne bağlanır", async () => {
    db.user.findUnique.mockResolvedValue(dbUser(3));
    const token = await jwt({ token: {}, user: { id: "u1", name: "Ada", email: "ada@test.dev" } });
    expect(token.sessionVersion).toBe(3);
  });

  it("sürüm aynıysa oturum devam eder", async () => {
    db.user.findUnique.mockResolvedValue(dbUser(3));
    const token = await jwt({ token: { id: "u1", sessionVersion: 3 } });
    expect(token.id).toBe("u1");
  });

  it("şifre değişip sürüm arttıysa eski oturum reddedilir", async () => {
    db.user.findUnique.mockResolvedValue(dbUser(4));
    await expect(jwt({ token: { id: "u1", sessionVersion: 3 } })).rejects.toThrow(/revoked/i);
  });

  it("bu özellikten önce açılmış oturumlar (sürümsüz) sürüm 0 sayılır ve kapanmaz", async () => {
    db.user.findUnique.mockResolvedValue(dbUser(0));
    const token = await jwt({ token: { id: "u1" } });
    expect(token.id).toBe("u1");
  });
});

describe("Cihaz oturumları", () => {
  it("yeni girişte cihaz kaydı açılır ve token'a bağlanır", async () => {
    db.user.findUnique.mockResolvedValue(dbUser(0));
    const token = await jwt({ token: {}, user: { id: "u1" } });
    expect(token.sid).toBe("sid-1");
    expect(db.userSession.create).toHaveBeenCalled();
  });

  it("cihaz kaydı başka yerden silindiyse oturum reddedilir", async () => {
    db.user.findUnique.mockResolvedValue(dbUser(0));
    db.userSession.findUnique.mockResolvedValue(null);
    await expect(jwt({ token: { id: "u1", sid: "gone" } })).rejects.toThrow(/revoked/i);
  });
});

describe("Giriş sonrası yönlendirme", () => {
  const baseUrl = "https://planora.example";

  it("site içi yollara gider (ör. davet linki)", async () => {
    expect(await redirect({ url: "/tr/invite/abc", baseUrl })).toBe(`${baseUrl}/tr/invite/abc`);
    expect(await redirect({ url: `${baseUrl}/en/main`, baseUrl })).toBe(`${baseUrl}/en/main`);
  });

  it("dış sitelere yönlendirmez", async () => {
    expect(await redirect({ url: "https://evil.example/x", baseUrl })).toBe(baseUrl);
    expect(await redirect({ url: "//evil.example/x", baseUrl })).toBe(baseUrl);
  });
});
