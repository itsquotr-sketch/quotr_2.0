"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check, Loader2 } from "lucide-react";
import { JobStatusTag } from "@/components/projects/JobStatusTag";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { updateProjectBusinessStatus } from "@/lib/projects/status-actions";
import {
  BUSINESS_STATUSES,
  LOST_REASON_OPTIONS,
  type BusinessStatus,
} from "@/lib/projects/status";
import { cn } from "@/lib/utils";

type BusinessStatusControlProps = {
  projectId: string;
  currentStatus: BusinessStatus | string;
  /** UI v5: opened from the Job menu ("Change status…"). */
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * Manual status override. Quotr already moves the status as the job progresses
 * (pricing, quote drafted, sent, accepted); this is for outcomes it cannot see,
 * such as a lost job. Same action and lost-reason flow as before.
 */
export function BusinessStatusControl({
  projectId,
  currentStatus,
  open,
  onOpenChange,
}: BusinessStatusControlProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [lostDialogOpen, setLostDialogOpen] = useState(false);

  const applyStatus = (status: BusinessStatus, lostReason?: string) => {
    setError(null);
    startTransition(async () => {
      const result = await updateProjectBusinessStatus({
        projectId,
        businessStatus: status,
        lostReason,
      });

      if (result.error) {
        setError(result.error);
        return;
      }

      setLostDialogOpen(false);
      onOpenChange(false);
      router.refresh();
    });
  };

  const handleSelect = (status: BusinessStatus) => {
    if (status === currentStatus) {
      return;
    }

    if (status === "lost") {
      onOpenChange(false);
      setLostDialogOpen(true);
      return;
    }

    applyStatus(status);
  };

  const handleLostReason = (reason: string) => {
    applyStatus("lost", reason);
  };

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          onOpenChange(next);
          if (!next) setError(null);
        }}
      >
        <DialogContent showCloseButton className="sm:max-w-sm" data-job-status-dialog>
          <DialogHeader>
            <DialogTitle>Job status</DialogTitle>
            <DialogDescription>
              Quotr updates this as the job moves through pricing and the quote. Change it
              only for things Quotr can&rsquo;t see, like a job you lost.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-1" role="radiogroup" aria-label="Job status">
            {BUSINESS_STATUSES.map((status) => {
              const selected = currentStatus === status.value;
              return (
                <button
                  key={status.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={isPending}
                  onClick={() => handleSelect(status.value)}
                  className={cn(
                    "flex min-h-11 items-center justify-between gap-3 rounded-lg px-3 text-left outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50",
                    selected && "bg-muted"
                  )}
                >
                  <JobStatusTag status={status.value} />
                  {selected ? (
                    isPending ? (
                      <Loader2 className="size-4 animate-spin text-muted-foreground" aria-label="Updating" />
                    ) : (
                      <Check className="size-4" aria-label="Current status" />
                    )
                  ) : null}
                </button>
              );
            })}
          </div>
          {error ? (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog
        open={lostDialogOpen}
        onOpenChange={(open) => {
          setLostDialogOpen(open);
          if (!open) {
            setError(null);
          }
        }}
      >
        <DialogContent showCloseButton className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Why was this lost?</DialogTitle>
            <DialogDescription>
              Optional — helps you track why jobs did not proceed.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            {LOST_REASON_OPTIONS.map((reason) => (
              <Button
                key={reason}
                type="button"
                variant="outline"
                className="h-auto justify-start px-3 py-2 text-left text-sm font-normal"
                disabled={isPending}
                onClick={() => handleLostReason(reason)}
              >
                {reason}
              </Button>
            ))}
            <Button
              type="button"
              variant="ghost"
              className="text-muted-foreground"
              disabled={isPending}
              onClick={() => applyStatus("lost")}
            >
              Skip for now
            </Button>
          </div>
          {error ? (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}
          <DialogFooter className="sr-only">
            <span>Lost reason dialog</span>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
