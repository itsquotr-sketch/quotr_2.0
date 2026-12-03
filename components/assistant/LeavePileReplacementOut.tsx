"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { QuotrProgress } from "@/components/brand/QuotrProgress";
import { leaveDeckPileReplacementOut } from "@/lib/assistant/deck-scope-actions";

/**
 * Owner decision 2026-12-02: requested pile replacement that nobody will
 * price can be left out of the job on purpose. One tap asks to confirm, then
 * saves the choice and rebuilds the estimate. The work shows as an exclusion
 * on the quote instead of blocking the price as incomplete.
 */
export function LeavePileReplacementOut({
  projectId,
  workAreaId,
  className,
}: {
  projectId: string;
  workAreaId: string;
  className?: string;
}) {
  const [confirming, setConfirming] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setError(null);
    setRunning(true);
    const result = await leaveDeckPileReplacementOut({ projectId, workAreaId }).catch(() => ({
      error: "That didn't save. Try again.",
    }));
    if (result.error) {
      setRunning(false);
      setError(result.error);
      return;
    }
    // Fresh estimate, pricing and counts from the server.
    window.location.reload();
  };

  return (
    <div className={className} data-leave-pile-out>
      {confirming ? (
        <div className="space-y-2 rounded-lg border border-border bg-background p-3">
          <p className="text-sm leading-6 text-foreground">
            Pile/post replacement will be left out of this job and listed as excluded on the quote.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              className="min-h-11"
              disabled={running}
              data-leave-pile-out-confirm
              onClick={() => void run()}
            >
              Leave it out
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              disabled={running}
              onClick={() => setConfirming(false)}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          data-leave-pile-out-open
          onClick={() => setConfirming(true)}
        >
          Leave it out of this job
        </Button>
      )}
      {error ? (
        <p className="mt-2 text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      {running ? (
        <QuotrProgress
          title="Updating your estimate"
          steps={["Saving your choice", "Rebuilding the estimate", "Opening it for you"]}
          stepMs={1200}
        />
      ) : null}
    </div>
  );
}
