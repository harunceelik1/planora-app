"use client";

import { useState, useEffect } from "react";
import { toast } from "react-toastify";
import { Issue, Project, Sprint } from "@/types/project";
import { useSession } from "next-auth/react";
import { DragDropContext, DropResult } from "@hello-pangea/dnd";
import { useTranslations } from "next-intl";
import { useSWRConfig } from "swr";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import CountUp from "@/components/CountUp";
import ShinyText from "@/components/ShinyText";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  createSprint,
  moveIssueToSprint,
  completeSprint,
} from "@/actions/sprint-actions";
import { deleteSprint } from "@/actions/sprint-actions";
import BacklogGroup from "./BacklogGroup";
import SprintGroup from "./SprintGroup";
import StartSprintModal from "./StartSprintModal";
import { TaskDetailSheet } from "./TaskDetailSheet";
import {
  DEFAULT_ISSUE_FILTERS,
  filterIssues,
  IssueFilters,
  IssueFilterState,
} from "../issue/issue-filters";

type ProjectWithSprints = Project & { sprints?: Sprint[] };

interface BacklogViewProps {
  project: ProjectWithSprints;
  issues: Issue[];
}

export default function BacklogView({
  project,
  issues: initialIssues,
}: BacklogViewProps) {
  const { data: session } = useSession();
  const { mutate } = useSWRConfig();
  const t = useTranslations("ProjectDetails");

  // Current user'ın rolünü bul
  const currentUserRole = (() => {
    if (!session?.user?.id) return "MEMBER";
    const currentMember = project.members?.find(
      (m) => m.user.id === session.user.id
    );
   return (currentMember?.role as "OWNER" | "ADMIN" | "MEMBER") || "MEMBER";
  })();

  // Sunucu işlemi reddederse kullanıcı sebebini görsün (önceden hata sessizce yutuluyordu).
  const notifyFailure = (
    res: { code?: string },
    fallbackKey: "backlogView.toast.sprintCreateFailed" | "backlogView.toast.moveFailed",
  ) => {
    toast.error(
      res.code === "forbidden" ? t("backlogView.permissions.manageSprints") : t(fallbackKey),
    );
  };

  const [isMounted, setIsMounted] = useState(false);
  const [issues, setIssues] = useState<Issue[]>(initialIssues || []);
  const [selectedIssue, setSelectedIssue] = useState<Issue | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [filters, setFilters] = useState<IssueFilterState>(DEFAULT_ISSUE_FILTERS);
  const [creatingSprint, setCreatingSprint] = useState(false);
  const [sprintModal, setSprintModal] = useState<{
    sprint: Sprint;
    mode: "start" | "settings";
  } | null>(null);
  const [confirmSprint, setConfirmSprint] = useState<Sprint | null>(null);

  const sprints = project.sprints || [];
  // Önce aktif sprintler, sonra planlananlar (kendi aralarında oluşturulma sırası korunur).
  const activeSprints = sprints
    .filter((sprint) => sprint.status !== "COMPLETED")
    .sort((a, b) => Number(b.status === "ACTIVE") - Number(a.status === "ACTIVE"));
  const canManage = currentUserRole !== "MEMBER";
  const activeCount = activeSprints.filter((s) => s.status === "ACTIVE").length;
  const plannedCount = activeSprints.length - activeCount;
  const backlogAll = issues.filter((issue) => !issue.sprintId);
  const backlogPoints = backlogAll.reduce((sum, issue) => sum + (issue.storyPoints ?? 0), 0);
  const projectApiKey = `/api/project/${project.id}`;
  const filteredIssues = filterIssues(issues, filters);
  const backlogIssues = filteredIssues.filter((issue) => !issue.sprintId);

  useEffect(() => {
    setIsMounted(true);
    if (!isUpdating) setIssues(initialIssues || []);
  }, [initialIssues, isUpdating]);

  const onDragEnd = async (result: DropResult) => {
    const { destination, source, draggableId } = result;
    if (
      !destination ||
      (destination.droppableId === source.droppableId &&
        destination.index === source.index)
    )
      return;

    const targetSprintId =
      destination.droppableId === "backlog" ? null : destination.droppableId;

    setIssues((current) => {
      const newIssues = [...current];
      const draggedIndex = newIssues.findIndex(
        (issue) => String(issue.id) === String(draggableId),
      );
      if (draggedIndex === -1) return current;

      const [draggedItem] = newIssues.splice(draggedIndex, 1);
      const updatedIssue: Issue = { ...draggedItem, sprintId: targetSprintId };

      const targetList = newIssues.filter((issue) =>
        targetSprintId === null
          ? !issue.sprintId
          : String(issue.sprintId) === String(targetSprintId),
      );
      const otherIssues = newIssues.filter((issue) =>
        targetSprintId === null
          ? !!issue.sprintId
          : String(issue.sprintId) !== String(targetSprintId),
      );

      targetList.splice(destination.index, 0, updatedIssue);
      return [...otherIssues, ...targetList];
    });

    if (destination.droppableId !== source.droppableId) {
      setIsUpdating(true);
      try {
        const res = await moveIssueToSprint(draggableId, targetSprintId);
        if (!res.success) notifyFailure(res, "backlogView.toast.moveFailed");
        await mutate(projectApiKey);
      } catch (error) {
        console.error("Kart taşınırken hata oluştu:", error);
        await mutate(projectApiKey);
      } finally {
        setTimeout(() => setIsUpdating(false), 300);
      }
    }
  };

  const handleMoveToSprint = async (
    issueId: string,
    targetSprintId: string | null,
  ) => {
    setIsUpdating(true);
    setIssues((current) =>
      current.map((issue) =>
        String(issue.id) === String(issueId)
          ? { ...issue, sprintId: targetSprintId }
          : issue,
      ),
    );
    try {
      const res = await moveIssueToSprint(issueId, targetSprintId);
      if (!res.success) notifyFailure(res, "backlogView.toast.moveFailed");
      await mutate(projectApiKey);
    } catch {
      await mutate(projectApiKey);
    } finally {
      setTimeout(() => setIsUpdating(false), 300);
    }
  };

  const handleCreateSprint = async () => {
    setCreatingSprint(true);
    try {
      const res = await createSprint(project.id);
      if (res.success && res.data) {
        toast.success(t("backlogView.toast.sprintCreated", { name: res.data.name }));
        await mutate(projectApiKey);
      } else {
        notifyFailure(res, "backlogView.toast.sprintCreateFailed");
      }
    } catch (error) {
      console.error("Sprint create error:", error);
      toast.error(t("backlogView.toast.sprintCreateFailed"));
    } finally {
      setCreatingSprint(false);
    }
  };

  const openSprintModal = (sprint: Sprint, mode: "start" | "settings") =>
    setSprintModal({ sprint, mode });
  const closeSprintModal = () => setSprintModal(null);
  const openCompleteSprintConfirm = (sprint: Sprint) =>
    setConfirmSprint(sprint);
  const closeCompleteSprintConfirm = () => setConfirmSprint(null);

  const handleDeleteSprint = async (sprintId: string) => {
    setIsUpdating(true);
    try {
      const res = await deleteSprint(sprintId);
      if (!res.success) {
        toast.error(res.error || t("backlogView.sprintDelete.failed"));
      } else {
        toast.success(t("backlogView.sprintDelete.success"));
      }
      await mutate(projectApiKey);
    } catch (error) {
      console.error("Sprint delete error:", error);
      toast.error(t("backlogView.sprintDelete.failed"));
    } finally {
      setTimeout(() => setIsUpdating(false), 300);
    }
  };

  const handleCompleteSprint = async (sprintId: string) => {
    setIsUpdating(true);
    try {
      const res = await completeSprint(sprintId);
      if (!res.success) {
        toast.error(res.error || t("backlogView.toast.sprintCompleteFailed"));
      } else {
        toast.success(t("backlogView.toast.sprintCompleted"));
      }
      await mutate(projectApiKey);
    } catch (error) {
      console.error(error);
      toast.error(t("backlogView.toast.sprintCompleteFailed"));
    } finally {
      setConfirmSprint(null);
      setTimeout(() => setIsUpdating(false), 300);
    }
  };

  if (!isMounted) return null;

  return (
    <div className="flex flex-col gap-12 w-full h-full p-4 sm:p-6 bg-transparent overflow-y-auto">
      <IssueFilters
        filters={filters}
        onChange={setFilters}
        issues={issues}
        members={project.members || []}
        resultCount={filteredIssues.length}
      />

      {/* ── Genel durum şeridi: kutusuz, sayılar + sprint oluştur ── */}
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4 border-b border-border/60 pb-5">
        <dl className="flex flex-wrap gap-x-10 gap-y-3">
          {[
            { label: t("backlogView.overview.active"), value: activeCount },
            { label: t("backlogView.overview.planned"), value: plannedCount },
            { label: t("backlogView.overview.backlogTasks"), value: backlogAll.length },
            { label: t("backlogView.overview.backlogPoints"), value: backlogPoints },
          ].map((stat) => (
            <div key={stat.label} className="flex flex-col gap-0.5">
              <dd className="order-1 text-2xl font-semibold tabular-nums tracking-tight">
                <CountUp to={stat.value} duration={0.8} trigger="load" />
              </dd>
              <dt className="order-2 text-xs text-muted-foreground">{stat.label}</dt>
            </div>
          ))}
        </dl>

        {canManage ? (
          <Button size="sm" variant="outline" onClick={handleCreateSprint} disabled={creatingSprint} className="h-8 gap-1.5">
            <Plus className="h-3.5 w-3.5" />
            {creatingSprint ? (
              <ShinyText text={t("backlogView.noSprints.creating")} speed={2.5} />
            ) : (
              t("backlogView.noSprints.createButton")
            )}
          </Button>
        ) : null}
      </div>

      <DragDropContext onDragEnd={onDragEnd}>
        {activeSprints.length > 0 && (
          <div className="flex flex-col gap-10">
            {activeSprints.map((sprint) => (
              <SprintGroup
                key={sprint.id}
                sprint={sprint}
                issues={filteredIssues.filter(
                  (issue) => String(issue.sprintId) === String(sprint.id),
                )}
                projectKey={project.projectKey}
                onOpenSprintModal={(mode: "start" | "settings") =>
                  openSprintModal(sprint, mode)
                }
                onCompleteSprint={() => openCompleteSprintConfirm(sprint)}
                onDeleteSprint={() => handleDeleteSprint(sprint.id)}
                onSelectIssue={setSelectedIssue}
                currentUserRole={currentUserRole}
              />
            ))}
          </div>
        )}

        <BacklogGroup
          issues={backlogIssues}
          project={project}
          sprints={sprints}
          onSelectIssue={setSelectedIssue}
          onMoveIssue={handleMoveToSprint}
          currentUserRole={currentUserRole}
        />
      </DragDropContext>

      <TaskDetailSheet
        task={selectedIssue}
        isOpen={!!selectedIssue}
        onClose={() => setSelectedIssue(null)}
        onDeleted={(deletedIssueId) => {
          setSelectedIssue(null);
          setIssues((current) =>
            current.filter((issue) => issue.id !== deletedIssueId),
          );
          mutate(projectApiKey);
        }}
        currentUser={session?.user}
      />

      <StartSprintModal
        sprint={sprintModal?.sprint ?? null}
        mode={sprintModal?.mode ?? "start"}
        onClose={closeSprintModal}
        onSuccess={() => mutate(projectApiKey)}
      />

      <Dialog
        open={!!confirmSprint}
        onOpenChange={(open) => !open && closeCompleteSprintConfirm()}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {t("backlogView.confirmCompleteSprint.title")}
            </DialogTitle>
            <DialogDescription>
              {t.rich("backlogView.confirmCompleteSprint.description", {
                sprintName: confirmSprint?.name || "",
                strong: (chunks) => <strong>{chunks}</strong>,
              })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={closeCompleteSprintConfirm}
            >
              {t("backlogView.confirmCompleteSprint.cancel")}
            </Button>
            <Button
              type="button"
              onClick={() =>
                confirmSprint && handleCompleteSprint(confirmSprint.id)
              }
            >
              {t("backlogView.confirmCompleteSprint.confirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
