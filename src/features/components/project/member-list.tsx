"use client";

import { useMemo, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { getInitials, cn } from "@/lib/utils";
import {
  Shield,
  ShieldAlert,
  MoreVertical,
  ShieldCheck,
  Crown,
  Trash2,
  Loader2,
  Search,
  UserPlus,
  User as UserIcon,
} from "lucide-react";
import { useMemberRole } from "@/hooks/useMemberRole";
import { useDeleteMember } from "@/hooks/useDeleteMember";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { AddMemberDialog } from "@/features/components/project/project-data/add-member-dialog";

type RoleKey = "OWNER" | "ADMIN" | "MEMBER";

interface Member {
  id: string;
  role: RoleKey;
  createdAt?: string;
  user: {
    id: string;
    name: string | null;
    email: string | null;
    image: string | null;
    jobTitle?: string | null;
  };
}

interface MembersListProps {
  projectId: string;
  projectName: string;
  members: Member[];
  currentUserId: string;
  ownerId: string;
  onUpdate?: () => void;
}

type Filter = "all" | "admins" | "members";
const ROLE_ORDER: Record<RoleKey, number> = { OWNER: 0, ADMIN: 1, MEMBER: 2 };

export function MembersList({
  projectId,
  projectName,
  members,
  currentUserId,
  ownerId,
  onUpdate,
}: MembersListProps) {
  const t = useTranslations("ProjectList.memberManagement");
  const format = useFormatter();

  const { changeRole, isLoading: isRoleLoading } = useMemberRole();
  const { deleteMember, isLoading: isDeleting } = useDeleteMember();

  const [memberToDelete, setMemberToDelete] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const isCurrentUserOwner = currentUserId === ownerId;
  const myRole = members.find((m) => m.user.id === currentUserId)?.role;
  const canInvite = myRole === "OWNER" || myRole === "ADMIN";
  const isBusy = isRoleLoading || isDeleting;

  const counts = useMemo(
    () => ({
      total: members.length,
      admins: members.filter((m) => m.role === "ADMIN" || m.role === "OWNER").length,
      members: members.filter((m) => m.role === "MEMBER").length,
    }),
    [members],
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...members]
      .filter((m) => {
        if (filter === "admins" && m.role === "MEMBER") return false;
        if (filter === "members" && m.role !== "MEMBER") return false;
        if (!q) return true;
        return (
          (m.user.name ?? "").toLowerCase().includes(q) ||
          (m.user.email ?? "").toLowerCase().includes(q)
        );
      })
      .sort(
        (a, b) =>
          ROLE_ORDER[a.role] - ROLE_ORDER[b.role] ||
          (a.user.name ?? "").localeCompare(b.user.name ?? ""),
      );
  }, [members, query, filter]);

  const handleRoleChange = async (userId: string, role: "ADMIN" | "MEMBER") => {
    const success = await changeRole({ projectId, userId, role });
    if (success && onUpdate) onUpdate();
  };

  const confirmDelete = async () => {
    if (!memberToDelete) return;
    await deleteMember(projectId, memberToDelete);
    setMemberToDelete(null);
    onUpdate?.();
  };

  const filters: { key: Filter; label: string; count: number }[] = [
    { key: "all", label: t("filters.all"), count: counts.total },
    { key: "admins", label: t("filters.admins"), count: counts.admins },
    { key: "members", label: t("filters.members"), count: counts.members },
  ];

  const roleCards = [
    { key: "leader", icon: Crown, tone: "text-amber-600 bg-amber-500/10" },
    { key: "admin", icon: ShieldCheck, tone: "text-blue-600 bg-blue-500/10" },
    { key: "member", icon: UserIcon, tone: "text-muted-foreground bg-muted" },
  ] as const;

  return (
    <div className="space-y-6">
      {/* Üst çubuk: arama, filtre, üye ekle */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("searchPlaceholder")}
            className="pl-9"
          />
        </div>
        {canInvite && (
          <AddMemberDialog
            projectId={projectId}
            projectName={projectName}
            trigger={
              <Button className="gap-2">
                <UserPlus className="h-4 w-4" />
                {t("addMember")}
              </Button>
            }
          />
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {filters.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            aria-pressed={filter === f.key}
            className={cn(
              "cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors",
              filter === f.key
                ? "border-primary bg-primary/10 text-primary"
                : "text-muted-foreground hover:bg-muted",
            )}
          >
            {f.label} <span className="ml-1 opacity-70">{f.count}</span>
          </button>
        ))}
      </div>

      {/* Üye listesi */}
      <div className="divide-y overflow-hidden rounded-xl border bg-card text-card-foreground">
        {visible.length === 0 && (
          <p className="p-6 text-center text-sm text-muted-foreground">{t("empty")}</p>
        )}
        {visible.map((member) => {
          const isMe = member.user.id === currentUserId;
          return (
            <div
              key={member.user.id || member.id}
              className="flex items-center gap-3 p-3.5 transition-colors hover:bg-muted/40"
            >
              <Avatar className="h-10 w-10 border">
                <AvatarImage src={member.user.image || ""} />
                <AvatarFallback className="text-xs font-medium">
                  {getInitials(member.user.name || "", "")}
                </AvatarFallback>
              </Avatar>

              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="truncate text-sm font-medium leading-none">{member.user.name}</p>
                  {isMe && (
                    <Badge variant="outline" className="h-4 px-1.5 text-[10px]">
                      {t("you")}
                    </Badge>
                  )}
                  {member.role === "OWNER" && (
                    <Badge className="h-4 gap-1 border-amber-200 bg-amber-100 px-1.5 text-[10px] text-amber-700 hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-400">
                      <Crown className="h-2.5 w-2.5" /> {t("leader")}
                    </Badge>
                  )}
                  {member.role === "ADMIN" && (
                    <Badge className="h-4 gap-1 border-blue-200 bg-blue-100 px-1.5 text-[10px] text-blue-700 hover:bg-blue-100 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-400">
                      <ShieldCheck className="h-2.5 w-2.5" /> {t("admin")}
                    </Badge>
                  )}
                </div>
                <p className="truncate text-xs text-muted-foreground">
                  {[member.user.jobTitle, member.user.email].filter(Boolean).join(" · ")}
                </p>
                {member.createdAt && (
                  <p className="text-[11px] text-muted-foreground/70">
                    {t("joined", {
                      date: format.dateTime(new Date(member.createdAt), {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      }),
                    })}
                  </p>
                )}
              </div>

              <div className="flex w-8 justify-end">
                {((isCurrentUserOwner && member.user.id !== ownerId) ||
                  (myRole === "ADMIN" && member.role === "MEMBER")) && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground"
                        disabled={isBusy}
                      >
                        {isBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <MoreVertical className="h-4 w-4" />}
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-48">
                      {!isCurrentUserOwner ? null : member.role === "MEMBER" ? (
                        <DropdownMenuItem
                          disabled={isBusy}
                          onClick={() => handleRoleChange(member.user.id, "ADMIN")}
                          className="cursor-pointer"
                        >
                          <Shield className="mr-2 h-4 w-4 text-blue-500" />
                          {t("makeAdmin")}
                        </DropdownMenuItem>
                      ) : (
                        <DropdownMenuItem
                          disabled={isBusy}
                          onClick={() => handleRoleChange(member.user.id, "MEMBER")}
                          className="cursor-pointer"
                        >
                          <ShieldAlert className="mr-2 h-4 w-4 text-orange-500" />
                          {t("removeAdmin")}
                        </DropdownMenuItem>
                      )}
                      {isCurrentUserOwner && <DropdownMenuSeparator />}
                      <DropdownMenuItem
                        disabled={isBusy}
                        onClick={() => setMemberToDelete(member.user.id)}
                        className="cursor-pointer text-red-600 focus:bg-red-50 focus:text-red-700"
                      >
                        <Trash2 className="mr-2 h-4 w-4 text-red-600" />
                        {t("removeMember")}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Roller ve yetkiler */}
      <div className="space-y-3">
        <h4 className="text-sm font-medium">{t("rolesTitle")}</h4>
        <div className="grid gap-3 sm:grid-cols-3">
          {roleCards.map(({ key, icon: Icon, tone }) => (
            <div key={key} className="space-y-2 rounded-xl border bg-card p-3.5">
              <div className={cn("flex h-8 w-8 items-center justify-center rounded-lg", tone)}>
                <Icon className="h-4 w-4" />
              </div>
              <p className="text-sm font-medium">{t(`roles.${key}.title`)}</p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {t(`roles.${key}.description`)}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Üye çıkarma onayı */}
      <AlertDialog open={!!memberToDelete} onOpenChange={(open) => !open && setMemberToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteDialog.title")}</AlertDialogTitle>
            <AlertDialogDescription>{t("deleteDialog.description")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>{t("deleteDialog.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              disabled={isDeleting}
              onClick={(e) => {
                e.preventDefault();
                confirmDelete();
              }}
              className="bg-red-600 text-white hover:bg-red-700 focus:ring-red-600"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {t("deleteDialog.deleting")}
                </>
              ) : (
                t("deleteDialog.confirm")
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
