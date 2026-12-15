import type { Issue, Sprint } from "@/types/project";

// ─── Layout ───────────────────────────────────────────────────────────────────
export const DAY_MS = 24 * 60 * 60 * 1000;
export const LEFT_W = 320; // sol görev listesi genişliği (px)
export const ROW_H = 40; // görev satırı yüksekliği (px)
export const GROUP_H = 36; // grup başlığı yüksekliği (px)
export const MONTH_ROW_H = 28; // tarih başlığında ay satırı (px)
export const DAY_ROW_H = 36; // tarih başlığında gün/hafta satırı (px)
export const HEADER_H = MONTH_ROW_H + DAY_ROW_H;

export type TimelineZoom = "2w" | "1m" | "3m";
export type TimelineGroupBy = "sprint" | "assignee" | "status";

// Gün başına piksel: yakınlaştırma seviyesine göre.
export const ZOOM_DAY_WIDTH: Record<TimelineZoom, number> = {
  "2w": 56,
  "1m": 32,
  "3m": 12,
};

/** Gün sütunları bu genişlikten küçükse başlıkta günler yerine haftalar yazılır. */
export const MIN_DAY_LABEL_WIDTH = 24;

// ─── Model ────────────────────────────────────────────────────────────────────
/**
 * range     → başlangıç ve bitiş tarihi var
 * dueOnly   → sadece bitiş tarihi var (tek günlük işaret)
 * startOnly → sadece başlangıç tarihi var (tek günlük, bitişi açık)
 */
export type ScheduleKind = "range" | "dueOnly" | "startOnly";

export type TimelineItem = {
  issue: Issue;
  kind: ScheduleKind;
  startDay: number; // zaman çizelgesi başlangıcından itibaren gün
  durationDays: number; // en az 1
  isOverdue: boolean;
};

export type TimelineGroupKind = "sprint" | "noSprint" | "assignee" | "unassigned" | "status";

export type TimelineGroup = {
  key: string;
  kind: TimelineGroupKind;
  /** Sprint adı veya kişi adı; diğer gruplarda arayüz çevirir. */
  name: string | null;
  sprint?: Sprint;
  user?: { name: string | null; image?: string | null };
  /** Sprint grubunda sprintin tarih aralığı. */
  band?: { startDay: number; durationDays: number };
  items: TimelineItem[];
};

export type TimelineModel = {
  start: Date;
  totalDays: number;
  todayDay: number;
  groups: TimelineGroup[];
  scheduledCount: number;
};
