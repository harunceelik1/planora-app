"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useInView, useReducedMotion } from "motion/react";
import { useLocale, useTranslations } from "next-intl";
import { useTheme } from "next-themes";

import ShinyText from "@/components/ShinyText";
import SpotlightCard from "@/components/SpotlightCard";
import CountUp from "@/components/CountUp";
import { cn } from "@/lib/utils";
import StoryThread from "./story-thread";

// Zaman çizelgesi örneği: tarihler sabit, çünkü bu bir ürün görseli (gerçek veri değil).
const DAY = 24 * 60 * 60 * 1000;
const START = Date.UTC(2026, 10, 30);
const SPAN_DAYS = 28;

// Hero'daki epiğin dört alt görevi. base: görünür olunca başlayan ilerleme (%).
const BARS = [
  { key: "t1", from: 0, days: 9, base: 100, tone: "bg-emerald-600/80 dark:bg-emerald-500/70" },
  { key: "t2", from: 4, days: 12, base: 72, tone: "bg-[var(--thread)]" },
  { key: "t3", from: 11, days: 8, base: 38, tone: "bg-[var(--thread)]" },
  { key: "t4", from: 17, days: 10, base: 0, tone: "bg-foreground/45" },
] as const;
const LIVE_STEP = 7;
const LIVE_TURNS = 5;

/** Hikâyenin üçüncü bölümü: alt görevler tarihleriyle çizelgeye oturur ve canlı ilerler. */
export default function LandingTimeline() {
  const t = useTranslations("HomePage");
  const locale = useLocale();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const reduce = useReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const chartRef = useRef<HTMLDivElement>(null);
  const inView = useInView(chartRef, { once: true, amount: 0.4 });
  const [active, setActive] = useState<string | null>(null);
  const [turn, setTurn] = useState(0);

  // Çizelge görününce canlı oynar; hareket azaltma tercihi varsa sabit kalır.
  useEffect(() => {
    if (!inView || reduce) return;
    const id = window.setInterval(() => {
      setTurn((n) => (n >= LIVE_TURNS + 2 ? 0 : n + 1));
    }, 1800);
    return () => window.clearInterval(id);
  }, [inView, reduce]);

  const fmt = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" });
  const dateAt = (offsetDays: number) => fmt.format(new Date(START + offsetDays * DAY));
  const weeks = [0, 7, 14, 21].map(dateAt);
  const todayPct = (13 / SPAN_DAYS) * 100;
  const activeBar = BARS.find((b) => b.key === active);
  const progressOf = (bar: (typeof BARS)[number]) => {
    if (bar.key === "t2" || bar.key === "t3") {
      return Math.min(100, bar.base + Math.min(turn, LIVE_TURNS) * LIVE_STEP * (bar.key === "t2" ? 1.4 : 1));
    }
    return bar.base;
  };
  const totalDays = BARS.reduce((sum, b) => sum + b.days, 0);
  const overall = Math.round(BARS.reduce((sum, b) => sum + b.days * progressOf(b), 0) / totalDays);
  const shown = inView || reduce;

  return (
    <section ref={sectionRef} className="relative isolate bg-mist text-slate-ink">
      <StoryThread anchorRef={headingRef} />
      <div className="relative mx-auto grid min-h-[100svh] w-full max-w-6xl items-center gap-12 px-6 py-28 lg:grid-cols-[5fr_7fr] lg:gap-16">
        <div>
          <h2
            ref={headingRef}
            className="font-display text-5xl font-extrabold leading-[0.92] tracking-[-0.005em] [font-stretch:70%] [word-spacing:0.06em] sm:text-6xl lg:text-7xl"
          >
            {t("timelineChapter.heading")}
          </h2>
          <p className="mt-6 max-w-sm text-base leading-relaxed text-slate-ink/75">
            {t("timelineChapter.text")}
          </p>
        </div>

        <div ref={chartRef} className="w-full">
          <SpotlightCard
            theme={isDark ? "dark" : "light"}
            spotlightColor={isDark ? "#6ac5d5" : "#2fa9bf"}
            intensity={0.1}
            borderGlow={0.3}
            flare={false}
            style={{ padding: 0, borderRadius: "1rem" }}
          >
            <div className="grid grid-cols-[8.5rem_1fr] border-b border-border text-[11px] text-muted-foreground sm:grid-cols-[11rem_1fr]">
              <div className="px-4 py-2.5 font-medium text-foreground">{t("timeline.sprint")}</div>
              <div className="grid grid-cols-4 py-2.5">
                {weeks.map((w) => (
                  <span key={w} className="pl-2">
                    {w}
                  </span>
                ))}
              </div>
            </div>

            <div className="relative">
              <div className="pointer-events-none absolute inset-0 grid grid-cols-[8.5rem_1fr] sm:grid-cols-[11rem_1fr]">
                <div />
                <div className="relative">
                  <div className="absolute inset-y-0 left-1/4 w-px bg-border/60" />
                  <div className="absolute inset-y-0 left-2/4 w-px bg-border/60" />
                  <div className="absolute inset-y-0 left-3/4 w-px bg-border/60" />
                  <motion.div
                    className="absolute inset-y-0 z-10 w-0.5 bg-[var(--thread)]"
                    initial={{ left: "0%" }}
                    animate={{ left: shown ? `${todayPct}%` : "0%" }}
                    transition={reduce ? { duration: 0 } : { duration: 1.2, delay: 0.6, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <span className="absolute left-1.5 top-0.5 whitespace-nowrap bg-card px-1 text-[10px] font-semibold text-foreground">
                      {t("timeline.today")}
                    </span>
                  </motion.div>
                </div>
              </div>

              <ul className="relative pb-5 pt-7">
                {BARS.map((bar, i) => (
                  <li
                    key={bar.key}
                    className="grid h-12 grid-cols-[8.5rem_1fr] items-center sm:grid-cols-[11rem_1fr]"
                    onMouseEnter={() => setActive(bar.key)}
                    onMouseLeave={() => setActive(null)}
                  >
                    <span className="flex min-w-0 flex-col justify-center px-4">
                      <span
                        className={cn(
                          "truncate text-xs transition-colors",
                          active === bar.key ? "text-foreground" : "text-muted-foreground",
                        )}
                      >
                        {t(`timeline.${bar.key}`)}
                      </span>
                      <span className="mt-0.5 truncate text-[10px] tabular-nums">
                        {progressOf(bar) >= 100 ? (
                          <ShinyText
                            text={t("timeline.done")}
                            color={isDark ? "#34d399" : "#059669"}
                            shineColor={isDark ? "#ecfdf5" : "#a7f3d0"}
                            speed={3}
                          />
                        ) : progressOf(bar) > 0 ? (
                          <span className="text-muted-foreground/80">
                            {t("timeline.inProgress", { percent: Math.round(progressOf(bar)) })}
                          </span>
                        ) : (
                          <span className="text-muted-foreground/60">{t("timeline.planned")}</span>
                        )}
                      </span>
                    </span>
                    <div className="relative h-full">
                      <motion.div
                        className={cn(
                          "absolute top-1/2 h-5 -translate-y-1/2 origin-left overflow-hidden rounded-md bg-foreground/10 transition-opacity duration-150",
                          active && active !== bar.key && "opacity-40",
                        )}
                        style={{
                          left: `${(bar.from / SPAN_DAYS) * 100}%`,
                          width: `${(bar.days / SPAN_DAYS) * 100}%`,
                        }}
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: shown ? 1 : 0 }}
                        transition={reduce ? { duration: 0 } : { duration: 0.7, delay: 0.2 + i * 0.12, ease: [0.22, 1, 0.36, 1] }}
                      >
                        <span
                          aria-hidden
                          className={cn("absolute inset-y-0 left-0 transition-[width] duration-[1400ms] ease-out", bar.tone)}
                          style={{ width: `${progressOf(bar)}%` }}
                        />
                      </motion.div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex h-11 items-center border-t border-border px-4 text-xs text-muted-foreground">
              {activeBar ? (
                <span>
                  <span className="font-medium text-foreground">{t(`timeline.${activeBar.key}`)}</span>{" "}
                  {t("timeline.range", {
                    start: dateAt(activeBar.from),
                    end: dateAt(activeBar.from + activeBar.days),
                  })}
                </span>
              ) : (
                <span className="flex w-full items-center justify-between gap-3">
                  <span>{t("hero.epic")}</span>
                  <span className="tabular-nums">
                    <span className="font-medium text-foreground">
                      {shown ? <CountUp to={overall} duration={1.2} trigger="load" /> : 0}%
                    </span>{" "}
                    {t("timeline.overall")}
                  </span>
                </span>
              )}
            </div>
          </SpotlightCard>
        </div>
      </div>
    </section>
  );
}
