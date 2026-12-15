"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Archive, ChevronDown, Search } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import Collapse from "@/components/Collapse";
import CountUp from "@/components/CountUp";
import { cn, getInitials } from "@/lib/utils";
import { STATUS_DOT } from "@/features/components/project/timeline/timeline-styles";
import { Issue, Project, Sprint } from "@/types/project";

type SprintRow = { sprint: Sprint; issues: Issue[]; done: number; pct: number };

export default function ArchiveTab({ project }: { project: Project }) {
  const t = useTranslations("ProjectDetails");
  const locale = useLocale();
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const rows = useMemo<SprintRow[]>(() => {
    const all = project.issues || [];
    return (project.sprints || [])
      .filter((s: Sprint) => s.status === "COMPLETED")
      .map((sprint) => {
        const issues = sprint.issues?.length
          ? sprint.issues
          : all.filter((i) => i.sprintId === sprint.id);
        const done = issues.filter((i) => i.status === "DONE").length;
        return { sprint, issues, done, pct: issues.length ? Math.round((done / issues.length) * 100) : 0 };
      });
  }, [project.sprints, project.issues]);

  const totals = useMemo(() => {
    const tasks = rows.reduce((n, r) => n + r.issues.length, 0);
    const done = rows.reduce((n, r) => n + r.done, 0);
    return { tasks, done, pct: tasks ? Math.round((done / tasks) * 100) : 0 };
  }, [rows]);

  const groups = useMemo(() => {
    const monthFmt = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" });
    const q = query.trim().toLocaleLowerCase();
    const map = new Map<string, { label: string; time: number; rows: SprintRow[] }>();
    rows
      .filter((r) => !q || r.sprint.name.toLocaleLowerCase().includes(q))
      .forEach((r) => {
        const date = r.sprint.endDate ?? r.sprint.startDate;
        const d = date ? new Date(date) : null;
        const key = d ? `${d.getFullYear()}-${d.getMonth()}` : "none";
        const g = map.get(key) ?? {
          label: d ? monthFmt.format(d) : t("views.archive.unknownMonth"),
          time: d ? d.getTime() : 0,
          rows: [],
        };
        g.rows.push(r);
        map.set(key, g);
      });
    return [...map.values()].sort((a, b) => b.time - a.time);
  }, [rows, query, locale, t]);

  const dateFmt = useMemo(
    () => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" }),
    [locale],
  );
  const range = (s: Sprint) => {
    const a = s.startDate ? dateFmt.format(new Date(s.startDate)) : null;
    const b = s.endDate ? dateFmt.format(new Date(s.endDate)) : null;
    return a && b ? `${a} – ${b}` : (a ?? b ?? t("views.archive.noDates"));
  };

  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center px-6 py-24 text-center">
        <Archive className="mb-3 h-5 w-5 text-muted-foreground" />
        <p className="text-sm font-medium text-foreground">{t("views.archive.emptyTitle")}</p>
        <p className="mt-1 text-sm text-muted-foreground">{t("views.archive.emptyDescription")}</p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl">
      {/* Özet: backlog sayfasındaki sayı şeridiyle aynı dil */}
      <dl className="flex flex-wrap gap-x-12 gap-y-4 border-b border-border pb-6">
        <Stat label={t("views.archive.statSprints")}>
          <CountUp to={rows.length} duration={0.8} trigger="load" />
        </Stat>
        <Stat label={t("views.archive.statDone")}>
          <CountUp to={totals.done} duration={0.8} trigger="load" />
          <span className="text-lg font-normal text-muted-foreground"> / {totals.tasks}</span>
        </Stat>
        <Stat label={t("views.archive.statCompletion")}>
          <CountUp to={totals.pct} duration={0.8} trigger="load" />
          <span className="text-lg font-normal text-muted-foreground">%</span>
        </Stat>
      </dl>

      <div className="relative my-5 w-full sm:max-w-xs">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("views.archive.searchPlaceholder")}
          className="h-9 pl-9"
        />
      </div>

      {groups.length === 0 ? (
        <p className="border-t border-border py-12 text-center text-sm text-muted-foreground">
          {t("views.archive.noResults")}
        </p>
      ) : (
        <div className="flex flex-col gap-8">
          {groups.map((group) => (
            <section key={group.label}>
              <h3 className="pb-2 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
                {group.label}
              </h3>
              <ul className="border-t border-border">
                {group.rows.map(({ sprint, issues, done, pct }) => {
                  const expanded = openId === sprint.id;
                  return (
                    <li key={sprint.id} className="border-b border-border">
                      <button
                        type="button"
                        aria-expanded={expanded}
                        onClick={() => setOpenId(expanded ? null : sprint.id)}
                        className="group flex w-full cursor-pointer items-center gap-4 py-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-foreground transition-transform duration-200 group-hover:translate-x-0.5">
                            {sprint.name}
                          </span>
                          <span className="block text-xs text-muted-foreground">{range(sprint)}</span>
                        </span>

                        <span className="hidden w-40 shrink-0 sm:block" aria-hidden>
                          <span className="block h-1 w-full overflow-hidden rounded-full bg-muted">
                            <span
                              className="block h-full rounded-full bg-foreground/70 transition-[width] duration-700"
                              style={{ width: `${pct}%` }}
                            />
                          </span>
                        </span>
                        <span className="w-16 shrink-0 text-right text-sm tabular-nums text-muted-foreground">
                          <span className="text-foreground">{done}</span>/{issues.length}
                        </span>
                        <ChevronDown
                          className={cn(
                            "h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-300",
                            expanded && "rotate-180",
                          )}
                        />
                      </button>

                      <Collapse open={expanded}>
                        <div className="pb-4">
                          {sprint.goal && (
                            <p className="pb-3 text-sm text-muted-foreground">
                              <span className="text-foreground">{t("views.archive.goalLabel")}:</span> {sprint.goal}
                            </p>
                          )}
                          {issues.length === 0 ? (
                            <p className="text-sm text-muted-foreground">{t("views.archive.noTasks")}</p>
                          ) : (
                            <ul className="divide-y divide-border/60">
                              {issues.map((issue) => (
                                <li key={issue.id} className="flex items-center gap-3 py-2 text-sm">
                                  <span className={cn("h-2 w-2 shrink-0 rounded-full", STATUS_DOT[issue.status])} />
                                  <span
                                    className={cn(
                                      "min-w-0 flex-1 truncate",
                                      issue.status === "CANCELLED"
                                        ? "text-muted-foreground line-through"
                                        : "text-foreground",
                                    )}
                                  >
                                    {issue.title}
                                  </span>
                                  <span className="hidden shrink-0 text-xs text-muted-foreground sm:block">
                                    {t(`views.taskStatus.${issue.status}`)}
                                  </span>
                                  {issue.assignee ? (
                                    <Avatar className="h-5 w-5 shrink-0">
                                      <AvatarImage src={issue.assignee.image || ""} referrerPolicy="no-referrer" alt="" />
                                      <AvatarFallback className="bg-muted text-[9px] text-muted-foreground">
                                        {getInitials(issue.assignee.name || "")}
                                      </AvatarFallback>
                                    </Avatar>
                                  ) : (
                                    <span className="h-5 w-5 shrink-0" />
                                  )}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </Collapse>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dd className="order-first text-3xl font-semibold tabular-nums tracking-tight text-foreground">{children}</dd>
      <dt className="mt-1 text-sm text-muted-foreground">{label}</dt>
    </div>
  );
}
