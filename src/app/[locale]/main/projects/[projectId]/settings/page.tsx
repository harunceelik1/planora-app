"use client";

import { useState, useEffect, use } from "react";
import useSWR from "swr";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { Crown, Info, Link2, Settings, ShieldAlert, ShieldCheck, User as UserIcon, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChangeOwnerDialog } from "@/features/components/project/project-data/change-owner-dialog";
import { ProjectIconPicker } from "@/features/components/project/project-data/project-icon-picker";
import { MembersList } from "@/features/components/project/member-list";
import { InvitesCard } from "@/features/components/project/invites-card";
import { DangerZone } from "@/features/components/project/danger-zone";
import { useUpdateProject } from "@/hooks/useUpdateProject";
import { DEFAULT_PROJECT_COLOR } from "@/constants/project";
import { cn } from "@/lib/utils";

interface SettingsPageProps {
  params: Promise<{ projectId: string }>;
}

const fetcher = (url: string) => fetch(url).then((res) => res.json());

export default function ProjectSettingsPage({ params }: SettingsPageProps) {
  const t = useTranslations("ProjectSettings");
  const tm = useTranslations("ProjectList.memberManagement");
  const { projectId } = use(params);
  const { data: session } = useSession();
  const { updateProject, isUpdating } = useUpdateProject(projectId);

  const { data: project, isLoading, mutate } = useSWR(`/api/project/${projectId}`, fetcher);

  const [name, setName] = useState("");
  const [key, setKey] = useState("");
  const [image, setImage] = useState("");
  const [icon, setIcon] = useState("");
  const [color, setColor] = useState("");
  const [active, setActive] = useState("general");

  useEffect(() => {
    if (project) {
      setName((prev) => prev || project.projectName || "");
      setKey((prev) => prev || project.projectKey || "");
      setImage((prev) => prev || project.image || "");
      setIcon((prev) => prev || project.icon || "Layout");
      setColor((prev) => prev || project.color || DEFAULT_PROJECT_COLOR);
    }
  }, [isLoading, project]);

  const currentUserId = session?.user?.id || "";
  const myRole: "OWNER" | "ADMIN" | "MEMBER" | undefined = project?.members?.find(
    (m: { userId?: string; user?: { id: string } }) => (m.userId ?? m.user?.id) === currentUserId,
  )?.role;
  const isOwner = !!project && project.ownerId === currentUserId;
  const canManage = myRole === "OWNER" || myRole === "ADMIN";

  // Kaydırırken hangi bölümdeyiz: yan menüde vurgulanır.
  useEffect(() => {
    const ids = ["general", "team", "invites", "danger"];
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) setActive(visible.target.id);
      },
      { rootMargin: "-20% 0px -60% 0px", threshold: [0, 0.25, 0.5, 1] },
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [project, canManage]);

  if (isLoading)
    return (
      <div className="flex h-screen items-center justify-center">
        <Spinner className="size-8" />
      </div>
    );
  if (!project || project.error) return <div className="p-8">{t("notFound")}</div>;

  const handleIconUpdate = (d: { image?: string; icon?: string; color?: string }) => {
    if (d.image !== undefined) setImage(d.image);
    if (d.icon !== undefined) setIcon(d.icon);
    if (d.color !== undefined) setColor(d.color);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateProject({ name, key, image, icon, color });
  };

  const formattedMembers =
    project?.members?.map((m: any) => ({
      id: m.userId ?? m.id,
      role: m.role,
      createdAt: m.createdAt,
      user: m.user,
    })) || [];

  const sections = [
    { id: "general", label: t("sections.general"), icon: Settings, show: true },
    { id: "team", label: t("sections.team"), icon: Users, show: true },
    { id: "invites", label: t("sections.invites"), icon: Link2, show: canManage },
    { id: "danger", label: t("sections.danger"), icon: ShieldAlert, show: true },
  ].filter((s) => s.show);

  const roleBadge =
    myRole === "OWNER" ? (
      <Badge className="gap-1 border-amber-200 bg-amber-100 text-amber-700 hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-400">
        <Crown className="h-3 w-3" /> {tm("leader")}
      </Badge>
    ) : myRole === "ADMIN" ? (
      <Badge className="gap-1 border-blue-200 bg-blue-100 text-blue-700 hover:bg-blue-100 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-400">
        <ShieldCheck className="h-3 w-3" /> {tm("admin")}
      </Badge>
    ) : (
      <Badge variant="secondary" className="gap-1">
        <UserIcon className="h-3 w-3" /> {tm("member")}
      </Badge>
    );

  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <div className="container max-w-6xl px-4 py-10 md:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-0.5">
          <h2 className="text-2xl font-bold tracking-tight">{t("title")}</h2>
          <p className="text-muted-foreground">{t("description")}</p>
        </div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          {t("yourRole")}: {roleBadge}
        </div>
      </div>

      <div className="flex flex-col gap-8 md:flex-row md:gap-12">
        {/* Yan menü: bölümlere git */}
        <aside className="md:sticky md:top-6 md:h-fit md:w-56 md:shrink-0">
          <nav className="flex gap-1 overflow-x-auto md:flex-col">
            {sections.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => go(id)}
                aria-current={active === id ? "true" : undefined}
                className={cn(
                  "flex shrink-0 cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active === id ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            ))}
          </nav>
        </aside>

        <div className="min-w-0 flex-1 space-y-10 md:max-w-2xl">
          {/* PROJE BİLGİLERİ */}
          <section id="general" className="scroll-mt-6">
            <Card>
              <CardHeader>
                <CardTitle>{t("sections.general")}</CardTitle>
                <CardDescription>{t("General.description")}</CardDescription>
              </CardHeader>
              <CardContent>
                {!isOwner && (
                  <div className="mb-5 flex items-start gap-2 rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    {t("readOnly")}
                  </div>
                )}
                <form onSubmit={handleSave} className="space-y-6">
                  <fieldset disabled={!isOwner || isUpdating} className="space-y-6 disabled:opacity-80">
                    <div className="flex flex-col gap-3">
                      <Label>{t("form.projectLook")}</Label>
                      <ProjectIconPicker
                        image={image || null}
                        currentIcon={icon}
                        currentColor={color}
                        name={name}
                        onChange={handleIconUpdate}
                      />
                    </div>

                    <div className="grid gap-4">
                      <div className="grid gap-2">
                        <Label htmlFor="name">{t("form.projectName")}</Label>
                        <Input id="name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="key">{t("form.projectKey")}</Label>
                        <div className="relative">
                          <Input
                            id="key"
                            value={key}
                            onChange={(e) => setKey(e.target.value.toUpperCase())}
                            maxLength={5}
                            className="font-mono uppercase"
                          />
                          <span className="absolute right-3 top-2.5 text-xs text-muted-foreground">
                            {t("form.maxChar", { count: 5 })}
                          </span>
                        </div>
                      </div>
                    </div>
                  </fieldset>

                  {/* Lider */}
                  <div className="grid gap-2">
                    <Label>{t("form.owner")}</Label>
                    {isOwner ? (
                      <ChangeOwnerDialog
                        projectId={project.id}
                        currentOwnerId={project.ownerId || ""}
                        trigger={
                          <div className="group flex h-10 cursor-pointer items-center justify-between rounded-md border bg-muted/30 px-3 transition-colors hover:bg-muted/60">
                            <div className="flex items-center gap-3">
                              <Avatar className="h-6 w-6">
                                <AvatarImage src={project.owner?.image || ""} />
                                <AvatarFallback className="text-[10px]">{project.owner?.name?.charAt(0)}</AvatarFallback>
                              </Avatar>
                              <span className="text-sm font-medium">{project.owner?.name}</span>
                            </div>
                            <span className="text-xs font-medium text-primary opacity-0 transition-opacity group-hover:opacity-100">
                              {t("form.change")}
                            </span>
                          </div>
                        }
                      />
                    ) : (
                      <div className="flex h-10 items-center gap-3 rounded-md border bg-muted/30 px-3">
                        <Avatar className="h-6 w-6">
                          <AvatarImage src={project.owner?.image || ""} />
                          <AvatarFallback className="text-[10px]">{project.owner?.name?.charAt(0)}</AvatarFallback>
                        </Avatar>
                        <span className="text-sm font-medium">{project.owner?.name}</span>
                      </div>
                    )}
                  </div>

                  {isOwner && (
                    <div className="flex justify-end border-t pt-4">
                      <Button type="submit" disabled={isUpdating}>
                        {isUpdating ? <Spinner className="size-4" /> : t("form.save")}
                      </Button>
                    </div>
                  )}
                </form>
              </CardContent>
            </Card>
          </section>

          {/* EKİP VE ERİŞİM */}
          <section id="team" className="scroll-mt-6 space-y-4">
            <div>
              <h3 className="text-lg font-semibold">{t("sections.team")}</h3>
              <p className="text-sm text-muted-foreground">{t("Members.description")}</p>
            </div>
            <MembersList
              projectId={projectId}
              projectName={project?.projectName || ""}
              members={formattedMembers}
              currentUserId={currentUserId}
              ownerId={project?.ownerId || ""}
              onUpdate={() => mutate()}
            />
          </section>

          {/* DAVETLER */}
          {canManage && (
            <section id="invites" className="scroll-mt-6">
              <Card>
                <CardHeader>
                  <CardTitle>{t("invites.title")}</CardTitle>
                  <CardDescription>{t("invites.description")}</CardDescription>
                </CardHeader>
                <CardContent>
                  <InvitesCard projectId={projectId} isOwner={isOwner} />
                </CardContent>
              </Card>
            </section>
          )}

          {/* TEHLİKELİ BÖLGE */}
          <section id="danger" className="scroll-mt-6 space-y-3">
            <h3 className="text-lg font-semibold text-destructive">{t("sections.danger")}</h3>
            <DangerZone
              projectId={projectId}
              projectName={project?.projectName || ""}
              currentUserId={currentUserId}
              isOwner={isOwner}
            />
          </section>
        </div>
      </div>
    </div>
  );
}
