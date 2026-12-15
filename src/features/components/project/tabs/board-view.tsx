"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "react-toastify";
import { useSWRConfig } from "swr";
import { motion, useReducedMotion } from "motion/react";
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DraggableAttributes,
} from "@dnd-kit/core";
import { ChevronLeft, ChevronRight, KanbanSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Issue, IssueStatus, Project } from "@/types/project";
import { completeSprint } from "@/actions/sprint-actions";
import { updateIssueData } from "@/actions/issue-actions";
import { cn } from "@/lib/utils";
import {
  DEFAULT_ISSUE_FILTERS,
  filterIssues,
  IssueFilters,
  type IssueFilterState,
} from "../issue/issue-filters";
import { IssueLabelList } from "../issue/issue-labels";
import { IssueSummarySheet } from "../backlog/IssueSummary";
import { PriorityMark } from "../backlog/priority-mark";

interface BoardViewProps {
  project: Project;
}

type DraggableListeners = ReturnType<typeof useDraggable>["listeners"];

const DAY = 24 * 60 * 60 * 1000;
const startOfDay = (d: Date) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};

const COLUMNS: { key: IssueStatus; line: string }[] = [
  { key: "TODO", line: "border-t-muted-foreground/40" },
  { key: "IN_PROGRESS", line: "border-t-primary" },
  { key: "DONE", line: "border-t-emerald-500" },
];

const nextOf = (s: IssueStatus): IssueStatus | null =>
  s === "TODO" ? "IN_PROGRESS" : s === "IN_PROGRESS" ? "DONE" : null;
const prevOf = (s: IssueStatus): IssueStatus | null =>
  s === "DONE" ? "IN_PROGRESS" : s === "IN_PROGRESS" ? "TODO" : null;

// ── Kart ─────────────────────────────────────────────────────────────────────
interface IssueCardProps {
  issue: Issue;
  project: Project;
  onOpen?: (issue: Issue) => void;
  onMove?: (issue: Issue, status: IssueStatus) => void;
  dragListeners?: DraggableListeners;
  dragAttributes?: DraggableAttributes;
  isDragging?: boolean;
  isOverlay?: boolean;
}

function IssueCard({
  issue,
  project,
  onOpen,
  onMove,
  dragListeners,
  dragAttributes,
  isDragging,
  isOverlay,
}: IssueCardProps) {
  const t = useTranslations("ProjectDetails");
  const locale = useLocale();
  const prev = prevOf(issue.status);
  const next = nextOf(issue.status);

  let due: { text: string; overdue: boolean } | null = null;
  if (issue.dueDate && issue.status !== "DONE") {
    const days = Math.round(
      (startOfDay(new Date(String(issue.dueDate))).getTime() - startOfDay(new Date()).getTime()) / DAY,
    );
    const date = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(
      new Date(String(issue.dueDate)),
    );
    due = {
      text: days < 0 ? t("views.board.overdueDays", { count: Math.abs(days) }) : days === 0 ? t("views.board.dueToday") : date,
      overdue: days < 0,
    };
  }

  const stop = (e: React.PointerEvent) => e.stopPropagation();

  return (
    <div
      {...(dragListeners ?? {})}
      {...(dragAttributes ?? {})}
      onClick={() => !isOverlay && onOpen?.(issue)}
      onKeyDown={(e) => {
        if (e.key === "Enter" && !isOverlay) onOpen?.(issue);
      }}
      className={cn(
        "group relative flex flex-col gap-2 rounded-lg border border-border/60 bg-background px-3 py-2.5 transition-[transform,border-color,box-shadow] duration-150",
        !isOverlay && !isDragging && "hover:-translate-y-0.5 hover:border-border",
        isDragging && !isOverlay && "pointer-events-none opacity-40",
        isOverlay && "cursor-grabbing border-primary/40 shadow-lg",
        !isOverlay && !!dragListeners && "cursor-grab select-none active:cursor-grabbing",
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="font-mono text-[11px] text-muted-foreground">
          {project.projectKey}-{issue.number}
        </span>
        {due && (
          <span className={cn("text-[11px] tabular-nums", due.overdue ? "font-medium text-rose-500" : "text-muted-foreground")}>
            {due.text}
          </span>
        )}
      </div>

      <p className="line-clamp-2 text-sm font-medium leading-snug text-foreground">{issue.title}</p>

      <IssueLabelList labels={issue.labels} limit={3} />

      <div className="mt-0.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span title={issue.priority}>
            <PriorityMark priority={issue.priority} hideLabel />
          </span>
          {!!issue.storyPoints && (
            <span className="text-[11px] tabular-nums text-muted-foreground">
              {t("views.board.points", { count: issue.storyPoints })}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {!isOverlay && (
            <div
              onPointerDown={stop}
              className="flex items-center gap-0.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100"
            >
              {prev && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onMove?.(issue, prev);
                  }}
                  title={t("views.board.moveTo", { status: t(`views.board.status.${prev}`) })}
                  className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
              )}
              {next && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onMove?.(issue, next);
                  }}
                  title={t("views.board.moveTo", { status: t(`views.board.status.${next}`) })}
                  className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
          <Avatar className="h-5 w-5" title={issue.assignee?.name ?? t("views.board.noAssignee")}>
            <AvatarImage src={issue.assignee?.image ?? undefined} referrerPolicy="no-referrer" />
            <AvatarFallback className="bg-muted text-[9px] font-medium text-muted-foreground">
              {issue.assignee?.name ? issue.assignee.name.charAt(0).toUpperCase() : "?"}
            </AvatarFallback>
          </Avatar>
        </div>
      </div>
    </div>
  );
}

function DraggableCard(props: Omit<IssueCardProps, "dragListeners" | "dragAttributes" | "isDragging">) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: props.issue.id,
    data: { issue: props.issue },
  });
  return (
    <div ref={setNodeRef}>
      <IssueCard {...props} dragListeners={listeners} dragAttributes={attributes} isDragging={isDragging} />
    </div>
  );
}

// ── Kolon ────────────────────────────────────────────────────────────────────
function Column({
  status,
  line,
  title,
  count,
  points,
  children,
}: {
  status: IssueStatus;
  line: string;
  title: string;
  count: number;
  points: number;
  children: React.ReactNode;
}) {
  const t = useTranslations("ProjectDetails");
  const { setNodeRef, isOver } = useDroppable({ id: status });

  return (
    <div className="flex min-w-[280px] flex-1 flex-col md:min-w-[300px] xl:min-w-0">
      <div className={cn("mb-3 flex items-baseline justify-between gap-3 border-t-2 pt-3", line)}>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground/80">
          {title}
          <span className="ml-2 font-normal tabular-nums text-muted-foreground">{count}</span>
        </h3>
        {points > 0 && (
          <span className="text-[11px] tabular-nums text-muted-foreground">{t("views.board.points", { count: points })}</span>
        )}
      </div>
      <div
        ref={setNodeRef}
        className={cn(
          "flex min-h-[160px] flex-1 flex-col gap-2 rounded-lg transition-colors duration-150",
          isOver && "bg-primary/[0.05] ring-1 ring-inset ring-primary/25",
        )}
      >
        {count === 0 ? (
          <p className="px-1 py-6 text-center text-xs text-muted-foreground">
            {isOver ? t("views.board.dropHere") : t("views.board.noIssues")}
          </p>
        ) : (
          children
        )}
      </div>
    </div>
  );
}

// ── Ana bileşen ──────────────────────────────────────────────────────────────
export default function BoardView({ project }: BoardViewProps) {
  const t = useTranslations("ProjectDetails");
  const locale = useLocale();
  const reduce = useReducedMotion();
  const { mutate } = useSWRConfig();
  const projectApiKey = `/api/project/${project.id}`;

  // Birden fazla aktif sprint olabilir: bitişi en yakın olan varsayılan, diğerleri sekmeyle seçilir.
  const activeSprints = useMemo(
    () =>
      (project.sprints ?? [])
        .filter((s) => s.status === "ACTIVE")
        .sort(
          (a, b) =>
            (a.endDate ? new Date(a.endDate).getTime() : Infinity) -
            (b.endDate ? new Date(b.endDate).getTime() : Infinity),
        ),
    [project.sprints],
  );
  const [selectedSprintId, setSelectedSprintId] = useState<string | null>(null);
  const activeSprint = activeSprints.find((s) => s.id === selectedSprintId) ?? activeSprints[0];

  const sprintIssues = useMemo(
    () => (activeSprint ? project.issues.filter((i) => String(i.sprintId) === String(activeSprint.id)) : []),
    [activeSprint, project.issues],
  );

  const [issues, setIssues] = useState<Issue[]>(sprintIssues);
  const [filters, setFilters] = useState<IssueFilterState>(DEFAULT_ISSUE_FILTERS);
  const [isCompletingSprint, setIsCompletingSprint] = useState(false);
  const [isCompleteSprintDialogOpen, setIsCompleteSprintDialogOpen] = useState(false);
  const [activeIssue, setActiveIssue] = useState<Issue | null>(null);
  const [selectedIssue, setSelectedIssue] = useState<Issue | null>(null);
  const [isSheetOpen, setIsSheetOpen] = useState(false);

  useEffect(() => setIssues(sprintIssues), [sprintIssues]);

  const filteredIssues = filterIssues(issues, filters);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } }),
  );

  const handleStatusChange = async (issueId: string, newStatus: IssueStatus) => {
    const prev = [...issues];
    setIssues((all) => all.map((i) => (i.id === issueId ? { ...i, status: newStatus } : i)));
    try {
      const result = await updateIssueData(issueId, { status: newStatus });
      if (!result.success) {
        setIssues(prev);
        toast.error(`${t("views.board.statusUpdateFailed")} ${result.error || ""}`.trim());
        return;
      }
      await mutate(projectApiKey);
    } catch {
      setIssues(prev);
      toast.error(t("views.board.statusUpdateError"));
    }
  };

  const handleDragStart = ({ active }: DragStartEvent) => {
    setActiveIssue(issues.find((i) => i.id === active.id) ?? null);
  };
  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    setActiveIssue(null);
    if (!over) return;
    const issue = issues.find((i) => i.id === active.id);
    const status = over.id as IssueStatus;
    if (!issue || issue.status === status) return;
    void handleStatusChange(issue.id, status);
  };

  const handleCompleteSprint = async () => {
    if (!activeSprint) return;
    setIsCompletingSprint(true);
    try {
      const result = await completeSprint(activeSprint.id);
      if (result.success) {
        window.location.reload();
      } else {
        toast.error(`${t("views.board.completeSprintFailed")} ${result.error || ""}`.trim());
      }
    } catch {
      toast.error(t("views.board.completeSprintError"));
    } finally {
      setIsCompleteSprintDialogOpen(false);
      setIsCompletingSprint(false);
    }
  };

  const openIssue = (issue: Issue) => {
    setSelectedIssue(issue);
    setIsSheetOpen(true);
  };

  // ── Sprint özeti ──────────────────────────────────────────────────────────
  const total = filteredIssues.length;
  const doneCount = filteredIssues.filter((i) => i.status === "DONE").length;
  const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;
  const pointsTotal = filteredIssues.reduce((sum, i) => sum + (i.storyPoints ?? 0), 0);
  const pointsDone = filteredIssues.filter((i) => i.status === "DONE").reduce((sum, i) => sum + (i.storyPoints ?? 0), 0);

  if (!activeSprint) {
    return (
      <div className="mt-16 flex flex-col items-center gap-3 text-center">
        <KanbanSquare className="h-7 w-7 text-muted-foreground/60" />
        <h3 className="text-base font-semibold">{t("views.board.noActiveSprintTitle")}</h3>
        <p className="max-w-sm text-sm text-muted-foreground">{t("views.board.noActiveSprintDescription")}</p>
      </div>
    );
  }

  const fmt = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" });
  const daysLeft = activeSprint.endDate
    ? Math.ceil((startOfDay(new Date(activeSprint.endDate)).getTime() - startOfDay(new Date()).getTime()) / DAY)
    : null;

  return (
    <div className="flex h-full min-h-0 flex-col gap-8 overflow-y-auto pb-8">
      <IssueFilters
        filters={filters}
        onChange={setFilters}
        issues={issues}
        members={project.members || []}
        resultCount={filteredIssues.length}
      />

      {/* ── Sprint başlığı: kutusuz ─────────────────────────────── */}
      <div>
        {activeSprints.length > 1 && (
          <div className="mb-5 flex gap-6 overflow-x-auto border-b border-border/60">
            {activeSprints.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedSprintId(s.id)}
                className={cn(
                  "-mb-px shrink-0 border-b-2 pb-2.5 text-sm transition-colors",
                  s.id === activeSprint.id
                    ? "border-primary font-medium text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {s.name}
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0">
            <h2 className="truncate text-xl font-semibold tracking-tight">{activeSprint.name}</h2>
            {activeSprint.goal && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{activeSprint.goal}</p>}
            <p className="mt-2 flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
              {activeSprint.startDate && activeSprint.endDate ? (
                <span>
                  {fmt.format(new Date(activeSprint.startDate))} – {fmt.format(new Date(activeSprint.endDate))}
                </span>
              ) : (
                <span>{t("views.board.noSprintDate")}</span>
              )}
              {daysLeft !== null && (
                <span className={cn(daysLeft < 0 && "font-medium text-rose-500")}>
                  {daysLeft < 0
                    ? t("views.board.overdueDays", { count: Math.abs(daysLeft) })
                    : daysLeft === 0
                      ? t("views.board.dueToday")
                      : t("views.board.daysLeft", { count: daysLeft })}
                </span>
              )}
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsCompleteSprintDialogOpen(true)}
            disabled={isCompletingSprint}
            className="shrink-0"
          >
            {isCompletingSprint ? t("views.board.completingSprint") : t("views.board.completeSprintButton")}
          </Button>
        </div>

        <div className="mt-5">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary/60">
            <motion.div
              className="h-full rounded-full bg-primary"
              initial={reduce ? false : { width: 0 }}
              animate={{ width: `${pct}%` }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>
          <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
            <span>{t("views.board.doneRatio", { done: doneCount, total })}</span>
            {pointsTotal > 0 && <span>{t("views.board.pointsRatio", { done: pointsDone, total: pointsTotal })}</span>}
            <span className="tabular-nums">{pct}%</span>
          </p>
        </div>
      </div>

      {/* ── Kolonlar ────────────────────────────────────────────── */}
      <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
        <div className="overflow-x-auto pb-2">
          <div className="flex min-w-full items-start gap-8 xl:grid xl:grid-cols-3 xl:overflow-visible">
            {COLUMNS.map(({ key, line }) => {
              const columnIssues = filteredIssues.filter((i) => i.status === key);
              const points = columnIssues.reduce((sum, i) => sum + (i.storyPoints ?? 0), 0);
              return (
                <Column
                  key={key}
                  status={key}
                  line={line}
                  title={t(`views.board.status.${key}`)}
                  count={columnIssues.length}
                  points={points}
                >
                  {columnIssues.map((issue) => (
                    <DraggableCard
                      key={issue.id}
                      issue={issue}
                      project={project}
                      onOpen={openIssue}
                      onMove={(i, status) => void handleStatusChange(i.id, status)}
                    />
                  ))}
                </Column>
              );
            })}
          </div>
        </div>

        <DragOverlay dropAnimation={{ duration: 180, easing: "cubic-bezier(0.18, 0.67, 0.6, 1.22)" }}>
          {activeIssue ? <IssueCard issue={activeIssue} project={project} isOverlay /> : null}
        </DragOverlay>
      </DndContext>

      <IssueSummarySheet
        issue={selectedIssue}
        project={project}
        isOpen={isSheetOpen}
        onClose={() => setIsSheetOpen(false)}
      />

      {/* ── Sprint tamamlama ────────────────────────────────────── */}
      <Dialog open={isCompleteSprintDialogOpen} onOpenChange={setIsCompleteSprintDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("views.board.completeSprintDialog.title")}</DialogTitle>
            <DialogDescription>
              {t.rich("views.board.completeSprintDialog.description", {
                sprintName: activeSprint.name,
                strong: (chunks) => <strong className="font-semibold text-foreground">{chunks}</strong>,
              })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-3">
            <Button variant="outline" onClick={() => setIsCompleteSprintDialogOpen(false)}>
              {t("views.board.completeSprintDialog.cancel")}
            </Button>
            <Button onClick={handleCompleteSprint} disabled={isCompletingSprint}>
              {isCompletingSprint ? t("views.board.completingSprint") : t("views.board.completeSprintDialog.confirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
