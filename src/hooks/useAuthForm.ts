"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "react-toastify";
import { signIn } from "next-auth/react";
import { useLocale, useTranslations } from "next-intl";
import { ROUTES } from "@/constants/routest";
import { safeCallbackUrl, withCallbackUrl } from "@/lib/callback-url";
import { isValidRegisterPassword } from "@/lib/validation";

export const useAuthForm = (type: "signin" | "signup") => {
  const router = useRouter();
  const locale = useLocale();
  const rawCallbackUrl = useSearchParams().get("callbackUrl");
  // Özel bir dönüş adresi yoksa girişten sonra kullanıcının projelerine (ana panel) gidilir.
  const callbackUrl = safeCallbackUrl(rawCallbackUrl, `/${locale}${ROUTES.MAIN}`);
  const t = useTranslations("Auth.Form"); // 👈 2. Hook'u başlattık

  const isSignIn = type === "signin";
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [passwordError, setPasswordError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    if (!isSignIn && !isValidRegisterPassword(password)) {
      // 👇 Çeviri: Şifre kuralı hatası
      setPasswordError(t("validation.password"));
      setLoading(false);
      return;
    }
    setPasswordError("");

    try {
      // ------------------------------------------------
      // 🔑 GİRİŞ YAPMA (SIGN IN)
      // ------------------------------------------------
      if (isSignIn) {
        const res = await signIn("credentials", {
          email,
          password,
          redirect: false,
          callbackUrl,
        });

        if (res?.error) {
          // Eğer backend özel bir hata mesajı dönmüyorsa standart mesaj göster
          const errorMsg =
            res.error === "CredentialsSignin"
              ? t("errors.signInFailed")
              : res.error;

          toast.error(errorMsg);
          setError(errorMsg);
          return;
        }

        toast.success(t("success.signIn")); // 👇 Çeviri: Giriş Başarılı
        router.push(callbackUrl);
        router.refresh();
        return;
      }

      // ------------------------------------------------
      // 📝 KAYIT OLMA (SIGN UP)
      // ------------------------------------------------
      const response = await fetch("/api/user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, locale }),
      });

      const data = await response.json();

      if (!response.ok) {
        // 👇 Çeviri: API hatası veya varsayılan hata
        const message = data?.error ?? t("errors.signUpDefault");
        toast.error(message);
        setError(message);
        return;
      }
      toast.success(t("success.signUp"));
      router.push(withCallbackUrl(ROUTES.NEW_VERIFICATION(email), rawCallbackUrl));

      router.refresh();
    } catch (err: unknown) {
      // 👇 Çeviri: Beklenmeyen hata
      const message = err instanceof Error ? err.message : String(err || t("errors.unexpected"));
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return {
    name,
    setName,
    email,
    setEmail,
    password,
    setPassword,
    loading,
    passwordError,
    handleSubmit,
    isSignIn,
    error,
  };
};
