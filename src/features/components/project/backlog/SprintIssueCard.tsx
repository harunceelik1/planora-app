"use client";

import { GripVertical } from "lucide-react";
import { Draggable } from "@hello-pangea/dnd";
import { cn } from "@/lib/utils";
import { Issue } from "@/types/project";
import { IssueLabelList } from "../issue/issue-labels";
import { PriorityMark } from "./priority-mark";

interface SprintIssueCardProps {
  issue: Issue;
  index: number;
  projectKey: string;
  onClick: () => void;
  disabled?: boolean;
}

/** Sprint içindeki görev satırı: kutu yok, ince ayraçla ayrılmış düz satır. */
export default function SprintIssueCard({
  issue,
  index,
  projectKey,
  onClick,
  disabled = false,
}: SprintIssueCardProps) {
  return (
    <Draggable
      draggableId={String(issue.id)}
      index={index}
      isDragDisabled={disabled}
    >
      {(provided, snapshot) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          className={cn(
            "group relative grid grid-cols-[20px_minmax(0,1fr)_auto] sm:grid-cols-[20px_minmax(220px,1fr)_112px] items-center gap-3 sm:gap-4 border-b border-border/50 px-2 py-3 text-foreground transition-colors duration-150 last:border-b-0",
            !disabled && "cursor-pointer hover:bg-accent/50",
            snapshot.isDragging &&
              "z-50 rounded-lg border-transparent bg-card shadow-xl ring-1 ring-border select-none",
            disabled && "cursor-default text-muted-foreground",
          )}
          onClick={() => !disabled && onClick()}
        >
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-2 left-0 w-0.5 origin-center scale-y-0 rounded-full bg-primary transition-transform duration-200 group-hover:scale-y-100"
          />
          <div
            {...provided.dragHandleProps}
            className={cn(
              "flex justify-center text-muted-foreground transition-opacity",
              disabled
                ? "cursor-not-allowed opacity-0"
                : "cursor-grab opacity-0 group-hover:opacity-70 active:cursor-grabbing",
            )}
          >
            <GripVertical size={15} />
          </div>

          <div className="min-w-0">
            <p className="truncate text-sm font-medium tracking-tight">
              {issue.title}
            </p>
            <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
              {projectKey}-{issue.number}
            </p>
            <IssueLabelList labels={issue.labels} limit={2} className="mt-1.5" />
          </div>

          <div className="flex justify-end">
            <PriorityMark priority={issue.priority} />
          </div>
        </div>
      )}
    </Draggable>
  );
}
