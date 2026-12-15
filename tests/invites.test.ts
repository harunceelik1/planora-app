import { describe, it, expect } from "vitest";
import { db, signInAs, setMemberships, jsonRequest } from "./mocks";
import { POST as createInvite, DELETE as revokeInvites } from "@/app/api/project/[projectId]/invites/route";
import { POST as acceptInvite } from "@/app/api/invites/accept/route";
import { hashInviteToken } from "@/lib/invites";
import { safeCallbackUrl } from "@/lib/callback-url";

const MEMBERSHIPS = [
  { userId: "owner", projectId: "p1", role: "OWNER" },
  { userId: "admin", projectId: "p1", role: "ADMIN" },
  { userId: "member", projectId: "p1", role: "MEMBER" },
];
const params = { params: Promise.resolve({ projectId: "p1" }) };
const TOKEN = "a".repeat(43);
const DAY = 24 * 60 * 60 * 1000;

describe("Davet linki oluşturma (POST /api/project/:id/invites)", () => {
  it("MEMBER davet linki oluşturamaz", async () => {
    signInAs("member");
    setMemberships(MEMBERSHIPS);
    const res = await createInvite(jsonRequest("http://t/x", {}), params);
    expect(res.status).toBe(403);
    expect(db.projectInvite.create).not.toHaveBeenCalled();
  });

  it("üye olmayan davet linki oluşturamaz", async () => {
    signInAs("stranger");
    setMemberships(MEMBERSHIPS);
    const res = await createInvite(jsonRequest("http://t/x", {}), params);
    expect(res.status).toBe(404);
  });

  it("ADMIN 7 gün geçerli link oluşturur; veritabanına ham anahtar değil özeti yazılır", async () => {
    signInAs("admin");
    setMemberships(MEMBERSHIPS);
    db.projectInvite.create.mockImplementation(async ({ data }: any) => ({ expiresAt: data.expiresAt }));
    const res = await createInvite(jsonRequest("http://t/x", {}), params);
    expect(res.status).toBe(201);

    const { token } = await res.json();
    expect(token.length).toBeGreaterThanOrEqual(40);
    const data = db.projectInvite.create.mock.calls[0][0].data;
    expect(data.tokenHash).toBe(hashInviteToken(token));
    expect(data.tokenHash).not.toContain(token);
    const ttl = data.expiresAt.getTime() - Date.now();
    expect(ttl).toBeGreaterThan(6.9 * DAY);
    expect(ttl).toBeLessThanOrEqual(7 * DAY);
  });

  it("MEMBER linkleri iptal edemez, OWNER edebilir", async () => {
    setMemberships(MEMBERSHIPS);
    signInAs("member");
    expect((await revokeInvites(jsonRequest("http://t/x"), params)).status).toBe(403);

    signInAs("owner");
    db.projectInvite.updateMany.mockResolvedValue({ count: 2 });
    const res = await revokeInvites(jsonRequest("http://t/x"), params);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ revoked: 2 });
  });
});

describe("Davet rolü ve yönetimi", () => {
  it("yönetici, ADMIN rollü davet oluşturamaz", async () => {
    signInAs("admin");
    setMemberships(MEMBERSHIPS);
    const res = await createInvite(jsonRequest("http://t/x", { role: "ADMIN" }), params);
    expect(res.status).toBe(403);
    expect(db.projectInvite.create).not.toHaveBeenCalled();
  });

  it("lider ADMIN rollü davet oluşturabilir", async () => {
    signInAs("owner");
    setMemberships(MEMBERSHIPS);
    db.projectInvite.create.mockImplementation(async ({ data }: any) => ({ id: "inv1", role: data.role, expiresAt: data.expiresAt }));
    const res = await createInvite(jsonRequest("http://t/x", { role: "ADMIN" }), params);
    expect(res.status).toBe(201);
    expect(db.projectInvite.create.mock.calls[0][0].data.role).toBe("ADMIN");
  });

  it("ADMIN davetiyle gelen kişi ADMIN olur", async () => {
    signInAs("newbie");
    setMemberships(MEMBERSHIPS);
    db.projectInvite.findUnique.mockResolvedValue({
      projectId: "p1",
      expiresAt: new Date(Date.now() + DAY),
      revokedAt: null,
      role: "ADMIN",
    });
    await acceptInvite(jsonRequest("http://t/x", { token: TOKEN }));
    expect(db.projectMember.createMany.mock.calls[0][0].data[0].role).toBe("ADMIN");
  });

  it("tek bir davet iptal edilebilir", async () => {
    signInAs("admin");
    setMemberships(MEMBERSHIPS);
    db.projectInvite.updateMany.mockResolvedValue({ count: 1 });
    await revokeInvites(new Request("http://t/x?inviteId=inv9", { method: "DELETE" }), params);
    expect(db.projectInvite.updateMany.mock.calls[0][0].where.id).toBe("inv9");
  });
});

describe("Daveti kabul etme (POST /api/invites/accept)", () => {
  const accept = () => acceptInvite(jsonRequest("http://t/x", { token: TOKEN }));

  it("giriş gerektirir", async () => {
    signInAs(null);
    expect((await accept()).status).toBe(401);
  });

  it("geçerli linkle kullanıcıyı MEMBER olarak ekler", async () => {
    signInAs("newbie");
    setMemberships(MEMBERSHIPS);
    db.projectInvite.findUnique.mockResolvedValue({
      projectId: "p1",
      expiresAt: new Date(Date.now() + DAY),
      revokedAt: null,
      role: "MEMBER",
    });
    const res = await accept();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ projectId: "p1", alreadyMember: false });
    expect(db.projectInvite.findUnique.mock.calls[0][0].where).toEqual({ tokenHash: hashInviteToken(TOKEN) });
    expect(db.projectMember.createMany.mock.calls[0][0].data).toEqual([
      { projectId: "p1", userId: "newbie", role: "MEMBER" },
    ]);
  });

  it("süresi dolmuş linki reddeder", async () => {
    signInAs("newbie2");
    db.projectInvite.findUnique.mockResolvedValue({
      projectId: "p1",
      expiresAt: new Date(Date.now() - 1000),
      revokedAt: null,
    });
    expect((await accept()).status).toBe(410);
    expect(db.projectMember.createMany).not.toHaveBeenCalled();
  });

  it("iptal edilmiş veya bilinmeyen linki reddeder", async () => {
    signInAs("newbie3");
    db.projectInvite.findUnique.mockResolvedValue({
      projectId: "p1",
      expiresAt: new Date(Date.now() + DAY),
      revokedAt: new Date(),
    });
    expect((await accept()).status).toBe(404);

    db.projectInvite.findUnique.mockResolvedValue(null);
    expect((await accept()).status).toBe(404);
    expect(db.projectMember.createMany).not.toHaveBeenCalled();
  });

  it("zaten üye olanı tekrar eklemez", async () => {
    signInAs("member");
    setMemberships(MEMBERSHIPS);
    db.projectInvite.findUnique.mockResolvedValue({
      projectId: "p1",
      expiresAt: new Date(Date.now() + DAY),
      revokedAt: null,
    });
    const res = await accept();
    expect(await res.json()).toEqual({ projectId: "p1", alreadyMember: true });
    expect(db.projectMember.createMany).not.toHaveBeenCalled();
  });
});

describe("Giriş sonrası yönlendirme adresi", () => {
  it("sadece site içi yollara izin verir", () => {
    expect(safeCallbackUrl("/tr/invite/abc")).toBe("/tr/invite/abc");
    expect(safeCallbackUrl("https://evil.example")).toBe("/");
    expect(safeCallbackUrl("//evil.example")).toBe("/");
    expect(safeCallbackUrl("/\\evil.example")).toBe("/");
    expect(safeCallbackUrl(null)).toBe("/");
  });
});
