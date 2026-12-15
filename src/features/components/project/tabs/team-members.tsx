"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown, Search, Users } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import Collapse from "@/components/Collapse";
import { cn, getInitials } from "@/lib/utils";
import { STATUS_DOT } from "@/features/components/project/timeline/timeline-styles";
import { Issue, ProjectMember } from "@/types/project";

interface TeamMembersProps {
  members: ProjectMember[];
  issues?: Issue[];
}

type RoleKey = "OWNER" | "ADMIN" | "MEMBER";
const ROLE_ORDER: RoleKey[] = ["OWNER", "ADMIN", "MEMBER"];
const ROLE_LABEL: Record<RoleKey, string> = {
  OWNER: "roles.owner",
  ADMIN: "roles.admin",
  MEMBER: "roles.member",
};
const roleOf = (r?: string): RoleKey => (r === "OWNER" || r === "ADMIN" ? r : "MEMBER");

export default function TeamMembers({ members, issues = [] }: TeamMembersProps) {
  const t = useTranslations("ProjectDetails");
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"ALL" | RoleKey>("ALL");
  const [openId, setOpenId] = useState<string | null>(null);

  // Üye başına açık görevler (bitmemiş ve iptal edilmemiş)
  const openByUser = useMemo(() => {
    const map = new Map<string, Issue[]>();
    for (const i of issues) {
      if (!i.assigneeId || i.status === "DONE" || i.status === "CANCELLED") continue;
      map.set(i.assigneeId, [...(map.get(i.assigneeId) ?? []), i]);
    }
    return map;
  }, [issues]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { ALL: members.length, OWNER: 0, ADMIN: 0, MEMBER: 0 };
    members.forEach((m) => (c[roleOf(m.role)] += 1));
    return c;
  }, [members]);

  const visible = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    return members
      .filter((m) => roleFilter === "ALL" || roleOf(m.role) === roleFilter)
      .filter(
        (m) =>
          !q ||
          (m.user.name ?? "").toLocaleLowerCase().includes(q) ||
          (m.user.email ?? "").toLocaleLowerCase().includes(q) ||
          (m.user.jobTitle ?? "").toLocaleLowerCase().includes(q),
      )
      .sort(
        (a, b) =>
          ROLE_ORDER.indexOf(roleOf(a.role)) - ROLE_ORDER.indexOf(roleOf(b.role)) ||
          (a.user.name ?? "").localeCompare(b.user.name ?? ""),
      );
  }, [members, query, roleFilter]);

  if (members.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center px-6 py-20 text-center">
        <Users className="mb-3 h-5 w-5 text-muted-foreground" />
        <p className="text-sm font-medium text-foreground">{t("views.team.noMembers.title")}</p>
        <p className="mx-auto mt-1 max-w-xs text-sm text-muted-foreground">
          {t("views.team.noMembers.description")}
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl">
      {/* Araç çubuğu: arama + rol filtresi */}
      <div className="flex flex-col gap-4 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("views.team.searchPlaceholder")}
            className="h-9 pl-9"
          />
        </div>
        <div className="flex items-center gap-1 text-sm" role="tablist" aria-label={t("views.team.title")}>
          {(["ALL", ...ROLE_ORDER] as const).map((key) => {
            if (key !== "ALL" && counts[key] === 0) return null;
            const active = roleFilter === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setRoleFilter(key)}
                className={cn(
                  "cursor-pointer rounded-md px-2.5 py-1 transition-colors",
                  active
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground",
                )}
              >
                {key === "ALL" ? t("views.team.filterAll") : t(ROLE_LABEL[key])}
                <span className={cn("ml-1.5 tabular-nums", active ? "opacity-70" : "opacity-60")}>
                  {counts[key]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="border-t border-border py-12 text-center text-sm text-muted-foreground">
          {t("views.team.noResults")}
        </p>
      ) : (
        <ul className="border-t border-border">
          {visible.map((member) => {
            const id = member.user.id ?? member.id ?? "";
            const role = roleOf(member.role);
            const open = openByUser.get(member.user.id ?? "") ?? [];
            const expanded = openId === id;
            const name = member.user.name || member.user.email || t("views.team.unknown");
            const meta = [member.user.jobTitle, member.user.location].filter(Boolean).join(" · ");

            return (
              <li key={id} className="border-b border-border">
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setOpenId(expanded ? null : id)}
                  className="group flex w-full cursor-pointer items-center gap-4 py-3.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                  <Avatar className="h-9 w-9 shrink-0">
                    <AvatarImage src={member.user.image || ""} referrerPolicy="no-referrer" alt="" />
                    <AvatarFallback className="bg-muted text-xs font-medium text-muted-foreground">
                      {getInitials(member.user.name || member.user.email || "")}
                    </AvatarFallback>
                  </Avatar>

                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-foreground transition-transform duration-200 group-hover:translate-x-0.5">
                      {name}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {meta || member.user.email || t("views.team.emailMissing")}
                    </span>
                  </span>

                  <span className="hidden w-24 shrink-0 text-sm text-muted-foreground sm:block">
                    {t(ROLE_LABEL[role])}
                  </span>
                  <span
                    className={cn(
                      "w-24 shrink-0 text-right text-sm tabular-nums",
                      open.length ? "text-foreground" : "text-muted-foreground",
                    )}
                  >
                    {t("views.team.openTasks", { count: open.length })}
                  </span>
                  <ChevronDown
                    className={cn(
                      "h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-300",
                      expanded && "rotate-180",
                    )}
                  />
                </button>

                <Collapse open={expanded}>
                  <div className="pb-4 pl-[52px]">
                    {open.length === 0 ? (
                      <p className="text-sm text-muted-foreground">{t("views.team.noOpenTasks")}</p>
                    ) : (
                      <ul className="divide-y divide-border/60">
                        {open.map((issue) => (
                          <li key={issue.id} className="flex items-center gap-3 py-2 text-sm">
                            <span className={cn("h-2 w-2 shrink-0 rounded-full", STATUS_DOT[issue.status])} />
                            <span className="min-w-0 flex-1 truncate text-foreground">{issue.title}</span>
                            <span className="shrink-0 text-xs text-muted-foreground">
                              {t(`views.taskStatus.${issue.status}`)}
                            </span>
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
      )}
    </div>
  );
}
