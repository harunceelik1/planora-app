"use client";

import { useEffect, useRef, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { AlertTriangle, Flag } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { LEFT_W, type TimelineItem } from "@/types/timeline.types";
import {
  addDays,
  allowedDragModes,
  dragPatch,
  previewDrag,
  type DragMode,
} from "./timeline.utils";
import { PRIORITY_TEXT, STATUS_BAR, STATUS_DOT } from "./timeline-styles";

export type ReschedulePatch = { startDate?: Date; dueDate?: Date };

interface TimelineBarProps {
  item: TimelineItem;
  timelineStart: Date;
  dayW: number;
  projectKey: string;
  /** Kullanıcı bu görevin tarihlerini değiştirebiliyorsa verilir. */
  onReschedule?: (patch: ReschedulePatch) => void;
}

const MOVE_THRESHOLD_PX = 4;
/** İmleç kaydırma alanının kenarına bu kadar yaklaşınca çizelge kendiliğinden kayar. */
const EDGE_PX = 56;
const MAX_SCROLL_SPEED = 900; // px/saniye (ekran yenileme hızından bağımsız)

type DragState = {
  mode: DragMode;
  originX: number;
  originScroll: number;
  lastX: number;
  delta: number;
  moved: boolean;
  scroller: HTMLElement | null;
  raf: number | null;
  lastFrame: number | null;
  onKey: (e: KeyboardEvent) => void;
};

/**
 * Bir görevin çubuğu (sadece bitiş tarihi varsa elmas işareti) ve ayrıntı balonu.
 * Sürükleyerek taşınır, kenarlarından çekilerek uzatılıp kısaltılır.
 */
export function TimelineBar({ item, timelineStart, dayW, projectKey, onReschedule }: TimelineBarProps) {
  const t = useTranslations("ProjectDetails.views.timeline");
  const format = useFormatter();
  const { issue, kind, isOverdue } = item;

  const canDrag = !!onReschedule;
  const modes = allowedDragModes(kind);
  const [hovered, setHovered] = useState(false);
  const [drag, setDrag] = useState<{ mode: DragMode; delta: number } | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const suppressClick = useRef(false);

  // Sürüklenirken çubuk önizleme konumunda çizilir.
  const { startDay, durationDays } = drag ? previewDrag(item, drag.mode, drag.delta) : item;

  const left = startDay * dayW;
  const isMarker = kind === "dueOnly";
  const barLeft = left + 2;
  const barW = Math.max(durationDays * dayW - 4, 8);
  const labelInside = !isMarker && barW >= 72;

  const startDate = addDays(timelineStart, startDay);
  const endDate = addDays(timelineStart, startDay + durationDays - 1);
  const dateText =
    durationDays === 1
      ? format.dateTime(startDate, { dateStyle: "medium" })
      : t("range", {
          start: format.dateTime(startDate, { day: "numeric", month: "short" }),
          end: format.dateTime(endDate, { dateStyle: "medium" }),
        });

  // ── Sürükleme ──
  // Kaydırma alanı da hesaba katılır: kenarda otomatik kayarken çubuk imleçle birlikte gider.
  const updateDelta = (d: DragState) => {
    const scrollShift = d.scroller ? d.scroller.scrollLeft - d.originScroll : 0;
    const delta = Math.round((d.lastX - d.originX + scrollShift) / dayW);
    if (delta !== d.delta) {
      d.delta = delta;
      setDrag({ mode: d.mode, delta });
    }
  };

  const autoScroll = (now: number) => {
    const d = dragRef.current;
    if (!d) return;
    // Kare arası süre; sekme arka plandayken büyük sıçramaları önlemek için sınırlanır.
    const dt = d.lastFrame === null ? 0 : Math.min(now - d.lastFrame, 64) / 1000;
    d.lastFrame = now;
    if (d.scroller && dt > 0) {
      const rect = d.scroller.getBoundingClientRect();
      const leftEdge = rect.left + LEFT_W; // sol görev listesi çizelgenin üstünü kapatır
      let speed = 0;
      if (d.lastX < leftEdge + EDGE_PX) {
        speed = -MAX_SCROLL_SPEED * Math.min(1, (leftEdge + EDGE_PX - d.lastX) / EDGE_PX);
      } else if (d.lastX > rect.right - EDGE_PX) {
        speed = MAX_SCROLL_SPEED * Math.min(1, (d.lastX - (rect.right - EDGE_PX)) / EDGE_PX);
      }
      if (speed !== 0) {
        d.scroller.scrollLeft += speed * dt;
        updateDelta(d);
      }
    }
    d.raf = requestAnimationFrame(autoScroll);
  };

  const beginDrag = (mode: DragMode) => (e: React.PointerEvent) => {
    if (!canDrag || e.button !== 0 || !modes.includes(mode)) return;
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const scroller = e.currentTarget.closest<HTMLElement>("[data-timeline-scroller]");
    // Esc ile sürükleme iptal edilir.
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") endDrag(false);
    };
    window.addEventListener("keydown", onKey);
    dragRef.current = {
      mode,
      originX: e.clientX,
      originScroll: scroller?.scrollLeft ?? 0,
      lastX: e.clientX,
      delta: 0,
      moved: false,
      scroller,
      raf: null,
      lastFrame: null,
      onKey,
    };
    dragRef.current.raf = requestAnimationFrame(autoScroll);
    setDrag({ mode, delta: 0 });
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    if (Math.abs(e.clientX - d.originX) > MOVE_THRESHOLD_PX) d.moved = true;
    d.lastX = e.clientX;
    updateDelta(d);
  };

  function endDrag(commit: boolean) {
    const d = dragRef.current;
    dragRef.current = null;
    if (!d) return;
    if (d.raf !== null) cancelAnimationFrame(d.raf);
    window.removeEventListener("keydown", d.onKey);
    // Sürükleme sonrası gelen tıklama görev detayını açmasın.
    suppressClick.current = d.moved;
    if (commit && d.delta !== 0 && onReschedule) {
      onReschedule(dragPatch(kind, d.mode, timelineStart, previewDrag(item, d.mode, d.delta)));
    }
    setDrag(null);
  }

  // Bileşen sürükleme sırasında kaldırılırsa döngüyü ve dinleyiciyi temizle.
  useEffect(
    () => () => {
      const d = dragRef.current;
      if (d?.raf != null) cancelAnimationFrame(d.raf);
      if (d) window.removeEventListener("keydown", d.onKey);
    },
    [],
  );

  const label = (
    <span className="flex min-w-0 items-center gap-1">
      {isOverdue && <AlertTriangle className="h-3 w-3 shrink-0 text-red-500" />}
      <span className="truncate">{issue.title}</span>
    </span>
  );

  const handle = (mode: "start" | "end") =>
    canDrag && modes.includes(mode) ? (
      <span
        aria-hidden
        onPointerDown={beginDrag(mode)}
        className={cn(
          "absolute inset-y-0 z-10 w-2 cursor-ew-resize touch-none",
          mode === "start" ? "left-0" : "right-0",
          "after:absolute after:inset-y-1.5 after:w-0.5 after:rounded-full after:bg-current after:opacity-0 after:transition-opacity group-hover/bar:after:opacity-40",
          mode === "start" ? "after:left-0.5" : "after:right-0.5",
        )}
      />
    ) : null;

  return (
    <Tooltip open={hovered && !drag} onOpenChange={setHovered}>
      <TooltipTrigger asChild>
        <div
          className={cn(
            "group/bar absolute top-1/2 flex -translate-y-1/2 items-center gap-1.5",
            drag && "z-20",
          )}
          style={{ left: isMarker ? left : barLeft }}
          onPointerMove={onPointerMove}
          onPointerUp={() => endDrag(true)}
          onPointerCancel={() => endDrag(false)}
          onClickCapture={(e) => {
            if (suppressClick.current) {
              suppressClick.current = false;
              e.stopPropagation();
            }
          }}
        >
          {/* Sürüklerken yeni tarihler çubuğun üstünde görünür */}
          {drag && (
            <span className="pointer-events-none absolute -top-7 left-0 whitespace-nowrap rounded-md bg-foreground px-2 py-0.5 text-[11px] font-medium text-background shadow-md">
              {dateText}
            </span>
          )}

          {isMarker ? (
            <span
              onPointerDown={beginDrag("move")}
              className={cn(
                "h-3 w-3 shrink-0 rotate-45 rounded-[2px] border-2 border-background shadow-sm",
                STATUS_DOT[issue.status] ?? STATUS_DOT.TODO,
                isOverdue && "ring-2 ring-red-500",
                canDrag && "cursor-grab touch-none",
                drag && "cursor-grabbing ring-2 ring-primary",
              )}
              style={{ marginLeft: dayW / 2 - 6 }}
            />
          ) : (
            <div
              onPointerDown={beginDrag("move")}
              className={cn(
                "relative flex h-7 shrink-0 items-center overflow-hidden rounded-md border px-2 text-xs font-medium shadow-xs transition-shadow group-hover/row:shadow-md",
                STATUS_BAR[issue.status] ?? STATUS_BAR.TODO,
                kind === "startOnly" &&
                  !(drag?.mode === "end") &&
                  "rounded-r-none border-r-0 [mask-image:linear-gradient(to_right,black_55%,transparent)]",
                isOverdue && "border-red-400 ring-1 ring-red-400 dark:border-red-500 dark:ring-red-500",
                canDrag && "cursor-grab touch-none",
                drag && "cursor-grabbing shadow-lg ring-2 ring-primary",
              )}
              style={{ width: barW }}
            >
              {handle("start")}
              {labelInside && label}
              {handle("end")}
            </div>
          )}

          {!labelInside && (
            <span className="max-w-64 whitespace-nowrap text-xs text-muted-foreground">{label}</span>
          )}
        </div>
      </TooltipTrigger>

      <TooltipContent side="top" align="start" className="w-64 p-0">
        <div className="border-b border-border/60 px-3 py-2">
          <p className="font-mono text-[10px] text-muted-foreground">
            {projectKey}-{issue.number}
          </p>
          <p className="mt-0.5 text-sm font-semibold leading-snug">{issue.title}</p>
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 px-3 py-2 text-xs">
          <dt className="text-muted-foreground">{t("tooltip.dates")}</dt>
          <dd className={cn("font-medium", isOverdue && "text-red-500")}>
            {dateText}
            {kind === "range" && (
              <span className="ml-1 text-muted-foreground">
                ({t("tooltip.duration", { count: durationDays })})
              </span>
            )}
            {kind !== "range" && (
              <span className="block text-[11px] font-normal text-muted-foreground">
                {t(kind === "dueOnly" ? "legend.dueOnly" : "legend.startOnly")}
              </span>
            )}
          </dd>
          <dt className="text-muted-foreground">{t("tooltip.status")}</dt>
          <dd className="flex items-center gap-1.5 font-medium">
            <span className={cn("h-2 w-2 rounded-full", STATUS_DOT[issue.status])} />
            {t(`status.${issue.status}`)}
            {isOverdue && <span className="text-red-500">· {t("legend.overdue")}</span>}
          </dd>
          <dt className="text-muted-foreground">{t("tooltip.priority")}</dt>
          <dd className="flex items-center gap-1.5 font-medium">
            <Flag className={cn("h-3 w-3", PRIORITY_TEXT[issue.priority])} />
            {t(`priority.${issue.priority}`)}
          </dd>
          <dt className="text-muted-foreground">{t("tooltip.assignee")}</dt>
          <dd className="truncate font-medium">{issue.assignee?.name ?? t("unassigned")}</dd>
        </dl>
      </TooltipContent>
    </Tooltip>
  );
}
