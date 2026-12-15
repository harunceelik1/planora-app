// Çubuk renkleri: açık zemin + koyu metin, hem açık hem koyu temada okunur.
export const STATUS_BAR: Record<string, string> = {
  TODO: "border-slate-300 bg-slate-100 text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100",
  IN_PROGRESS:
    "border-blue-300 bg-blue-100 text-blue-900 dark:border-blue-700 dark:bg-blue-950 dark:text-blue-100",
  DONE: "border-emerald-300 bg-emerald-100 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-100",
  CANCELLED:
    "border-dashed border-slate-300 bg-transparent text-muted-foreground line-through dark:border-slate-600",
};

export const STATUS_DOT: Record<string, string> = {
  TODO: "bg-slate-400",
  IN_PROGRESS: "bg-blue-500",
  DONE: "bg-emerald-500",
  CANCELLED: "bg-slate-300 dark:bg-slate-600",
};

export const PRIORITY_TEXT: Record<string, string> = {
  HIGHEST: "text-red-500",
  HIGH: "text-orange-500",
  MEDIUM: "text-amber-500",
  LOW: "text-slate-400",
};

export const STATUS_KEYS = ["TODO", "IN_PROGRESS", "DONE", "CANCELLED"] as const;
