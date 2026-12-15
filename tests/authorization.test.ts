import { describe, it, expect } from "vitest";
import { db, signInAs, setMemberships, jsonRequest } from "./mocks";

import { GET as getActivities } from "@/app/api/issues/[issueId]/activities/route";
import { POST as bulkDelete } from "@/app/api/issue/bulk-delete/route";
import { POST as addMembers } from "@/app/api/project-members/route";
import { GET as searchUsers } from "@/app/api/user/route";
import { GET as cronGet } from "@/app/api/cron/task-reminders/route";
import { createComment, deleteIssue } from "@/actions/issue-actions";
import { createIssue } from "@/actions/issue-creator";
import { GET as getProject } from "@/app/api/project/[projectId]/route";
import { toggleFavoriteProject } from "@/actions/favorite-actions";

const MEMBERSHIPS = [
  { userId: "owner", projectId: "p1", role: "OWNER" },
  { userId: "member", projectId: "p1", role: "MEMBER" },
];

const activitiesParams = (issueId: string) => ({ params: Promise.resolve({ issueId }) });

describe("Görev geçmişi (GET /api/issues/:id/activities)", () => {
  it("giriş yapmamış kullanıcıyı reddeder", async () => {
    signInAs(null);
    const res = await getActivities(jsonRequest("http://t/x"), activitiesParams("i1"));
    expect(res.status).toBe(401);
    expect(db.issueActivity.findMany).not.toHaveBeenCalled();
  });

  it("proje üyesi olmayana 404 döner", async () => {
    signInAs("stranger");
    setMemberships(MEMBERSHIPS);
    db.issue.findUnique.mockResolvedValue({ projectId: "p1" });
    const res = await getActivities(jsonRequest("http://t/x"), activitiesParams("i1"));
    expect(res.status).toBe(404);
    expect(db.issueActivity.findMany).not.toHaveBeenCalled();
  });

  it("üyeye döner ve kullanıcıdan sadece güvenli alanları seçer", async () => {
    signInAs("member");
    setMemberships(MEMBERSHIPS);
    db.issue.findUnique.mockResolvedValue({ projectId: "p1" });
    db.issueActivity.findMany.mockResolvedValue([]);
    const res = await getActivities(jsonRequest("http://t/x"), activitiesParams("i1"));
    expect(res.status).toBe(200);
    const query = db.issueActivity.findMany.mock.calls[0][0];
    expect(query.include.user).toEqual({ select: { id: true, name: true, image: true } });
  });
});

describe("Toplu silme (POST /api/issue/bulk-delete)", () => {
  it("üye olunmayan projenin görevlerini silmez", async () => {
    signInAs("stranger");
    setMemberships(MEMBERSHIPS);
    db.issue.findMany.mockResolvedValue([{ projectId: "p1" }]);
    const res = await bulkDelete(jsonRequest("http://t/x", { ids: ["i1"] }));
    expect(res.status).toBe(404);
    expect(db.issue.delete).not.toHaveBeenCalled();
  });

  it("farklı projelerden karışık görev listesini reddeder", async () => {
    signInAs("owner");
    setMemberships(MEMBERSHIPS);
    db.issue.findMany.mockResolvedValue([{ projectId: "p1" }, { projectId: "p2" }]);
    const res = await bulkDelete(jsonRequest("http://t/x", { ids: ["i1", "i2"] }));
    expect(res.status).toBe(404);
    expect(db.issue.delete).not.toHaveBeenCalled();
  });

  it("üye başkasının oluşturduğu görevleri silemez", async () => {
    signInAs("member");
    setMemberships(MEMBERSHIPS);
    db.issue.findMany.mockResolvedValue([
      { projectId: "p1", reporterId: "member" },
      { projectId: "p1", reporterId: "owner" },
    ]);
    const res = await bulkDelete(jsonRequest("http://t/x", { ids: ["i1", "i2"] }));
    expect(res.status).toBe(403);
    expect(db.issue.deleteMany).not.toHaveBeenCalled();
  });

  it("üye kendi oluşturduğu görevleri silebilir", async () => {
    signInAs("member");
    setMemberships(MEMBERSHIPS);
    db.issue.findMany.mockResolvedValue([
      { projectId: "p1", reporterId: "member" },
      { projectId: "p1", reporterId: "member" },
    ]);
    const res = await bulkDelete(jsonRequest("http://t/x", { ids: ["i1", "i2"] }));
    expect(res.status).toBe(200);
    // Etkinlik kayıtları ve görevler tek işlemde, id listesiyle silinir.
    expect(db.issueActivity.deleteMany).toHaveBeenCalledWith({ where: { issueId: { in: ["i1", "i2"] } } });
    expect(db.issue.deleteMany).toHaveBeenCalledWith({ where: { id: { in: ["i1", "i2"] } } });
  });
});

describe("Üye ekleme (POST /api/project-members)", () => {
  it("MEMBER rolü başkasını ekleyemez", async () => {
    signInAs("member");
    setMemberships(MEMBERSHIPS);
    const res = await addMembers(jsonRequest("http://t/x", { projectId: "p1", userIds: ["someone"] }));
    expect(res.status).toBe(403);
    expect(db.projectMember.createMany).not.toHaveBeenCalled();
  });

  it("OWNER başkasını ekleyebilir", async () => {
    signInAs("owner");
    setMemberships(MEMBERSHIPS);
    db.user.findMany.mockResolvedValue([{ id: "someone" }]);
    db.projectMember.findMany.mockResolvedValue([]);
    db.projectMember.createMany.mockResolvedValue({ count: 1 });
    const res = await addMembers(jsonRequest("http://t/x", { projectId: "p1", userIds: ["someone"] }));
    expect(res.status).toBe(200);
  });

  it("var olmayan kullanıcı eklenemez", async () => {
    signInAs("owner");
    setMemberships(MEMBERSHIPS);
    db.user.findMany.mockResolvedValue([]);
    const res = await addMembers(jsonRequest("http://t/x", { projectId: "p1", userIds: ["ghost"] }));
    expect(res.status).toBe(404);
    expect(db.projectMember.createMany).not.toHaveBeenCalled();
  });

  it("üye olmayan kişi proje ID'sini bilse bile kendini ekleyemez", async () => {
    signInAs("newbie");
    setMemberships(MEMBERSHIPS);
    const res = await addMembers(jsonRequest("http://t/x", { projectId: "p1", userIds: ["newbie"] }));
    expect(res.status).toBe(403);
    expect(db.projectMember.createMany).not.toHaveBeenCalled();
  });
});

describe("Proje okuma (GET /api/project/:id)", () => {
  const params = { params: Promise.resolve({ projectId: "p1" }) };

  it("üye olmayana proje detayını göstermez", async () => {
    signInAs("stranger");
    setMemberships(MEMBERSHIPS);
    const res = await getProject(jsonRequest("http://t/x"), params);
    expect(res.status).toBe(404);
    expect(db.project.findUnique).not.toHaveBeenCalled();
  });

  it("üye olmayan proje favorilere ekleyemez", async () => {
    signInAs("stranger");
    setMemberships(MEMBERSHIPS);
    db.favoriteProject.findUnique.mockResolvedValue(null);
    await expect(toggleFavoriteProject("p1")).rejects.toThrow();
    expect(db.favoriteProject.create).not.toHaveBeenCalled();
  });
});

describe("Yorum ve görev aksiyonları", () => {
  it("yorum, oturumdaki kullanıcı adına yazılır ve şifre alanı dönmez", async () => {
    signInAs("member");
    setMemberships(MEMBERSHIPS);
    db.issue.findUnique.mockResolvedValue({ projectId: "p1" });
    db.comment.create.mockResolvedValue({ id: "c1", issue: { projectId: "p1" } });
    const result = await createComment("i1", "merhaba");
    expect(result.success).toBe(true);
    const args = db.comment.create.mock.calls[0][0];
    expect(args.data.userId).toBe("member");
    expect(args.include.user).toEqual({ select: { id: true, name: true, image: true } });
  });

  it("üye olmayan yorum yazamaz", async () => {
    signInAs("stranger");
    setMemberships(MEMBERSHIPS);
    db.issue.findUnique.mockResolvedValue({ projectId: "p1" });
    const result = await createComment("i1", "merhaba");
    expect(result.success).toBe(false);
    expect(db.comment.create).not.toHaveBeenCalled();
  });

  it("giriş yapmamış kullanıcı görev silemez", async () => {
    signInAs(null);
    const result = await deleteIssue("i1");
    expect(result.success).toBe(false);
    expect(db.issue.delete).not.toHaveBeenCalled();
  });

  it("üye olmayan görev silemez", async () => {
    signInAs("stranger");
    setMemberships(MEMBERSHIPS);
    db.issue.findUnique.mockResolvedValue({ projectId: "p1" });
    const result = await deleteIssue("i1");
    expect(result.success).toBe(false);
    expect(db.issue.delete).not.toHaveBeenCalled();
  });

  it("üye olmayan başka projeye görev ekleyemez", async () => {
    signInAs("stranger");
    setMemberships(MEMBERSHIPS);
    const form = new FormData();
    form.set("title", "Yeni görev");
    form.set("projectId", "p1");
    const result = await createIssue(form);
    expect(result).toHaveProperty("error");
    expect(db.issue.create).not.toHaveBeenCalled();
  });
});

describe("Diğer uçlar", () => {
  it("kullanıcı araması giriş gerektirir", async () => {
    signInAs(null);
    const res = await searchUsers(jsonRequest("http://t/api/user?q=a"));
    expect(res.status).toBe(401);
    expect(db.user.findMany).not.toHaveBeenCalled();
  });

  it("kısa aramada kullanıcı listesi dönmez", async () => {
    signInAs("owner");
    const res = await searchUsers(jsonRequest("http://t/api/user?q=a"));
    expect(await res.json()).toEqual([]);
    expect(db.user.findMany).not.toHaveBeenCalled();
  });

  it("isim aramasında e-posta maskelenir, tam e-postayla aranınca görünür", async () => {
    signInAs("owner");
    db.user.findMany.mockResolvedValue([{ id: "u2", name: "Ada", email: "ada@test.dev", image: null }]);
    const byName = await (await searchUsers(jsonRequest("http://t/api/user?q=Ad"))).json();
    expect(byName[0].email).toBe("a***@test.dev");
    const byEmail = await (await searchUsers(jsonRequest("http://t/api/user?q=ada@test.dev"))).json();
    expect(byEmail[0].email).toBe("ada@test.dev");
  });

  it("zamanlanmış görev anahtarsız GET ile tetiklenemez", async () => {
    process.env.CRON_SECRET = "s3cret";
    const res = await cronGet(jsonRequest("http://t/x"));
    expect(res.status).toBe(401);
  });
});

describe("Görev güncelleme (updateIssueData) yalnızca izin verilen alanları yazar", () => {
  const load = () => import("@/actions/issue-actions");
  const base = {
    projectId: "p1", assigneeId: "u1", status: "TODO", startDate: null, dueDate: null,
    sprintId: null, priority: "MEDIUM", labels: [], title: "t", description: null,
  };

  it("projectId / assigneeId gibi alanlar gönderilirse reddeder", async () => {
    const { updateIssueData } = await load();
    signInAs("u1");
    setMemberships([{ userId: "u1", projectId: "p1", role: "MEMBER" }]);
    db.issue.findUnique.mockResolvedValue(base);
    const res = await updateIssueData("i1", { status: "DONE", projectId: "p-baska" } as any);
    expect(res).toMatchObject({ success: false, code: "invalid" });
    expect(db.issue.update).not.toHaveBeenCalled();
  });

  it("başlangıç tarihini kaydeder, bitişten sonraysa reddeder", async () => {
    const { updateIssueData } = await load();
    signInAs("u1");
    setMemberships([{ userId: "u1", projectId: "p1", role: "MEMBER" }]);
    db.issue.findUnique.mockResolvedValue({ ...base, dueDate: new Date("2026-12-10T00:00:00Z") });

    const bad = await updateIssueData("i1", { startDate: "2026-12-12T00:00:00.000Z" });
    expect(bad).toMatchObject({ success: false, code: "startAfterDue" });
    expect(db.issue.update).not.toHaveBeenCalled();

    db.issue.update.mockResolvedValue({ ...base, projectId: "p1" });
    const ok = await updateIssueData("i1", { startDate: "2026-12-05T00:00:00.000Z" });
    expect(ok.success).toBe(true);
    expect(db.issue.update.mock.calls[0][0].data).toEqual({ startDate: new Date("2026-12-05T00:00:00.000Z") });
  });
});

describe("Üye yönetimi kuralları", () => {
  const projectRoute = () => import("@/app/api/project/[projectId]/route");
  const membersRoute = () => import("@/app/api/project-members/route");

  it("üye kendi oluşturmadığı görevi silemez", async () => {
    signInAs("member");
    setMemberships(MEMBERSHIPS);
    db.issue.findUnique.mockResolvedValue({ projectId: "p1", reporterId: "owner" });
    const result = await deleteIssue("i1");
    expect(result.success).toBe(false);
    expect(db.issue.delete).not.toHaveBeenCalled();
  });

  it("sahip, üye olmayan birine proje sahipliğini devredemez", async () => {
    signInAs("owner");
    db.project.findUnique.mockResolvedValue({ ownerId: "owner" });
    db.projectMember.findFirst.mockResolvedValue(null);
    const { PATCH } = await projectRoute();
    const req = new Request("http://t/x", { method: "PATCH", body: JSON.stringify({ ownerId: "stranger" }) });
    const res = await PATCH(req, { params: Promise.resolve({ projectId: "p1" }) });
    expect(res.status).toBe(400);
    expect(db.project.update).not.toHaveBeenCalled();
  });

  it("rol olarak OWNER verilemez", async () => {
    signInAs("owner");
    const { PATCH } = await membersRoute();
    const req = new Request("http://t/x", { method: "PATCH", body: JSON.stringify({ projectId: "p1", userId: "member", role: "OWNER" }) });
    const res = await PATCH(req);
    expect(res.status).toBe(400);
    expect(db.projectMember.update).not.toHaveBeenCalled();
  });

  it("üye olmayanın rolü değiştirilemez", async () => {
    signInAs("owner");
    setMemberships(MEMBERSHIPS);
    db.project.findUnique.mockResolvedValue({ ownerId: "owner" });
    const { PATCH } = await membersRoute();
    const req = new Request("http://t/x", { method: "PATCH", body: JSON.stringify({ projectId: "p1", userId: "stranger", role: "ADMIN" }) });
    const res = await PATCH(req);
    expect(res.status).toBe(404);
    expect(db.projectMember.update).not.toHaveBeenCalled();
  });

  it("üye çıkarılınca atamaları ve favorisi temizlenir", async () => {
    signInAs("owner");
    setMemberships(MEMBERSHIPS);
    db.project.findUnique.mockResolvedValue({ ownerId: "owner" });
    const { DELETE } = await membersRoute();
    const req = new Request("http://t/x", { method: "DELETE", body: JSON.stringify({ projectId: "p1", userId: "member" }) });
    const res = await DELETE(req);
    expect(res.status).toBe(200);
    expect(db.issue.updateMany).toHaveBeenCalledWith({ where: { projectId: "p1", assigneeId: "member" }, data: { assigneeId: null } });
    expect(db.favoriteProject.deleteMany).toHaveBeenCalledWith({ where: { projectId: "p1", userId: "member" } });
  });

  it("görev, projenin üyesi olmayan birine atanamaz", async () => {
    signInAs("owner");
    setMemberships(MEMBERSHIPS);
    db.issue.findUnique.mockResolvedValue({ assigneeId: null, projectId: "p1" });
    const { updateIssueAssignee } = await import("@/actions/issue-actions");
    const result = await updateIssueAssignee("i1", "stranger", "p1");
    expect(result).toHaveProperty("error");
    expect(db.issue.update).not.toHaveBeenCalled();
  });

  it("üye kendi isteğiyle projeden ayrılabilir", async () => {
    signInAs("member");
    setMemberships(MEMBERSHIPS);
    db.project.findUnique.mockResolvedValue({ ownerId: "owner" });
    const { DELETE } = await membersRoute();
    const req = new Request("http://t/x", { method: "DELETE", body: JSON.stringify({ projectId: "p1", userId: "member" }) });
    expect((await DELETE(req)).status).toBe(200);
    expect(db.projectMember.delete).toHaveBeenCalled();
  });

  it("üye başkasını projeden çıkaramaz", async () => {
    signInAs("member");
    setMemberships(MEMBERSHIPS);
    db.project.findUnique.mockResolvedValue({ ownerId: "owner" });
    const { DELETE } = await membersRoute();
    const req = new Request("http://t/x", { method: "DELETE", body: JSON.stringify({ projectId: "p1", userId: "owner" }) });
    expect((await DELETE(req)).status).toBe(403);
    expect(db.projectMember.delete).not.toHaveBeenCalled();
  });

  it("proje sahibi ayrılamaz", async () => {
    signInAs("owner");
    setMemberships(MEMBERSHIPS);
    db.project.findUnique.mockResolvedValue({ ownerId: "owner" });
    const { DELETE } = await membersRoute();
    const req = new Request("http://t/x", { method: "DELETE", body: JSON.stringify({ projectId: "p1", userId: "owner" }) });
    expect((await DELETE(req)).status).toBe(400);
    expect(db.projectMember.delete).not.toHaveBeenCalled();
  });

  it("yönetici sıradan üyeyi çıkarabilir ama lideri çıkaramaz", async () => {
    signInAs("admin");
    setMemberships([...MEMBERSHIPS, { userId: "admin", projectId: "p1", role: "ADMIN" }]);
    db.project.findUnique.mockResolvedValue({ ownerId: "owner" });
    const { DELETE } = await membersRoute();
    const mk = (userId: string) => new Request("http://t/x", { method: "DELETE", body: JSON.stringify({ projectId: "p1", userId }) });
    expect((await DELETE(mk("owner"))).status).toBe(403);
    expect((await DELETE(mk("member"))).status).toBe(200);
  });

  it("proje anahtarı geçersizse güncelleme reddedilir", async () => {
    signInAs("owner");
    const { PATCH } = await projectRoute();
    const req = new Request("http://t/x", { method: "PATCH", body: JSON.stringify({ key: "TOO-LONG!" }) });
    const res = await PATCH(req, { params: Promise.resolve({ projectId: "p1" }) });
    expect(res.status).toBe(400);
    expect(db.project.update).not.toHaveBeenCalled();
  });

  it("proje anahtarı başka projede kullanılıyorsa 409 döner", async () => {
    signInAs("owner");
    db.project.findUnique.mockResolvedValue({ ownerId: "owner" });
    db.project.update.mockRejectedValue({ code: "P2002" });
    const { PATCH } = await projectRoute();
    const req = new Request("http://t/x", { method: "PATCH", body: JSON.stringify({ key: "DUP" }) });
    const res = await PATCH(req, { params: Promise.resolve({ projectId: "p1" }) });
    expect(res.status).toBe(409);
  });
});
