"use client";

import { useRef, useState } from "react";
import {
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react";
import { useTranslations } from "next-intl";

import ShinyText from "@/components/ShinyText";
import { cn } from "@/lib/utils";
import { CARDS, LANES, countsAt, laneOf } from "./flow-logic";
import StoryThread from "./story-thread";


/**
 * Üç şeritli iş akışı sahnesi: kartlar kaydırdıkça Yapılacak -> Devam -> Tamamlandı şeritlerine akar.
 * Sahne gerçek HTML kartlarla CSS 3B (perspective + translateZ) olarak çizilir; yazılar her ölçekte keskin kalır.
 * Hareket azaltmada sabit, bitmiş halde durur.
 */

const ROW = 3.6; // rem
const HEAD = 3.2; // rem

function FlowCard({
  card,
  index,
  progress,
}: {
  card: (typeof CARDS)[number];
  index: number;
  progress: MotionValue<number>;
}) {
  const t = useTranslations("HomePage.flow");
  const lane = useTransform(progress, (p) => laneOf(index, p));
  const left = useTransform(lane, (l) => `${((l + 0.5) / 3) * 100}%`);
  const z = useTransform(lane, (l) => Math.sin((l % 1) * Math.PI) * 80);
  const rotateZ = useTransform(lane, (l) => Math.sin((l % 1) * Math.PI) * -3);
  const borderColor = useTransform(
    lane,
    [0, 1, 2],
    ["rgba(113,113,122,0.45)", "rgba(14,165,233,0.8)", "rgba(16,185,129,0.85)"],
  );
  const shadow = useTransform(lane, (l) => {
    const lift = Math.sin((l % 1) * Math.PI);
    return `0 ${6 + lift * 22}px ${14 + lift * 24}px rgba(0,0,0,${0.06 + lift * 0.18})`;
  });

  return (
    <motion.div
      className="absolute flex h-[2.6rem] w-[calc(33.333%-0.9rem)] items-center gap-2 rounded-md border bg-card px-2.5 text-card-foreground sm:px-3"
      style={{
        left,
        top: `${HEAD + index * ROW}rem`,
        x: "-50%",
        z,
        rotateZ,
        borderColor,
        boxShadow: shadow,
      }}
    >
      <span aria-hidden className={cn("h-2 w-2 shrink-0 rounded-full", card.dot)} />
      <span className="min-w-0">
        <span className="block truncate text-[11px] font-medium leading-tight sm:text-xs">{t(card.k)}</span>
        <span className="block font-mono text-[9px] leading-tight text-muted-foreground sm:text-[10px]">{card.id}</span>
      </span>
    </motion.div>
  );
}

export default function LandingFlow() {
  const t = useTranslations("HomePage.flow");
  // Bu bölüm her temada koyu arduvaz zeminde durur (hikâyede "gece mesaisi").
  const isDark = true;
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const finished = useMotionValue(1);
  const progress = reduce ? finished : scrollYProgress;

  const [counts, setCounts] = useState<number[]>(() => (reduce ? countsAt(1) : countsAt(0)));
  const [complete, setComplete] = useState(false);
  useMotionValueEvent(progress, "change", (p) => {
    const next = countsAt(p);
    setCounts((prev) => (prev.every((n, i) => n === next[i]) ? prev : next));
    setComplete(p > 0.96);
  });

  // İmleç sahneyi hafifçe çevirir.
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 90, damping: 18 });
  const sy = useSpring(my, { stiffness: 90, damping: 18 });
  const rotateY = useTransform(sx, (v) => -10 + v * 7);
  const rotateX = useTransform(sy, (v) => 14 - v * 5);

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reduce) return;
    const r = e.currentTarget.getBoundingClientRect();
    mx.set(((e.clientX - r.left) / r.width) * 2 - 1);
    my.set(((e.clientY - r.top) / r.height) * 2 - 1);
  };
  const onPointerLeave = () => {
    mx.set(0);
    my.set(0);
  };

  const sceneHeight = `${HEAD + CARDS.length * ROW + 0.6}rem`;

  return (
    <section
      ref={ref}
      aria-label={t("heading")}
      className={cn("dark relative bg-[#242b34] text-foreground dark:bg-[#0f1318]", reduce ? "py-20" : "h-[260svh]")}
    >
      <div className={cn("relative", !reduce && "sticky top-16 flex h-[calc(100svh-4rem)] items-center")}>
        <StoryThread anchorRef={headingRef} scrollTarget={ref} />
        <div className="relative mx-auto grid w-full max-w-6xl items-center gap-10 px-6 lg:grid-cols-[5fr_7fr] lg:gap-20">
          <div>
            <h2 ref={headingRef} className="font-display text-4xl font-extrabold leading-[0.92] tracking-[-0.005em] [font-stretch:70%] [word-spacing:0.06em] sm:text-5xl lg:text-6xl">{t("heading")}</h2>
            <p className="mt-4 hidden max-w-sm text-sm leading-relaxed text-muted-foreground sm:block sm:text-base">{t("text")}</p>

            <ul className="mt-6 grid grid-cols-3 gap-3 sm:mt-8 sm:flex sm:flex-col">
              {LANES.map((lane, idx) => (
                <li key={lane} className="flex flex-col gap-1 border-b border-border/60 pb-3 sm:flex-row sm:items-baseline sm:gap-4">
                  <span
                    className={cn(
                      "w-10 text-3xl font-semibold tabular-nums tracking-tight",
                      idx === 2 && counts[2] > 0 && "text-emerald-600 dark:text-emerald-400",
                    )}
                  >
                    {counts[idx]}
                  </span>
                  <span className="text-sm text-muted-foreground">{t(`lanes.${lane}`)}</span>
                </li>
              ))}
            </ul>

            <p className="mt-4 h-5 text-xs font-medium uppercase tracking-wide">
              {complete || reduce ? (
                <ShinyText
                  text={t("complete")}
                  color={isDark ? "#34d399" : "#059669"}
                  shineColor={isDark ? "#ecfdf5" : "#a7f3d0"}
                  speed={3}
                />
              ) : null}
            </p>
          </div>

          <div
            className="relative w-full select-none"
            style={{ perspective: "1100px", height: sceneHeight }}
            onPointerMove={onPointerMove}
            onPointerLeave={onPointerLeave}
          >
            
            <motion.div
              className="absolute inset-0"
              style={{
                transformStyle: "preserve-3d",
                rotateX: reduce ? 14 : rotateX,
                rotateY: reduce ? -10 : rotateY,
              }}
            >
              {/* Şeritler: biraz geride dururlar, kartlar önlerine kalkar */}
              <div className="absolute inset-0 grid grid-cols-3" style={{ transform: "translateZ(-24px)" }} aria-hidden>
                {LANES.map((lane, idx) => (
                  <div key={lane} className="relative border-l border-border/70 last:border-r">
                    <span
                      className={cn(
                        "absolute left-3 top-3 text-[11px] font-semibold uppercase tracking-wider",
                        idx === 2 ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground",
                      )}
                    >
                      {t(`lanes.${lane}`)}
                      <span className="ml-2 tabular-nums font-normal">{counts[idx]}</span>
                    </span>
                  </div>
                ))}
              </div>

              {CARDS.map((card, i) => (
                <FlowCard key={card.k} card={card} index={i} progress={progress} />
              ))}
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
