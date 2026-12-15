"use client";
import * as React from "react";
import { useForm, type UseFormRegisterReturn } from "react-hook-form";
import { useTranslations } from "next-intl";
import { toast } from "react-toastify";
import { signIn, useSession } from "next-auth/react";
import { Eye, EyeOff, Loader2, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import { MIN_PASSWORD_LENGTH } from "@/lib/validation";

type Form = { current: string; pwd: string; confirm: string };

const EMPTY: Form = { current: "", pwd: "", confirm: "" };

// Sunucunun döndürdüğü hata kodları -> çeviri anahtarları
const SERVER_ERRORS = ["wrongCurrentPassword", "sameAsCurrent", "tooManyAttempts", "noPassword"] as const;
type ServerError = (typeof SERVER_ERRORS)[number];

function PasswordField({
  label,
  registration,
  error,
}: {
  label: string;
  registration: UseFormRegisterReturn;
  error?: string;
}) {
  const [visible, setVisible] = React.useState(false);
  return (
    <div className="space-y-2">
      <Label className="text-base">{label}</Label>
      <div className="relative">
        <Input
          type={visible ? "text" : "password"}
          {...registration}
          className={`pr-10 ${error ? "border-destructive focus-visible:ring-destructive" : ""}`}
        />
        <button
          type="button"
          onClick={() => setVisible((s) => !s)}
          className="absolute inset-y-0 right-2 inline-flex items-center"
          aria-label={visible ? "Hide password" : "Show password"}
        >
          {visible ? <EyeOff className="cursor-pointer h-4 w-4" /> : <Eye className="cursor-pointer h-4 w-4" />}
        </button>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

export default function ChangePasswordDialog() {
  const t = useTranslations("ProfilePage.changePassword");
  const [open, setOpen] = React.useState(false);
  const { data: session } = useSession();

  const {
    register,
    handleSubmit,
    watch,
    reset,
    setError,
    formState: { errors, isValid, isSubmitting },
  } = useForm<Form>({ mode: "onChange", defaultValues: EMPTY });

  const pwd = watch("pwd");

  function onOpenChange(isOpen: boolean) {
    setOpen(isOpen);
    if (!isOpen) reset(EMPTY);
  }

  const onSubmit = async (data: Form) => {
    try {
      const res = await fetch("/api/profile/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: data.current, newPassword: data.pwd }),
      });

      if (res.ok) {
        // Şifre değişince tüm oturumlar (bu cihaz dahil) geçersiz olur. Bu cihazda
        // kalmak için yeni şifreyle sessizce yeniden giriş yapılır; diğer cihazlar çıkış yapmış olur.
        const email = session?.user?.email;
        const relogin = email
          ? await signIn("credentials", { email, password: data.pwd, redirect: false })
          : null;
        toast.success(t("success"));
        onOpenChange(false);
        if (!relogin?.ok) window.location.reload();
        return;
      }

      const { code } = await res.json().catch(() => ({ code: null }));
      if (code === "wrongCurrentPassword") {
        setError("current", { message: t("errors.wrongCurrentPassword") });
      } else if (code === "sameAsCurrent") {
        setError("pwd", { message: t("errors.sameAsCurrent") });
      } else {
        const key: ServerError | "generic" = SERVER_ERRORS.includes(code) ? code : "generic";
        toast.error(t(`errors.${key}`));
      }
    } catch {
      toast.error(t("errors.generic"));
    }
  };

  return (
    <div className="space-y-3">
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogTrigger asChild>
          <Button variant="outline">
            <Lock className="mr-2 h-4 w-4" />
            {t("trigger")}
          </Button>
        </DialogTrigger>

        <DialogContent className="sm:max-w-[560px]">
          <DialogHeader>
            <DialogTitle>{t("title")}</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <PasswordField
              label={t("labels.currentPassword")}
              registration={register("current", { required: t("errors.required") })}
              error={errors.current?.message}
            />

            <PasswordField
              label={t("labels.newPassword")}
              registration={register("pwd", {
                required: t("errors.required"),
                minLength: { value: MIN_PASSWORD_LENGTH, message: t("errors.minLength") },
              })}
              error={errors.pwd?.message}
            />

            <PasswordField
              label={t("labels.confirmPassword")}
              registration={register("confirm", {
                required: t("errors.required"),
                validate: (v) => v === pwd || t("errors.mismatch"),
              })}
              error={errors.confirm?.message}
            />

            <DialogFooter className="gap-2 sm:gap-0">
              <DialogClose asChild>
                <Button type="button" variant="ghost" disabled={isSubmitting}>
                  {t("buttons.cancel")}
                </Button>
              </DialogClose>
              <Button type="submit" disabled={!isValid || isSubmitting}>
                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {isSubmitting ? t("buttons.saving") : t("buttons.save")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
