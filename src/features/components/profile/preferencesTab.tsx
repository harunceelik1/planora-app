"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { toast } from "react-toastify";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LanguageSwitcher } from "@/features/components/language-switcher/language-switcher";
import { cn } from "@/lib/utils";

export default function PreferencesTab({
  emailReminders,
  onChanged,
}: {
  emailReminders: boolean;
  onChanged: () => void;
}) {
  const t = useTranslations("ProfilePage.preferences");
  const [value, setValue] = React.useState(emailReminders);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => setValue(emailReminders), [emailReminders]);

  async function toggle() {
    const next = !value;
    setValue(next);
    setSaving(true);
    try {
      const res = await fetch("/api/profile/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emailReminders: next }),
      });
      if (!res.ok) throw new Error();
      toast.success(t("saved"));
      onChanged();
    } catch {
      setValue(!next);
      toast.error(t("error"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("language.title")}</CardTitle>
          <CardDescription>{t("language.description")}</CardDescription>
        </CardHeader>
        <CardContent>
          <LanguageSwitcher className="w-44" />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("notifications.title")}</CardTitle>
          <CardDescription>{t("notifications.description")}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between gap-6">
            <div className="min-w-0">
              <p className="text-sm font-medium">{t("notifications.emailReminders.label")}</p>
              <p className="text-xs text-muted-foreground">{t("notifications.emailReminders.description")}</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={value}
              aria-label={t("notifications.emailReminders.label")}
              disabled={saving}
              onClick={toggle}
              className={cn(
                "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
                value ? "bg-primary" : "bg-muted-foreground/30"
              )}
            >
              <span className={cn("inline-block h-5 w-5 rounded-full bg-white shadow transition-transform", value ? "translate-x-5" : "translate-x-0.5")} />
            </button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
