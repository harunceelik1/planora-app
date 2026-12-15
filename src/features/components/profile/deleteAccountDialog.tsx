"use client";

import * as React from "react";
import { signOut } from "next-auth/react";
import { useTranslations } from "next-intl";
import { Loader2, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";

const KNOWN = ["emailMismatch", "wrongPassword", "ownsProjects", "tooManyAttempts"];

export default function DeleteAccountDialog({ email, hasPassword }: { email: string; hasPassword: boolean }) {
  const t = useTranslations("ProfilePage.danger");
  const [open, setOpen] = React.useState(false);
  const [typedEmail, setTypedEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) { setTypedEmail(""); setPassword(""); setError(null); }
  }, [open]);

  const canSubmit = typedEmail.trim().toLowerCase() === email.toLowerCase() && (!hasPassword || password.length > 0);

  async function onDelete() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/profile/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: typedEmail, password: hasPassword ? password : undefined }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const key = KNOWN.includes(data.code) ? data.code : "generic";
        setError(t(`errors.${key}`, { count: data.count ?? 0 }));
        return;
      }
      await signOut({ callbackUrl: "/" });
    } catch {
      setError(t("errors.generic"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive">
          {t("trigger")}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="mb-1 flex h-11 w-11 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <TriangleAlert className="h-5 w-5" />
          </div>
          <DialogTitle>{t("dialogTitle")}</DialogTitle>
          <DialogDescription>{t("dialogDescription")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>{t("emailLabel", { email })}</Label>
            <Input value={typedEmail} onChange={(e) => setTypedEmail(e.target.value)} autoComplete="off" />
          </div>
          {hasPassword && (
            <div className="space-y-1.5">
              <Label>{t("passwordLabel")}</Label>
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
            </div>
          )}
          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="destructive" className="w-full" disabled={!canSubmit || loading} onClick={onDelete}>
            {loading ? (<><Loader2 className="mr-2 h-4 w-4 animate-spin" />{t("deleting")}</>) : t("confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
