"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { useSession } from "next-auth/react";
import { useSWRConfig } from "swr";
import { toast } from "react-toastify";
import { AlertTriangle, CalendarRange, ChevronDown, ChevronRight, User } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { Issue, Project } from "@/types/project";
import { updateIssueData } from "@/actions/issue-actions";
import {
  GROUP_H,
  HEADER_H,
  LEFT_W,
  MIN_DAY_LABEL_WIDTH,
  ROW_H,
  ZOOM_DAY_WIDTH,
  type TimelineGroup,
  type TimelineGroupBy,
  type TimelineItem,
  type TimelineModel,
  type TimelineZoom,
} from "@/types/timeline.types";
import {
  addDays,
  allowedDragModes,
  buildTimeline,
  diffDays,
  dragPatch,
  previewDrag,
  type DragMode,
  getUnscheduledIssues,
} from "@/features/components/project/timeline/timeline.utils";
import { TimelineToolbar } from "@/features/components/project/timeline/timeline-toolbar";
import { TimelineScale } from "@/features/components/project/timeline/timeline-scale";
import { TimelineBar, type ReschedulePatch } from "@/features/components/project/timeline/timeline-bar";
import { STATUS_DOT } from "@/features/components/project/timeline/timeline-styles";
import { TaskDetailSheet } from "@/features/components/project/backlog/TaskDetailSheet";

interface TimelineViewProps {
  project: Project;
}

const initials = (name?: string | null) =>
  (name ?? "?")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

export default function TimelineView({ project }: TimelineViewProps) {
  const tDetail = useTranslations("TaskDetail");
  const { data: session } = useSession();
  const { mutate } = useSWRConfig();

  const [zoom, setZoom] = useState<TimelineZoom>("1m");
  const [groupBy, setGroupBy] = useState<TimelineGroupBy>("sprint");
  const [search, setSearch] = useState("");
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const scrollerRef = useRef<HTMLDivElement>(null);
  const refocusIssueId = useRef<string | null>(null);

  const issues = useMemo(() => project.issues ?? [], [project.issues]);
  const sprints = useMemo(() => project.sprints ?? [], [project.sprints]);
  const dayW = ZOOM_DAY_WIDTH[zoom];

  const model = useMemo(
    () => buildTimeline(issues, sprints, { groupBy, projectKey: project.projectKey, search }),
    [issues, sprints, groupBy, project.projectKey, search],
  );
  const unscheduled = useMemo(
    () => getUnscheduledIssues(issues, project.projectKey, search),
    [issues, project.projectKey, search],
  );
  const selectedIssue = selectedId ? (issues.find((i) => i.id === selectedId) ?? null) : null;

  // Sunucudaki kuralla aynı: OWNER/ADMIN her görevi, MEMBER sadece kendisine atananları düzenler.
  const myId = session?.user?.id;
  const myRole = project.members?.find((m) => m.user?.id === myId)?.role;
  const canEdit = useCallback(
    (issue: Issue) => !!myId && (myRole === "OWNER" || myRole === "ADMIN" || issue.assigneeId === myId),
    [myId, myRole],
  );

  // Sürükleyip bırakınca: ekran hemen güncellenir, kayıt başarısız olursa eski hâline döner.
  const reschedule = useCallback(
    (issueId: string, patch: ReschedulePatch) => {
      const key = `/api/project/${project.id}`;
      const payload = {
        ...(patch.startDate && { startDate: patch.startDate.toISOString() }),
        ...(patch.dueDate && { dueDate: patch.dueDate.toISOString() }),
      };
      mutate(
        key,
        async (current?: Project) => {
          const res = await updateIssueData(issueId, payload);
          if (!res.success) throw new Error(res.code === "startAfterDue" ? "startAfterDue" : "failed");
          return current;
        },
        {
          optimisticData: (current?: Project) =>
            current
              ? {
                  ...current,
                  issues: current.issues.map((i) => (i.id === issueId ? { ...i, ...payload } : i)),
                }
              : (current as unknown as Project),
          rollbackOnError: true,
          populateCache: false,
          revalidate: true,
        },
      ).catch((err: Error) =>
        toast.error(err.message === "startAfterDue" ? tDetail("errors.startAfterDue") : tDetail("errors.updateFailed")),
      );
    },
    [mutate, project.id, tDetail],
  );

  // ── Kaydırma ──
  const scrollToDay = useCallback(
    (day: number, behavior: ScrollBehavior = "smooth") => {
      const el = scrollerRef.current;
      if (!el) return;
      const visible = el.clientWidth - LEFT_W;
      el.scrollTo({ left: Math.max(0, day * dayW - visible / 3), behavior });
    },
    [dayW],
  );

  const page = (direction: 1 | -1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * (el.clientWidth - LEFT_W) * 0.8, behavior: "smooth" });
  };

  // İlk açılışta ve yakınlaştırma değişince bugüne git.
  const hasModel = model !== null;
  const todayDay = model?.todayDay ?? 0;
  useEffect(() => {
    if (hasModel) scrollToDay(todayDay, "auto");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom, hasModel]);

  // Veri değişip çizelgenin başlangıcı kayarsa (ör. bir görev daha erkene sürüklendi),
  // ekranda görünen tarihler yerinde kalsın diye kaydırma konumu aynı miktarda düzeltilir.
  const startTime = model?.start.getTime();
  const prevStartRef = useRef<number | undefined>(startTime);
  useEffect(() => {
    const prev = prevStartRef.current;
    prevStartRef.current = startTime;
    const el = scrollerRef.current;
    if (!el || prev === undefined || startTime === undefined || prev === startTime) return;
    el.scrollLeft += diffDays(new Date(startTime), new Date(prev)) * dayW;
  }, [startTime, dayW]);

  // Klavyeyle tarih değişince satır listede yer değiştirebilir; odak aynı görevde kalsın.
  useEffect(() => {
    const id = refocusIssueId.current;
    if (!id) return;
    refocusIssueId.current = null;
    const row = scrollerRef.current?.querySelector<HTMLElement>(`[data-issue-row="${id}"]`);
    if (row && document.activeElement !== row) row.focus({ preventScroll: true });
  }, [model]);

  const handleKeyboardReschedule = useCallback(
    (issueId: string, patch: ReschedulePatch, message: string) => {
      refocusIssueId.current = issueId;
      reschedule(issueId, patch);
      setAnnouncement(message);
    },
    [reschedule],
  );

  const hasEditableIssue = useMemo(() => issues.some(canEdit), [issues, canEdit]);

  const toggleGroup = (key: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <TooltipProvider delayDuration={150}>
      <div className="flex h-[calc(100vh-15rem)] min-h-[520px] flex-col gap-3">
        <TimelineToolbar
          projectKey={project.projectKey}
          zoom={zoom}
          onZoomChange={setZoom}
          groupBy={groupBy}
          onGroupByChange={setGroupBy}
          search={search}
          onSearchChange={setSearch}
          canNavigate={hasModel}
          onPrevious={() => page(-1)}
          onToday={() => scrollToDay(todayDay)}
          onNext={() => page(1)}
          unscheduled={unscheduled}
          onOpenIssue={setSelectedId}
        />

        <div className="relative min-h-0 flex-1 overflow-hidden rounded-xl border bg-card">
          {model ? (
            <div ref={scrollerRef} data-timeline-scroller className="h-full overflow-auto overscroll-contain">
              <TimelineGrid
                model={model}
                dayW={dayW}
                groupBy={groupBy}
                projectKey={project.projectKey}
                collapsed={collapsed}
                onToggleGroup={toggleGroup}
                onOpenIssue={setSelectedId}
                canEdit={canEdit}
                onReschedule={reschedule}
                onKeyboardReschedule={handleKeyboardReschedule}
              />
            </div>
          ) : (
            <EmptyState searching={search.trim().length > 0} />
          )}
        </div>

        <Legend showKeyboardHint={hasEditableIssue && hasModel} />
        {/* Ekran okuyucular için: klavyeyle yapılan tarih değişikliğini duyurur */}
        <p aria-live="polite" className="sr-only">
          {announcement}
        </p>
      </div>

      <TaskDetailSheet
        task={selectedIssue}
        isOpen={!!selectedIssue}
        onClose={() => setSelectedId(null)}
        onDeleted={() => {
          setSelectedId(null);
          mutate(`/api/project/${project.id}`);
        }}
        currentUser={session?.user}
      />
    </TooltipProvider>
  );
}

// ─── Izgara: sabit başlık + sabit sol sütun, tek kaydırma alanı ────────────────
interface TimelineGridProps {
  model: TimelineModel;
  dayW: number;
  groupBy: TimelineGroupBy;
  projectKey: string;
  collapsed: Set<string>;
  onToggleGroup: (key: string) => void;
  onOpenIssue: (issueId: string) => void;
  canEdit: (issue: Issue) => boolean;
  onReschedule: (issueId: string, patch: ReschedulePatch) => void;
  onKeyboardReschedule: (issueId: string, patch: ReschedulePatch, message: string) => void;
}

function TimelineGrid({
  model,
  dayW,
  groupBy,
  projectKey,
  collapsed,
  onToggleGroup,
  onOpenIssue,
  canEdit,
  onReschedule,
  onKeyboardReschedule,
}: TimelineGridProps) {
  const t = useTranslations("ProjectDetails.views.timeline");
  const format = useFormatter();

  // Shift + ←/→: bir gün kaydır. Shift + Ctrl/⌘ + ←/→: bitiş tarihini değiştir.
  const handleRowKeys = (e: React.KeyboardEvent, item: TimelineItem) => {
    if (!e.shiftKey || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return false;
    e.preventDefault();
    if (!canEdit(item.issue)) return true;
    const wantsEnd = e.ctrlKey || e.metaKey;
    const mode: DragMode = wantsEnd && allowedDragModes(item.kind).includes("end") ? "end" : "move";
    const preview = previewDrag(item, mode, e.key === "ArrowLeft" ? -1 : 1);
    if (preview.startDay === item.startDay && preview.durationDays === item.durationDays) return true;
    const first = addDays(model.start, preview.startDay);
    const last = addDays(model.start, preview.startDay + preview.durationDays - 1);
    const dates =
      preview.durationDays === 1
        ? format.dateTime(first, { dateStyle: "medium" })
        : t("range", {
            start: format.dateTime(first, { day: "numeric", month: "short" }),
            end: format.dateTime(last, { dateStyle: "medium" }),
          });
    onKeyboardReschedule(
      item.issue.id,
      dragPatch(item.kind, mode, model.start, preview),
      t("rescheduled", { key: `${projectKey}-${item.issue.number}`, dates }),
    );
    return true;
  };
  const canvasW = model.totalDays * dayW;
  const showToday = model.todayDay >= 0 && model.todayDay < model.totalDays;

  // Hafta sonu şeritleri sadece günlerin okunabildiği yakınlaştırmalarda çizilir.
  const weekendDays = useMemo(
    () =>
      dayW < MIN_DAY_LABEL_WIDTH
        ? []
        : Array.from({ length: model.totalDays }, (_, i) => i).filter((i) => {
        const dow = addDays(model.start, i).getDay();
        return dow === 0 || dow === 6;
      }),
    [model.start, model.totalDays, dayW],
  );
  const mondays = useMemo(
    () =>
      Array.from({ length: model.totalDays }, (_, i) => i).filter(
        (i) => addDays(model.start, i).getDay() === 1,
      ),
    [model.start, model.totalDays],
  );

  return (
    <div className="relative min-h-full" style={{ width: LEFT_W + canvasW }}>
      {/* Başlık */}
      <div className="sticky top-0 z-30 flex border-b bg-card" style={{ height: HEADER_H }}>
        <div
          className="sticky left-0 z-10 flex shrink-0 items-end border-r bg-card px-4 pb-2.5 text-xs font-medium text-muted-foreground"
          style={{ width: LEFT_W }}
        >
          {t("issueColumn")}
          <span className="ml-auto tabular-nums">{t("itemCount", { count: model.scheduledCount })}</span>
        </div>
        <TimelineScale start={model.start} totalDays={model.totalDays} dayW={dayW} todayDay={model.todayDay} />
      </div>

      {/* Gövde */}
      <div className="relative">
        {/* Arka plan: hafta sonları, hafta çizgileri, bugün */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0"
          style={{ left: LEFT_W, width: canvasW }}
        >
          {weekendDays.map((i) => (
            <div key={`w${i}`} className="absolute inset-y-0 bg-muted/50" style={{ left: i * dayW, width: dayW }} />
          ))}
          {mondays.map((i) => (
            <div key={`m${i}`} className="absolute inset-y-0 w-px bg-border/60" style={{ left: i * dayW }} />
          ))}
          {showToday && (
            <>
              <div
                className="absolute inset-y-0 bg-red-500/5"
                style={{ left: model.todayDay * dayW, width: dayW }}
              />
              <div
                className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-red-500/80"
                style={{ left: model.todayDay * dayW + dayW / 2 }}
              />
            </>
          )}
        </div>

        {model.groups.map((group) => {
          const isCollapsed = collapsed.has(group.key);
          return (
            <Fragment key={group.key}>
              <GroupRow
                group={group}
                dayW={dayW}
                start={model.start}
                collapsed={isCollapsed}
                onToggle={() => onToggleGroup(group.key)}
              />
              {!isCollapsed &&
                group.items.map((item) => (
                  <div
                    key={item.issue.id}
                    role="button"
                    tabIndex={0}
                    data-issue-row={item.issue.id}
                    aria-keyshortcuts={
                      canEdit(item.issue)
                        ? "Shift+ArrowLeft Shift+ArrowRight Shift+Control+ArrowLeft Shift+Control+ArrowRight"
                        : undefined
                    }
                    onClick={() => onOpenIssue(item.issue.id)}
                    onKeyDown={(e) => {
                      if (handleRowKeys(e, item)) return;
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onOpenIssue(item.issue.id);
                      }
                    }}
                    className="group/row flex cursor-pointer border-b border-border/50 outline-none focus-visible:bg-accent/40"
                    style={{ height: ROW_H }}
                  >
                    <div
                      className="sticky left-0 z-10 flex shrink-0 items-center gap-2 border-r bg-card px-4 group-hover/row:bg-accent group-focus-visible/row:bg-accent"
                      style={{ width: LEFT_W }}
                    >
                      <span className={cn("h-2 w-2 shrink-0 rounded-full", STATUS_DOT[item.issue.status])} />
                      <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                        {projectKey}-{item.issue.number}
                      </span>
                      <span
                        className={cn(
                          "min-w-0 flex-1 truncate text-sm",
                          item.issue.status === "DONE" && "text-muted-foreground",
                          item.issue.status === "CANCELLED" && "text-muted-foreground line-through",
                        )}
                      >
                        {item.issue.title}
                      </span>
                      {item.isOverdue && (
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-red-500" aria-label={t("legend.overdue")} />
                      )}
                      {groupBy !== "assignee" && (
                        <Avatar className="h-5 w-5 shrink-0" title={item.issue.assignee?.name ?? t("unassigned")}>
                          <AvatarImage src={item.issue.assignee?.image ?? undefined} referrerPolicy="no-referrer" />
                          <AvatarFallback className="bg-muted text-[9px] font-semibold text-muted-foreground">
                            {item.issue.assignee ? initials(item.issue.assignee.name) : <User className="h-3 w-3" />}
                          </AvatarFallback>
                        </Avatar>
                      )}
                    </div>
                    <div className="relative flex-1 group-hover/row:bg-accent/30">
                      <TimelineBar
                        item={item}
                        timelineStart={model.start}
                        dayW={dayW}
                        projectKey={projectKey}
                        onReschedule={
                          canEdit(item.issue) ? (patch) => onReschedule(item.issue.id, patch) : undefined
                        }
                      />
                    </div>
                  </div>
                ))}
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}

// ─── Grup başlığı ─────────────────────────────────────────────────────────────
function GroupRow({
  group,
  dayW,
  start,
  collapsed,
  onToggle,
}: {
  group: TimelineGroup;
  dayW: number;
  start: Date;
  collapsed: boolean;
  onToggle: () => void;
}) {
  const t = useTranslations("ProjectDetails.views.timeline");
  const format = useFormatter();

  const title =
    group.kind === "noSprint"
      ? t("noSprint")
      : group.kind === "unassigned"
        ? t("unassigned")
        : group.kind === "status"
          ? t(`status.${group.name}`)
          : group.name;

  return (
    <div className="flex border-b bg-muted/60" style={{ height: GROUP_H }}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={!collapsed}
        className="sticky left-0 z-10 flex shrink-0 items-center gap-2 border-r bg-muted px-3 text-left text-sm font-semibold hover:bg-accent"
        style={{ width: LEFT_W }}
      >
        {collapsed ? (
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
        ) : (
          <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
        )}
        {group.kind === "assignee" && (
          <Avatar className="h-5 w-5 shrink-0">
            <AvatarImage src={group.user?.image ?? undefined} referrerPolicy="no-referrer" />
            <AvatarFallback className="bg-background text-[9px]">{initials(group.user?.name)}</AvatarFallback>
          </Avatar>
        )}
        {group.kind === "status" && (
          <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full", STATUS_DOT[group.name ?? "TODO"])} />
        )}
        <span className="truncate">{title}</span>
        <span className="ml-auto shrink-0 rounded-full bg-background px-2 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground">
          {group.items.length}
        </span>
      </button>

      <div className="relative flex-1">
        {group.band && (
          <div
            className="absolute top-1/2 flex h-5 -translate-y-1/2 items-center overflow-hidden whitespace-nowrap rounded border border-primary/30 bg-primary/10 px-2 text-[11px] font-medium text-primary"
            style={{ left: group.band.startDay * dayW + 1, width: group.band.durationDays * dayW - 2 }}
          >
            {t("range", {
              start: format.dateTime(addDays(start, group.band.startDay), { day: "numeric", month: "short" }),
              end: format.dateTime(addDays(start, group.band.startDay + group.band.durationDays - 1), {
                day: "numeric",
                month: "short",
              }),
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Boş durum ve açıklama ────────────────────────────────────────────────────
function EmptyState({ searching }: { searching: boolean }) {
  const t = useTranslations("ProjectDetails.views.timeline");
  return (
    <div className="flex h-full flex-col items-center justify-center px-8 text-center">
      <div className="rounded-2xl bg-primary/10 p-4 text-primary">
        <CalendarRange className="h-7 w-7" />
      </div>
      {searching ? (
        <p className="mt-4 text-sm text-muted-foreground">{t("noResults")}</p>
      ) : (
        <>
          <p className="mt-4 font-semibold">{t("emptyTitle")}</p>
          <p className="mt-1.5 max-w-md text-sm leading-6 text-muted-foreground">{t("emptyDescription")}</p>
        </>
      )}
    </div>
  );
}

function Legend({ showKeyboardHint }: { showKeyboardHint: boolean }) {
  const t = useTranslations("ProjectDetails.views.timeline");
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
      {(["TODO", "IN_PROGRESS", "DONE"] as const).map((s) => (
        <span key={s} className="flex items-center gap-1.5">
          <span className={cn("h-2 w-2 rounded-full", STATUS_DOT[s])} />
          {t(`status.${s}`)}
        </span>
      ))}
      <span className="flex items-center gap-1.5">
        <span className="h-2 w-2 rotate-45 rounded-[1px] bg-slate-400" />
        {t("legend.dueOnly")}
      </span>
      <span className="flex items-center gap-1.5">
        <AlertTriangle className="h-3 w-3 text-red-500" />
        {t("legend.overdue")}
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-3 w-0.5 bg-red-500" />
        {t("today")}
      </span>
      {showKeyboardHint && <span className="ml-auto hidden lg:inline">{t("keyboardHint")}</span>}
    </div>
  );
}
