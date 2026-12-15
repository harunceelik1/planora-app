"use client";

import { useState } from "react";
import { toast } from "react-toastify";
import { useSWRConfig } from "swr";
import { ChevronDown, Trash2, LayoutList, Lock } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import SpotlightCard from "@/components/SpotlightCard";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox"; // Hazır Checkbox bileşeni eklendi
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogAction,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { Droppable } from "@hello-pangea/dnd";
import CountUp from "@/components/CountUp";
import BlurText from "@/components/BlurText";
import { cn } from "@/lib/utils";
import Collapse from "@/components/Collapse";
import { InlineIssueCreator } from "../issue/inline-issue-creator";
import BacklogItemCard from "./BacklogItemCard";
import { Issue, Project, Sprint } from "@/types/project";

interface BacklogGroupProps {
  issues: Issue[];
  project: Project;
  sprints: Sprint[];
  onSelectIssue: (issue: Issue) => void;
  onMoveIssue: (issueId: string, targetSprintId: string | null) => void;
  currentUserRole?: "OWNER" | "ADMIN" | "MEMBER";
}

export default function BacklogGroup({
  issues,
  project,
  sprints,
  onSelectIssue,
  onMoveIssue,
  currentUserRole = "MEMBER",
}: BacklogGroupProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const t = useTranslations("ProjectDetails");
  const { mutate } = useSWRConfig();
  const projectApiKey = `/api/project/${project.id}`;
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const totalPoints = issues.reduce((sum, issue) => sum + (issue.storyPoints ?? 0), 0);

  const selectedCount = Object.keys(selectedIds).length;
  const isAllSelected = issues.length > 0 && selectedCount === issues.length;

  return (
    <SpotlightCard
      theme={isDark ? "dark" : "light"}
      spotlightColor={isDark ? "#60a5fa" : "#3b82f6"}
      intensity={0.08}
      borderGlow={0}
      flare={false}
      style={{
        "--spotlight-card-surface": "transparent",
        "--spotlight-card-border": "transparent",
        "--spotlight-card-shadow": "none",
        padding: 0,
        borderRadius: "0.75rem",
        overflow: "visible",
      } as React.CSSProperties}
    >
     <section className="relative flex flex-col py-3 pl-5 pr-3 text-foreground">
      <span aria-hidden className="absolute bottom-1 left-0 top-1 w-[3px] rounded-full bg-border" />

      {/* ─── Header ─────────────────────────────────────────────────────────── */}
      <div
        className={cn(
          "sticky top-0 z-10 -mx-2 flex flex-wrap items-center justify-between gap-3 bg-background/85 px-2 py-1 backdrop-blur-sm",
          isExpanded && "pb-2",
        )}
      >
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="group flex cursor-pointer items-center gap-2.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-expanded={isExpanded}
        >
          <span className="-ml-1.5 flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors duration-150 group-hover:bg-accent group-hover:text-foreground">
            <ChevronDown
              className={cn(
                "h-3.5 w-3.5 transition-transform duration-300",
                isExpanded ? "rotate-0" : "-rotate-90",
              )}
            />
          </span>
          <div className="flex items-center gap-2">
            <LayoutList className="h-4 w-4 text-muted-foreground" />
            <span className="text-base font-semibold tracking-tight text-foreground">
              {t("backlogView.backlog.title")}
            </span>
          </div>
          <span className="inline-flex items-center text-xs font-medium tabular-nums text-muted-foreground">
            <CountUp
              to={issues.length}
              duration={0.8}
              trigger="load"
            />
          </span>
          {totalPoints > 0 && (
            <span className="text-xs tabular-nums text-muted-foreground">
              <CountUp to={totalPoints} duration={0.8} trigger="load" /> {t("backlogView.points")}
            </span>
          )}
        </button>

        {currentUserRole === "MEMBER" && (
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Lock className="h-3.5 w-3.5 shrink-0" />
            {t("backlogView.permissions.manageSprints")}
          </span>
        )}
      </div>

      <Collapse open={isExpanded} keepMounted>
        <div>
          {/* Inline issue creator */}
          <div className="border-b border-border/40 py-2.5">
            <InlineIssueCreator
              projectId={project.id}
              isSprint={false}
              className="border-none bg-transparent px-0 shadow-none"
            />
          </div>

          {/* ─── Bulk action bar (Toplu İşlem Çubuğu) ────────────────────────────────────────────────── */}
          {selectedCount > 0 && (
            <div className="flex items-center justify-between gap-3 border-b border-l-2 border-b-border/60 border-l-primary bg-primary/5 px-4 py-2">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-primary flex items-center justify-center text-[10px] font-bold text-primary-foreground tabular-nums shadow-sm">
                  {selectedCount}
                </span>
                <span className="text-xs font-medium text-foreground/90">
                  {t("backlogView.bulkDelete.selected", { count: selectedCount })}
                </span>
              </div>

              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="destructive" size="sm" className="h-7 px-3 gap-1.5 text-xs rounded-lg font-medium shadow-sm">
                    <Trash2 className="h-3 w-3" />
                    {t("backlogView.bulkDelete.delete")}
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent className="rounded-2xl border-border shadow-2xl bg-background text-foreground max-w-[425px]">
                  <AlertDialogHeader>
                    <AlertDialogTitle className="text-foreground font-semibold tracking-tight">
                      {t("backlogView.bulkDelete.confirm")}
                    </AlertDialogTitle>
                    <AlertDialogDescription className="text-muted-foreground text-sm">
                      {t("backlogView.bulkDelete.confirm")}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter className="gap-2 sm:gap-3">
                    <AlertDialogCancel className="rounded-lg border-input bg-background hover:bg-muted text-foreground transition-colors m-0">
                      {t("backlogView.modal.buttons.cancel")}
                    </AlertDialogCancel>
                    <AlertDialogAction
                      className="rounded-lg bg-destructive text-destructive-foreground hover:bg-destructive/90 font-medium transition-colors"
                      onClick={async () => {
                        const ids = Object.keys(selectedIds);
                        try {
                          const res = await fetch(`/api/issue/bulk-delete`, {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ ids }),
                          });
                          const data = await res.json();
                          if (res.ok && data.success) {
                            setSelectedIds({});
                            mutate(projectApiKey);
                            toast.success(t("backlogView.bulkDelete.success", { count: ids.length }));
                          } else {
                            toast.error(data.error || t("backlogView.bulkDelete.failed"));
                          }
                        } catch (e) {
                          console.error(e);
                          toast.error(t("backlogView.bulkDelete.failed"));
                        }
                      }}
                    >
                      {t("backlogView.bulkDelete.delete")}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          )}

          {/* Table Header */}
          {issues.length > 0 && (
            <div className="hidden md:grid md:grid-cols-[20px_28px_minmax(220px,1fr)_120px_150px_44px] items-center gap-4 border-b border-border/40 px-2 py-2 text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
              {/* UI/UX Uyumlu Checkbox Component Entegrasyonu */}
              <div className="flex items-center justify-center">
                <Checkbox
                  checked={isAllSelected}
                  onCheckedChange={(checked) => {
                    if (!checked) {
                      setSelectedIds({});
                    } else {
                      const allSelected: Record<string, boolean> = {};
                      issues.forEach((issue) => {
                        allSelected[issue.id] = true;
                      });
                      setSelectedIds(allSelected);
                    }
                  }}
                  aria-label="Select all issues"
                />
              </div>
              <div />
              <div>{t("backlogView.table.task_name")}</div>
              <div>{t("backlogView.table.priority")}</div>
              <div>{t("backlogView.table.assignee")}</div>
              <div className="text-right">{t("backlogView.table.actions_header")}</div>
            </div>
          )}

          {/* Droppable Area */}
          <Droppable droppableId="backlog" type="task">
            {(provided, snapshot) => (
              <div
                ref={provided.innerRef}
                {...provided.droppableProps}
                className={cn(
                  "flex w-full flex-col rounded-xl transition-colors duration-150",
                  issues.length === 0 && "min-h-28",
                  snapshot.isDraggingOver &&
                    issues.length > 0 &&
                    "bg-primary/5",
                )}
              >
                {issues.length === 0 ? (
                  <div
                    className={cn(
                      "mt-3 flex select-none flex-col items-center justify-center rounded-xl border border-dashed px-4 py-8 text-center transition-colors",
                      snapshot.isDraggingOver
                        ? "border-primary bg-primary/5"
                        : "border-border/60 bg-transparent",
                    )}
                  >
                    <BlurText
                      text={t("backlogView.backlog.emptyTitle")}
                      trigger="load"
                      delay={35}
                      stepDuration={0.25}
                      blur={6}
                      distance={10}
                      className="text-sm font-medium text-foreground"
                    />
                    <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
                      {t("backlogView.backlog.emptyDescription")}
                    </p>
                  </div>
                ) : (
                  issues.map((issue, index) => (
                    <BacklogItemCard
                      key={issue.id}
                      issue={issue}
                      index={index}
                      project={project}
                      sprints={sprints}
                      onEdit={() => onSelectIssue(issue)}
                      onMove={onMoveIssue}
                      selected={!!selectedIds[issue.id]}
                      onToggleSelect={(id: string) => {
                        setSelectedIds((prev) => {
                          const copy = { ...prev };
                          if (copy[id]) delete copy[id];
                          else copy[id] = true;
                          return copy;
                        });
                      }}
                      currentUserRole={currentUserRole}
                    />
                  ))
                )}
                {provided.placeholder}
              </div>
            )}
          </Droppable>
        </div>
      </Collapse>
     </section>
    </SpotlightCard>
  );
}