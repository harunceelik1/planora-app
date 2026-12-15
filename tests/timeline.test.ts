import { describe, it, expect } from "vitest";
import {
  buildMonths,
  buildTimeline,
  getIssueSchedule,
  getUnscheduledIssues,
  isoWeek,
  allowedDragModes,
  dragPatch,
  previewDrag,
} from "@/features/components/project/timeline/timeline.utils";
import type { Issue, Sprint } from "@/types/project";

const day = (iso: string) => new Date(`${iso}T00:00:00`);
const TODAY = day("2026-12-03"); // Perşembe

let n = 0;
const issue = (over: Partial<Issue> = {}): Issue => ({
  id: `i${++n}`,
  number: n,
  title: `Görev ${n}`,
  status: "TODO",
  priority: "MEDIUM",
  order: n,
  createdAt: "2026-11-01T00:00:00.000Z",
  updatedAt: "2026-11-01T00:00:00.000Z",
  projectId: "p1",
  ...over,
} as Issue);

const sprint = (over: Partial<Sprint> = {}): Sprint => ({
  id: "s1",
  name: "Sprint 1",
  status: "ACTIVE",
  startDate: day("2026-12-01").toISOString(),
  endDate: day("2026-12-14").toISOString(),
  ...over,
} as Sprint);

const opts = { groupBy: "sprint" as const, projectKey: "PLN", today: TODAY };

describe("Görev takvimi (uydurma tarih yok)", () => {
  it("başlangıç ve bitiş varsa aralık döner", () => {
    const s = getIssueSchedule({ startDate: day("2026-12-02").toISOString(), dueDate: day("2026-12-05").toISOString() });
    expect(s?.kind).toBe("range");
    expect(s?.start).toEqual(day("2026-12-02"));
    expect(s?.end).toEqual(day("2026-12-05"));
  });

  it("sadece bitiş tarihi varsa tek günlük işaret olur", () => {
    const s = getIssueSchedule({ dueDate: day("2026-12-05").toISOString() });
    expect(s).toMatchObject({ kind: "dueOnly", start: day("2026-12-05"), end: day("2026-12-05") });
  });

  it("tarihi olmayan görev zaman çizelgesine girmez, 'tarihsiz' listesinde çıkar", () => {
    const dated = issue({ dueDate: day("2026-12-05").toISOString() });
    const undated = issue({ sprintId: "s1" }); // sprintte olsa bile tarih uydurulmaz
    const model = buildTimeline([dated, undated], [sprint()], opts)!;
    const ids = model.groups.flatMap((g) => g.items.map((i) => i.issue.id));
    expect(ids).toEqual([dated.id]);
    expect(getUnscheduledIssues([dated, undated], "PLN").map((i) => i.id)).toEqual([undated.id]);
  });
});

describe("Zaman çizelgesi modeli", () => {
  it("her görev kendi satırında; başlangıç günü ve süre doğru", () => {
    const a = issue({ startDate: day("2026-12-02").toISOString(), dueDate: day("2026-12-04").toISOString() });
    const b = issue({ startDate: day("2026-12-02").toISOString(), dueDate: day("2026-12-03").toISOString() });
    const model = buildTimeline([a, b], [], opts)!;
    const items = model.groups[0].items;
    expect(items).toHaveLength(2);
    // Aralık pazartesiye yuvarlanır: 03.12 - 7 gün = 26.11 (Per) → 23.11 (Pzt)
    expect(model.start).toEqual(day("2026-11-23"));
    expect(items[0]).toMatchObject({ startDay: 9, durationDays: 3 });
    expect(model.todayDay).toBe(10);
  });

  it("gecikmeyi sadece kapanmamış ve bitişi geçmiş görevlerde işaretler", () => {
    const late = issue({ dueDate: day("2026-12-01").toISOString() });
    const doneLate = issue({ dueDate: day("2026-12-01").toISOString(), status: "DONE" });
    const future = issue({ dueDate: day("2026-12-10").toISOString() });
    const items = buildTimeline([late, doneLate, future], [], opts)!.groups[0].items;
    const overdue = Object.fromEntries(items.map((i) => [i.issue.id, i.isOverdue]));
    expect(overdue).toEqual({ [late.id]: true, [doneLate.id]: false, [future.id]: false });
  });

  it("sprint gruplamasında sprint bandı ve sprint dışı grup oluşur", () => {
    const inSprint = issue({ sprintId: "s1", dueDate: day("2026-12-05").toISOString() });
    const loose = issue({ dueDate: day("2026-12-06").toISOString() });
    const model = buildTimeline([inSprint, loose], [sprint()], opts)!;
    expect(model.groups.map((g) => g.kind)).toEqual(["sprint", "noSprint"]);
    expect(model.groups[0].band).toEqual({ startDay: 8, durationDays: 14 });
  });

  it("tarihli ama görevsiz sprint de gösterilir (arama yokken)", () => {
    const model = buildTimeline([], [sprint()], opts)!;
    expect(model.groups).toHaveLength(1);
    expect(model.groups[0].items).toHaveLength(0);
  });

  it("kişiye göre gruplar, atanmamışlar en sonda", () => {
    const z = issue({ assigneeId: "u2", assignee: { id: "u2", name: "Zeynep" } as Issue["assignee"], dueDate: day("2026-12-05").toISOString() });
    const a = issue({ assigneeId: "u1", assignee: { id: "u1", name: "Ali" } as Issue["assignee"], dueDate: day("2026-12-05").toISOString() });
    const none = issue({ dueDate: day("2026-12-05").toISOString() });
    const model = buildTimeline([z, a, none], [], { ...opts, groupBy: "assignee" })!;
    expect(model.groups.map((g) => g.name ?? g.kind)).toEqual(["Ali", "Zeynep", "unassigned"]);
  });

  it("arama başlığa ve görev anahtarına göre süzer", () => {
    const a = issue({ title: "Giriş sayfası", dueDate: day("2026-12-05").toISOString() });
    const b = issue({ title: "Ödeme", dueDate: day("2026-12-05").toISOString() });
    const byTitle = buildTimeline([a, b], [], { ...opts, search: "giriş" })!;
    expect(byTitle.groups[0].items.map((i) => i.issue.id)).toEqual([a.id]);
    const byKey = buildTimeline([a, b], [], { ...opts, search: `pln-${b.number}` })!;
    expect(byKey.groups[0].items.map((i) => i.issue.id)).toEqual([b.id]);
    expect(buildTimeline([a, b], [sprint()], { ...opts, search: "yok-böyle" })).toBeNull();
  });
});

describe("Takvim yardımcıları", () => {
  it("ISO hafta numarası", () => {
    expect(isoWeek(day("2026-12-03"))).toBe(49);
    expect(isoWeek(day("2027-01-01"))).toBe(53);
  });

  it("ay bantları toplam gün sayısını kapsar", () => {
    const months = buildMonths(day("2026-11-23"), 42);
    expect(months.map((m) => m.days)).toEqual([8, 31, 3]);
    expect(months.reduce((s, m) => s + m.days, 0)).toBe(42);
  });
});

describe("Sürükleyerek tarih değiştirme", () => {
  const start = day("2026-11-23");
  const bar = { startDay: 10, durationDays: 4 }; // 03.12 – 06.12

  it("taşıma iki tarihi birlikte kaydırır", () => {
    const p = previewDrag(bar, "move", 3);
    expect(p).toEqual({ startDay: 13, durationDays: 4 });
    expect(dragPatch("range", "move", start, p)).toEqual({ startDate: day("2026-12-06"), dueDate: day("2026-12-09") });
  });

  it("sol kenar sadece başlangıcı, sağ kenar sadece bitişi değiştirir", () => {
    const s = previewDrag(bar, "start", -2);
    expect(dragPatch("range", "start", start, s)).toEqual({ startDate: day("2026-12-01") });
    const e = previewDrag(bar, "end", 5);
    expect(dragPatch("range", "end", start, e)).toEqual({ dueDate: day("2026-12-11") });
  });

  it("kenarlar birbirini geçemez (en az 1 gün kalır)", () => {
    expect(previewDrag(bar, "start", 10)).toEqual({ startDay: 13, durationDays: 1 });
    expect(previewDrag(bar, "end", -10)).toEqual({ startDay: 10, durationDays: 1 });
  });

  it("tek tarihli görevlerde sadece o tarih değişir", () => {
    const one = { startDay: 10, durationDays: 1 };
    expect(dragPatch("dueOnly", "move", start, previewDrag(one, "move", 1))).toEqual({ dueDate: day("2026-12-04") });
    expect(dragPatch("startOnly", "move", start, previewDrag(one, "move", 1))).toEqual({ startDate: day("2026-12-04") });
    // Sadece başlangıcı olan görevin sağ kenarı çekilince bitiş tarihi eklenir.
    expect(dragPatch("startOnly", "end", start, previewDrag(one, "end", 2))).toEqual({ dueDate: day("2026-12-05") });
    expect(allowedDragModes("dueOnly")).toEqual(["move"]);
  });
});
