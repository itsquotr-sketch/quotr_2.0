"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  Archive,
  Copy,
  GitCompareArrows,
  HardHat,
  Menu,
  MoreHorizontal,
  Pencil,
  RotateCcw,
  Tag,
  Trash2,
} from "lucide-react";
import { BusinessStatusControl } from "@/components/projects/BusinessStatusControl";
import { EditProjectDialog } from "@/components/projects/EditProjectDialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  archiveProject,
  deleteProject,
  duplicateProject,
  restoreProject,
} from "@/lib/projects/lifecycle-actions";
import type { Project } from "@/lib/projects/types";

type ConfirmAction = "archive" | "delete" | null;

type ProjectActionsMenuProps = {
  project: Project;
  variant?: "header" | "card";
  showEdit?: boolean;
};

export function ProjectActionsMenu({
  project,
  variant = "header",
  showEdit = false,
}: ProjectActionsMenuProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isArchived = Boolean(project.archived_at);

  const runAction = (action: () => Promise<{ error?: string }>) => {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (result.error) {
        setError(result.error);
        return;
      }
      setConfirmAction(null);
      router.refresh();
    });
  };

  const handleDuplicate = () => {
    setError(null);
    startTransition(async () => {
      await duplicateProject(project.id);
    });
  };

  const handleConfirm = () => {
    if (confirmAction === "archive") {
      runAction(() => archiveProject(project.id));
      return;
    }

    if (confirmAction === "delete") {
      startTransition(async () => {
        setError(null);
        const result = await deleteProject(project.id, {
          redirectToDashboard: variant === "header",
        });
        if (result.error) {
          setError(result.error);
        }
      });
    }
  };

  return (
    <>
      <div className="flex items-center gap-1">
        {showEdit ? (
          <EditProjectDialog
            project={project}
            compactTrigger
            open={editOpen}
            onOpenChange={setEditOpen}
          />
        ) : null}
        <DropdownMenu
          onOpenChange={(open) => {
            // UI v5 speed: preload the Job menu destinations as the menu opens.
            if (open && variant === "header") {
              router.prefetch(`/app/projects/${project.id}/requests`);
              router.prefetch(`/app/projects/${project.id}/variations`);
            }
          }}
        >
          {variant === "card" ? (
            <DropdownMenuTrigger
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 lg:size-8"
              aria-label="Job actions"
              disabled={isPending}
              onClick={(event) => event.preventDefault()}
            >
              <MoreHorizontal className="size-4" />
            </DropdownMenuTrigger>
          ) : (
            <DropdownMenuTrigger
              className={cn(
                buttonVariants({ variant: "quiet" }),
                "h-10 min-h-10 gap-1.5 px-3 pointer-coarse:h-11 md:w-10 md:px-0"
              )}
              aria-label="Job actions"
              data-job-menu-trigger
              disabled={isPending}
            >
              <Menu className="size-[18px]" aria-hidden />
              <span className="md:hidden">Job</span>
            </DropdownMenuTrigger>
          )}
          <DropdownMenuContent align="end" className="w-56">
            {variant === "header" ? (
              <>
                {/* UI v5: on phone and tablet, Subbie prices and Variations live in the Job menu.
                    Desktop shows them to the right of the step rail. */}
                <DropdownMenuItem
                  className="min-h-11 lg:hidden"
                  data-job-menu-requests
                  onClick={() => router.push(`/app/projects/${project.id}/requests`)}
                >
                  <HardHat className="size-4" />
                  Subbie prices
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="min-h-11 lg:hidden"
                  data-job-menu-variations
                  onClick={() => router.push(`/app/projects/${project.id}/variations`)}
                >
                  <GitCompareArrows className="size-4" />
                  Variations
                </DropdownMenuItem>
                <DropdownMenuSeparator className="lg:hidden" />
              </>
            ) : null}
            {variant === "header" && !isArchived ? (
              <DropdownMenuItem
                className="min-h-11"
                data-job-menu-status
                onClick={() => setStatusOpen(true)}
              >
                <Tag className="size-4" />
                Change status…
              </DropdownMenuItem>
            ) : null}
            {showEdit ? (
              <DropdownMenuItem
                className="min-h-11 md:hidden"
                onClick={() => setEditOpen(true)}
              >
                <Pencil className="size-4" />
                Edit job details
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem className="min-h-11" onClick={handleDuplicate} disabled={isPending}>
              <Copy className="size-4" />
              Duplicate job
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {isArchived ? (
              <DropdownMenuItem
                className="min-h-11"
                onClick={() => runAction(() => restoreProject(project.id))}
                disabled={isPending}
              >
                <RotateCcw className="size-4" />
                Restore
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem
                className="min-h-11"
                onClick={() => setConfirmAction("archive")}
                disabled={isPending}
              >
                <Archive className="size-4" />
                Archive job
              </DropdownMenuItem>
            )}
            <DropdownMenuItem
              className="min-h-11"
              variant="destructive"
              onClick={() => setConfirmAction("delete")}
              disabled={isPending}
            >
              <Trash2 className="size-4" />
              Delete job
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {variant === "header" && !isArchived ? (
        <BusinessStatusControl
          projectId={project.id}
          currentStatus={project.business_status}
          open={statusOpen}
          onOpenChange={setStatusOpen}
        />
      ) : null}

      {error ? (
        <p className="mt-2 text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      <Dialog
        open={confirmAction !== null}
        onOpenChange={(open) => {
          if (!open) {
            setConfirmAction(null);
            setError(null);
          }
        }}
      >
        <DialogContent showCloseButton>
          <DialogHeader>
            <DialogTitle>
              {confirmAction === "archive"
                ? "Archive job?"
                : "Delete job?"}
            </DialogTitle>
            <DialogDescription>
              {confirmAction === "archive"
                ? "Archive this job? It will be hidden from active jobs but can be restored later."
                : "Delete this job? This will hide it from Today and Jobs. This action can be reversed later by an administrator, but not from the app yet."}
            </DialogDescription>
          </DialogHeader>
          {error ? (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              size="touch"
              disabled={isPending}
              onClick={() => setConfirmAction(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant={confirmAction === "delete" ? "destructive" : "default"}
              size="touch"
              disabled={isPending}
              onClick={handleConfirm}
            >
              {isPending
                ? "Working…"
                : confirmAction === "archive"
                  ? "Archive job"
                  : "Delete job"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
