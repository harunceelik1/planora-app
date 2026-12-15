"use client";

import * as React from "react";
import useSWR from "swr";
import { useFormatter, useTranslations } from "next-intl";
import { toast } from "react-toastify";
import { Laptop, Smartphone, Tablet, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

type DeviceSession = {
  id: string;
  userAgent: string | null;
  ip: string | null;
  lastActive: string;
  current: boolean;
};

const fetcher = (url: string) => fetch(url).then((r) => r.json());

/** User-Agent metninden "Chrome · Windows" gibi kısa bir etiket üretir. */
function describeDevice(ua: string | null) {
  if (!ua) return { label: null, kind: "desktop" as const };
  const browser = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Firefox\//.test(ua) ? "Firefox"
    : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : null;
  const os = /Windows/.test(ua) ? "Windows" : /Android/.test(ua) ? "Android" : /iPhone|iPad|iOS/.test(ua) ? "iOS"
    : /Mac OS X/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : null;
  const kind = /iPad|Tablet/.test(ua) ? ("tablet" as const) : /Mobile|iPhone|Android/.test(ua) ? ("mobile" as const) : ("desktop" as const);
  return { label: [browser, os].filter(Boolean).join(" · ") || null, kind };
}

export default function SessionsCard() {
  const t = useTranslations("ProfilePage.sessions");
  const format = useFormatter();
  const { data, mutate, isLoading } = useSWR<{ sessions: DeviceSession[] }>("/api/profile/sessions", fetcher);
  const [busy, setBusy] = React.useState<string | null>(null);
  const sessions = data?.sessions ?? [];
  const others = sessions.filter((s) => !s.current);

  async function revoke(id?: string) {
    setBusy(id ?? "all");
    try {
      const res = await fetch("/api/profile/sessions", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(id ? { id } : {}),
      });
      if (!res.ok) throw new Error();
      toast.success(id ? t("revoked") : t("revokedOthers"));
      await mutate();
    } catch {
      toast.error(t("error"));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4">
      {isLoading ? (
        <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
      ) : sessions.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("empty")}</p>
      ) : (
        <ul className="divide-y rounded-xl border">
          {sessions.map((s) => {
            const { label, kind } = describeDevice(s.userAgent);
            const Icon = kind === "mobile" ? Smartphone : kind === "tablet" ? Tablet : Laptop;
            return (
              <li key={s.id} className="flex items-center gap-3 p-3.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                    {label ?? t("unknownDevice")}
                    {s.current && (
                      <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                        {t("current")}
                      </span>
                    )}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {[s.ip, t("lastActive", { time: format.relativeTime(new Date(s.lastActive)) })].filter(Boolean).join(" · ")}
                  </p>
                </div>
                {!s.current && (
                  <Button size="sm" variant="ghost" className="text-destructive hover:bg-destructive/10" disabled={busy !== null} onClick={() => revoke(s.id)}>
                    {busy === s.id ? <Loader2 className="h-4 w-4 animate-spin" /> : t("revoke")}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {others.length > 0 && (
        <Button variant="outline" size="sm" disabled={busy !== null} onClick={() => revoke()}>
          {busy === "all" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {t("revokeOthers")}
        </Button>
      )}
    </div>
  );
}
