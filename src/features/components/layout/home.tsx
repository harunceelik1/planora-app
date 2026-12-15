"use client";

import { useEffect, useRef } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "@/i18n/routing";
import { useTranslations } from "next-intl";

import { Spinner } from "@/components/ui/spinner";
import ScrollVelocity from "@/components/ScrollVelocity";
import { ROUTES } from "@/constants/routest";
import { cn } from "@/lib/utils";
import LandingHero from "./landing-hero";
import LandingStory from "./landing-story";
import LandingFlow from "./landing-flow";
import LandingTimeline from "./landing-timeline";
import LandingSteps from "./landing-steps";
import StoryThread from "./story-thread";
import { LandingFaq } from "./landing-extras";
import LandingClose from "./landing-close";

const H2 =
  "font-display text-5xl font-extrabold leading-[0.92] tracking-[-0.005em] [font-stretch:70%] [word-spacing:0.06em] sm:text-6xl lg:text-7xl";

/**
 * Ana sayfa tek bir hikâye anlatır: "Yeni sürüm lansmanı" adlı büyük iş ilk ekranda alt
 * görevlere bölünür; aynı görevler backlog'a, sprinte, panoya ve zaman çizelgesine taşınır.
 * Logodaki camgöbeği ok bölümler arasında iplik olarak dolaşır ve kapanışta yeniden ok olur.
 */
export default function HomePage() {
  const router = useRouter();
  const { status } = useSession();
  const t = useTranslations("HomePage");

  const rolesRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (status === "authenticated") router.replace(ROUTES.MAIN);
  }, [status, router]);

  if (status === "loading" || status === "authenticated") {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-background">
        <Spinner className="size-8" />
      </div>
    );
  }

  const band = t.raw("band") as string[];

  return (
    <div className="bg-background text-foreground">
      {/* 1. Büyük iş ve alt görevleri */}
      <LandingHero />

      {/* 2. Aynı görevler backlog -> sprint -> çizelge */}
      <LandingStory />

      {/* Geçiş: hikâyenin durakları kayan bir şerit olarak */}
      <div aria-hidden className="overflow-hidden bg-[#242b34] py-10 text-[#eef2f3] dark:bg-[#0f1318]">
        <ScrollVelocity
          texts={[band.join("  ·  "), band.slice().reverse().join("  ·  ")]}
          velocity={45}
          numCopies={4}
          gap={48}
          outlineAlternate
          fadeEdges
          fontSize="clamp(3rem, 8vw, 7.5rem)"
          fontWeight={900}
          scrollerStyle={{ fontFamily: "var(--font-archivo)", fontStretch: "66%", letterSpacing: "-0.01em" }}
          parallaxClassName="py-1"
        />
      </div>

      {/* 3. Sprint ilerledikçe kartlar şeritler arasında akar */}
      <LandingFlow />

      {/* 4. Alt görevler tarihleriyle çizelgede */}
      <LandingTimeline />

      {/* 5. İlk sprinte dört adım */}
      <LandingSteps />

      {/* 6. Ekip ve roller */}
      <section className="relative isolate bg-background">
        <StoryThread anchorRef={rolesRef} />
        <div className="relative mx-auto flex min-h-[80svh] w-full max-w-6xl flex-col justify-center gap-14 px-6 py-28">
          <div className="max-w-2xl">
            <h2 ref={rolesRef} className={H2}>
              {t("roles.title")}
            </h2>
            <p className="mt-6 max-w-md text-base leading-relaxed text-muted-foreground">
              {t("roles.description")}
            </p>
          </div>
          <dl className="grid gap-0 md:grid-cols-3">
            {(["owner", "admin", "member"] as const).map((r, i) => (
              <div
                key={r}
                className={cn(
                  "group border-t-2 border-border py-6 transition-colors duration-300 hover:border-[var(--thread)] md:pr-8",
                  i > 0 && "md:border-l md:pl-8",
                )}
              >
                <dt className="font-display text-3xl font-extrabold [font-stretch:72%]">{t(`roles.${r}`)}</dt>
                <dd className="mt-2 text-sm leading-relaxed text-muted-foreground">{t(`roles.${r}Text`)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <LandingFaq />

      {/* 7. Kapanış: iplik yeniden logodaki oka dönüşür */}
      <LandingClose />
    </div>
  );
}
