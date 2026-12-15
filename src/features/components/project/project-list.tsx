"use client";

import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import { useFormatter, useTranslations } from "next-intl";
import {
  AlertCircle,
  Crown,
  FolderPlus,
  LayoutGrid,
  List as ListIcon,
  Plus,
  SearchIcon,
  ShieldCheck,
  User as UserIcon,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ProjectAvatar } from "@/components/project-icon";
import { Link, useRouter } from "@/i18n/routing";
import { ROUTES } from "@/constants/routest";
import { cn, getInitials } from "@/lib/utils";
import { Project } from "@/types/project";
import { FavoriteButton } from "./favorite-button";

type Filter = "all" | "favorites" | "owned" | "joined";
type Sort = "updated" | "name" | "tasks" | "progress";
type View = "grid" | "list";

const fetcher = (url: string) => fetch(url).then((r) => r.json());
const VIEW_KEY = "planora:projects-view";

/** Bir projenin görev istatistikleri (iptal edilenler ilerlemeye sayılmaz). */
function getStats(project: Project) {
  const issues = project.issues ?? [];
  const active = issues.filter((i) => i.status !== "CANCELLED");
  const done = active.filter((i) => i.status === "DONE").length;
  const now = Date.now();
  const overdue = active.filter(
    (i) => i.status !== "DONE" && i.dueDate && new Date(i.dueDate).getTime() < now,
  ).length;
  const total = active.length;
  return { total, done, open: total - done, overdue, percent: total ? Math.round((done / total) * 100) : 0 };
}

function RoleBadge({ role }: { role?: "OWNER" | "ADMIN" | "MEMBER" }) {
  const t = useTranslations("ProjectList.roles");
  if (role === "OWNER")
    return (
      <Badge className="h-5 gap-1 border-amber-200 bg-amber-100 px-1.5 text-[10px] text-amber-700 hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-400">
        <Crown className="h-2.5 w-2.5" /> {t("OWNER")}
      </Badge>
    );
  if (role === "ADMIN")
    return (
      <Badge className="h-5 gap-1 border-blue-200 bg-blue-100 px-1.5 text-[10px] text-blue-700 hover:bg-blue-100 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-400">
        <ShieldCheck className="h-2.5 w-2.5" /> {t("ADMIN")}
      </Badge>
    );
  return (
    <Badge variant="secondary" className="h-5 gap-1 px-1.5 text-[10px]">
      <UserIcon className="h-2.5 w-2.5" /> {t("MEMBER")}
    </Badge>
  );
}

function MemberStack({ project }: { project: Project }) {
  const members = (project.members ?? []).slice(0, 4);
  const total = project._count?.members ?? project.members?.length ?? 0;
  const extra = total - members.length;
  return (
    <div className="flex items-center -space-x-2">
      {members.map((m) => (
        <Avatar key={m.id} className="h-6 w-6 border-2 border-background">
          <AvatarImage src={m.user?.image || ""} />
          <AvatarFallback className="bg-primary/10 text-[9px]">{getInitials(m.user?.name || "")}</AvatarFallback>
        </Avatar>
      ))}
      {extra > 0 && (
        <div className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-background bg-muted text-[9px] font-medium">
          +{extra}
        </div>
      )}
    </div>
  );
}

function ProgressBar({ percent, done }: { percent: number; done: boolean }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-muted">
      <div
        className={cn("h-full rounded-full transition-all duration-500", done ? "bg-emerald-500" : "bg-primary")}
        style={{ width: `${percent}%` }}
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      />
    </div>
  );
}

function ProjectCard({ project, isFavorite }: { project: Project; isFavorite: boolean }) {
  const t = useTranslations("ProjectList.card");
  const format = useFormatter();
  const s = getStats(project);

  return (
    <article className="group relative flex flex-col gap-4 rounded-2xl border bg-card p-5 text-card-foreground shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md">
      <div className="flex items-start gap-3">
        <ProjectAvatar image={project.image} icon={project.icon} color={project.color} name={project.projectName} size="lg" />
        <div className="min-w-0 flex-1 space-y-1">
          <Link
            href={ROUTES.PROJECTS.DETAILS(project.id)}
            className="block truncate font-semibold leading-tight after:absolute after:inset-0 after:rounded-2xl after:content-[''] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
          >
            {project.projectName}
          </Link>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground">
              {project.projectKey}
            </span>
            <RoleBadge role={project.myRole} />
          </div>
        </div>
        <div className="relative z-10 -mr-2 -mt-2">
          <FavoriteButton projectId={project.id} isFavorited={isFavorite} />
        </div>
      </div>

      <div className="space-y-2">
        <ProgressBar percent={s.percent} done={s.total > 0 && s.percent === 100} />
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>{s.total ? t("progress", { done: s.done, total: s.total }) : t("noTasks")}</span>
          {s.total > 0 && <span className="font-medium text-foreground">%{s.percent}</span>}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        {s.open > 0 && <span className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground">{t("open", { count: s.open })}</span>}
        {s.overdue > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 font-medium text-destructive">
            <AlertCircle className="h-3 w-3" />
            {t("overdue", { count: s.overdue })}
          </span>
        )}
      </div>

      <div className="mt-auto flex items-center justify-between border-t pt-3">
        <MemberStack project={project} />
        <span className="text-[11px] text-muted-foreground">
          {t("updated", { time: format.relativeTime(new Date(project.updatedAt)) })}
        </span>
      </div>
    </article>
  );
}

function ProjectRow({ project, isFavorite }: { project: Project; isFavorite: boolean }) {
  const t = useTranslations("ProjectList.card");
  const format = useFormatter();
  const s = getStats(project);

  return (
    <div className="group relative flex items-center gap-4 p-3.5 transition-colors hover:bg-muted/40">
      <ProjectAvatar image={project.image} icon={project.icon} color={project.color} name={project.projectName} size="sm" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={ROUTES.PROJECTS.DETAILS(project.id)}
            className="truncate text-sm font-semibold after:absolute after:inset-0 after:content-['']"
          >
            {project.projectName}
          </Link>
          <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">{project.projectKey}</span>
          <RoleBadge role={project.myRole} />
        </div>
        <p className="truncate text-xs text-muted-foreground">
          {t("lead", { name: project.owner?.name ?? "—" })} · {t("updated", { time: format.relativeTime(new Date(project.updatedAt)) })}
        </p>
      </div>
      <div className="hidden w-44 space-y-1 md:block">
        <ProgressBar percent={s.percent} done={s.total > 0 && s.percent === 100} />
        <p className="text-[11px] text-muted-foreground">
          {s.total ? t("progress", { done: s.done, total: s.total }) : t("noTasks")}
        </p>
      </div>
      {s.overdue > 0 && (
        <span className="hidden items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-medium text-destructive sm:inline-flex">
          <AlertCircle className="h-3 w-3" />
          {s.overdue}
        </span>
      )}
      <div className="hidden lg:block">
        <MemberStack project={project} />
      </div>
      <div className="relative z-10">
        <FavoriteButton projectId={project.id} isFavorited={isFavorite} />
      </div>
    </div>
  );
}

export const ProjectList = ({ projects }: { projects: Project[] }) => {
  const router = useRouter();
  const t = useTranslations("ProjectList");
  const { data: me } = useSWR("/api/profile", fetcher, {
    revalidateOnFocus: false,
    revalidateIfStale: false,
  });

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("updated");
  const [view, setView] = useState<View>("grid");

  useEffect(() => {
    const saved = window.localStorage.getItem(VIEW_KEY);
    if (saved === "grid" || saved === "list") setView(saved);
  }, []);
  const changeView = (v: View) => {
    setView(v);
    window.localStorage.setItem(VIEW_KEY, v);
  };

  const favoriteIds = useMemo(
    () => new Set<string>((me?.favoriteProjects ?? []).map((f: { project: { id: string } }) => String(f.project.id))),
    [me],
  );
  const isFav = (p: Project) => (me ? favoriteIds.has(String(p.id)) : !!p.isFavorite);

  const visible = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    const list = projects.filter((p) => {
      if (filter === "favorites" && !isFav(p)) return false;
      if (filter === "owned" && p.myRole !== "OWNER") return false;
      if (filter === "joined" && p.myRole === "OWNER") return false;
      if (!q) return true;
      return (
        p.projectName?.toLocaleLowerCase().includes(q) ||
        p.projectKey?.toLocaleLowerCase().includes(q) ||
        p.owner?.name?.toLocaleLowerCase().includes(q)
      );
    });
    const cmp: Record<Sort, (a: Project, b: Project) => number> = {
      updated: (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      name: (a, b) => a.projectName.localeCompare(b.projectName),
      tasks: (a, b) => getStats(b).open - getStats(a).open,
      progress: (a, b) => getStats(b).percent - getStats(a).percent,
    };
    // Favoriler her sıralamada üstte durur.
    return [...list].sort((a, b) => Number(isFav(b)) - Number(isFav(a)) || cmp[sort](a, b));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projects, query, filter, sort, favoriteIds, me]);

  const counts = useMemo(
    () => ({
      all: projects.length,
      favorites: projects.filter(isFav).length,
      owned: projects.filter((p) => p.myRole === "OWNER").length,
      joined: projects.filter((p) => p.myRole !== "OWNER").length,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [projects, favoriteIds, me],
  );

  const filterOptions: { key: Filter; label: string }[] = [
    { key: "all", label: t("filters.all") },
    { key: "favorites", label: t("filters.favorites") },
    { key: "owned", label: t("filters.owned") },
    { key: "joined", label: t("filters.joined") },
  ];
  const filtering = query.trim() !== "" || filter !== "all";

  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-6 p-6 md:p-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">{t("title")}</h1>
          <p className="text-sm text-muted-foreground">
            {filtering
              ? t("subtitleFiltered", { shown: visible.length, count: projects.length })
              : t("subtitle", { count: projects.length })}
          </p>
        </div>
        <Button onClick={() => router.push(ROUTES.CREATE_PROJECT)} className="gap-2">
          <Plus className="h-4 w-4" />
          {t("createButton")}
        </Button>
      </header>

      {projects.length === 0 ? (
        <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed py-20 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <FolderPlus className="h-7 w-7" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-semibold">{t("empty.title")}</h2>
            <p className="max-w-sm text-sm text-muted-foreground">{t("empty.description")}</p>
          </div>
          <Button onClick={() => router.push(ROUTES.CREATE_PROJECT)} className="gap-2">
            <Plus className="h-4 w-4" />
            {t("empty.cta")}
          </Button>
        </div>
      ) : (
        <>
          {/* Araç çubuğu */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              {filterOptions.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setFilter(f.key)}
                  aria-pressed={filter === f.key}
                  className={cn(
                    "cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                    filter === f.key ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted",
                  )}
                >
                  {f.label} <span className="ml-1 opacity-70">{counts[f.key]}</span>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-64">
                <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("searchPlaceholder")} className="pl-9" />
              </div>
              <Select value={sort} onValueChange={(v) => setSort(v as Sort)}>
                <SelectTrigger className="w-44" aria-label={t("sort.label")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="updated">{t("sort.updated")}</SelectItem>
                  <SelectItem value="name">{t("sort.name")}</SelectItem>
                  <SelectItem value="tasks">{t("sort.tasks")}</SelectItem>
                  <SelectItem value="progress">{t("sort.progress")}</SelectItem>
                </SelectContent>
              </Select>
              <div className="inline-flex rounded-lg border p-0.5">
                {([["grid", LayoutGrid, t("view.grid")], ["list", ListIcon, t("view.list")]] as const).map(([v, Icon, label]) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => changeView(v)}
                    aria-label={label}
                    title={label}
                    aria-pressed={view === v}
                    className={cn(
                      "cursor-pointer rounded-md p-1.5 transition-colors",
                      view === v ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </button>
                ))}
              </div>
            </div>
          </div>

          {visible.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed py-16 text-center">
              <SearchIcon className="h-8 w-8 text-muted-foreground/50" />
              <div className="space-y-1">
                <h2 className="font-semibold">{t("noResults.title")}</h2>
                <p className="text-sm text-muted-foreground">{t("noResults.description")}</p>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => {
                  setQuery("");
                  setFilter("all");
                }}
              >
                <X className="h-3.5 w-3.5" />
                {t("noResults.clear")}
              </Button>
            </div>
          ) : view === "grid" ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {visible.map((p) => (
                <ProjectCard key={p.id} project={p} isFavorite={isFav(p)} />
              ))}
            </div>
          ) : (
            <div className="divide-y overflow-hidden rounded-xl border bg-card">
              {visible.map((p) => (
                <ProjectRow key={p.id} project={p} isFavorite={isFav(p)} />
              ))}
            </div>
          )}
        </>
      )}
    </main>
  );
};
