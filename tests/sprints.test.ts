import { describe, it, expect } from "vitest";
import { db, signInAs } from "./mocks";
import { createSprint, moveIssueToSprint } from "@/actions/sprint-actions";
import { nextSprintName } from "@/lib/sprint-name";

const projectWith = (ownerId: string, role?: string) =>
  db.project.findUnique.mockResolvedValue({
    ownerId,
    members: role ? [{ role }] : [],
  });

describe("Sprint oluşturma", () => {
  it("proje sahibi oluşturabilir; ad bir sonraki numaradır", async () => {
    signInAs("owner");
    projectWith("owner", "OWNER");
    db.sprint.findMany.mockResolvedValue([{ name: "Sprint 1" }, { name: "Sprint 2" }]);
    db.sprint.create.mockImplementation(async ({ data }: any) => ({ id: "s3", ...data }));

    const res = await createSprint("p1");
    expect(res).toMatchObject({ success: true, data: { name: "Sprint 3", status: "PENDING" } });
  });

  it("yönetici (ADMIN) oluşturabilir", async () => {
    signInAs("admin");
    projectWith("owner", "ADMIN");
    db.sprint.findMany.mockResolvedValue([]);
    db.sprint.create.mockImplementation(async ({ data }: any) => ({ id: "s1", ...data }));
    expect((await createSprint("p1")).success).toBe(true);
  });

  it("üye (MEMBER) oluşturamaz ve arayüz sebebini gösterebilsin diye kod döner", async () => {
    signInAs("member");
    projectWith("owner", "MEMBER");
    const res = await createSprint("p1");
    expect(res).toMatchObject({ success: false, code: "forbidden" });
    expect(db.sprint.create).not.toHaveBeenCalled();
  });

  it("giriş yapmamış kullanıcı oluşturamaz", async () => {
    signInAs(null);
    expect(await createSprint("p1")).toMatchObject({ success: false, code: "unauthorized" });
  });

  it("üye görevleri sprintlere taşıyamaz", async () => {
    signInAs("member");
    db.issue.findUnique.mockResolvedValue({ projectId: "p1" });
    projectWith("owner", "MEMBER");
    expect(await moveIssueToSprint("i1", "s1")).toMatchObject({ success: false, code: "forbidden" });
    expect(db.issue.update).not.toHaveBeenCalled();
  });
});

describe("Sprint adı", () => {
  it("silinen sprintten sonra aynı adı tekrar üretmez", () => {
    // Sprint 2 silinmiş: eskiden "Sprint 3" (sayı + 1) üretip var olanla çakışıyordu.
    expect(nextSprintName(["Sprint 1", "Sprint 3"])).toBe("Sprint 4");
  });

  it("ilk sprint ve yeniden adlandırılmış sprintler", () => {
    expect(nextSprintName([])).toBe("Sprint 1");
    expect(nextSprintName(["Lansman", "Sprint 2"])).toBe("Sprint 3");
    expect(nextSprintName(["Lansman", "Hazırlık"])).toBe("Sprint 3");
  });
});
