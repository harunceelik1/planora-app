"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "react-toastify";
import { Loader2, LogOut, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRouter } from "@/i18n/routing";
import { useDeleteProject } from "@/hooks/useDeleteProject";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type Props = {
  projectId: string;
  projectName: string;
  currentUserId: string;
  isOwner: boolean;
};

export function DangerZone({ projectId, projectName, currentUserId, isOwner }: Props) {
  const t = useTranslations("ProjectSettings.danger");
  const router = useRouter();
  const { deleteProject, isDeleting } = useDeleteProject();
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [typed, setTyped] = useState("");

  async function leave() {
    setLeaving(true);
    try {
      const res = await fetch("/api/project-members", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, userId: currentUserId }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error);
      toast.success(t("leaveSuccess"));
      router.push("/main");
    } catch (e) {
      toast.error(e instanceof Error && e.message ? e.message : "Error");
    } finally {
      setLeaving(false);
      setLeaveOpen(false);
    }
  }

  const row = "flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between";

  return (
    <div className="divide-y rounded-xl border border-destructive/30">
      <div className={row}>
        <div>
          <p className="text-sm font-medium">{t("leaveTitle")}</p>
          <p className="text-xs text-muted-foreground">
            {isOwner ? t("leaveOwnerHint") : t("leaveDescription")}
          </p>
        </div>
        <Button
          variant="outline"
          disabled={isOwner}
          onClick={() => setLeaveOpen(true)}
          className="gap-2 border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
        >
          <LogOut className="h-4 w-4" />
          {t("leaveButton")}
        </Button>
      </div>

      {isOwner && (
        <div className={row}>
          <div>
            <p className="text-sm font-medium">{t("deleteTitle")}</p>
            <p className="text-xs text-muted-foreground">{t("deleteDescription")}</p>
          </div>
          <Button variant="destructive" onClick={() => setDeleteOpen(true)} className="gap-2">
            <Trash2 className="h-4 w-4" />
            {t("deleteButton")}
          </Button>
        </div>
      )}

      <AlertDialog open={leaveOpen} onOpenChange={setLeaveOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("leaveTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{t("leaveDescription")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={leaving}>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              disabled={leaving}
              onClick={(e) => {
                e.preventDefault();
                leave();
              }}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              {leaving ? <Loader2 className="h-4 w-4 animate-spin" /> : t("leaveConfirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={deleteOpen} onOpenChange={(o) => { setDeleteOpen(o); if (!o) setTyped(""); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{t("deleteDescription")}</AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-1.5">
            <p className="text-xs text-muted-foreground">{t("deleteConfirmLabel", { name: projectName })}</p>
            <Input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              disabled={isDeleting || typed.trim() !== projectName}
              onClick={async (e) => {
                e.preventDefault();
                if (await deleteProject(projectId)) setDeleteOpen(false);
              }}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              {isDeleting ? t("deleting") : t("deleteConfirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
