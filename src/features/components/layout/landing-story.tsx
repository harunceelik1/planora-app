"use client";

import { useRef, useState } from "react";
import {
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
} from "motion/react";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";

import ShinyText from "@/components/ShinyText";
import { cn } from "@/lib/utils";
import StoryThread from "./story-thread";

const TASKS = [
  { k: "i1", id: "PLN-2", p: "MEDIUM", dot: "bg-amber-500", from: 0, days: 9, tone: "bg-emerald-600/80 dark:bg-emerald-500/70" },
  { k: "i2", id: "PLN-3", p: "HIGH", dot: "bg-orange-500", from: 4, days: 12, tone: "bg-[var(--thread)]" },
  { k: "i3", id: "PLN-5", p: "LOW", dot: "bg-sky-500", from: 11, days: 8, tone: "bg-[var(--thread)]" },
] as const;
const SPAN = 28;
const STEPS = ["s1", "s2", "s3"] as const;

/**
 * Kaydırmayla ilerleyen bölüm: aynı üç görev önce backlog'da, sonra sprintte,
 * en sonda zaman çizelgesinde görünür. Soldaki çizgi kaydırma ilerlemesini gösterir.
 */
export default function LandingStory() {
  const t = useTranslations("HomePage.story");
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState(0);

  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end end"],
  });
  useMotionValueEvent(scrollYProgress, "change", (v) => {
    setStep(v < 0.34 ? 0 : v < 0.67 ? 1 : 2);
  });

  const spring = reduce
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 260, damping: 32 };

  return (
    <section
      ref={ref}
      className="relative h-[300svh] bg-background"
      aria-label={t("heading")}
    >
      <div className="sticky top-16 flex h-[calc(100svh-4rem)] items-center">
        <StoryThread anchorRef={headingRef} scrollTarget={ref} />
        <div className="relative mx-auto grid w-full max-w-6xl gap-10 px-6 lg:grid-cols-[5fr_7fr] lg:gap-20">
          {/* Sol: adımlar ve bağlayan çizgi */}
          <div className="flex flex-col justify-center">
            <h2 ref={headingRef} className="font-display text-4xl font-extrabold leading-[0.92] tracking-[-0.005em] [font-stretch:70%] [word-spacing:0.06em] sm:text-5xl lg:text-6xl">
              {t("heading")}
            </h2>
            <ol className="relative mt-8 flex flex-col gap-6 pl-8">
              <span
                aria-hidden
                className="absolute bottom-2 left-[5px] top-2 w-px bg-border"
              />
              <motion.span
                aria-hidden
                className="absolute bottom-2 left-[4px] top-2 w-[3px] origin-top rounded-full bg-[var(--thread)]"
                style={{ scaleY: scrollYProgress }}
              />
              {STEPS.map((s, i) => (
                <li
                  key={s}
                  aria-current={step === i ? "step" : undefined}
                  className={cn(
                    "relative transition-opacity duration-300",
                    step === i ? "opacity-100" : "opacity-40",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "absolute -left-8 top-1.5 h-[11px] w-[11px] rounded-full border-2 border-[var(--thread)] transition-colors duration-300",
                      i <= step ? "bg-[var(--thread)]" : "bg-background",
                    )}
                  />
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {t("step")} {i + 1}
                  </p>
                  <h3 className="mt-1 text-lg font-semibold tracking-tight">
                    {t(`${s}.title`)}
                  </h3>
                  <p
                    className={cn(
                      "grid max-w-sm text-sm leading-relaxed text-muted-foreground transition-[grid-template-rows,margin] duration-300",
                      step === i ? "mt-1 grid-rows-[1fr]" : "mt-0 grid-rows-[0fr]",
                    )}
                  >
                    <span className="overflow-hidden">{t(`${s}.text`)}</span>
                  </p>
                </li>
              ))}
            </ol>
          </div>

          {/* Sağ: aynı görevler adım adım biçim değiştirir */}
          <div className="flex flex-col justify-center">
            <div className="flex items-center gap-3 border-b border-border pb-3">
              <h3 className="text-base font-semibold tracking-tight">
                {step === 0 ? t("backlog") : t("sprint")}
              </h3>
              {step > 0 && (
                <span className="text-[11px] font-semibold uppercase tracking-wide">
                  <ShinyText
                    text={t("active")}
                    color={isDark ? "#34d399" : "#059669"}
                    shineColor={isDark ? "#ecfdf5" : "#a7f3d0"}
                    speed={3}
                  />
                </span>
              )}
            </div>

            <ul className="relative">
              {step === 2 && (
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-y-0 left-[40%] right-0 grid grid-cols-4"
                >
                  {[0, 1, 2, 3].map((n) => (
                    <span key={n} className="border-l border-border/60" />
                  ))}
                </div>
              )}
              {TASKS.map((task) => (
                <motion.li
                  key={task.k}
                  layout
                  layoutId={`task-${task.k}`}
                  transition={spring}
                  className={cn(
                    "relative grid items-center gap-4 border-b border-border/60 px-2",
                    step === 2
                      ? "grid-cols-[40%_1fr] py-4"
                      : "grid-cols-[1fr_auto] py-3",
                  )}
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium tracking-tight">
                      {t(task.k)}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                      {task.id}
                    </p>
                  </div>

                  {step === 1 && (
                    <span className="inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                      <span aria-hidden className={cn("h-2 w-2 rounded-full", task.dot)} />
                      {t(`p.${task.p}`)}
                    </span>
                  )}
                  {step === 2 && (
                    <div className="relative h-5">
                      <motion.div
                        className={cn("absolute top-0 h-5 origin-left rounded-sm", task.tone)}
                        style={{
                          left: `${(task.from / SPAN) * 100}%`,
                          width: `${(task.days / SPAN) * 100}%`,
                        }}
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={reduce ? { duration: 0 } : { duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                      />
                    </div>
                  )}
                </motion.li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
