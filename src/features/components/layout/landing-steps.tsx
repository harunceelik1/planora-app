"use client";

import { useRef, useState } from "react";
import {
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
  type MotionValue,
} from "motion/react";
import { CalendarRange, FolderPlus, LineChart, MailPlus, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";
import StoryThread from "./story-thread";

const STEPS: { k: "s1" | "s2" | "s3" | "s4"; icon: LucideIcon; x: number; y: number; r: number; tone: string }[] = [
  { k: "s1", icon: FolderPlus, x: -22, y: 6, r: -5, tone: "bg-card text-card-foreground border-border" },
  { k: "s2", icon: MailPlus, x: 12, y: -10, r: 3.5, tone: "bg-[var(--thread)] text-[#10262b] border-transparent" },
  { k: "s3", icon: CalendarRange, x: -6, y: 10, r: -2, tone: "bg-deep text-[#eef2f3] border-white/10" },
  { k: "s4", icon: LineChart, x: 18, y: -4, r: 4.5, tone: "bg-card text-card-foreground border-border" },
];

const WINDOW = 0.17;
const startOf = (i: number) => 0.06 + i * 0.21;

function StepCard({
  step,
  index,
  progress,
  still,
}: {
  step: (typeof STEPS)[number];
  index: number;
  progress: MotionValue<number>;
  still: boolean;
}) {
  const t = useTranslations("HomePage.steps");
  const a = startOf(index);
  const y = useTransform(progress, [a, a + WINDOW], ["115vh", `${step.y}px`], { clamp: true });
  const rotate = useTransform(progress, [a, a + WINDOW], [step.r * 4, step.r], { clamp: true });
  const Icon = step.icon;

  return (
    <motion.article
      className={cn(
        "flex h-[15rem] w-[16rem] flex-col rounded-2xl border p-5 shadow-[0_30px_60px_-28px_rgba(36,43,52,0.55)] sm:h-[19rem] sm:w-[23rem] sm:p-6",
        !still && "absolute left-1/2 top-1/2 -ml-[8rem] -mt-[7.5rem] sm:-ml-[11.5rem] sm:-mt-[9.5rem]",
        step.tone,
      )}
      style={still ? undefined : { y, rotate, x: step.x, zIndex: index + 1 }}
    >
      <div className="flex items-start justify-between">
        <span className="font-display text-6xl font-black leading-[0.8] [font-stretch:62%] sm:text-7xl">{index + 1}</span>
        <Icon className="size-6 opacity-80" aria-hidden />
      </div>
      <h3 className="mt-auto font-display text-2xl font-extrabold leading-none [font-stretch:72%] sm:text-3xl">
        {t(`${step.k}.title`)}
      </h3>
      <p className="mt-2 text-sm leading-relaxed opacity-80">{t(`${step.k}.text`)}</p>
      <span className="mt-4 inline-flex w-fit items-center gap-2 rounded-full border border-current/20 px-3 py-1 text-xs font-medium">
        <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />
        {t(`${step.k}.chip`)}
      </span>
    </motion.article>
  );
}

/**
 * Dördüncü bölüm: ilk sprinte giden dört adım. Bölüm sabitlenir; kaydırdıkça kartlar
 * alttan gelip birbirinin üstüne hafif açılarla iner. Hareket azaltmada ızgara olarak durur.
 */
export default function LandingSteps() {
  const t = useTranslations("HomePage.steps");
  const reduce = !!useReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [count, setCount] = useState(0);

  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ["start start", "end end"] });
  useMotionValueEvent(scrollYProgress, "change", (p) => {
    const n = STEPS.filter((_, i) => p >= startOf(i) + WINDOW * 0.6).length;
    setCount((prev) => (prev === n ? prev : n));
  });

  return (
    <section
      ref={sectionRef}
      aria-label={t("heading")}
      className={cn("relative bg-paper text-slate-ink", reduce ? "py-24" : "h-[340svh]")}
    >
      <div className={cn("relative", !reduce && "sticky top-16 h-[calc(100svh-4rem)] overflow-hidden")}>
        <StoryThread anchorRef={headingRef} scrollTarget={sectionRef} />
        <div className="relative mx-auto grid h-full w-full max-w-6xl content-center gap-10 px-6 lg:grid-cols-[5fr_7fr] lg:items-center lg:gap-16">
          <div>
            <h2
              ref={headingRef}
              className="font-display text-4xl font-extrabold leading-[0.92] tracking-[-0.005em] [font-stretch:70%] [word-spacing:0.06em] sm:text-5xl lg:text-6xl"
            >
              {t("heading")}
            </h2>
            <p className="mt-6 hidden max-w-sm text-base leading-relaxed text-slate-ink/75 sm:block">{t("text")}</p>
            {!reduce && (
              <p className="mt-8 flex items-center gap-3 text-sm font-medium tabular-nums" aria-live="polite">
                <span className="flex gap-1" aria-hidden>
                  {STEPS.map((s, i) => (
                    <span
                      key={s.k}
                      className={cn(
                        "h-1.5 w-8 rounded-full transition-colors duration-300",
                        i < count ? "bg-[var(--thread)]" : "bg-slate-ink/15",
                      )}
                    />
                  ))}
                </span>
                {count} / {STEPS.length}
              </p>
            )}
          </div>

          <div
            className={cn(
              reduce ? "grid gap-6 sm:grid-cols-2" : "relative h-[19rem] sm:h-[26rem] lg:h-[30rem]",
            )}
          >
            {STEPS.map((s, i) => (
              <StepCard key={s.k} step={s} index={i} progress={scrollYProgress} still={reduce} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
