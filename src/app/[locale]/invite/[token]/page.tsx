"use client";

import { use, useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import { Spinner } from "@/components/ui/spinner";
import { Button } from "@/components/ui/button";
import { ROUTES } from "@/constants/routest";
import { withCallbackUrl } from "@/lib/callback-url";

type Failure = "invalid" | "expired" | "error";

export default function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const t = useTranslations("InvitePage");
  const locale = useLocale();
  const router = useRouter();
  const { status } = useSession();
  const attemptedRef = useRef(false);
  const [failure, setFailure] = useState<Failure | null>(null);

  useEffect(() => {
    if (status === "loading" || attemptedRef.current) return;
    attemptedRef.current = true;

    // Giriş yapılmamışsa, giriş/kayıt sonrası bu sayfaya geri dönülür.
    if (status === "unauthenticated") {
      const callbackUrl = `/${locale}/invite/${encodeURIComponent(token)}`;
      window.location.replace(`/${locale}${withCallbackUrl(ROUTES.SIGN_IN, callbackUrl)}`);
      return;
    }

    (async () => {
      try {
        const res = await fetch("/api/invites/accept", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });
        const data = await res.json().catch(() => ({}));

        if (res.ok && data.projectId) {
          const suffix = data.alreadyMember ? "" : "?joined=1";
          router.replace(`${ROUTES.PROJECTS.DETAILS(data.projectId)}${suffix}`);
          return;
        }
        if (res.status === 410) setFailure("expired");
        else if (res.status === 404 || res.status === 400) setFailure("invalid");
        else setFailure("error");
      } catch {
        setFailure("error");
      }
    })();
  }, [status, token, locale, router]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="flex max-w-sm flex-col items-center gap-4 text-center">
        {failure ? (
          <>
            <p className="text-sm text-foreground">{t(failure)}</p>
            <Button asChild variant="outline">
              <Link href={ROUTES.PROJECTS.LIST}>{t("backToProjects")}</Link>
            </Button>
          </>
        ) : (
          <>
            <Spinner className="size-8 text-primary" />
            <p className="text-sm text-muted-foreground">
              {status === "unauthenticated" ? t("redirectingToSignIn") : t("joining")}
            </p>
          </>
        )}
      </div>
    </main>
  );
}
