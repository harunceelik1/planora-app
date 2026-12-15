"use client";

import React, { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { motion, useReducedMotion } from "motion/react";
import { Project, Issue, Sprint } from "@/types/project";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import CountUp from "@/components/CountUp";
import { cn } from "@/lib/utils";
import { IssueSummarySheet } from "../backlog/IssueSummary";
import { PriorityMark } from "../backlog/priority-mark";

type Props = {
  project: Project;
};

const DAY = 24 * 60 * 60 * 1000;
const startOfDay = (d: Date) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};
const isOpen = (i: Issue) => i.status !== "DONE" && i.status !== "CANCELLED";

function Heading({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="mb-4 border-b border-border/60 pb-3 text-sm font-semibold tracking-tight text-foreground">
      {children}
    </h3>
  );
}

export default function ProjectSummary({ project }: Props) {
  const t = useTranslations("ProjectSummary");
  const locale = useLocale();
  const reduce = useReducedMotion();

  const [selectedIssue, setSelectedIssue] = useState<Issue | null>(null);
  const [isSheetOpen, setIsSheetOpen] = useState(false);

  const openIssue = (issue: Issue) => {
    setSelectedIssue(issue);
    setIsSheetOpen(true);
  };

  const fmtDate = useMemo(
    () => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }),
    [locale],
  );
  const rtf = useMemo(() => new Intl.RelativeTimeFormat(locale, { numeric: "auto" }), [locale]);
  const relative = (value: string | Date) => {
    const diff = new Date(value).getTime() - Date.now();
    const abs = Math.abs(diff);
    if (abs < 60 * 1000) return rtf.format(0, "minute");
    if (abs < 60 * 60 * 1000) return rtf.format(Math.round(diff / 60000), "minute");
    if (abs < DAY) return rtf.format(Math.round(diff / 3600000), "hour");
    return rtf.format(Math.round(diff / DAY), "day");
  };

  const issues: Issue[] = project.issues || [];
  const sprints: Sprint[] = project.sprints || [];
  const members = project.members || [];

  const total = issues.length;
  const todo = issues.filter((i) => i.status === "TODO").length;
  const inProgress = issues.filter((i) => i.status === "IN_PROGRESS").length;
  const done = issues.filter((i) => i.status === "DONE").length;
  const today = startOfDay(new Date());
  const dueDay = (i: Issue) => startOfDay(new Date(String(i.dueDate)));
  const overdueIssues = issues
    .filter((i) => i.dueDate && isOpen(i) && dueDay(i) < today)
    .sort((a, b) => dueDay(a).getTime() - dueDay(b).getTime());
  const upcomingIssues = issues
    .filter((i) => i.dueDate && isOpen(i) && dueDay(i) >= today)
    .sort((a, b) => dueDay(a).getTime() - dueDay(b).getTime());
  const backlog = issues.filter((i) => !i.sprintId && isOpen(i)).length;
  const completionRate = total > 0 ? Math.round((done / total) * 100) : 0;

  const sprintStats = (sprint: Sprint) => {
    const list = issues.filter((i) => String(i.sprintId) === String(sprint.id));
    const doneCount = list.filter((i) => i.status === "DONE").length;
    return {
      sprint,
      total: list.length,
      done: doneCount,
      rate: list.length > 0 ? Math.round((doneCount / list.length) * 100) : 0,
      daysLeft: sprint.endDate
        ? Math.ceil((startOfDay(new Date(sprint.endDate)).getTime() - today.getTime()) / DAY)
        : null,
    };
  };
  const activeSprints = sprints
    .filter((s) => s.status === "ACTIVE")
    .map(sprintStats)
    .sort((a, b) => (a.daysLeft ?? Infinity) - (b.daysLeft ?? Infinity));
  const plannedSprints = sprints.filter((s) => s.status === "PENDING").map(sprintStats);
  const completedSprintCount = sprints.filter((s) => s.status === "COMPLETED").length;

  const deadlines = [
    ...overdueIssues.slice(0, 4).map((issue) => ({ issue, late: true })),
    ...upcomingIssues.slice(0, 6 - Math.min(4, overdueIssues.length)).map((issue) => ({ issue, late: false })),
  ];

  const workload = members
    .map((member) => {
      const mine = issues.filter((i) => i.assigneeId === member.user.id);
      return {
        id: member.id || member.user.id,
        name: member.user.name || t("common.unknownUser"),
        image: member.user.image,
        open: mine.filter(isOpen).length,
        done: mine.filter((i) => i.status === "DONE").length,
      };
    })
    .sort((a, b) => b.open - a.open)
    .slice(0, 5);
  const maxOpen = Math.max(1, ...workload.map((w) => w.open));

  const recent = [...issues]
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 5);

  const stats = [
    { label: t("stats.totalTasks"), value: total, hint: t("stats.totalTasksHint"), tone: "" },
    { label: t("stats.completed"), value: done, hint: t("stats.completedHint", { rate: completionRate }), tone: "" },
    { label: t("stats.inProgress"), value: inProgress, hint: t("stats.inProgressHint"), tone: "" },
    {
      label: t("stats.overdue"),
      value: overdueIssues.length,
      hint: t("stats.overdueHint"),
      tone: overdueIssues.length > 0 ? "text-rose-500" : "",
    },
  ];

  const segments = [
    { key: "done", value: done, className: "bg-emerald-500" },
    { key: "inProgress", value: inProgress, className: "bg-primary" },
    { key: "todo", value: todo, className: "bg-muted-foreground/30" },
  ] as const;

  const rise = (i: number) =>
    reduce
      ? {}
      : {
          initial: { opacity: 0, y: 8 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.4, delay: 0.05 * i, ease: [0.22, 1, 0.36, 1] as const },
        };

  return (
    <section className="flex w-full flex-col gap-12 py-2">
      {/* ── Sayılar + durum dağılımı ───────────────────────────── */}
      <motion.div {...rise(0)}>
        <dl className="grid grid-cols-2 border-y border-border/60 md:grid-cols-4 md:divide-x md:divide-border/60">
          {stats.map((s, i) => (
            <div key={s.label} className={cn("flex flex-col gap-1 py-5 md:px-6", i === 0 && "md:pl-0", i % 2 === 1 && "pl-6")}>
              <dt className="order-2 text-xs font-medium text-muted-foreground">{s.label}</dt>
              <dd className={cn("order-1 text-3xl font-semibold tabular-nums tracking-tight", s.tone)}>
                <CountUp to={s.value} duration={1} />
              </dd>
              <p className="order-3 hidden text-[11px] text-muted-foreground/80 md:block">{s.hint}</p>
            </div>
          ))}
        </dl>

        {total > 0 && (
          <div className="mt-5">
            <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-secondary/60">
              {segments.map((seg) => (
                <motion.div
                  key={seg.key}
                  className={seg.className}
                  initial={reduce ? false : { width: 0 }}
                  animate={{ width: `${(seg.value / total) * 100}%` }}
                  transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                />
              ))}
            </div>
            <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-muted-foreground">
              <span>{t("status.done", { count: done })}</span>
              <span>{t("status.inProgress", { count: inProgress })}</span>
              <span>{t("status.todo", { count: todo })}</span>
            </p>
          </div>
        )}
      </motion.div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        {/* ── Sol: sprint + teslimler ───────────────────────────── */}
        <div className="flex flex-col gap-12">
          <motion.div {...rise(1)}>
            <Heading>{activeSprints.length > 1 ? `${t("sprint.title")} (${activeSprints.length})` : t("sprint.title")}</Heading>
            {activeSprints.length > 0 ? (
              <ul className="flex flex-col gap-8">
                {activeSprints.map(({ sprint, total: sTotal, done: sDone, rate, daysLeft }) => (
                  <li key={sprint.id}>
                    <div className="flex items-baseline justify-between gap-4">
                      <p className="truncate text-lg font-semibold tracking-tight">{sprint.name}</p>
                      {daysLeft !== null && (
                        <span className={cn("shrink-0 text-xs", daysLeft < 0 ? "text-rose-500" : "text-muted-foreground")}>
                          {daysLeft < 0
                            ? t("lists.overdueBadge", { count: Math.abs(daysLeft) })
                            : daysLeft === 0
                              ? t("lists.todayBadge")
                              : t("lists.upcomingBadge", { count: daysLeft })}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{sprint.goal || t("sprint.noGoal")}</p>
                    <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-secondary/60">
                      <motion.div
                        className="h-full rounded-full bg-primary"
                        initial={reduce ? false : { width: 0 }}
                        animate={{ width: `${rate}%` }}
                        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                      />
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">{t("sprint.doneRatio", { done: sDone, total: sTotal })}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <div>
                <p className="text-sm font-medium">{t("sprint.noActiveSprint")}</p>
                <p className="mt-1 text-sm text-muted-foreground">{t("sprint.noActiveSprintDescription")}</p>
              </div>
            )}

            {(plannedSprints.length > 0 || completedSprintCount > 0 || backlog > 0) && (
              <div className="mt-6 border-t border-border/40 pt-4">
                {plannedSprints.length > 0 && (
                  <>
                    <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {t("sprint.planned")}
                      <span className="ml-2 font-normal">{plannedSprints.length}</span>
                    </p>
                    <ul className="divide-y divide-border/40">
                      {plannedSprints.map(({ sprint, total: sTotal }) => (
                        <li key={sprint.id} className="flex items-center justify-between gap-4 py-2 text-sm">
                          <span className="truncate">{sprint.name}</span>
                          <span className="shrink-0 text-xs text-muted-foreground">{t("sprint.taskCount", { count: sTotal })}</span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                <p className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted-foreground">
                  <span>
                    {t("stats.backlog")}: <span className="font-medium text-foreground">{backlog}</span>
                  </span>
                  {completedSprintCount > 0 && (
                    <span>
                      {t("sprint.completedCount", { count: completedSprintCount })}
                    </span>
                  )}
                </p>
              </div>
            )}
          </motion.div>

          <motion.div {...rise(2)}>
            <Heading>
              {overdueIssues.length > 0 ? t("lists.overdueTitle") : t("lists.upcomingTitle")}
            </Heading>
            {deadlines.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("lists.upcomingEmpty")}</p>
            ) : (
              <ul className="divide-y divide-border/40">
                {deadlines.map(({ issue, late }) => {
                  const assignee = members.find((m) => m.user.id === issue.assigneeId)?.user;
                  const days = Math.round((dueDay(issue).getTime() - today.getTime()) / DAY);
                  return (
                    <li key={issue.id}>
                      <button
                        type="button"
                        onClick={() => openIssue(issue)}
                        className="group -mx-2 flex w-[calc(100%+1rem)] items-center gap-4 rounded-md px-2 py-2.5 text-left transition-colors hover:bg-muted/40"
                      >
                        <span className="w-16 shrink-0 truncate font-mono text-[11px] text-muted-foreground">
                          {project.projectKey}-{issue.number}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-sm group-hover:text-primary">{issue.title}</span>
                        <PriorityMark priority={issue.priority} hideLabel className="shrink-0" />
                        {assignee && (
                          <Avatar className="h-5 w-5 shrink-0">
                            <AvatarImage src={assignee.image ?? undefined} referrerPolicy="no-referrer" />
                            <AvatarFallback className="bg-muted text-[9px] font-medium text-muted-foreground">
                              {assignee.name ? assignee.name.charAt(0).toUpperCase() : "?"}
                            </AvatarFallback>
                          </Avatar>
                        )}
                        <span className="w-24 shrink-0 text-right text-xs tabular-nums">
                          <span className={cn("block", late ? "font-medium text-rose-500" : "text-foreground")}>
                            {fmtDate.format(new Date(String(issue.dueDate)))}
                          </span>
                          <span className="block text-[11px] text-muted-foreground">
                            {late
                              ? t("lists.overdueBadge", { count: Math.abs(days) })
                              : days === 0
                                ? t("lists.todayBadge")
                                : t("lists.upcomingBadge", { count: days })}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </motion.div>
        </div>

        {/* ── Sağ: iş yükü + son güncellenenler ─────────────────── */}
        <div className="flex flex-col gap-12">
          <motion.div {...rise(3)}>
            <Heading>{t("team.title")}</Heading>
            {workload.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("team.empty")}</p>
            ) : (
              <ul className="flex flex-col gap-4">
                {workload.map((m) => (
                  <li key={m.id} className="flex items-center gap-3">
                    <Avatar className="h-7 w-7 shrink-0">
                      <AvatarImage src={m.image || undefined} referrerPolicy="no-referrer" />
                      <AvatarFallback className="bg-muted text-[10px] font-medium text-muted-foreground">
                        {m.name.slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="truncate text-sm">{m.name}</span>
                        <span className="shrink-0 text-sm font-semibold tabular-nums">{m.open}</span>
                      </div>
                      <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-secondary/60">
                        <motion.div
                          className="h-full rounded-full bg-primary/80"
                          initial={reduce ? false : { width: 0 }}
                          animate={{ width: `${(m.open / maxOpen) * 100}%` }}
                          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                        />
                      </div>
                      <p className="mt-1 text-[11px] text-muted-foreground">{t("team.completedCount", { count: m.done })}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </motion.div>

          <motion.div {...rise(4)}>
            <Heading>{t("recent.title")}</Heading>
            {recent.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("recent.empty")}</p>
            ) : (
              <ul className="divide-y divide-border/40">
                {recent.map((issue) => (
                  <li key={issue.id}>
                    <button
                      type="button"
                      onClick={() => openIssue(issue)}
                      className="group -mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-md px-2 py-2.5 text-left transition-colors hover:bg-muted/40"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm group-hover:text-primary">{issue.title}</span>
                        <span className="block font-mono text-[11px] text-muted-foreground">
                          {project.projectKey}-{issue.number}
                        </span>
                      </span>
                      <span className="shrink-0 text-[11px] text-muted-foreground">{relative(issue.updatedAt)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </motion.div>
        </div>
      </div>

      <IssueSummarySheet
        issue={selectedIssue}
        project={project}
        isOpen={isSheetOpen}
        onClose={() => setIsSheetOpen(false)}
      />
    </section>
  );
}
