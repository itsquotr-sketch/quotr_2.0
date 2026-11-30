"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { analyseProjectNotes } from "@/lib/project-notes/proposals/actions";
import { Button } from "@/components/ui/button";

type AnalyseNotesSectionProps = {
  projectId: string;
  pendingAnalysisCount: number;
};

export function AnalyseNotesSection({
  projectId,
  pendingAnalysisCount,
}: AnalyseNotesSectionProps) {
  const router = useRouter();
  const [isAnalysing, setIsAnalysing] = useState(false);
  const [analyseError, setAnalyseError] = useState<string | null>(null);

  async function handleAnalyseNotes() {
    setAnalyseError(null);
    setIsAnalysing(true);

    try {
      const result = await analyseProjectNotes({ projectId });

      if ("error" in result) {
        setAnalyseError(result.error);
        return;
      }

      router.refresh();
    } catch {
      setAnalyseError("We couldn't analyse your notes. Please try again.");
    } finally {
      setIsAnalysing(false);
    }
  }

  // UI v5: nothing to do, nothing shown.
  if (pendingAnalysisCount === 0 && !analyseError) return null;

  return (
    <div className="flex flex-col gap-3 rounded-xl bg-brand-orange-muted px-4 py-3 sm:flex-row sm:items-center sm:justify-between" data-analyse-notes>
      <p className="text-sm text-foreground">
        {pendingAnalysisCount === 1 ? "1 new site note." : `${pendingAnalysisCount} new site notes.`}{" "}
        <span className="text-muted-foreground">
          Quotr will look for measurements, scope changes, access issues and client requests. You choose what to apply.
        </span>
      </p>
      {pendingAnalysisCount === 0 ? null : (
        <Button
          type="button"
          className="h-11 shrink-0"
          onClick={handleAnalyseNotes}
          disabled={isAnalysing || pendingAnalysisCount === 0}
        >
          {isAnalysing ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Analysing notes…
            </>
          ) : (
            `Analyse ${pendingAnalysisCount} note${pendingAnalysisCount === 1 ? "" : "s"}`
          )}
        </Button>
      )}
      {analyseError ? (
        <p className="text-sm text-destructive" role="alert">
          {analyseError}
        </p>
      ) : null}
    </div>
  );
}
