"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { motion, useReducedMotion, useScroll, useSpring } from "motion/react";

import { cn } from "@/lib/utils";

type Point = { x: number; y: number };

/**
 * Hikâyenin ipliği: logodaki camgöbeği ok. Her bölümde üst kenarın ortasından düşer ve
 * bölüm başlığının üstüne bir düğümle bağlanır. Bölüm görünüme girdikçe çizilir.
 * Konumlar piksel olarak ölçülür; böylece çizgi her genişlikte aynı kalınlıkta kalır.
 */
export default function StoryThread({
  anchorRef,
  scrollTarget,
  from = 0.5,
  className,
}: {
  /** Çizginin bağlandığı öğe (genelde bölüm başlığı). */
  anchorRef: RefObject<HTMLElement | null>;
  /** Çizimi süren öğe; verilmezse çizginin kendi kutusu. Yapışkan bölümlerde dış bölüm verilir. */
  scrollTarget?: RefObject<HTMLElement | null>;
  /** Üst kenarda çizginin başladığı yatay konum (0-1). */
  from?: number;
  className?: string;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const reduce = useReducedMotion();
  const [geo, setGeo] = useState<{ start: Point; end: Point } | null>(null);

  const { scrollYProgress } = useScroll({
    target: (scrollTarget ?? svgRef) as RefObject<HTMLElement | null>,
    offset: ["start 80%", "start 5%"],
  });
  const drawn = useSpring(scrollYProgress, { stiffness: 140, damping: 30, restDelta: 0.001 });

  useEffect(() => {
    const svg = svgRef.current;
    const anchor = anchorRef.current;
    if (!svg || !anchor) return;
    const measure = () => {
      const box = svg.getBoundingClientRect();
      const a = anchor.getBoundingClientRect();
      const end = { x: a.left - box.left + 6, y: a.top - box.top - 20 };
      if (end.y < 48) {
        setGeo(null);
        return;
      }
      setGeo({ start: { x: box.width * from, y: 0 }, end });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(svg);
    ro.observe(anchor);
    document.fonts?.ready.then(measure);
    return () => ro.disconnect();
  }, [anchorRef, from]);

  const d = geo
    ? `M ${geo.start.x} ${geo.start.y} C ${geo.start.x} ${geo.end.y * 0.6}, ${geo.end.x} ${geo.end.y * 0.3}, ${geo.end.x} ${geo.end.y}`
    : "";

  return (
    <svg
      ref={svgRef}
      aria-hidden
      className={cn("pointer-events-none absolute inset-0 h-full w-full overflow-visible", className)}
    >
      {geo && (
        <>
          <motion.path
            d={d}
            fill="none"
            stroke="var(--thread)"
            strokeWidth={3}
            strokeLinecap="round"
            style={{ pathLength: reduce ? 1 : drawn }}
          />
          <motion.circle
            cx={geo.end.x}
            cy={geo.end.y}
            r={5}
            fill="var(--thread)"
            style={{ scale: reduce ? 1 : drawn }}
          />
        </>
      )}
    </svg>
  );
}
