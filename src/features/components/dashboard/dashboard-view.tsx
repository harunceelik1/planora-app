"use client";

import useSWR from "swr";
import { useEffect, useMemo } from "react";
import { motion, useReducedMotion } from "motion/react";
import { useSession } from "next-auth/react";
import { useLocale, useTranslations } from "next-intl";
import { ChevronRight, Plus, Settings } from "lucide-react";

import { Link, useRouter } from "@/i18n/routing";
import { withCallbackUrl } from "@/lib/callback-url";
import { ROUTES } from "@/constants/routest";
import { cn } from "@/lib/utils";
import CountUp from "@/components/CountUp";
import { ProjectAvatar } from "@/components/project-icon";
import { Spinner } from "@/components/ui/spinner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { calculateProjectProgress } from "@/lib/projcet-helpers";
import { PriorityMark } from "@/features/components/project/backlog/priority-mark";
import type { Project } from "@/types/project";
import EmptyStackArt from "./empty-stack-art";

type ProjectRef = { id: string; projectName: string; projectKey: string };
type MyIssue = {
  id: string;
  title: string;
  number: number;
  status: "TODO" | "IN_PROGRESS";
  priority: string;
  dueDate: string | null;
  project: ProjectRef;
};
type ActiveSprint = {
  id: string;
  name: string;
  endDate: string | null;
  project: ProjectRef;
  total: number;
  done: number;
};
type Activity = {
  id: string;
  type: string;
  createdAt: string;
  user: { id: string; name: string | null; image: string | null };
  issue: { id: string; title: string; number: number };
  project: { id: string; projectKey: string };
};
type DashboardData = {
  myIssues: MyIssue[];
  doneThisWeek: number;
  activeSprints: ActiveSprint[];
  activities: Activity[];
};

const fetcher = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return res.json();
};

const DAY = 24 * 60 * 60 * 1000;
const startOfDay = (d: Date) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};

const ACTIVITY_TYPES = [
  "ISSUE_CREATED",
  "ISSUE_UPDATED",
  "STATUS_CHANGED",
  "ASSIGNEE_CHANGED",
  "DUE_DATE_CHANGED",
  "SPRINT_CHANGED",
  "LABELS_CHANGED",
  "PRIORITY_CHANGED",
  "TITLE_CHANGED",
  "DESCRIPTION_EDITED",
  "COMMENT_ADDED",
] as const;

function SectionHeading({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4 border-b border-border/60 pb-3">
      <h2 className="text-sm font-semibold tracking-tight">{children}</h2>
      {action}
    </div>
  );
}

export default function DashboardView() {
  const t = useTranslations("Dashboard");
  const locale = useLocale();
  const reduce = useReducedMotion();
  const router = useRouter();
  const { data: session, status } = useSession();

  // Oturum yoksa panel yerine giriş sayfasına gönder (döndükten sonra buraya geri gelir).
  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace(withCallbackUrl(ROUTES.SIGN_IN, `/${locale}${ROUTES.MAIN}`));
    }
  }, [status, router, locale]);

  const { data: dash, isLoading: dashLoading } = useSWR<DashboardData>("/api/dashboard", fetcher, {
    revalidateOnFocus: true,
  });
  const { data: projects, isLoading: projectsLoading } = useSWR<Project[]>("/api/project", fetcher, {
    revalidateOnFocus: true,
  });

  const fmtDate = useMemo(
    () => new Intl.DateTimeFormat(locale, { month: "short", day: "numeric" }),
    [locale],
  );
  const rtf = useMemo(() => new Intl.RelativeTimeFormat(locale, { numeric: "auto" }), [locale]);

  const relative = (iso: string) => {
    const diff = new Date(iso).getTime() - Date.now();
    const abs = Math.abs(diff);
    if (abs < 60 * 1000) return rtf.format(0, "minute");
    if (abs < 60 * 60 * 1000) return rtf.format(Math.round(diff / 60000), "minute");
    if (abs < DAY) return rtf.format(Math.round(diff / 3600000), "hour");
    return rtf.format(Math.round(diff / DAY), "day");
  };

  const groups = useMemo(() => {
    const today = startOfDay(new Date());
    const weekEnd = new Date(today.getTime() + 7 * DAY);
    const out = { overdue: [] as MyIssue[], week: [] as MyIssue[], later: [] as MyIssue[], none: [] as MyIssue[] };
    for (const issue of dash?.myIssues ?? []) {
      if (!issue.dueDate) out.none.push(issue);
      else {
        const due = startOfDay(new Date(issue.dueDate));
        if (due < today) out.overdue.push(issue);
        else if (due <= weekEnd) out.week.push(issue);
        else out.later.push(issue);
      }
    }
    return out;
  }, [dash]);

  if (status !== "authenticated" || dashLoading || projectsLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background">
        <Spinner className="size-5 text-muted-foreground" />
        <p className="text-xs uppercase tracking-wide text-muted-foreground">{t("loading")}</p>
      </div>
    );
  }

  const userName = session?.user?.name || t("defaultUser");
  const hasProjects = !!projects && projects.length > 0;
  const openCount = dash?.myIssues.length ?? 0;
  const overdueCount = groups.overdue.length;
  const weekCount = groups.week.length;

  const todayLabel = new Intl.DateTimeFormat(locale, {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(new Date());

  const rise = (i: number) =>
    reduce
      ? {}
      : {
          initial: { opacity: 0, y: 10 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.45, delay: 0.06 * i, ease: [0.22, 1, 0.36, 1] as const },
        };

  /* ---------- Hiç proje yok: sade başlangıç ---------- */
  if (!hasProjects) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <div className="mx-auto flex max-w-6xl flex-col items-center px-6 py-24 text-center">
          <motion.div {...rise(0)} className="mb-8 flex w-full justify-center">
            <EmptyStackArt />
          </motion.div>
          <motion.h1 {...rise(1)} className="mb-2 text-xl font-semibold tracking-tight">
            {t("empty.title")}
          </motion.h1>
          <motion.p {...rise(2)} className="mb-8 max-w-sm text-sm text-muted-foreground">
            {t("empty.description")}
          </motion.p>
          <motion.div {...rise(3)} className="flex w-full max-w-sm flex-col gap-3 sm:flex-row">
            <Link
              href={ROUTES.CREATE_PROJECT}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <Plus className="h-4 w-4" />
              {t("createProject")}
            </Link>
            <Link
              href={ROUTES.PROFILE}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-md border border-border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted/50"
            >
              <Settings className="h-4 w-4" />
              {t("empty.profile")}
            </Link>
          </motion.div>
        </div>
      </div>
    );
  }

  const stats = [
    { key: "open", value: openCount, tone: "" },
    { key: "overdue", value: overdueCount, tone: overdueCount > 0 ? "text-rose-500" : "" },
    { key: "week", value: weekCount, tone: "" },
    { key: "done", value: dash?.doneThisWeek ?? 0, tone: "" },
  ] as const;

  const taskGroups = [
    { key: "overdue", items: groups.overdue, tone: "text-rose-500" },
    { key: "week", items: groups.week, tone: "text-foreground" },
    { key: "later", items: groups.later, tone: "text-muted-foreground" },
    { key: "none", items: groups.none, tone: "text-muted-foreground" },
  ].filter((g) => g.items.length > 0);

  const VISIBLE_TASKS = 12;
  let shown = 0;

  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/20">
      <div className="mx-auto flex max-w-6xl flex-col gap-12 px-6 py-12 md:py-16">
        {/* ---------- Başlık ---------- */}
        <motion.header {...rise(0)} className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="mb-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">{todayLabel}</p>
            <h1 className="text-2xl font-semibold tracking-tight">{t("greeting", { name: userName })}</h1>
            <p className="mt-1.5 text-sm text-muted-foreground">
              {openCount === 0
                ? t("summary.clear")
                : overdueCount > 0
                  ? t("summary.overdue", { open: openCount, overdue: overdueCount })
                  : t("summary.open", { open: openCount })}
            </p>
          </div>
          <Link
            href={ROUTES.CREATE_PROJECT}
            className="inline-flex w-fit items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" />
            {t("createProject")}
          </Link>
        </motion.header>

        {/* ---------- Sayılar: kutusuz şerit ---------- */}
        <motion.dl
          {...rise(1)}
          className="grid grid-cols-2 border-y border-border/60 md:grid-cols-4 md:divide-x md:divide-border/60"
        >
          {stats.map((s, i) => (
            <div
              key={s.key}
              className={cn("flex flex-col gap-1 px-0 py-5 md:px-6", i === 0 && "md:pl-0", i % 2 === 1 && "pl-6 md:pl-6")}
            >
              <dt className="order-2 text-xs text-muted-foreground">{t(`stats.${s.key}`)}</dt>
              <dd className={cn("order-1 text-3xl font-semibold tabular-nums tracking-tight", s.tone)}>
                <CountUp to={s.value} duration={1.1} />
              </dd>
            </div>
          ))}
        </motion.dl>

        {/* ---------- Ana alan ---------- */}
        <div className="grid grid-cols-[minmax(0,1fr)] gap-x-16 gap-y-14 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          {/* Görevlerim */}
          <motion.section {...rise(2)}>
            <SectionHeading>{t("tasks.title")}</SectionHeading>

            {taskGroups.length === 0 ? (
              <p className="py-6 text-sm text-muted-foreground">{t("tasks.empty")}</p>
            ) : (
              <div className="flex flex-col gap-7">
                {taskGroups.map((group) => {
                  const items = group.items.slice(0, Math.max(0, VISIBLE_TASKS - shown));
                  shown += items.length;
                  if (items.length === 0) return null;
                  return (
                    <div key={group.key}>
                      <p className={cn("mb-1 text-[11px] font-semibold uppercase tracking-wider", group.tone)}>
                        {t(`tasks.groups.${group.key}`)}
                        <span className="ml-2 font-normal text-muted-foreground">{group.items.length}</span>
                      </p>
                      <ul className="divide-y divide-border/40">
                        {items.map((issue) => {
                          const isOverdue = group.key === "overdue";
                          return (
                            <li key={issue.id}>
                              <Link
                                href={ROUTES.PROJECTS.DETAILS(issue.project.id)}
                                className="group -mx-2 flex items-center gap-4 rounded-md px-2 py-2.5 transition-colors hover:bg-muted/40"
                              >
                                <span className="w-16 shrink-0 truncate font-mono text-[11px] text-muted-foreground">
                                  {issue.project.projectKey}-{issue.number}
                                </span>
                                <span className="min-w-0 flex-1 truncate text-sm group-hover:text-primary">
                                  {issue.title}
                                </span>
                                <PriorityMark priority={issue.priority} hideLabel className="shrink-0 xl:hidden" />
                                <PriorityMark priority={issue.priority} className="hidden shrink-0 xl:inline-flex" />
                                <span
                                  className={cn(
                                    "w-14 shrink-0 text-right text-xs tabular-nums",
                                    isOverdue ? "font-medium text-rose-500" : "text-muted-foreground",
                                  )}
                                >
                                  {issue.dueDate ? fmtDate.format(new Date(issue.dueDate)) : "—"}
                                </span>
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  );
                })}
                {openCount > VISIBLE_TASKS && (
                  <p className="text-xs text-muted-foreground">{t("tasks.more", { count: openCount - VISIBLE_TASKS })}</p>
                )}
              </div>
            )}
          </motion.section>

          {/* Sağ sütun */}
          <div className="flex flex-col gap-12">
            <motion.section {...rise(3)}>
              <SectionHeading>{t("sprints.title")}</SectionHeading>
              {!dash || dash.activeSprints.length === 0 ? (
                <p className="py-2 text-sm text-muted-foreground">{t("sprints.empty")}</p>
              ) : (
                <ul className="flex flex-col gap-5">
                  {dash.activeSprints.map((sprint) => {
                    const pct = sprint.total ? Math.round((sprint.done / sprint.total) * 100) : 0;
                    const daysLeft = sprint.endDate
                      ? Math.ceil((startOfDay(new Date(sprint.endDate)).getTime() - startOfDay(new Date()).getTime()) / DAY)
                      : null;
                    return (
                      <li key={sprint.id}>
                        <Link href={ROUTES.PROJECTS.DETAILS(sprint.project.id)} className="group block">
                          <div className="mb-2 flex items-baseline justify-between gap-3">
                            <span className="truncate text-sm font-medium group-hover:text-primary">{sprint.name}</span>
                            <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                              {sprint.project.projectKey}
                            </span>
                          </div>
                          <div className="h-1 w-full overflow-hidden rounded-full bg-secondary/70">
                            <motion.div
                              className="h-full rounded-full bg-primary"
                              initial={reduce ? false : { width: 0 }}
                              animate={{ width: `${pct}%` }}
                              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                            />
                          </div>
                          <p className="mt-1.5 flex justify-between text-[11px] text-muted-foreground">
                            <span>{t("sprints.progress", { done: sprint.done, total: sprint.total })}</span>
                            {daysLeft !== null && (
                              <span className={cn(daysLeft < 0 && "text-rose-500")}>
                                {daysLeft < 0
                                  ? t("sprints.overdue", { count: Math.abs(daysLeft) })
                                  : t("sprints.daysLeft", { count: daysLeft })}
                              </span>
                            )}
                          </p>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </motion.section>

            <motion.section {...rise(4)}>
              <SectionHeading>{t("activity.title")}</SectionHeading>
              {!dash || dash.activities.length === 0 ? (
                <p className="py-2 text-sm text-muted-foreground">{t("activity.empty")}</p>
              ) : (
                <ul className="flex flex-col gap-4">
                  {dash.activities.map((a) => {
                    const known = (ACTIVITY_TYPES as readonly string[]).includes(a.type);
                    return (
                      <li key={a.id} className="flex items-start gap-3">
                        <Avatar className="mt-0.5 h-6 w-6 shrink-0">
                          <AvatarImage src={a.user.image ?? undefined} alt={a.user.name ?? undefined} />
                          <AvatarFallback className="bg-muted text-[10px] font-medium text-muted-foreground">
                            {a.user.name ? a.user.name.charAt(0).toUpperCase() : "?"}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1 text-sm leading-snug">
                          <p>
                            <span className="font-medium">{a.user.name ?? t("activity.someone")}</span>{" "}
                            <span className="text-muted-foreground">
                              {known ? t(`activity.types.${a.type}`) : t("activity.types.ISSUE_UPDATED")}
                            </span>
                          </p>
                          <Link
                            href={ROUTES.PROJECTS.DETAILS(a.project.id)}
                            className="block truncate text-xs text-muted-foreground transition-colors hover:text-foreground"
                          >
                            <span className="font-mono">
                              {a.project.projectKey}-{a.issue.number}
                            </span>{" "}
                            {a.issue.title}
                          </Link>
                        </div>
                        <span className="shrink-0 text-[11px] text-muted-foreground">{relative(a.createdAt)}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </motion.section>
          </div>
        </div>

        {/* ---------- Projelerim ---------- */}
        <motion.section {...rise(5)}>
          <SectionHeading
            action={
              <Link
                href={ROUTES.PROJECTS.LIST}
                className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                {t("projects.viewAll")} <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            }
          >
            {t("projects.title")}
          </SectionHeading>
          <ul className="divide-y divide-border/40">
            {projects!.slice(0, 5).map((project) => {
              const pct = calculateProjectProgress(project);
              const open = (project.issues ?? []).filter((i) => i.status !== "DONE" && i.status !== "CANCELLED").length;
              const memberCount = project._count?.members ?? project.members.length;
              return (
                <li key={project.id}>
                  <Link
                    href={ROUTES.PROJECTS.DETAILS(project.id)}
                    className="group -mx-2 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-5 rounded-md px-2 py-3 transition-colors hover:bg-muted/40 md:grid-cols-[auto_minmax(0,1.2fr)_minmax(0,1fr)_auto_auto]"
                  >
                    <ProjectAvatar
                      image={project.image}
                      icon={project.icon}
                      color={project.color}
                      name={project.projectName}
                      size="xs"
                    />
                    <span className="flex min-w-0 items-baseline gap-3">
                      <span className="truncate text-sm font-medium group-hover:text-primary">{project.projectName}</span>
                      <span className="hidden shrink-0 font-mono text-[11px] text-muted-foreground sm:inline">{project.projectKey}</span>
                    </span>
                    <span className="hidden items-center gap-3 md:flex">
                      <span className="h-1 flex-1 overflow-hidden rounded-full bg-secondary/70">
                        <span className="block h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                      </span>
                      <span className="w-9 text-right text-xs tabular-nums text-muted-foreground">{pct}%</span>
                    </span>
                    <span className="hidden text-xs text-muted-foreground md:block">{t("projects.open", { count: open })}</span>
                    <span className="text-xs text-muted-foreground">{t("projects.members", { count: memberCount })}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </motion.section>
      </div>
    </div>
  );
}
