"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Users,
  Loader2,
  Check,
  UserPlus,
  X,
  Search,
  Crown,
  Copy,
  Link2,
} from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { getInitials } from "@/lib/utils";
import { User } from "@/types/user";
import { useAddMember } from "@/hooks/useAddMember";
import useSWR, { useSWRConfig } from "swr";
import { useRouter } from "next/navigation";
import { ProjectData, UserWithRole } from "@/types/project";
import { Spinner } from "@/components/ui/spinner";
import { useLocale, useTranslations } from "next-intl";
import { useSession } from "next-auth/react";

interface AddMemberDialogProps {
  projectId: string;
  projectName: string;
  trigger?: React.ReactNode;
}

const fetcher = (url: string) => fetch(url).then((res) => res.json());

// ============================================================================
// UTILITY FUNCTIONS - Bileşen dışında tutarak test edilebilirliği arttır
// ============================================================================

/**
 * Arama sorgusuna göre kullanıcıları filtreler
 */
const filterUsers = (
  users: User[],
  query: string,
  excludeIds: Set<string>
): User[] => {
  if (!query.trim()) return [];

  const lowerQuery = query.toLowerCase();
  return users.filter(
    (user) =>
      !excludeIds.has(user.id) &&
      (user?.name?.toLowerCase().includes(lowerQuery) ||
        user?.email?.toLowerCase().includes(lowerQuery))
  );
};

/**
 * Rol badgesi oluşturur
 */
interface UserBadgeProps {
  role?: string;
  isOwner: boolean;
  t: any;
}

const UserBadge = ({ role, isOwner, t }: UserBadgeProps) => {
  if (isOwner) {
    return (
      <span className="ml-2 flex items-center gap-1 rounded-full border border-yellow-200 bg-yellow-100 px-2 py-0.5 text-[10px] font-bold text-yellow-700 dark:border-yellow-900/30 dark:bg-yellow-900/30 dark:text-yellow-500">
        <Crown className="h-3 w-3" />
        {t("roles.owner")}
      </span>
    );
  }

  if (role === "ADMIN") {
    return (
      <span className="ml-2 rounded-full border border-blue-200 bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-700 dark:border-blue-900/30 dark:bg-blue-900/30 dark:text-blue-400">
        {t("roles.admin")}
      </span>
    );
  }

  if (role === "MEMBER") {
    return (
      <span className="ml-2 rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-400">
        {t("roles.member")}
      </span>
    );
  }

  return null;
};

/**
 * Boş durum gösterir
 */
interface EmptyStateProps {
  hasSearch: boolean;
  t: any;
}

const EmptyState = ({ hasSearch, t }: EmptyStateProps) => (
  <div className="flex flex-col items-center justify-center h-32 text-muted-foreground opacity-70 border-2 border-dashed rounded-lg mx-2 bg-muted/20 px-4 text-center">
    <Users className="h-8 w-8 mb-2 stroke-1" />
    <span className="text-sm font-medium text-foreground">
      {hasSearch ? t("search.noResults") : t("search.emptyStateTitle")}
    </span>
    <span className="mt-1 text-xs">
      {hasSearch ? t("search.noResultsDescription") : t("search.emptyStateDescription")}
    </span>
  </div>
);

interface ExistingMembersPreviewProps {
  members: User[];
  ownerId: string;
  t: any;
}

const ExistingMembersPreview = ({ members, ownerId, t }: ExistingMembersPreviewProps) => {
  if (members.length === 0) return null;

  return (
    <div className="mx-2 mt-2 rounded-lg border border-slate-200/70 bg-white/70 p-2.5 shadow-sm dark:border-slate-800 dark:bg-slate-900/50">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          {t("search.titles.existingMembers")}
        </span>
        <span className="text-[10px] text-muted-foreground">
          {members.length}
        </span>
      </div>

      <div className="space-y-1">
        {members.slice(0, 5).map((member) => (
          <div
            key={member.id}
            className="flex items-center justify-between rounded-md bg-slate-50/90 px-2 py-1.5 text-sm dark:bg-slate-950/40"
          >
            <div className="flex min-w-0 items-center gap-2">
              <Avatar className="h-6 w-6 border border-slate-200">
                <AvatarImage src={member.image || ""} />
                <AvatarFallback className="text-[10px]">
                  {getInitials(member.name, "")}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="truncate text-xs font-medium">{member.name}</p>
                <p className="truncate text-[11px] text-muted-foreground">{member.email}</p>
              </div>
            </div>
            <UserBadge role={(member as UserWithRole).role} isOwner={member.id === ownerId} t={t} />
          </div>
        ))}
      </div>
    </div>
  );
};

/**
 * Seçilen kullanıcıların chip'lerini gösterir
 */
interface SelectedChipsProps {
  users: User[];
  onRemove: (user: User) => void;
}

const SelectedChips = ({ users, onRemove }: SelectedChipsProps) => {
  if (users.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-2 max-h-25 overflow-y-auto custom-scrollbar pt-2">
      {users.map((user) => (
        <div
          key={user.id}
          className="flex items-center gap-1 pl-1 pr-2 py-1 bg-white dark:bg-slate-800 border rounded-full shadow-sm animate-in zoom-in-50 duration-200"
        >
          <Avatar className="h-5 w-5">
            <AvatarImage src={user.image || ""} />
            <AvatarFallback className="text-[9px]">
              {getInitials(user.name, "")}
            </AvatarFallback>
          </Avatar>
          <span className="text-xs font-medium max-w-20 truncate">
            {user.name?.split(" ")[0]}
          </span>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onRemove(user);
            }}
            className="ml-1 hover:bg-red-100 hover:text-red-600 rounded-full p-0.5 transition-colors"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      ))}
    </div>
  );
};

/**
 * Kullanıcı listesi öğesi
 */
interface UserListItemProps {
  user: User;
  isAlreadyMember: boolean;
  isSelected: boolean;
  isOwner: boolean;
  role?: string;
  onToggle: (user: User) => void;
  t: any;
}

const UserListItem = ({
  user,
  isAlreadyMember,
  isSelected,
  isOwner,
  role,
  onToggle,
  t,
}: UserListItemProps) => (
  <div
    onClick={() => onToggle(user)}
    className={`flex items-center gap-3 p-2 rounded-md transition-all text-sm mb-1
      ${
        isAlreadyMember
          ? "opacity-100 cursor-default"
          : "cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
      }
      ${
        isSelected
          ? "bg-blue-50 dark:bg-blue-900/20 ring-1 ring-blue-200 dark:ring-blue-800"
          : ""
      }
    `}
  >
    <Avatar className="h-8 w-8 border border-slate-200">
      <AvatarImage src={user.image || ""} />
      <AvatarFallback className="text-xs bg-slate-100 text-slate-600">
        {getInitials(user.name, "")}
      </AvatarFallback>
    </Avatar>

    <div className="flex-1 min-w-0">
      <div className="flex items-center flex-wrap">
        <span className="font-medium truncate text-foreground">
          {user.name}
        </span>
        <UserBadge role={role} isOwner={isOwner} t={t} />
      </div>
      <p className="text-xs text-muted-foreground truncate">{user.email}</p>
    </div>

    {(isAlreadyMember || isSelected) && (
      <div className={isAlreadyMember ? "text-slate-400" : "text-blue-600"}>
        <Check className="h-4 w-4" />
      </div>
    )}
  </div>
);

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export function AddMemberDialog({
  projectId,
  projectName,
  trigger,
}: AddMemberDialogProps) {
  const t = useTranslations("AddMemberDialog");
  const locale = useLocale();
  const router = useRouter();
  const { mutate: globalMutate } = useSWRConfig();
  const { addMember, isLoading } = useAddMember();

  // ---- STATE ----
  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<User[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedUsers, setSelectedUsers] = useState<User[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const trimmedQuery = searchQuery.trim();

  // ---- DATA FETCHING ----
  const {
    data: projectData,
    isLoading: isProjectLoading,
    mutate: localMutate,
  } = useSWR<ProjectData>(open ? `/api/project/${projectId}` : null, fetcher);

  // ---- DERIVED STATE ----
  const activeOwnerId = projectData?.ownerId ?? "";

  const existingMemberIds = useMemo(
    () => new Set<string>(projectData?.members?.map((m) => m.user.id) || []),
    [projectData?.members]
  );

  const existingMembersList = useMemo(
    () =>
      projectData?.members?.map((m) => ({
        ...m.user,
        role: m.role,
      })) || [],
    [projectData?.members]
  );

  // ---- INVITE LINK ----
  // Link sunucuda üretilir (süreli, tek seferlik gösterilen anahtar). Sadece OWNER/ADMIN.
  const { data: session } = useSession();
  const currentUserRole = projectData?.members?.find(
    (m) => m.user.id === session?.user?.id
  )?.role;
  const canInvite = currentUserRole === "OWNER" || currentUserRole === "ADMIN";
  const [inviteUrl, setInviteUrl] = useState("");
  const [isGeneratingInvite, setIsGeneratingInvite] = useState(false);
  const [isRevokingInvites, setIsRevokingInvites] = useState(false);
  const [inviteNotice, setInviteNotice] = useState<string | null>(null);

  // Projenin süresi dolmamış tüm davet linklerini geçersiz kılar (sızan bir link için).
  const revokeInviteLinks = useCallback(async () => {
    setIsRevokingInvites(true);
    setError(null);
    setInviteNotice(null);
    try {
      const res = await fetch(`/api/project/${projectId}/invites`, { method: "DELETE" });
      if (!res.ok) throw new Error(`Invite revoke failed: ${res.status}`);
      setInviteUrl("");
      setInviteNotice(t("invite.revoked"));
    } catch (err) {
      console.error("Davet linkleri iptal edilemedi:", err);
      setError(t("invite.revokeFailed"));
    } finally {
      setIsRevokingInvites(false);
    }
  }, [projectId, t]);

  const generateInviteLink = useCallback(async () => {
    setIsGeneratingInvite(true);
    setError(null);
    try {
      const res = await fetch(`/api/project/${projectId}/invites`, { method: "POST" });
      if (!res.ok) throw new Error(`Invite create failed: ${res.status}`);
      const { token } = await res.json();
      const baseUrl =
        process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || window.location.origin;
      const url = `${baseUrl}/${locale}/invite/${token}`;
      setInviteUrl(url);
      return url;
    } catch (err) {
      console.error("Davet linki oluşturulamadı:", err);
      setError(t("invite.generateFailed"));
      return "";
    } finally {
      setIsGeneratingInvite(false);
    }
  }, [projectId, locale, t]);

  // ---- SEARCH LOGIC ----
  useEffect(() => {
    const delayDebounceFn = setTimeout(async () => {
      if (trimmedQuery.length === 0) {
        setSearchResults([]);
        return;
      }

      setIsSearching(true);
      setError(null);

      try {
        const res = await fetch(
          `/api/user?q=${encodeURIComponent(trimmedQuery)}`
        );

        if (!res.ok) {
          throw new Error("Arama başarısız");
        }

        const data = await res.json();
        setSearchResults(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error("Arama hatası:", err);
        setError(t("search.error"));
        setSearchResults([]);
      } finally {
        setIsSearching(false);
      }
    }, 300);

    return () => clearTimeout(delayDebounceFn);
  }, [trimmedQuery, t]);

  // ---- TOGGLE USER ----
  const toggleUser = useCallback(
    (user: User) => {
      // Zaten üye ise seçme izni verme
      if (existingMemberIds.has(user.id)) {
        return;
      }

      setSelectedUsers((prev) =>
        prev.find((u) => u.id === user.id)
          ? prev.filter((u) => u.id !== user.id)
          : [...prev, user]
      );
    },
    [existingMemberIds]
  );

  // ---- ADD MEMBERS ----
  const handleAddMembers = useCallback(async () => {
    if (selectedUsers.length === 0) return;

    const newMembers = selectedUsers.map((u) => ({
      user: u,
      role: "MEMBER" as const,
    }));

    const optimisticData: ProjectData = {
      ownerId: projectData?.ownerId || "",
      members: [...(projectData?.members || []), ...newMembers],
    };

    // Optimistic update
    await localMutate(optimisticData, false);

    // Reset form
    setSearchQuery("");
    setSearchResults([]);
    setSelectedUsers([]);
    setError(null);

    try {
      // API isteği yap
      await addMember({
        projectId,
        userIds: selectedUsers.map((u) => u.id),
      });

      // Cache'i güncelle
      await globalMutate(`/api/project/${projectId}`);
      await globalMutate("/api/project");
      router.refresh();

      // Dialog kapat
      setOpen(false);
    } catch (err) {
      console.error("Üye ekleme hatası:", err);
      setError(t("error.addFailed"));

      // Optimistic update'i geri al
      await localMutate();
      await globalMutate(`/api/project/${projectId}`);
    }
  }, [selectedUsers, projectData, projectId, localMutate, addMember, globalMutate, router, t]);

  // ---- DISPLAY LOGIC ----
  const displayList = useMemo(
    () =>
      trimmedQuery.length > 0
        ? filterUsers(searchResults, trimmedQuery, existingMemberIds)
        : [],
    [trimmedQuery, searchResults, existingMemberIds]
  );

  const listTitle = useMemo(
    () =>
      trimmedQuery.length > 0
        ? t("search.titles.searchResults")
        : t("search.titles.existingMembers"),
    [trimmedQuery, t]
  );

  const shouldShowExistingMembersPreview = trimmedQuery.length === 0 && existingMembersList.length > 0;

  const handleCopyInviteLink = useCallback(async () => {
    const url = inviteUrl || (canInvite ? await generateInviteLink() : "");
    if (!url) return;

    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({
          title: projectName,
          text: `${projectName} projesine davet edildin.`,
          url,
        });
      } else if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        throw new Error("Clipboard not available");
      }

      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch (err) {
      console.error("Davet linki kopyalanamadı:", err);
      setError(t("invite.copyFailed"));
    }
  }, [inviteUrl, canInvite, generateInviteLink, projectName, t]);

  const handlePrimaryAction = useCallback(async () => {
    if (selectedUsers.length > 0) {
      await handleAddMembers();
      return;
    }

    await handleCopyInviteLink();
  }, [handleAddMembers, handleCopyInviteLink, selectedUsers.length]);

  // ---- RESET DIALOG STATE ----
  const handleOpenChange = useCallback(
    (isOpen: boolean) => {
      setOpen(isOpen);

      if (!isOpen) {
        setTimeout(() => {
          setSearchQuery("");
          setSearchResults([]);
          setSelectedUsers([]);
          setError(null);
          setInviteUrl("");
          setInviteNotice(null);
        }, 200);
      }
    },
    []
  );

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        {trigger ? (
          <div className="w-full cursor-pointer">{trigger}</div>
        ) : (
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-muted-foreground hover:text-primary"
            title={t("trigger.title", { projectName })}
          >
            <UserPlus className="h-4 w-4" />
          </Button>
        )}
      </PopoverTrigger>

      <PopoverContent
        className="flex w-[90vw] flex-col overflow-hidden rounded-xl border p-0 shadow-2xl sm:w-105 max-h-(--radix-popover-content-available-height)"
        align="start"
        side="bottom"
        sideOffset={8}
        collisionPadding={12}
      >
        {/* ---- HEADER ---- */}
        <div className="shrink-0 bg-slate-50/80 dark:bg-slate-900/50 backdrop-blur-sm border-b p-4 flex flex-col gap-3">
          <div>
            <h4 className="font-semibold text-sm leading-none">
              {t("header.title")}
            </h4>
            <p className="text-xs text-muted-foreground mt-1">
              {t.rich("header.projectLabel", {
                projectName: projectName,
                span: (chunks) => (
                  <span className="font-medium text-foreground">{chunks}</span>
                ),
              })}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {t("header.description")}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {selectedUsers.length > 0 && (
              <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700 dark:border-blue-900/40 dark:bg-blue-900/20 dark:text-blue-400">
                {t("header.selectedCount", { count: selectedUsers.length })}
              </span>
            )}
          </div>

          <SelectedChips users={selectedUsers} onRemove={toggleUser} />
        </div>

        {/* ---- INVITE LINK CARD ---- */}
        {/* Orta bölüm: ekran kısaysa kendi içinde kayar; başlık ve alt çubuk sabit kalır. */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2 custom-scrollbar">
          <div className="mx-2 mb-3 rounded-xl border border-emerald-200 bg-emerald-50/80 p-3 shadow-sm dark:border-emerald-900/40 dark:bg-emerald-950/30">
            <div className="flex items-start gap-2">
              <div className="mt-0.5 rounded-full bg-emerald-100 p-1.5 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
                <Link2 className="h-4 w-4" />
              </div>
              <div className="flex-1">
                <h5 className="text-sm font-semibold text-foreground">
                  {t("invite.title")}
                </h5>
                <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
                  {t("invite.description")}
                </p>
              </div>
            </div>

            {!canInvite ? (
              <p className="mt-3 text-[11px] text-muted-foreground">
                {isProjectLoading ? t("search.loading") : t("invite.adminOnly")}
              </p>
            ) : inviteUrl ? (
              <>
                <div className="mt-3 flex items-center gap-2 rounded-lg border border-white/70 bg-white/80 px-2 py-2 shadow-sm dark:border-slate-800 dark:bg-slate-950/50">
                  <div className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground">
                    {inviteUrl}
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 shrink-0"
                    onClick={handleCopyInviteLink}
                  >
                    {copied ? <Check className="mr-1 h-3.5 w-3.5" /> : <Copy className="mr-1 h-3.5 w-3.5" />}
                    {copied ? t("invite.copied") : t("invite.copy")}
                  </Button>
                </div>
                <p className="mt-2 text-[11px] text-muted-foreground">{t("invite.expiresNote")}</p>
              </>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3 h-8"
                onClick={() => void generateInviteLink()}
                disabled={isGeneratingInvite}
              >
                <Link2 className="mr-1 h-3.5 w-3.5" />
                {isGeneratingInvite ? t("invite.generating") : t("invite.generate")}
              </Button>
            )}

            {canInvite && (
              <div className="mt-2 flex items-center justify-between gap-2">
                <p className="text-[11px] text-emerald-700 dark:text-emerald-300">{inviteNotice}</p>
                <button
                  type="button"
                  onClick={() => void revokeInviteLinks()}
                  disabled={isRevokingInvites}
                  className="shrink-0 text-[11px] font-medium text-muted-foreground underline-offset-2 hover:text-destructive hover:underline disabled:opacity-50"
                >
                  {isRevokingInvites ? t("invite.revoking") : t("invite.revokeAll")}
                </button>
              </div>
            )}
          </div>

          {/* ---- SEARCH INPUT ---- */}
          <div className="relative px-2 py-2">
            <Search className="absolute left-5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={t("search.placeholder")}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && selectedUsers.length > 0) {
                  e.preventDefault();
                  void handleAddMembers();
                }
              }}
              className="pl-9 h-9 bg-muted/30 border-muted-foreground/20 focus-visible:ring-1"
              disabled={isProjectLoading && !searchQuery}
            />
            {isSearching && (
              <Spinner className="absolute right-5 top-1/2 -translate-y-1/2 h-3 w-3" />
            )}
          </div>

          <p className="mx-2 mt-1 text-[11px] text-muted-foreground">
            {t("search.helper")}
          </p>

          {/* ---- ERROR MESSAGE ---- */}
          {error && (
            <div className="mx-2 mt-2 p-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded text-xs text-red-600 dark:text-red-400">
              {error}
            </div>
          )}

          {/* ---- USER LIST ---- */}
          <div className="h-[min(15rem,40dvh)] min-h-32 overflow-y-auto overscroll-contain custom-scrollbar px-2 flex flex-col gap-2">
            <div className="text-[10px] font-bold text-muted-foreground uppercase px-2 py-2 sticky top-0 z-10 bg-popover">
              {listTitle}
            </div>

            <div className="space-y-1">
              {/* Loading state */}
              {isProjectLoading && !searchQuery && (
                <div className="flex items-center justify-center h-20 text-xs text-muted-foreground">
                  {t("search.loading")}
                </div>
              )}

              {trimmedQuery.length === 0 && !isProjectLoading && !error && (
                <div className="space-y-2">
                  {shouldShowExistingMembersPreview ? (
                    <ExistingMembersPreview
                      members={existingMembersList}
                      ownerId={activeOwnerId}
                      t={t}
                    />
                  ) : (
                    <EmptyState hasSearch={false} t={t} />
                  )}
                </div>
              )}

              {/* Empty state */}
              {trimmedQuery.length > 0 &&
                displayList.length === 0 &&
                !isSearching &&
                !isProjectLoading &&
                !error && <EmptyState hasSearch={true} t={t} />}

              {/* User items */}
              {displayList.map((user) => {
                const isAlreadyMember = existingMemberIds.has(user.id);
                const isSelected = selectedUsers.some((u) => u.id === user.id);

                const memberRecord = existingMembersList.find(
                  (m) => m.id === user.id
                );
                const userRole = (user as UserWithRole).role || memberRecord?.role;
                const isOwner = user.id === activeOwnerId;

                return (
                  <UserListItem
                    key={user.id}
                    user={user}
                    isAlreadyMember={isAlreadyMember}
                    isSelected={isSelected}
                    isOwner={isOwner}
                    role={userRole}
                    onToggle={toggleUser}
                    t={t}
                  />
                );
              })}
            </div>
          </div>
        </div>

        {/* ---- FOOTER ---- */}
        <div className="shrink-0 bg-slate-50 dark:bg-slate-900 border-t p-3 flex flex-wrap justify-between items-center gap-2">
          <div className="text-xs text-muted-foreground px-1">
            {selectedUsers.length > 0 ? (
              <span className="font-medium text-blue-600">
                {t("footer.selectedCount", { count: selectedUsers.length })}
              </span>
            ) : (
              <span>{t("footer.inviteHint")}</span>
            )}
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              className="h-8"
              onClick={() => setOpen(false)}
            >
              {t("footer.close")}
            </Button>
            <Button
              size="sm"
              className="h-8 bg-blue-600 hover:bg-blue-700 text-white"
              onClick={handlePrimaryAction}
              disabled={isLoading || isGeneratingInvite || (selectedUsers.length === 0 && !canInvite)}
            >
              {isLoading && <Loader2 className="h-3 w-3 animate-spin mr-2" />}
              {selectedUsers.length > 0 ? t("footer.add") : t("footer.shareLink")}
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}