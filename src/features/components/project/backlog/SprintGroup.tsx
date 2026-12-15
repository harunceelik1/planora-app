"use client";

import {
  CalendarDays,
  ChevronDown,
  MoreHorizontal,
  Play,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Droppable } from "@hello-pangea/dnd";
import { Button } from "@/components/ui/button";
import { useTheme } from "next-themes";
import ShinyText from "@/components/ShinyText";
import SpotlightCard from "@/components/SpotlightCard";
import CountUp from "@/components/CountUp";
import BlurText from "@/components/BlurText";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogAction,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import Collapse from "@/components/Collapse";
import SprintIssueCard from "./SprintIssueCard";
import { formatSprintDate } from "./backlog-utils";
import { Issue, Sprint } from "@/types/project";

interface SprintGroupProps {
  sprint: Sprint;
  issues: Issue[];
  projectKey: string;
  onOpenSprintModal: (mode: "start" | "settings") => void;
  onCompleteSprint: () => void;
  onDeleteSprint?: () => void;
  onSelectIssue: (issue: Issue) => void;
  currentUserRole?: "OWNER" | "ADMIN" | "MEMBER";
}

export default function SprintGroup({
  sprint,
  issues,
  projectKey,
  onOpenSprintModal,
  onCompleteSprint,
  onDeleteSprint,
  onSelectIssue,
  currentUserRole = "MEMBER",
}: SprintGroupProps) {
  const t = useTranslations("ProjectDetails");
  const [collapsed, setCollapsed] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const isActive = sprint.status === "ACTIVE";
  const isCompleted = sprint.status === "COMPLETED";
  // Sunucudaki kuralla aynı: sprintleri yalnızca proje sahibi ve yöneticiler yönetir.
  const canManage = currentUserRole !== "MEMBER";

  const statusLabel = isActive
    ? t("backlogView.sprint.status.active")
    : isCompleted
      ? t("backlogView.sprint.status.completed")
      : t("backlogView.sprint.status.unplanned");

  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const statusText = isCompleted
    ? "text-muted-foreground"
    : "text-amber-600 dark:text-amber-400";

  const totalPoints = issues.reduce((sum, issue) => sum + (issue.storyPoints ?? 0), 0);
  const doneCount = issues.filter((issue) => issue.status === "DONE").length;
  const progressPercent =
    issues.length > 0 ? Math.round((doneCount / issues.length) * 100) : 0;

  const sprintContent = (
    <>
      <div
        className={cn(
          "sticky top-0 z-10 -mx-2 flex flex-col gap-3 bg-background/85 px-2 py-1 backdrop-blur-sm sm:flex-row sm:items-start sm:justify-between",
          !collapsed && "pb-2",
        )}
      >
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              aria-expanded={!collapsed}
              variant="ghost"
              size="icon-sm"
              className="-ml-1.5 cursor-pointer text-muted-foreground"
              onClick={() => setCollapsed((value) => !value)}
            >
              <ChevronDown
                className={cn(
                  "h-4 w-4 transition-transform duration-300",
                  collapsed && "-rotate-90",
                )}
              />
            </Button>
            <h3 className="text-base font-semibold tracking-tight text-foreground">
              {sprint.name}
            </h3>
            {isActive ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium tracking-wide">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                <ShinyText
                  text={statusLabel}
                  color={isDark ? "#34d399" : "#059669"}
                  shineColor={isDark ? "#ecfdf5" : "#a7f3d0"}
                  speed={3}
                />
              </span>
            ) : (
              <span
                className={cn(
                  "inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium tracking-wide",
                  isCompleted
                    ? "bg-muted text-muted-foreground"
                    : "bg-amber-500/10",
                  statusText,
                )}
              >
                {sprint.status === "PENDING" && issues.length > 0 ? (
                  <ShinyText
                    text={statusLabel}
                    color={isDark ? "#fbbf24" : "#d97706"}
                    shineColor={isDark ? "#fffbeb" : "#fde68a"}
                    speed={3.5}
                  />
                ) : (
                  statusLabel
                )}
              </span>
            )}
          </div>

          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 pl-0 text-xs text-muted-foreground sm:pl-7">
            <span>{t("backlogView.sprint.issuesCount", { count: issues.length })}</span>
            {totalPoints > 0 && (
              <>
                <span aria-hidden>·</span>
                <span className="tabular-nums">
                  <CountUp to={totalPoints} duration={0.6} trigger="load" /> {t("backlogView.points")}
                </span>
              </>
            )}
            {issues.length > 0 && (
              <>
                <span aria-hidden>·</span>
                <span className="inline-flex items-center gap-2">
                  <span className="h-1.5 w-14 overflow-hidden rounded-full bg-muted">
                    <span
                      className={cn(
                        "block h-full rounded-full transition-all duration-300",
                        isActive ? "bg-emerald-500" : "bg-primary",
                      )}
                      style={{ width: `${progressPercent}%` }}
                    />
                  </span>
                  <span className="tabular-nums text-[11px] font-medium">
                    <CountUp to={doneCount} duration={0.6} trigger="load" />/{issues.length}
                  </span>
                </span>
              </>
            )}
            <span aria-hidden>·</span>
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="h-3 w-3" />
              {sprint.startDate && sprint.endDate
                ? `${formatSprintDate(sprint.startDate)} - ${formatSprintDate(sprint.endDate)}`
                : t("backlogView.sprint.noDate")}
            </span>
            {sprint.goal ? (
              <>
                <span aria-hidden>·</span>
                <span className="truncate">
                  {t("backlogView.sprint.goalLabel")}: {sprint.goal}
                </span>
              </>
            ) : null}
          </p>
        </div>

        {canManage && (
        <div className="flex items-center gap-2">
          {sprint.status === "PENDING" && (
            <Button
              size="sm"
              disabled={issues.length === 0}
              variant="outline"
              className="h-8 rounded-lg border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground"
              onClick={() => onOpenSprintModal("start")}
            >
              <Play className="w-3 h-3 mr-1.5 fill-current" />
              {t("backlogView.sprint.startBtn")}
            </Button>
          )}
          {isActive && (
            <Button
              size="sm"
              variant="outline"
              className="h-8 rounded-lg border-input bg-background text-foreground hover:border-emerald-500/30 hover:bg-emerald-500/10 hover:text-emerald-600 dark:hover:text-emerald-400"
              onClick={onCompleteSprint}
            >
              {t("backlogView.sprint.completeBtn")}
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 rounded-lg text-muted-foreground hover:bg-accent hover:text-accent-foreground"
              >
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setDeleteOpen(true)}>
                {t("backlogView.sprintDelete.delete")}
              </DropdownMenuItem>

              {sprint.status === "PENDING" && (
                <DropdownMenuItem
                  disabled={issues.length === 0}
                  onClick={() => onOpenSprintModal("start")}
                >
                  {t("backlogView.sprint.startBtn")}
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={() => onOpenSprintModal("settings")}>
                {t("backlogView.sprint.settingsBtn")}
              </DropdownMenuItem>
              {isActive && (
                <DropdownMenuItem onClick={onCompleteSprint}>
                  {t("backlogView.sprint.completeBtn")}
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>

          <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t("backlogView.sprintDelete.title")}</AlertDialogTitle>
                <AlertDialogDescription>
                  {t.rich("backlogView.sprintDelete.description", {
                    sprintName: sprint.name,
                    strong: (chunks) => <strong>{chunks}</strong>,
                  })}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t("backlogView.modal.buttons.cancel")}</AlertDialogCancel>
                <AlertDialogAction
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  onClick={() => {
                    setDeleteOpen(false);
                    if (typeof onDeleteSprint === "function") onDeleteSprint();
                  }}
                >
                  {t("backlogView.sprintDelete.delete")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
        )}
      </div>

      <Collapse open={!collapsed}>
        <Droppable
          droppableId={String(sprint.id)}
          type="task"
          isDropDisabled={isCompleted}
        >
          {(provided, snapshot) => (
            <div
              {...provided.droppableProps}
              ref={provided.innerRef}
              className={cn(
                "mt-1 flex min-h-14 w-full flex-col rounded-xl transition-colors",
                isCompleted && "opacity-70",
                snapshot.isDraggingOver &&
                  issues.length > 0 &&
                  "bg-primary/5",
              )}
            >
              {issues.length === 0 ? (
                <div
                  className={cn(
                    "mt-3 flex select-none flex-col items-center justify-center rounded-xl border border-dashed px-4 py-7 text-center transition-colors",
                    snapshot.isDraggingOver
                      ? "border-primary bg-primary/5"
                      : "border-border/60 bg-transparent",
                  )}
                >
                  <BlurText
                    text={t("backlogView.sprint.empty.title")}
                    trigger="load"
                    delay={35}
                    stepDuration={0.25}
                    blur={6}
                    distance={10}
                    className="text-sm font-medium text-foreground"
                  />
                  <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                    {t("backlogView.sprint.empty.description")}
                  </p>
                </div>
              ) : (
                issues.map((issue, index) => (
                  <SprintIssueCard
                    key={issue.id}
                    issue={issue}
                    index={index}
                    projectKey={projectKey}
                    disabled={isCompleted}
                    onClick={() => onSelectIssue(issue)}
                  />
                ))
              )}
              {provided.placeholder}
            </div>
          )}
        </Droppable>
      </Collapse>
    </>
  );

  // Kutu yok: durumu sol şerit verir (aktif yeşil, planlanan amber, tamamlanan gri).
  const accent = isActive
    ? "bg-emerald-500"
    : isCompleted
      ? "bg-muted-foreground/30"
      : "bg-amber-500";
  const bar = (
    <span
      aria-hidden
      className={cn("absolute bottom-1 left-0 top-1 w-[3px] rounded-full", accent)}
    />
  );

  if (isActive) {
    return (
      <SpotlightCard
        theme={isDark ? "dark" : "light"}
        spotlightColor={isDark ? "#34d399" : "#10b981"}
        intensity={0.12}
        borderGlow={0}
        flare={false}
        style={{
        "--spotlight-card-surface": "transparent",
        "--spotlight-card-border": "transparent",
        "--spotlight-card-shadow": "none",
        padding: 0,
        borderRadius: "0.75rem",
        overflow: "visible",
      } as React.CSSProperties}
      >
        <section className="relative rounded-lg bg-emerald-500/[0.03] py-3 pl-5 pr-3">
          {bar}
          {sprintContent}
        </section>
      </SpotlightCard>
    );
  }

  return (
    <section className={cn("relative py-3 pl-5 pr-3 transition-colors", isCompleted && "opacity-75")}>
      {bar}
      {sprintContent}
    </section>
  );
}
