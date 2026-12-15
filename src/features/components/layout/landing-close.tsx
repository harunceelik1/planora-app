"use client";

import { useRef } from "react";
import { signIn } from "next-auth/react";
import { motion, useInView, useReducedMotion } from "motion/react";
import { FcGoogle } from "react-icons/fc";
import { useLocale, useTranslations } from "next-intl";

import { useRouter } from "@/i18n/routing";
import { ROUTES } from "@/constants/routest";
import Magnet from "@/components/Magnet";
import StoryThread from "./story-thread";

/** Kapanış: iplik son kez düşer, başlığın altında logodaki gibi yukarı kıvrılan bir oka dönüşür. */
export default function LandingClose() {
  const t = useTranslations("HomePage");
  const router = useRouter();
  const locale = useLocale();
  const reduce = useReducedMotion();
  const closeRef = useRef<HTMLHeadingElement>(null);
  const arrowRef = useRef<HTMLDivElement>(null);
  const arrowIn = useInView(arrowRef, { once: true, amount: 0.3 });

  return (
    <section className="dark relative isolate overflow-hidden bg-[#242b34] text-foreground dark:bg-[#0f1318]">
      <StoryThread anchorRef={closeRef} />
      <div className="relative mx-auto flex min-h-[100svh] w-full max-w-6xl flex-col justify-center gap-12 px-6 py-28">
        <h2
          ref={closeRef}
          className="max-w-4xl font-display text-[clamp(3.4rem,9vw,8.5rem)] font-black leading-[0.86] tracking-[-0.02em] [font-stretch:64%]"
        >
          {t("close.title")}
        </h2>

        <div ref={arrowRef} aria-hidden className="pointer-events-none -my-4 h-24 w-full max-w-3xl sm:h-32">
          <svg viewBox="0 0 600 120" className="h-full w-full overflow-visible" preserveAspectRatio="xMinYMid meet">
            <motion.path
              d="M 4 112 C 140 112, 250 104, 360 78 C 440 58, 510 34, 566 14"
              fill="none"
              stroke="var(--thread)"
              strokeWidth={7}
              strokeLinecap="round"
              initial={reduce ? false : { pathLength: 0, opacity: 0 }}
              animate={arrowIn || reduce ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0 }}
              transition={{ duration: 1.3, ease: [0.65, 0, 0.35, 1] }}
            />
            <motion.path
              d="M 548 2 L 594 4 L 570 44 Z"
              fill="var(--thread)"
              initial={reduce ? false : { opacity: 0, scale: 0.4 }}
              animate={arrowIn || reduce ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.4 }}
              transition={{ duration: 0.35, delay: reduce ? 0 : 1.15 }}
              style={{ transformOrigin: "570px 20px" }}
            />
          </svg>
        </div>

        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
          <Magnet padding={50} magnetStrength={4} maxOffset={10} disabled={!!reduce}>
            <button
              type="button"
              onClick={() => router.push(ROUTES.SIGN_UP)}
              className="inline-flex h-12 w-full items-center justify-center rounded-full bg-[var(--thread)] px-7 text-sm font-semibold text-[#10262b] transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:translate-y-0 sm:w-auto"
            >
              {t("close.email")}
            </button>
          </Magnet>
          <button
            type="button"
            onClick={() => signIn("google", { callbackUrl: `/${locale}${ROUTES.MAIN}` })}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-white/20 px-6 text-sm font-semibold transition-[transform,background-color] duration-150 hover:-translate-y-0.5 hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:translate-y-0"
          >
            <FcGoogle className="size-5" />
            {t("close.google")}
          </button>
        </div>
      </div>
    </section>
  );
}
