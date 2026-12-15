"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { Eye, EyeOff } from "lucide-react";
import { FcGoogle } from "react-icons/fc";
import { FaGithub } from "react-icons/fa";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import BlurText from "@/components/BlurText";
import { safeCallbackUrl } from "@/lib/callback-url";
import { ROUTES } from "@/constants/routest";

import { useAuthForm } from "@/hooks/useAuthForm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";

import AuthFooter from "./authFooter";

interface AuthCardProps {
  type: "signin" | "signup";
}

const EASE = [0.22, 1, 0.36, 1] as const;

const AuthCard = ({ type }: AuthCardProps) => {
  const t = useTranslations("Auth");
  const home = useTranslations("HomePage");
  const reduce = useReducedMotion();
  // Açılışta bir kez oynar; hareketi azalt açıksa anında görünür.
  const rise = (i: number) =>
    reduce
      ? {}
      : {
          initial: { opacity: 0, y: 14 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.5, delay: 0.15 + i * 0.07, ease: EASE },
        };
  const locale = useLocale();
  const callbackUrl = safeCallbackUrl(
    useSearchParams().get("callbackUrl"),
    `/${locale}${ROUTES.MAIN}`,
  );
  const search = useSearchParams();
  // NextAuth hata ile /sign-in?error=... adresine döner (ör. GitHub e-postası doğrulanmamış).
  const oauthError = search.get("error");
  const {
    name,
    setName,
    email,
    setEmail,
    password,
    setPassword,
    passwordError,
    handleSubmit,
    isSignIn,
    error,
  } = useAuthForm(type);
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-4 py-8 sm:px-6 lg:grid-cols-[5fr_5fr] lg:gap-24 lg:py-16">
      {/* Sol: sayfa ile aynı dil, yalnızca geniş ekranda */}
      <div className="hidden lg:block">
        <div role="heading" aria-level={2}>
          <BlurText
            text={home("heroTitle")}
            animateBy="words"
            direction="top"
            delay={110}
            className="justify-start gap-x-[0.25em] text-5xl font-semibold leading-[1.05] tracking-tight xl:text-6xl"
          />
        </div>
        <motion.p
          {...rise(3)}
          className="mt-6 max-w-md text-base leading-relaxed text-muted-foreground"
        >
          {home("heroDescription")}
        </motion.p>
        <ul className="mt-10 border-t border-border">
          {(["timeline", "scope", "board", "team"] as const).map((k, i) => (
            <motion.li
              key={k}
              {...rise(5 + i)}
              className="group relative flex items-baseline justify-between gap-6 border-b border-border py-4"
            >
              <span
                aria-hidden
                className="absolute -bottom-px left-0 h-px w-full origin-left scale-x-0 bg-foreground transition-transform duration-300 group-hover:scale-x-100"
              />
              <span className="text-lg font-semibold tracking-tight transition-transform duration-300 group-hover:translate-x-1.5">
                {home(`features.${k}.name`)}
              </span>
              <span className="text-sm text-muted-foreground">
                {home(`features.${k}.text`)}
              </span>
            </motion.li>
          ))}
        </ul>
      </div>

      {/* Sağ: kutusuz form */}
      <div className="w-full max-w-md justify-self-center lg:justify-self-start">
        <motion.div {...rise(0)} className="space-y-2 pb-8">
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">
            {isSignIn ? t("SignIn.title") : t("SignUp.title")}
          </h1>
          <p className="text-base text-muted-foreground">
            {isSignIn ? t("SignIn.description") : t("SignUp.description")}
          </p>
        </motion.div>

        <div className="space-y-6">
          <motion.div {...rise(1)}>
          <Button
            type="button"
            variant="outline"
            onClick={() => signIn("google", { callbackUrl })}
            className="h-11 w-full border-border/70 bg-background/70 text-foreground transition-all duration-150 hover:-translate-y-0.5 hover:bg-accent/70 active:translate-y-0"
          >
            <FcGoogle size={24} className="mr-3" />
            {isSignIn ? t("buttons.googleSignIn") : t("buttons.googleSignUp")}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => signIn("github", { callbackUrl })}
            className="mt-3 h-11 w-full border-border/70 bg-background/70 text-foreground transition-all duration-150 hover:-translate-y-0.5 hover:bg-accent/70 active:translate-y-0"
          >
            <FaGithub size={22} className="mr-3" />
            {isSignIn ? t("buttons.githubSignIn") : t("buttons.githubSignUp")}
          </Button>
          </motion.div>

          <motion.div {...rise(2)} className="relative flex justify-center text-xs uppercase">
            <Separator />
            <span className="absolute -top-2 bg-background px-2 text-xs font-medium tracking-[0.2em] text-muted-foreground">
              {t("buttons.or")}
            </span>
          </motion.div>

          <motion.form {...rise(3)} onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4">
              {!isSignIn && (
                <div className="grid gap-2">
                  <Label htmlFor="name">{t("labels.name")}</Label>
                  <Input
                    id="name"
                    type="text"
                    placeholder={t("placeholders.name")}
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="h-11 border-border/70 bg-background/60 transition-all duration-300 focus-visible:bg-background"
                  />
                </div>
              )}

              <div className="grid gap-2">
                <Label htmlFor="email">{t("labels.email")}</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder={t("placeholders.email")}
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-11 border-border/70 bg-background/60 transition-all duration-300 focus-visible:bg-background"
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="password">{t("labels.password")}</Label>
                <div className="relative w-full">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder={t("placeholders.password")}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-11 border-border/70 bg-background/60 pr-11 transition-all duration-300 focus-visible:bg-background"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-muted-foreground transition-colors hover:text-foreground"
                    aria-label={
                      showPassword
                        ? t("aria.hidePassword")
                        : t("aria.showPassword")
                    }
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {passwordError && (
                <p className="mt-1 text-xs text-destructive">{passwordError}</p>
              )}

              {oauthError && !error && (
                <div className="border-l-2 border-destructive bg-destructive/5 px-4 py-3 text-sm text-destructive">
                  <span>
                    {oauthError === "AccessDenied"
                      ? t("Form.errors.oauthDenied")
                      : oauthError === "OAuthSignin" || oauthError === "Configuration"
                        ? t("Form.errors.oauthSetup")
                        : t("Form.errors.oauthFailed")}
                  </span>
                </div>
              )}

              {error && (
                <div className="border-l-2 border-destructive bg-destructive/5 px-4 py-3 text-sm text-destructive">
                  <span>{error}</span>
                </div>
              )}

              <div className="pt-2">
                <Button
                  type="submit"
                  variant="default"
                  className="h-11 w-full text-base font-semibold transition-all duration-150 hover:-translate-y-0.5 active:translate-y-0"
                >
                  {isSignIn ? t("buttons.signIn") : t("buttons.signUp")}
                </Button>
              </div>
            </div>
          </motion.form>
        </div>

        <motion.div {...rise(5)} className="mt-8 flex justify-start border-t border-border pt-4">
          <AuthFooter isSignIn={isSignIn} />
        </motion.div>
      </div>
    </div>
  );
};

export default AuthCard;
