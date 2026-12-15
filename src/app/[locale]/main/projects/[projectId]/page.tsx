"use client";

import { use, useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import Image from "next/image";
import { Link, useRouter } from "@/i18n/routing";
import useSWR from "swr";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { ProjectAvatar } from "@/components/project-icon";
import {
  ListTodo,
  KanbanSquare,
  CalendarDays,
  LayoutDashboard,
  Archive,
  Users,
} from "lucide-react";
import dynamic from "next/dynamic";
import { cn } from "@/lib/utils";

// Varsayılan sekme backlog'dur; diğer sekmelerin kodu (sürükle-bırak, zaman çizelgesi vb.)
// sadece o sekme açıldığında indirilir. Böylece proje sayfası ilk açılışta daha hızlı yüklenir.
const tabLoading = () => (
  <div className="flex justify-center py-12">
    <Spinner className="size-6 text-muted-foreground" />
  </div>
);
const BoardView = dynamic(() => import("@/features/components/project/tabs/board-view"), { loading: tabLoading });
const ProjectSummary = dynamic(() => import("@/features/components/project/tabs/project-summary"), { loading: tabLoading });
const TimelineView = dynamic(() => import("@/features/components/project/tabs/timeline-view"), { loading: tabLoading });
const TeamMembers = dynamic(() => import("@/features/components/project/tabs/team-members"), { loading: tabLoading });
const ArchiveTab = dynamic(() => import("@/features/components/project/tabs/archive-tab"), { loading: tabLoading });
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Spinner } from "@/components/ui/spinner";
import BacklogView from "@/features/components/project/backlog/backlog-view";
import { FavoriteButton } from "@/features/components/project/favorite-button";
import { AddMemberDialog } from "@/features/components/project/project-data/add-member-dialog";
import { ProjectActions } from "@/features/components/project/proejct-actions/actions";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Issue, Project } from "@/types/project";
import { ROUTES } from "@/constants/routest";

const PROJECT_TABS = ["overview", "timeline", "backlog", "board", "team", "archive"];

// --- 1. Helper Bileşen: Circular Progress ---
const CircularProgress = ({
  value,
  total,
}: {
  value: number;
  total: number;
}) => {
  const t = useTranslations("ProjectDetails");
  const percentage = total > 0 ? Math.round((value / total) * 100) : 0;
  const radius = 12;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;

  return (
    <div className="hidden md:flex items-center gap-3 rounded-full border border-border bg-card px-4 py-1.5 ml-4 shadow-sm transition-colors">
      <div className="relative h-8 w-8">
        <svg className="h-full w-full -rotate-90 transform" viewBox="0 0 36 36">
          <circle
            cx="18"
            cy="18"
            r={radius}
            fill="transparent"
            className="stroke-muted transition-colors"
            strokeWidth="3"
          />
          <circle
            cx="18"
            cy="18"
            r={radius}
            fill="transparent"
            className="stroke-primary transition-colors"
            strokeWidth="3"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
          />
        </svg>
      </div>
      <div className="flex flex-col">
        <span className="text-xs font-bold text-foreground leading-tight">
          %{percentage} {t("views.overview.completed")}
        </span>
        <span className="text-[10px] text-muted-foreground font-medium leading-tight">
          {value}/{total} {t("views.overview.totalTasks")}
        </span>
      </div>
    </div>
  );
};

// --- 2. Sayfa fetcher ---
const fetcher = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error("Project not found");
  return res.json();
};

interface ProjectDetailsPageProps {
  params: Promise<{ projectId: string }>;
}

export default function ProjectDetailsPage({
  params,
}: ProjectDetailsPageProps) {
  const router = useRouter();
  const locale = useLocale();
  const { projectId } = use(params);
  const t = useTranslations("ProjectDetails");
  const { status } = useSession();
  const authRedirectAttemptedRef = useRef(false);
  const [joinSuccess, setJoinSuccess] = useState(false);
  // Aktif sekme adreste (?tab=team) tutulur: yenileyince ve link paylaşınca aynı sekme açılır.
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState(() => {
    const q = searchParams.get("tab");
    return q && PROJECT_TABS.includes(q) ? q : "backlog";
  });
  const changeTab = (value: string) => {
    setActiveTab(value);
    const url = new URL(window.location.href);
    if (value === "backlog") url.searchParams.delete("tab");
    else url.searchParams.set("tab", value);
    window.history.replaceState(null, "", url);
  };

  const {
    data: project,
    isLoading,
    error,
  } = useSWR(`/api/project/${projectId}`, fetcher, {
    shouldRetryOnError: false,
    revalidateOnFocus: true,
  });

  useEffect(() => {
    if (!isLoading && (error || !project)) {
      router.replace(ROUTES.PROJECTS.LIST);
    }
  }, [isLoading, error, project, router]);

  useEffect(() => {
    if (status === "loading") return;

    if (status === "unauthenticated") {
      if (authRedirectAttemptedRef.current) return;

      authRedirectAttemptedRef.current = true;

      if (typeof window !== "undefined") {
        // Sadece site içi yol: sign-in sayfası dış adreslere yönlendirmeyi reddeder.
        const callbackUrl = window.location.pathname + window.location.search;
        const signInUrl = `/${locale}/sign-in?callbackUrl=${encodeURIComponent(callbackUrl)}`;
        window.location.replace(signInUrl);
      }

      return;
    }
  }, [status, locale]);

  // Davet sayfasından yeni katılımla gelindiyse (?joined=1) bilgi mesajı göster.
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (new URLSearchParams(window.location.search).get("joined") === "1") {
      setJoinSuccess(true);
    }
  }, []);

  if (status === "unauthenticated") {
    return (
      <div className="flex flex-col h-screen items-center justify-center bg-background space-y-4">
        <Spinner className="size-10 text-primary" />
        <p className="text-sm text-muted-foreground animate-pulse">
          {t("status.loading")}
        </p>
      </div>
    );
  }

  if (isLoading)
    return (
      <div className="flex flex-col h-screen items-center justify-center bg-background space-y-4">
        <Spinner className="size-10 text-primary" />
        <p className="text-sm text-muted-foreground animate-pulse">
          {t("status.loading")}
        </p>
      </div>
    );

  if (error || !project)
    return (
      <div className="flex h-screen items-center justify-center bg-background text-muted-foreground">
        {t("status.notFound")}
      </div>
    );

  // Alt çizgili sekmeler: çerçeve/dolgu yok, aktif çizgi sekmeler arasında kayar.
  const tabTriggerStyle = cn(
    "relative flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap px-1 py-3.5 text-sm font-medium outline-none transition-colors",
    "rounded-none border-0 bg-transparent shadow-none",
    "text-muted-foreground hover:text-foreground",
    "data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none dark:data-[state=active]:bg-transparent dark:data-[state=active]:border-transparent",
    "focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:rounded-md",
    "[&_svg]:h-4 [&_svg]:w-4",
  );

  const tabUnderline = (value: string) =>
    activeTab === value ? (
      <motion.span
        layoutId="project-tab-underline"
        aria-hidden
        className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-foreground"
        transition={{ type: "spring", stiffness: 500, damping: 40 }}
      />
    ) : null;

  const members = project.members || [];
  const displayMembers = members.slice(0, 3);
  const remainingCount = members.length - 3;

  const allIssues = (project.issues || []) as Issue[];
  const backlogCount = allIssues.filter((issue) => !issue.sprintId).length;
  const completedCount = allIssues.filter(
    (issue) => issue.status === "DONE",
  ).length;
  const getInitials = (name?: string | null) => {
    if (!name) return "??";
    return name.substring(0, 2).toUpperCase();
  };

  return (
    <main className="min-h-screen bg-background transition-colors">
      {/* HEADER */}
      <header className="px-8 pt-6 pb-0 bg-background z-20">
        {joinSuccess && (
          <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-300">
            {t("joinSuccess")}
          </div>
        )}

        <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-4">
          <Link
            href={ROUTES.PROJECTS.LIST}
            className="hover:text-foreground transition-colors"
          >
            {t("nav.workspace")}
          </Link>
          <span>/</span>
          <span className="text-foreground">{project.projectKey}</span>
        </div>

        <div className="flex items-start justify-between mb-2">
          {/* SOL TARAFI: Logo, Başlık, İlerleme */}
          <div className="flex items-center gap-4">
            <ProjectAvatar
              image={project.image}
              icon={project.icon}
              color={project.color}
              name={project.projectName}
              size="lg"
            />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold text-foreground tracking-tight leading-none">
                  {project.projectName}
                </h1>
                <FavoriteButton
                  projectId={project.id}
                  isFavorited={project.isFavorited}
                />
              </div>
              <p className="text-xs text-muted-foreground mt-1 font-medium">
                {t("status.updated")}
              </p>
            </div>
            <CircularProgress value={completedCount} total={allIssues.length} />
          </div>

          {/* SAĞ TARAF: Üyeler ve Aksiyon Butonları */}
          <div className="flex items-center gap-3">
            {members.length > 0 && (
              <div className="hidden md:flex items-center -space-x-2 mr-2">
                {displayMembers.map((member: Project["members"][number]) => (
                  <Avatar
                    key={member.id}
                    className="h-8 w-8 border-2 border-background ring-1 ring-border transition-transform hover:z-10 hover:scale-105 cursor-pointer"
                  >
                    <AvatarImage
                      src={member.user.image || ""}
                      referrerPolicy="no-referrer"
                    />
                    <AvatarFallback className="bg-muted text-[10px] text-foreground font-bold">
                      {getInitials(member.user.name)}
                    </AvatarFallback>
                  </Avatar>
                ))}

                {remainingCount > 0 && (
                  <div className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-background bg-muted text-[10px] font-bold text-muted-foreground ring-1 ring-border z-0">
                    +{remainingCount}
                  </div>
                )}
              </div>
            )}

            <AddMemberDialog
              projectId={project.id}
              projectName={project.projectName}
            />
            <ProjectActions
              projectId={project.id}
              projectName={project.projectName}
            />
          </div>
        </div>

        {/* TABS */}
        <div className="mt-4">
          <Tabs
            value={activeTab}
            onValueChange={changeTab}
            className="flex w-full flex-col"
          >
            <div className="w-full overflow-x-auto border-b border-border px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <TabsList className="flex h-auto w-max justify-start gap-6 rounded-none bg-transparent p-0 sm:gap-7">
                <TabsTrigger value="overview" className={tabTriggerStyle}>
                  <LayoutDashboard />{" "}
                  {t("tabs.overview")}
                  {tabUnderline("overview")}
                </TabsTrigger>
                <TabsTrigger value="timeline" className={tabTriggerStyle}>
                  <CalendarDays />{" "}
                  {t("tabs.timeline")}
                  {tabUnderline("timeline")}
                </TabsTrigger>
                <TabsTrigger value="backlog" className={tabTriggerStyle}>
                  <ListTodo /> {t("tabs.backlog")}
                  {backlogCount > 0 && (
                    <span className="ml-1.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-muted px-1.5 text-[10px] font-semibold tabular-nums text-muted-foreground">
                      {backlogCount}
                    </span>
                  )}
                  {tabUnderline("backlog")}
                </TabsTrigger>
                <TabsTrigger value="board" className={tabTriggerStyle}>
                  <KanbanSquare /> {t("tabs.board")}
                  {tabUnderline("board")}
                </TabsTrigger>
                <TabsTrigger value="team" className={tabTriggerStyle}>
                  <Users /> {t("tabs.team")}
                  {tabUnderline("team")}
                </TabsTrigger>
                <TabsTrigger value="archive" className={tabTriggerStyle}>
                  <Archive /> {t("tabs.archive")}
                  {tabUnderline("archive")}
                </TabsTrigger>
              </TabsList>
            </div>

            {/* SEKMELERİN İÇERİĞİ - bg-transparent yapılarak arka plan uyumu sağlandı */}
            <div className="bg-transparent relative">
              <TabsContent
                value="backlog"
                className="h-full m-0 border-none outline-none"
              >
                <div className="flex flex-col h-full overflow-y-auto animate-in fade-in duration-500">
                  <BacklogView
                    project={project}
                    issues={project.issues || []}
                  />
                </div>
              </TabsContent>

              <TabsContent
                value="board"
                className="m-0 overflow-hidden p-6"
              >
                <BoardView project={project} />
              </TabsContent>
              <TabsContent value="overview" className="m-0 p-6">
                <h3 className="mb-4 text-lg font-semibold text-foreground">
                  {t("views.overview.title")}
                </h3>
                <ProjectSummary project={project} />
              </TabsContent>
              <TabsContent value="timeline" className="m-0 p-6">
                <TimelineView project={project} />
              </TabsContent>
              <TabsContent value="team" className="m-0 p-6">
                <div className="space-y-4">
                  <div>
                    <h3 className="mb-2 text-lg font-semibold text-foreground">
                      {t("views.team.title")}
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      {t("views.team.description")}
                    </p>
                  </div>
                  <TeamMembers members={members} issues={project.issues || []} />
                </div>
              </TabsContent>
              <TabsContent value="archive" className="m-0 p-6">
                <ArchiveTab project={project} />
              </TabsContent>
            </div>
          </Tabs>
        </div>
      </header>
    </main>
  );
}
