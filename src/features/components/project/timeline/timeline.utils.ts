import type { Issue, Sprint } from "@/types/project";
import {
  DAY_MS,
  type ScheduleKind,
  type TimelineGroup,
  type TimelineGroupBy,
  type TimelineItem,
  type TimelineModel,
} from "@/types/timeline.types";

// ─── Tarih yardımcıları (yerel saat, gün hassasiyeti) ─────────────────────────
export const toDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const addDays = (d: Date, n: number) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const diffDays = (a: Date, b: Date) =>
  Math.round((toDay(b).getTime() - toDay(a).getTime()) / DAY_MS);

const parseDate = (value?: string | Date | null) => {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : toDay(d);
};

/** Pazartesiye geri yuvarlar. */
export const startOfWeek = (d: Date) => addDays(d, -((d.getDay() + 6) % 7));

/** ISO 8601 hafta numarası. */
export function isoWeek(date: Date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / DAY_MS + 1) / 7);
}

// ─── Görev takvimi ────────────────────────────────────────────────────────────
/**
 * Görevin gerçek tarihlerini döndürür. Tarih uydurulmaz:
 * ne başlangıç ne bitiş tarihi olan görev zaman çizelgesinde gösterilmez.
 */
export function getIssueSchedule(
  issue: Pick<Issue, "startDate" | "dueDate">,
): { start: Date; end: Date; kind: ScheduleKind } | null {
  const start = parseDate(issue.startDate);
  const due = parseDate(issue.dueDate);
  if (start && due) {
    return start <= due
      ? { start, end: due, kind: "range" }
      : { start: due, end: start, kind: "range" };
  }
  if (due) return { start: due, end: due, kind: "dueOnly" };
  if (start) return { start, end: start, kind: "startOnly" };
  return null;
}

const CLOSED_STATUSES = new Set(["DONE", "CANCELLED"]);
const STATUS_ORDER = ["TODO", "IN_PROGRESS", "DONE", "CANCELLED"] as const;

export function matchesSearch(issue: Issue, projectKey: string, query: string) {
  const q = query.trim().toLocaleLowerCase();
  if (!q) return true;
  return (
    issue.title.toLocaleLowerCase().includes(q) ||
    `${projectKey}-${issue.number}`.toLocaleLowerCase().includes(q)
  );
}

export function getUnscheduledIssues(issues: Issue[], projectKey: string, search = "") {
  return issues
    .filter((i) => !getIssueSchedule(i) && matchesSearch(i, projectKey, search))
    .sort((a, b) => a.number - b.number);
}

type BuildOptions = {
  groupBy: TimelineGroupBy;
  projectKey: string;
  search?: string;
  today?: Date;
};

const PAD_BEFORE_DAYS = 7;
const PAD_AFTER_DAYS = 21;
const MIN_TOTAL_DAYS = 6 * 7;

export function buildTimeline(
  issues: Issue[],
  sprints: Sprint[],
  { groupBy, projectKey, search = "", today = new Date() }: BuildOptions,
): TimelineModel | null {
  const todayDay = toDay(today);
  const searching = search.trim().length > 0;

  type Scheduled = { issue: Issue; start: Date; end: Date; kind: ScheduleKind };
  const scheduled: Scheduled[] = [];
  for (const issue of issues) {
    const s = getIssueSchedule(issue);
    if (s && matchesSearch(issue, projectKey, search)) scheduled.push({ issue, ...s });
  }

  const datedSprints = sprints
    .map((sprint) => ({ sprint, start: parseDate(sprint.startDate), end: parseDate(sprint.endDate) }))
    .filter((s): s is { sprint: Sprint; start: Date; end: Date } => !!s.start && !!s.end && s.start <= s.end);
  // Arama yokken, sprint gruplamasında tarihli sprintler görevsiz olsa da gösterilir.
  const showEmptySprints = groupBy === "sprint" && !searching;

  if (scheduled.length === 0 && !(showEmptySprints && datedSprints.length > 0)) return null;

  // ── Görünen aralık ──
  const bounds: Date[] = [todayDay];
  for (const s of scheduled) bounds.push(s.start, s.end);
  if (groupBy === "sprint") {
    for (const s of datedSprints) {
      if (showEmptySprints || scheduled.some((i) => i.issue.sprintId === s.sprint.id)) {
        bounds.push(s.start, s.end);
      }
    }
  }
  const min = bounds.reduce((a, b) => (b < a ? b : a));
  const max = bounds.reduce((a, b) => (b > a ? b : a));
  const start = startOfWeek(addDays(min, -PAD_BEFORE_DAYS));
  const totalDays = Math.max(diffDays(start, addDays(max, PAD_AFTER_DAYS)) + 1, MIN_TOTAL_DAYS);

  const toItem = (s: Scheduled): TimelineItem => ({
    issue: s.issue,
    kind: s.kind,
    startDay: diffDays(start, s.start),
    durationDays: diffDays(s.start, s.end) + 1,
    isOverdue:
      !!parseDate(s.issue.dueDate) &&
      parseDate(s.issue.dueDate)! < todayDay &&
      !CLOSED_STATUSES.has(s.issue.status),
  });

  const sortItems = (items: Scheduled[]) =>
    [...items]
      .sort((a, b) => a.start.getTime() - b.start.getTime() || a.issue.number - b.issue.number)
      .map(toItem);

  const groups: TimelineGroup[] = [];

  if (groupBy === "sprint") {
    const sprintIds = new Set(sprints.map((s) => s.id));
    const sprintOrder = [...sprints].sort((a, b) => {
      const as = parseDate(a.startDate)?.getTime() ?? Infinity;
      const bs = parseDate(b.startDate)?.getTime() ?? Infinity;
      return as - bs || a.name.localeCompare(b.name);
    });
    for (const sprint of sprintOrder) {
      const items = scheduled.filter((s) => s.issue.sprintId === sprint.id);
      const dated = datedSprints.find((d) => d.sprint.id === sprint.id);
      if (items.length === 0 && !(showEmptySprints && dated)) continue;
      groups.push({
        key: `sprint:${sprint.id}`,
        kind: "sprint",
        name: sprint.name,
        sprint,
        band: dated
          ? { startDay: diffDays(start, dated.start), durationDays: diffDays(dated.start, dated.end) + 1 }
          : undefined,
        items: sortItems(items),
      });
    }
    const loose = scheduled.filter((s) => !s.issue.sprintId || !sprintIds.has(s.issue.sprintId));
    if (loose.length) {
      groups.push({ key: "sprint:none", kind: "noSprint", name: null, items: sortItems(loose) });
    }
  } else if (groupBy === "assignee") {
    const byUser = new Map<string, Scheduled[]>();
    const unassigned: Scheduled[] = [];
    for (const s of scheduled) {
      if (!s.issue.assigneeId && !s.issue.assignee) unassigned.push(s);
      else {
        const id = s.issue.assigneeId ?? s.issue.assignee?.id ?? "";
        byUser.set(id, [...(byUser.get(id) ?? []), s]);
      }
    }
    const userGroups = [...byUser.entries()].map(([id, items]): TimelineGroup => {
      const user = items[0].issue.assignee;
      return {
        key: `user:${id}`,
        kind: "assignee",
        name: user?.name ?? null,
        user: { name: user?.name ?? null, image: user?.image ?? null },
        items: sortItems(items),
      };
    });
    userGroups.sort((a, b) => (a.name ?? "").localeCompare(b.name ?? ""));
    groups.push(...userGroups);
    if (unassigned.length) {
      groups.push({ key: "user:none", kind: "unassigned", name: null, items: sortItems(unassigned) });
    }
  } else {
    for (const status of STATUS_ORDER) {
      const items = scheduled.filter((s) => s.issue.status === status);
      if (items.length) {
        groups.push({ key: `status:${status}`, kind: "status", name: status, items: sortItems(items) });
      }
    }
  }

  return {
    start,
    totalDays,
    todayDay: diffDays(start, todayDay),
    groups,
    scheduledCount: scheduled.length,
  };
}

/** Başlıktaki ay bantları. */
export function buildMonths(start: Date, totalDays: number) {
  const months: Array<{ date: Date; startDay: number; days: number }> = [];
  let cursor = new Date(start.getFullYear(), start.getMonth(), 1);
  const end = addDays(start, totalDays);
  while (cursor < end) {
    const next = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
    const from = cursor < start ? start : cursor;
    const to = next > end ? end : next;
    months.push({ date: cursor, startDay: diffDays(start, from), days: diffDays(from, to) });
    cursor = next;
  }
  return months;
}

// ─── Sürükleyerek tarih değiştirme ────────────────────────────────────────────
/** move → çubuğu kaydırır; start / end → sol / sağ kenarından uzatıp kısaltır. */
export type DragMode = "move" | "start" | "end";

export function allowedDragModes(kind: ScheduleKind): DragMode[] {
  if (kind === "range") return ["move", "start", "end"];
  if (kind === "startOnly") return ["move", "end"];
  return ["move"];
}

/** Sürükleme sırasında çubuğun yeni konumu (gün cinsinden). Kenarlar birbirini geçemez. */
export function previewDrag(
  item: Pick<TimelineItem, "startDay" | "durationDays">,
  mode: DragMode,
  delta: number,
) {
  let start = item.startDay;
  let end = item.startDay + item.durationDays - 1;
  if (mode === "move") {
    start += delta;
    end += delta;
  } else if (mode === "start") {
    start = Math.min(start + delta, end);
  } else {
    end = Math.max(end + delta, start);
  }
  return { startDay: start, durationDays: end - start + 1 };
}

/** Bırakınca sunucuya gönderilecek tarihler: yalnızca değişen alanlar. */
export function dragPatch(
  kind: ScheduleKind,
  mode: DragMode,
  timelineStart: Date,
  preview: { startDay: number; durationDays: number },
): { startDate?: Date; dueDate?: Date } {
  const start = addDays(timelineStart, preview.startDay);
  const end = addDays(timelineStart, preview.startDay + preview.durationDays - 1);
  if (mode === "start") return { startDate: start };
  if (mode === "end") return { dueDate: end };
  if (kind === "dueOnly") return { dueDate: end };
  if (kind === "startOnly") return { startDate: start };
  return { startDate: start, dueDate: end };
}
