"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";

import { useRouter } from "@/i18n/routing";
import { ROUTES } from "@/constants/routest";
import Magnet from "@/components/Magnet";
import ShinyText from "@/components/ShinyText";
import VariableProximity from "@/components/VariableProximity";
import { cn } from "@/lib/utils";

const EASE = [0.22, 1, 0.36, 1] as const;

// Alt görevlerin büyük kartın arkasından açıldığı yerler (rem) ve eğimleri.
const SUBTASKS = [
  { k: "s1", id: "PLN-2", x: -14, y: -7, r: -7, dot: "bg-orange-500" },
  { k: "s2", id: "PLN-3", x: 13.5, y: -8, r: 6, dot: "bg-amber-500" },
  { k: "s3", id: "PLN-4", x: -14.5, y: 6.6, r: 5, dot: "bg-sky-500" },
  { k: "s4", id: "PLN-5", x: 14, y: 7.2, r: -5, dot: "bg-emerald-500" },
] as const;

/**
 * İlk ekran: iki büyük satır ("Büyük plan," / "küçük adımlar.") ortadaki bir epik kartın
 * etrafına dağılır. Kart açılışta dört alt göreve bölünür; kartın altından hikâyenin ipliği
 * (logodaki camgöbeği ok) sarkar ve sayfanın geri kalanına iner.
 */
export default function LandingHero() {
  const t = useTranslations("HomePage.hero");
  const tHome = useTranslations("HomePage");
  const router = useRouter();
  const reduce = useReducedMotion();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  const sectionRef = useRef<HTMLElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const [thread, setThread] = useState("");

  // İplik: kartın alt kenarından küçük bir ilmekle bölümün alt-ortasına iner.
  useEffect(() => {
    const section = sectionRef.current;
    const card = cardRef.current;
    if (!section || !card) return;
    const measure = () => {
      const s = section.getBoundingClientRect();
      const c = card.getBoundingClientRect();
      const sx = c.left - s.left + c.width * 0.5;
      const sy = c.bottom - s.top - 2;
      const ex = s.width * 0.5;
      const ey = s.height + 2;
      const room = ey - sy;
      if (room < 60) {
        setThread("");
        return;
      }
      const L = Math.min(64, room * 0.22);
      setThread(
        [
          `M ${sx} ${sy}`,
          `C ${sx} ${sy + L * 1.1}, ${sx + L * 1.1} ${sy + L * 1.4}, ${sx + L * 0.55} ${sy + L * 2.2}`,
          `C ${sx} ${sy + L * 3}, ${sx - L * 1.25} ${sy + L * 2.3}, ${sx - L * 0.55} ${sy + L * 1.7}`,
          `C ${sx + L * 0.2} ${sy + L * 1.1}, ${ex} ${ey - room * 0.35}, ${ex} ${ey}`,
        ].join(" "),
      );
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(section);
    ro.observe(card);
    document.fonts?.ready.then(measure);
    return () => ro.disconnect();
  }, []);

  const fan = (delay: number) =>
    reduce ? { duration: 0 } : { type: "spring" as const, stiffness: 90, damping: 14, delay };

  const proximity = {
    fromFontVariationSettings: "'wght' 800, 'wdth' 62",
    toFontVariationSettings: "'wght' 900, 'wdth' 82",
    containerRef: sectionRef,
    radius: 170,
    falloff: "gaussian" as const,
  };

  return (
    <section
      ref={sectionRef}
      data-enter
      className="relative isolate overflow-hidden bg-paper text-slate-ink"
    >
      {/* Hikâyenin ipliği: büyük yazının önünden, kartın arkasından geçer */}
      <svg aria-hidden className="pointer-events-none absolute inset-0 z-[5] hidden h-full w-full lg:block">
        {thread && (
          <motion.path
            d={thread}
            fill="none"
            stroke="var(--thread)"
            strokeWidth={4}
            strokeLinecap="round"
            initial={reduce ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={reduce ? { duration: 0 } : { duration: 1.8, delay: 1.3, ease: EASE }}
          />
        )}
      </svg>

      <div className="relative mx-auto grid min-h-[calc(100svh-4rem)] w-full max-w-6xl grid-rows-[auto_1fr_auto] px-6 pb-16 pt-8 lg:pb-12">
        <motion.p
          className="text-sm font-medium text-slate-ink/70 sm:text-base"
          initial={reduce ? false : { opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: EASE }}
        >
          {t("tagline")}
        </motion.p>

        <h1 className="relative flex flex-col font-display text-[clamp(4.2rem,13vw,12rem)] leading-[0.84] tracking-[-0.02em] lg:grid lg:grid-cols-2 lg:grid-rows-2">
          <motion.span
            className="block pt-4 lg:col-start-1 lg:row-start-1 lg:self-start lg:pt-6"
            initial={reduce ? false : { opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.1, ease: EASE }}
          >
            <VariableProximity label={t("left")} {...proximity} />
          </motion.span>

          {/* Kahraman: epik kart ve ondan doğan alt görevler */}
          <span aria-hidden className="relative z-10 my-8 flex h-[14rem] items-center justify-center sm:h-[19rem] lg:absolute lg:inset-0 lg:my-0 lg:h-auto">
            <span className="relative block origin-center scale-[0.62] font-sans text-base leading-normal tracking-normal sm:scale-[0.8] lg:scale-100">
              {SUBTASKS.map((s, i) => (
                <motion.span
                  key={s.k}
                  className="absolute left-1/2 top-1/2 -ml-[5.75rem] -mt-[1.6rem] flex h-[3.2rem] w-[11.5rem] items-center gap-2.5 rounded-xl border border-border bg-card px-3 text-card-foreground shadow-[0_10px_30px_-12px_rgba(36,43,52,0.35)]"
                  initial={reduce ? false : { x: 0, y: 0, rotate: 0, scale: 0.85, opacity: 0 }}
                  animate={{ x: `${s.x}rem`, y: `${s.y}rem`, rotate: s.r, scale: 1, opacity: 1 }}
                  transition={fan(0.75 + i * 0.09)}
                >
                  <span aria-hidden className={cn("h-2 w-2 shrink-0 rounded-full", s.dot)} />
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-medium leading-tight">{t(s.k)}</span>
                    <span className="block font-mono text-[10px] leading-tight text-muted-foreground">{s.id}</span>
                  </span>
                </motion.span>
              ))}

              <motion.span
                ref={cardRef}
                className="relative block w-[19rem] rounded-2xl border border-border bg-card p-5 text-left text-card-foreground shadow-[0_30px_60px_-24px_rgba(36,43,52,0.45)]"
                initial={reduce ? false : { y: 30, opacity: 0, scale: 0.96 }}
                animate={{ y: 0, opacity: 1, scale: 1 }}
                transition={reduce ? { duration: 0 } : { duration: 0.8, delay: 0.35, ease: EASE }}
              >
                <span className="flex items-center justify-between">
                  <span className="font-mono text-[11px] text-muted-foreground">PLN-1</span>
                  <span aria-hidden className="flex -space-x-1.5">
                    {["bg-sky-600", "bg-amber-500", "bg-emerald-600"].map((c, i) => (
                      <span
                        key={c}
                        className={cn("grid h-6 w-6 place-items-center rounded-full border-2 border-card text-[9px] font-semibold text-white", c)}
                      >
                        {["E", "M", "D"][i]}
                      </span>
                    ))}
                  </span>
                </span>
                <span className="mt-3 block font-display text-[1.9rem] font-extrabold leading-[0.95] [font-stretch:75%]">
                  {t("epic")}
                </span>
                <span className="mt-2 block text-xs text-muted-foreground">{t("epicMeta")}</span>
                <span aria-hidden className="mt-4 grid grid-cols-4 gap-1">
                  {[0, 1, 2, 3].map((n) => (
                    <motion.span
                      key={n}
                      className="h-1.5 origin-left rounded-full"
                      style={{ background: n === 0 ? "var(--thread)" : "color-mix(in oklab, var(--thread) 22%, transparent)" }}
                      initial={reduce ? false : { scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={reduce ? { duration: 0 } : { duration: 0.5, delay: 1 + n * 0.1, ease: EASE }}
                    />
                  ))}
                </span>
                <span className="mt-4 flex items-center gap-2 border-t border-border pt-3 text-[12px] font-medium">
                  <Sparkles className="size-3.5 shrink-0 text-thread" aria-hidden />
                  <ShinyText
                    text={t("ai")}
                    color={isDark ? "#a1a1aa" : "#52525b"}
                    shineColor={isDark ? "#ecfeff" : "#0e7490"}
                    speed={3.4}
                  />
                </span>
              </motion.span>
            </span>
          </span>

          <motion.span
            className="block text-right lg:col-start-2 lg:row-start-2 lg:self-end"
            initial={reduce ? false : { opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.22, ease: EASE }}
          >
            <VariableProximity label={t("right")} {...proximity} />
          </motion.span>
        </h1>

        <motion.div
          className="relative z-20 mt-10 flex flex-col gap-6 lg:absolute lg:bottom-12 lg:left-6 lg:mt-0 lg:max-w-sm"
          initial={reduce ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.6, ease: EASE }}
        >
          <p className="max-w-sm text-base leading-relaxed text-slate-ink/75">{t("text")}</p>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Magnet padding={50} magnetStrength={4} maxOffset={10} disabled={!!reduce}>
              <button
                type="button"
                onClick={() => router.push(ROUTES.SIGN_UP)}
                className="group inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-slate-ink px-6 text-sm font-semibold text-paper transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-thread active:translate-y-0 sm:w-auto"
              >
                {tHome("createAccount")}
                <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              </button>
            </Magnet>
            <button
              type="button"
              onClick={() => router.push(ROUTES.SIGN_IN)}
              className="relative h-12 px-2 text-sm font-semibold text-slate-ink after:absolute after:inset-x-2 after:bottom-3 after:h-px after:origin-left after:scale-x-0 after:bg-current after:transition-transform after:duration-200 hover:after:scale-x-100 focus-visible:outline-2 focus-visible:outline-thread"
            >
              {tHome("signIn")}
            </button>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
