"use client";

import * as React from "react";
import useSWR from "swr";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { FcGoogle } from "react-icons/fc";
import {
  Card, CardHeader, CardTitle, CardContent, CardDescription,
} from "@/components/ui/card";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Spinner } from "@/components/ui/spinner";
import { formatName, getInitials, cn } from "@/lib/utils";
import {
  Mail, KeyRound, ShieldCheck, ShieldAlert, CheckCircle2, Circle, UserRound, Lock, SlidersHorizontal,
} from "lucide-react";
import ProfileForm from "@/features/components/profile/profileForm";
import ChangePasswordDialog from "@/features/components/profile/changePassword";
import SessionsCard from "@/features/components/profile/sessionsCard";
import DeleteAccountDialog from "@/features/components/profile/deleteAccountDialog";
import PreferencesTab from "@/features/components/profile/preferencesTab";

const fetcher = (url: string) => fetch(url).then((res) => res.json());

type TabKey = "general" | "security" | "preferences";
const TABS: { key: TabKey; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: "general", icon: UserRound },
  { key: "security", icon: Lock },
  { key: "preferences", icon: SlidersHorizontal },
];

function StatusBadge({ ok, okLabel, noLabel }: { ok: boolean; okLabel: string; noLabel: string }) {
  const Icon = ok ? ShieldCheck : ShieldAlert;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium",
        ok ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" : "bg-amber-500/10 text-amber-700 dark:text-amber-400"
      )}
    >
      <Icon className="h-3 w-3" />
      {ok ? okLabel : noLabel}
    </span>
  );
}

function Row({
  icon: Icon, title, text, badge, action,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  text: React.ReactNode;
  badge?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 py-3.5 first:pt-0 last:pb-0">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 text-sm font-medium leading-tight">{title}{badge}</p>
        <p className="truncate text-xs text-muted-foreground">{text}</p>
      </div>
      {action}
    </div>
  );
}

export default function ProfilePage() {
  const { data: session } = useSession();
  const t = useTranslations("ProfilePage");
  const [tab, setTab] = React.useState<TabKey>("general");

  React.useEffect(() => {
    const h = window.location.hash.slice(1) as TabKey;
    if (TABS.some((x) => x.key === h)) setTab(h);
  }, []);
  const selectTab = (k: TabKey) => {
    setTab(k);
    window.history.replaceState(null, "", `#${k}`);
  };

  const { data: user, isLoading, mutate } = useSWR(session?.user ? "/api/profile" : null, fetcher);

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Spinner className="size-8 text-primary" />
      </div>
    );
  }
  if (!user || user.error) return null;

  const hasPassword = !!user.hasPassword;
  const initials = getInitials(user.name, user.email);

  const completion = [
    { key: "image", done: !!user.image },
    { key: "name", done: !!user.name },
    { key: "jobTitle", done: !!user.jobTitle },
    { key: "bio", done: !!user.bio },
    { key: "location", done: !!user.location },
    { key: "timezone", done: !!user.timezone },
    { key: "birthdate", done: !!user.birthdate },
    { key: "phone", done: !!user.phone },
  ] as const;
  const percent = Math.round((completion.filter((c) => c.done).length / completion.length) * 100);
  const missing = completion.filter((c) => !c.done);

  return (
    <div className="min-h-screen bg-background p-4 text-foreground sm:p-10 lg:px-20 lg:py-16">
      <div className="mx-auto max-w-5xl space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t("header.title")}</h1>
          <p className="text-sm text-muted-foreground">{t("header.description")}</p>
        </div>

        <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
          {/* Sol: kimlik + sekmeler */}
          <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
            <div className="flex items-center gap-3 lg:flex-col lg:items-start lg:gap-4">
              <Avatar className="h-14 w-14 border shadow-sm lg:h-20 lg:w-20">
                <AvatarImage src={user.image || ""} className="object-cover" />
                <AvatarFallback className="bg-muted text-lg font-bold text-muted-foreground">{initials}</AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="truncate font-semibold">{formatName(user.name) ?? "—"}</p>
                <p className="truncate text-xs text-muted-foreground">{user.email ?? "—"}</p>
              </div>
            </div>

            <nav aria-label={t("tabs.label")} className="flex gap-1 overflow-x-auto lg:flex-col">
              {TABS.map(({ key, icon: Icon }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => selectTab(key)}
                  aria-current={tab === key ? "page" : undefined}
                  className={cn(
                    "flex shrink-0 cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    tab === key ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {t(`tabs.${key}`)}
                </button>
              ))}
            </nav>
          </aside>

          {/* Sağ: içerik */}
          <main className="min-w-0 space-y-6">
            {tab === "general" && (
              <>
                <Card>
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base">{t("completion.title")}</CardTitle>
                      <span className="text-sm font-bold text-primary">{t("completion.percent", { percent })}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-500"
                        style={{ width: `${percent}%` }}
                        role="progressbar"
                        aria-valuenow={percent}
                        aria-valuemin={0}
                        aria-valuemax={100}
                      />
                    </div>
                  </CardHeader>
                  <CardContent>
                    {missing.length === 0 ? (
                      <p className="flex items-center gap-2 text-sm text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="h-4 w-4" />
                        {t("completion.done")}
                      </p>
                    ) : (
                      <ul className="flex flex-wrap gap-2">
                        {missing.map((m) => (
                          <li key={m.key} className="flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs text-muted-foreground">
                            <Circle className="h-3 w-3" />
                            {t(`completion.items.${m.key}`)}
                          </li>
                        ))}
                      </ul>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">{t("general.title")}</CardTitle>
                    <CardDescription>{t("general.description")}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ProfileForm user={user} initials={initials} onSuccess={() => mutate()} />
                  </CardContent>
                </Card>
              </>
            )}

            {tab === "security" && (
              <>
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">{t("security.title")}</CardTitle>
                    <CardDescription>{t("security.description")}</CardDescription>
                  </CardHeader>
                  <CardContent className="divide-y">
                    <Row
                      icon={Mail}
                      title={t("security.email")}
                      text={user.email ?? "—"}
                      badge={<StatusBadge ok={!!user.emailVerified} okLabel={t("security.verified")} noLabel={t("security.unverified")} />}
                    />
                    {hasPassword ? (
                      <Row icon={KeyRound} title={t("security.password")} text={t("security.passwordSet")} action={<ChangePasswordDialog />} />
                    ) : (
                      <div className="flex items-center gap-3 py-3.5 last:pb-0">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border bg-background">
                          <FcGoogle size={20} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium leading-tight">{t("googleManaged.title")}</p>
                          <p className="text-xs text-muted-foreground">{t("googleManaged.description")}</p>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">{t("sessions.title")}</CardTitle>
                    <CardDescription>{t("sessions.description")}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <SessionsCard />
                  </CardContent>
                </Card>

                <Card className="border-destructive/30">
                  <CardHeader>
                    <CardTitle className="text-base text-destructive">{t("danger.title")}</CardTitle>
                    <CardDescription>{t("danger.description")}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {user.email && <DeleteAccountDialog email={user.email} hasPassword={hasPassword} />}
                  </CardContent>
                </Card>
              </>
            )}

            {tab === "preferences" && (
              <PreferencesTab emailReminders={user.emailReminders !== false} onChanged={() => mutate()} />
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
