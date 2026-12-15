import { cn } from "@/lib/utils";

const dot: Record<string, string> = {
  LOW: "bg-sky-500",
  MEDIUM: "bg-amber-500",
  HIGH: "bg-orange-500",
  HIGHEST: "bg-rose-500",
};

/** Kutusuz öncelik göstergesi: renkli nokta + küçük etiket. */
export function PriorityMark({
  priority,
  className,
  hideLabel,
}: {
  priority?: string | null;
  className?: string;
  hideLabel?: boolean;
}) {
  const value = priority || "MEDIUM";
  return (
    <span
      className={cn(
        "inline-flex select-none items-center gap-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground",
        className,
      )}
    >
      <span
        aria-hidden
        className={cn("h-2 w-2 rounded-full", dot[value] ?? dot.MEDIUM)}
      />
      {hideLabel ? <span className="sr-only">{value}</span> : value}
    </span>
  );
}
