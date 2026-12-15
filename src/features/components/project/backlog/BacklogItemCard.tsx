"use client";

import {
  Copy,
  Pen,
  ArrowRight,
  MoreHorizontal,
  GripVertical,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Draggable } from "@hello-pangea/dnd";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
  DropdownMenuPortal,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { Issue, Project, Sprint, ProjectMember } from "@/types/project";
import { IssueAssigneeSelector } from "./issue-assignee-selector";
import { IssueLabelList } from "../issue/issue-labels";
import { PriorityMark } from "./priority-mark";

interface BacklogItemCardProps {
  issue: Issue;
  index: number;
  project: Project;
  sprints?: Sprint[];
  onEdit: () => void;
  onMove: (issueId: string, targetSprintId: string | null) => void;
  selected?: boolean;
  onToggleSelect?: (id: string) => void;
  currentUserRole?: "OWNER" | "ADMIN" | "MEMBER";
}

export default function BacklogItemCard({
  issue,
  index,
  project,
  sprints,
  onEdit,
  onMove,
  selected,
  onToggleSelect,
  currentUserRole = "MEMBER",
}: BacklogItemCardProps) {
  const t = useTranslations("ProjectDetails");
  const priority = issue.priority || "MEDIUM";
  const users = project.members?.map((member: ProjectMember) => member.user) || [];

  return (
    <Draggable draggableId={String(issue.id)} index={index}>
      {(provided, snapshot) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          className={cn(
            "group relative grid grid-cols-[20px_24px_minmax(0,1fr)_auto] md:grid-cols-[20px_28px_minmax(220px,1fr)_120px_150px_44px] items-center gap-3 md:gap-4 border-b border-border/50 px-2 py-3 text-foreground last:border-b-0",
            "transition-colors duration-150 hover:bg-accent/50",
            selected && "bg-primary/5 hover:bg-primary/10",
            snapshot.isDragging &&
              "z-50 rounded-lg border-transparent bg-card shadow-xl ring-1 ring-border",
          )}
        >
          {/* Drag Handle */}
          <div
            {...provided.dragHandleProps}
            className="flex justify-center  text-muted-foreground opacity-0 transition-opacity group-hover:opacity-70 cursor-grab active:cursor-grabbing"
          >
            <GripVertical size={16} />
          </div>

          {/* Checkbox */}
          <div className="flex justify-center">
            <Checkbox
              aria-label={`select-issue-${issue.id}`}
              checked={!!selected}
              onCheckedChange={() => onToggleSelect && onToggleSelect(issue.id)}
              className="h-4 w-4 cursor-pointer"
            />
          </div>

          {/* Task Info */}
          <div
            className="flex cursor-pointer flex-col items-start gap-1 overflow-hidden"
            onClick={onEdit}
          >
            <span className="w-full truncate text-sm font-medium leading-snug">
              {issue.title}
            </span>
            <div className="font-mono text-[11px] font-medium text-muted-foreground/80">
              {project.projectKey}-{issue.number}
            </div>
            <IssueLabelList labels={issue.labels} limit={3} />
          </div>

          {/* Priority Badge */}
          <div className="hidden items-center md:flex">
            <PriorityMark priority={priority} />
          </div>

          {/* Assignee Selector */}
          <div className="hidden min-w-0 md:block">
            <IssueAssigneeSelector
              issue={issue}
              members={users}
              projectId={project.id}
              currentUserRole={currentUserRole}
            />
          </div>

          {/* Actions Dropdown */}
          <div className="flex justify-end">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  className="h-8 w-8 rounded-lg p-0 text-muted-foreground outline-none hover:bg-muted hover:text-foreground"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48 bg-card text-card-foreground border-border">
                <DropdownMenuLabel>
                  {t("backlogView.table.actions")}
                </DropdownMenuLabel>
                <DropdownMenuItem
                  onClick={() =>
                    navigator.clipboard.writeText(String(issue.id))
                  }
                >
                  <Copy className="mr-2 h-3.5 w-3.5" />{" "}
                  {t("backlogView.table.copy_id")}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onEdit}>
                  <Pen className="mr-2 h-3.5 w-3.5" />{" "}
                  {t("backlogView.table.edit_task")}
                </DropdownMenuItem>
                {/* Sprint planlaması yalnızca proje sahibi ve yöneticilere açık */}
                {currentUserRole !== "MEMBER" && sprints?.length ? (
                  <>
                <DropdownMenuSeparator className="bg-border" />
                  <DropdownMenuSub>
                    <DropdownMenuSubTrigger>
                      <ArrowRight className="mr-2 h-3.5 w-3.5" />{" "}
                      {t("backlogView.table.move_to_sprint")}
                    </DropdownMenuSubTrigger>
                    <DropdownMenuPortal>
                      <DropdownMenuSubContent className="bg-card text-card-foreground border-border">
                        {sprints.map((s) => {
                          const isCompleted = s.status === "COMPLETED";

                          return (
                            <DropdownMenuItem
                              key={s.id}
                              onClick={() => !isCompleted && onMove(issue.id, s.id)}
                              disabled={isCompleted}
                              className={cn(
                                isCompleted && "opacity-50 cursor-not-allowed"
                              )}
                            >
                              <span className="truncate">
                                {s.name}
                              </span>
                            </DropdownMenuItem>
                          );
                        })}
                      </DropdownMenuSubContent>
                    </DropdownMenuPortal>
                  </DropdownMenuSub>
                  </>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      )}
    </Draggable>
  );
}