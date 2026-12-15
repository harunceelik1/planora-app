"use client";

import { useTranslations } from "next-intl";
import { CalendarX2, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { Issue } from "@/types/project";
import type { TimelineGroupBy, TimelineZoom } from "@/types/timeline.types";
import { STATUS_DOT } from "./timeline-styles";

const ZOOMS: TimelineZoom[] = ["2w", "1m", "3m"];
const GROUPS: TimelineGroupBy[] = ["sprint", "assignee", "status"];

interface TimelineToolbarProps {
  projectKey: string;
  zoom: TimelineZoom;
  onZoomChange: (zoom: TimelineZoom) => void;
  groupBy: TimelineGroupBy;
  onGroupByChange: (groupBy: TimelineGroupBy) => void;
  search: string;
  onSearchChange: (value: string) => void;
  canNavigate: boolean;
  onPrevious: () => void;
  onToday: () => void;
  onNext: () => void;
  unscheduled: Issue[];
  onOpenIssue: (issueId: string) => void;
}

export function TimelineToolbar({
  projectKey,
  zoom,
  onZoomChange,
  groupBy,
  onGroupByChange,
  search,
  onSearchChange,
  canNavigate,
  onPrevious,
  onToday,
  onNext,
  unscheduled,
  onOpenIssue,
}: TimelineToolbarProps) {
  const t = useTranslations("ProjectDetails.views.timeline");

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Gezinme */}
      <div className="flex items-center rounded-lg border bg-card p-0.5">
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          onClick={onPrevious}
          disabled={!canNavigate}
          aria-label={t("previous")}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="h-7 px-2.5 text-xs font-medium"
          onClick={onToday}
          disabled={!canNavigate}
        >
          {t("today")}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          onClick={onNext}
          disabled={!canNavigate}
          aria-label={t("next")}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {/* Yakınlaştırma */}
      <div role="group" aria-label={t("zoom.label")} className="flex items-center rounded-lg border bg-card p-0.5">
        {ZOOMS.map((z) => (
          <button
            key={z}
            type="button"
            aria-pressed={zoom === z}
            onClick={() => onZoomChange(z)}
            className={cn(
              "h-7 rounded-md px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground",
              zoom === z && "bg-primary text-primary-foreground hover:text-primary-foreground",
            )}
          >
            {t(`zoom.${z}`)}
          </button>
        ))}
      </div>

      {/* Gruplama */}
      <Select value={groupBy} onValueChange={(v) => onGroupByChange(v as TimelineGroupBy)}>
        <SelectTrigger size="sm" className="gap-1.5 bg-card text-xs">
          <span className="text-muted-foreground">{t("groupBy.label")}:</span>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {GROUPS.map((g) => (
            <SelectItem key={g} value={g} className="text-xs">
              {t(`groupBy.${g}`)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <div className="ml-auto flex items-center gap-2">
        {/* Arama */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchPlaceholder")}
            className="h-8 w-52 bg-card pl-8 text-xs"
          />
        </div>

        {/* Tarihsiz görevler */}
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm" className="h-8 gap-1.5 bg-card text-xs">
              <CalendarX2 className="h-3.5 w-3.5" />
              {t("unscheduled.button", { count: unscheduled.length })}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-80 p-0">
            <div className="border-b px-3 py-2.5">
              <p className="text-sm font-semibold">{t("unscheduled.title")}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{t("unscheduled.hint")}</p>
            </div>
            {unscheduled.length === 0 ? (
              <p className="px-3 py-4 text-center text-xs text-muted-foreground">
                {t("unscheduled.empty")}
              </p>
            ) : (
              <ul className="max-h-72 overflow-y-auto py-1">
                {unscheduled.map((issue) => (
                  <li key={issue.id}>
                    <button
                      type="button"
                      onClick={() => onOpenIssue(issue.id)}
                      className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs hover:bg-accent"
                    >
                      <span className={cn("h-2 w-2 shrink-0 rounded-full", STATUS_DOT[issue.status])} />
                      <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                        {projectKey}-{issue.number}
                      </span>
                      <span className="truncate">{issue.title}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </PopoverContent>
        </Popover>
      </div>
    </div>
  );
}
