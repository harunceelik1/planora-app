"use client";

import { useMemo } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import {
  DAY_ROW_H,
  LEFT_W,
  MIN_DAY_LABEL_WIDTH,
  MONTH_ROW_H,
} from "@/types/timeline.types";
import { addDays, buildMonths, isoWeek } from "./timeline.utils";

interface TimelineScaleProps {
  start: Date;
  totalDays: number;
  dayW: number;
  todayDay: number;
}

/** Üstteki tarih cetveli: ay satırı + gün (veya hafta) satırı. */
export function TimelineScale({ start, totalDays, dayW, todayDay }: TimelineScaleProps) {
  const t = useTranslations("ProjectDetails.views.timeline");
  const format = useFormatter();
  const months = useMemo(() => buildMonths(start, totalDays), [start, totalDays]);
  const showDays = dayW >= MIN_DAY_LABEL_WIDTH;

  const days = useMemo(
    () => Array.from({ length: totalDays }, (_, i) => addDays(start, i)),
    [start, totalDays],
  );

  return (
    <div className="relative shrink-0" style={{ width: totalDays * dayW, height: MONTH_ROW_H + DAY_ROW_H }}>
      {/* Aylar */}
      {months.map((m) => (
        <div
          key={m.startDay}
          className="absolute top-0 border-b border-l border-border/70 first:border-l-0"
          style={{ left: m.startDay * dayW, width: m.days * dayW, height: MONTH_ROW_H }}
        >
          {/* Sola kaydırınca ay adı görev listesinin hemen sağında kalır */}
          <span
            className="sticky inline-block whitespace-nowrap px-2 text-xs font-semibold capitalize text-foreground"
            style={{ left: LEFT_W, lineHeight: `${MONTH_ROW_H}px` }}
          >
            {format.dateTime(m.date, { month: "long", year: "numeric" })}
          </span>
        </div>
      ))}

      {/* Günler veya haftalar */}
      <div className="absolute inset-x-0" style={{ top: MONTH_ROW_H, height: DAY_ROW_H }}>
        {showDays
          ? days.map((d, i) => {
              const weekend = d.getDay() === 0 || d.getDay() === 6;
              const isToday = i === todayDay;
              return (
                <div
                  key={i}
                  className={cn(
                    "absolute top-0 flex h-full flex-col items-center justify-center gap-0.5 text-[10px] leading-none",
                    d.getDay() === 1 && "border-l border-border/70",
                    weekend ? "text-muted-foreground/50" : "text-muted-foreground",
                  )}
                  style={{ left: i * dayW, width: dayW }}
                >
                  <span className="uppercase">
                    {format.dateTime(d, { weekday: dayW >= 48 ? "short" : "narrow" })}
                  </span>
                  <span
                    className={cn(
                      "flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-semibold tabular-nums",
                      isToday ? "bg-red-500 text-white" : weekend ? "" : "text-foreground",
                    )}
                  >
                    {d.getDate()}
                  </span>
                </div>
              );
            })
          : days.map((d, i) =>
              d.getDay() === 1 ? (
                <div
                  key={i}
                  className="absolute top-0 flex h-full items-center gap-1.5 overflow-hidden whitespace-nowrap border-l border-border/70 px-1.5 text-[10px]"
                  style={{ left: i * dayW, width: 7 * dayW }}
                >
                  <span className="font-semibold text-muted-foreground">
                    {t("week", { week: isoWeek(d) })}
                  </span>
                  <span className="text-foreground">
                    {format.dateTime(d, { day: "numeric", month: "short" })}
                  </span>
                </div>
              ) : null,
            )}

        {!showDays && todayDay >= 0 && todayDay < totalDays && (
          <div
            className="absolute bottom-0 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-red-500"
            style={{ left: todayDay * dayW + dayW / 2 }}
          />
        )}
      </div>
    </div>
  );
}
