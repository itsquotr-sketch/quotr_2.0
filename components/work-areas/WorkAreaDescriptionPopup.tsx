"use client";

/**
 * UI v5 (mock): the work area's "On the quote" description, shown as text with
 * an Edit button that opens one clean pop-up. Same save / suggest actions as
 * the Price page editor (updateWorkAreaQuoteDescription,
 * generateWorkAreaQuoteDescriptionDraft). Used on Estimate and Quote.
 */
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import {
  generateWorkAreaQuoteDescriptionDraft,
  updateWorkAreaQuoteDescription,
} from "@/lib/work-areas/description-actions";

export function WorkAreaDescriptionPopup({
  projectId,
  workAreaId,
  workAreaName,
  description,
  canEdit = true,
  saveNote = null,
  onSaved,
  className,
}: {
  projectId: string;
  workAreaId: string;
  workAreaName: string;
  description: string | null;
  canEdit?: boolean;
  /** Extra line in the pop-up, e.g. what else Save does on the Quote page. */
  saveNote?: string | null;
  /** Runs after the description is saved (e.g. refresh a quote draft). */
  onSaved?: (description: string | null) => Promise<{ error?: string } | void> | void;
  className?: string;
}) {
  const [saved, setSaved] = useState(description?.trim() ?? "");
  const [tracked, setTracked] = useState(description);
  if (tracked !== description) {
    setTracked(description);
    setSaved(description?.trim() ?? "");
  }
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState<null | "save" | "suggest">(null);
  const [error, setError] = useState<string | null>(null);

  const start = () => {
    setDraft(saved);
    setError(null);
    setOpen(true);
  };

  const suggest = async () => {
    setBusy("suggest");
    setError(null);
    try {
      const result = await generateWorkAreaQuoteDescriptionDraft({ projectId, workAreaId });
      if (result.error) setError(result.error);
      else if (result.draft) setDraft(result.draft);
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    setBusy("save");
    setError(null);
    try {
      const result = await updateWorkAreaQuoteDescription({ projectId, workAreaId, quoteDescription: draft.trim() });
      if (result.error) {
        setError(result.error);
        return;
      }
      const next = result.quoteDescription ?? (draft.trim() || null);
      setSaved(next ?? "");
      // Close before the follow-up: on Quote it refreshes the draft and
      // redirects back to the same page, which would skip a later close.
      setOpen(false);
      const after = await onSaved?.(next);
      if (after && after.error) {
        setError(`Description saved. ${after.error}`);
        setOpen(true);
      }
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className={className} data-work-area-description>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">On the quote</p>
          <p className={saved ? "mt-1 line-clamp-3 text-sm leading-6" : "mt-1 text-sm text-muted-foreground"}>
            {saved || "No description yet. The client only sees the work area name."}
          </p>
        </div>
        {canEdit ? (
          <Button type="button" variant="quiet" className="h-9 shrink-0 px-3" onClick={start} aria-label={`Edit the quote description for ${workAreaName}`}>
            {saved ? "Edit" : "Add"}
          </Button>
        ) : null}
      </div>

      <Dialog open={open} onOpenChange={(next) => (busy ? null : setOpen(next))}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{workAreaName}</DialogTitle>
            <DialogDescription>What the client reads under this work area on the quote.</DialogDescription>
          </DialogHeader>
          <Textarea
            aria-label={`Quote description for ${workAreaName}`}
            className="min-h-40 text-base leading-6 md:text-sm"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="e.g. Supply and install kwila decking, framing and fixings, including all labour."
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button type="button" variant="outline" className="h-10 px-3" disabled={busy != null} onClick={() => void suggest()}>
              {busy === "suggest" ? "Writing a suggestion…" : "Use suggested"}
            </Button>
            {saveNote ? <p className="text-xs text-muted-foreground">{saveNote}</p> : null}
          </div>
          {error ? (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" className="h-11" disabled={busy != null} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="button" className="h-11" disabled={busy != null} onClick={() => void save()}>
              {busy === "save" ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
