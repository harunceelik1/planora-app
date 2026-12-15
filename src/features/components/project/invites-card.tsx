"use client";

import { useState } from "react";
import useSWR from "swr";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { toast } from "react-toastify";
import { Check, Copy, Link2, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type Invite = {
  id: string;
  role: "ADMIN" | "MEMBER";
  createdAt: string;
  expiresAt: string;
  createdBy: { id: string; name: string | null };
};

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export function InvitesCard({ projectId, isOwner }: { projectId: string; isOwner: boolean }) {
  const t = useTranslations("ProjectSettings.invites");
  const locale = useLocale();
  const format = useFormatter();
  const url = `/api/project/${projectId}/invites`;
  const { data, mutate } = useSWR<{ invites: Invite[] }>(url, fetcher);
  const invites = data?.invites ?? [];

  const [role, setRole] = useState<"MEMBER" | "ADMIN">("MEMBER");
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [newLink, setNewLink] = useState("");
  const [copied, setCopied] = useState(false);

  async function create() {
    setCreating(true);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || t("error"));
      const base = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || window.location.origin;
      setNewLink(`${base}/${locale}/invite/${body.token}`);
      setCopied(false);
      await mutate();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("error"));
    } finally {
      setCreating(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(newLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error(t("error"));
    }
  }

  async function revoke(id?: string) {
    setBusyId(id ?? "all");
    try {
      const res = await fetch(id ? `${url}?inviteId=${id}` : url, { method: "DELETE" });
      if (!res.ok) throw new Error();
      if (!id) setNewLink("");
      toast.success(t("revoked"));
      await mutate();
    } catch {
      toast.error(t("error"));
    } finally {
      setBusyId(null);
    }
  }

  const roleOptions: { key: "MEMBER" | "ADMIN"; label: string; disabled?: boolean }[] = [
    { key: "MEMBER", label: t("roleMember") },
    { key: "ADMIN", label: t("roleAdmin"), disabled: !isOwner },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground">{t("roleLabel")}</p>
          <div className="inline-flex rounded-lg border p-0.5">
            {roleOptions.map((o) => (
              <button
                key={o.key}
                type="button"
                disabled={o.disabled}
                title={o.disabled ? t("adminRoleOnlyOwner") : undefined}
                onClick={() => setRole(o.key)}
                aria-pressed={role === o.key}
                className={cn(
                  "cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                  role === o.key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"
                )}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>
        <Button onClick={create} disabled={creating} className="gap-2">
          {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}
          {creating ? t("creating") : t("create")}
        </Button>
      </div>

      {newLink && (
        <div className="space-y-1.5 rounded-xl border border-primary/30 bg-primary/5 p-3.5">
          <p className="text-xs font-medium text-primary">{t("newLink")}</p>
          <div className="flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-md bg-background px-2.5 py-1.5 text-xs">{newLink}</code>
            <Button size="sm" variant="outline" onClick={copy} className="gap-1.5">
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? t("copied") : t("copy")}
            </Button>
          </div>
        </div>
      )}

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium">{t("active")}</p>
          {invites.length > 1 && (
            <Button size="sm" variant="ghost" className="text-destructive hover:bg-destructive/10" disabled={busyId !== null} onClick={() => revoke()}>
              {t("revokeAll")}
            </Button>
          )}
        </div>
        {invites.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("none")}</p>
        ) : (
          <ul className="divide-y rounded-xl border">
            {invites.map((i) => (
              <li key={i.id} className="flex items-center gap-3 p-3">
                <Badge variant={i.role === "ADMIN" ? "default" : "secondary"} className="shrink-0">
                  {i.role === "ADMIN" ? t("roleAdmin") : t("roleMember")}
                </Badge>
                <p className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
                  {t("meta", {
                    name: i.createdBy?.name ?? "—",
                    date: format.dateTime(new Date(i.expiresAt), { day: "numeric", month: "short", year: "numeric" }),
                  })}
                </p>
                <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive hover:bg-destructive/10" disabled={busyId !== null} onClick={() => revoke(i.id)} aria-label={t("revoke")}>
                  {busyId === i.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
