"use client";

import { useEffect, useRef, useState } from "react";
import { FileText, NotebookPen } from "lucide-react";
import { AddWorkAreaDialog } from "@/components/assistant/AddWorkAreaDialog";
import type { WorkArea } from "@/components/assistant/types";
import { SiteNotesCaptureCard } from "@/components/project-notes/SiteNotesCaptureCard";
import { ProjectDocumentsSection } from "@/components/projects/information/ProjectDocumentsSection";
import { AnalyseNotesSection } from "@/components/project-notes/AnalyseNotesSection";
import { AnalysisProgressBanner } from "@/components/assistant/AnalysisProgressBanner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ProjectNote } from "@/lib/project-notes/types";
import type { ProjectDocumentCentreModel } from "@/lib/projects/document-model";
import {
  analyseJobElapsedLabel,
  analyseJobProgressLabel,
} from "@/lib/assistant/analyse-job-progress";
import { NO_WORK_AREAS_ERROR } from "@/lib/ai/analyse-job-contract";
import {
  captureHeard,
  type CaptureHeardKind,
} from "@/lib/assistant/presentation/capture-heard";
import {
  ANALYSE_JOB_ROLE,
  MANUAL_CONTINUE_ROLE,
} from "@/lib/work-areas/manual-pricing-route";
import {
  ManualPricingNotice,
  ManualPricingScopeForm,
} from "@/components/assistant/ManualPricingNotice";

type ProjectCaptureBlockProps = {
  briefText: string;
  onBriefChange: (text: string) => void;
  onBriefPersist?: (text: string) => void;
  projectId: string;
  initialNotes: ProjectNote[];
  totalNoteCount?: number;
  pendingAnalysisCount?: number;
  onAnalyse?: () => void;
  disabled?: boolean;
  isAnalysing?: boolean;
  /** After initial analysis — view/edit notes only, no Analyse Job */
  submitted?: boolean;
  analyseError?: string | null;
  onRetryAnalyse?: () => void;
  documents?: ProjectDocumentCentreModel | null;
  canUploadFiles?: boolean;
  workAreas?: WorkArea[];
  onAddWorkArea?: (
    workAreaType: string
  ) => Promise<{ success: boolean; error?: string }>;
  isAddingWorkArea?: boolean;
  addWorkAreaError?: string | null;
  canEditProject?: boolean;
  onContinueManual?: (input: {
    name: string;
    scopeDescription: string;
  }) => Promise<{ success: boolean; error?: string }>;
};

export function buildProjectCaptureSummary(
  briefText: string,
  noteCount: number
): string {
  const briefPart = briefText.trim()
    ? briefText.trim().replace(/\s+/g, " ")
    : "No written brief";
  const truncated =
    briefPart.length > 48 ? `${briefPart.slice(0, 48).trim()}…` : briefPart;
  const notesPart = `${noteCount} site note${noteCount === 1 ? "" : "s"} included`;
  return `${truncated} · ${notesPart}`;
}

export function ProjectCaptureBlock({
  briefText,
  onBriefChange,
  onBriefPersist,
  projectId,
  initialNotes,
  totalNoteCount,
  pendingAnalysisCount = 0,
  onAnalyse,
  disabled,
  isAnalysing,
  submitted = false,
  analyseError = null,
  onRetryAnalyse,
  documents = null,
  canUploadFiles = false,
  workAreas = [],
  onAddWorkArea,
  isAddingWorkArea = false,
  addWorkAreaError = null,
  canEditProject = false,
  onContinueManual,
}: ProjectCaptureBlockProps) {
  const [addWorkAreaOpen, setAddWorkAreaOpen] = useState(false);
  const manualRecovery = analyseError === NO_WORK_AREAS_ERROR;
  const briefIncluded = briefText.trim().length > 0;
  const [progressElapsedMs, setProgressElapsedMs] = useState(0);
  const analyseStartedAt = useRef<number | null>(null);

  useEffect(() => {
    if (!isAnalysing) {
      analyseStartedAt.current = null;
      return;
    }
    analyseStartedAt.current = Date.now();
    const timer = window.setInterval(() => {
      const started = analyseStartedAt.current ?? Date.now();
      setProgressElapsedMs(Date.now() - started);
    }, 400);
    return () => window.clearInterval(timer);
  }, [isAnalysing]);

  const progressLabel = isAnalysing
    ? analyseJobProgressLabel(progressElapsedMs)
    : "";

  const noteCount = totalNoteCount ?? initialNotes.length;
  const showHeard = !submitted && !isAnalysing && Boolean(onAnalyse);

  return (
    <div className="@container space-y-4" data-capture-v5>
      {showHeard ? (
        <header className="space-y-1" data-capture-intro>
          {/* UI v5: the step bar above already shows the step. */}
          <h3 className="text-xl font-semibold tracking-tight text-foreground">
            Tell us about the job
          </h3>
          <p className="max-w-prose text-sm text-muted-foreground">
            Paste the client&apos;s message or write it in your own words.
            Quotr finds the work, then asks only what it still needs.
          </p>
        </header>
      ) : null}

      {/* While analysing everything in this grid is hidden. The empty grid
          used to add a second gap above the job description. */}
      {!isAnalysing ? (
      <div
        className={
          showHeard
            ? "grid gap-4 @3xl:grid-cols-[minmax(0,1fr)_17rem] @3xl:items-start"
            : "space-y-4"
        }
      >
      <div className="min-w-0 space-y-4">
      {!isAnalysing ? (
      <section
        aria-labelledby="project-brief-heading"
        className="space-y-3 rounded-xl bg-muted/35 px-3 py-3.5 ring-1 ring-border/60 sm:px-5 sm:py-4"
        data-capture-tile="brief"
      >
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <FileText className="size-4 text-muted-foreground" aria-hidden />
            <Label
              id="project-brief-heading"
              htmlFor="project-brief"
              className="text-sm font-semibold text-foreground"
            >
              Job description
            </Label>
            {briefIncluded ? (
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-900">
                Included in analysis
              </span>
            ) : null}
          </div>
          <p className="text-xs text-muted-foreground">
            Describe the work the client wants.
          </p>
        </div>
        {submitted ? (
          // UI v5: once analysed, the description reads as text, not a greyed-out box.
          <p
            id="project-brief"
            className="whitespace-pre-wrap break-words rounded-lg bg-card px-3 py-2.5 text-sm leading-6 text-foreground ring-1 ring-border/50"
            data-capture-brief-text
          >
            {briefText.trim() || "No written description."}
          </p>
        ) : (
        <Textarea
          id="project-brief"
          value={briefText}
          onChange={(event) => onBriefChange(event.target.value)}
          onBlur={(event) => {
            if (disabled || submitted) return;
            onBriefPersist?.(event.target.value);
          }}
          placeholder="e.g. Replace existing 6 × 3m deck. About 1m high. Kwila decking. Access down side of house."
          rows={7}
          disabled={disabled || submitted}
          readOnly={submitted}
          className={
            submitted
              ? "min-h-36 w-full bg-background text-base leading-6"
              : "min-h-44 w-full bg-card text-base leading-6 sm:leading-7"
          }
        />
        )}
        {showHeard ? <CaptureHeardInline briefText={briefText} /> : null}
      </section>
      ) : null}

      {!isAnalysing ? (
      <section
        aria-labelledby="site-notes-heading"
        className="space-y-3 rounded-xl bg-muted/35 px-3 py-3.5 ring-1 ring-border/60 sm:px-5 sm:py-4"
        data-site-notes-section
        data-capture-tile="notes"
      >
        <div className="space-y-1">
          <h4
            id="site-notes-heading"
            className="flex items-center gap-2 text-sm font-semibold text-foreground"
          >
            <NotebookPen className="size-4 text-muted-foreground" aria-hidden />
            Site notes
          </h4>
          <p className="text-xs text-muted-foreground">
            Add measurements, access details or existing conditions.
          </p>
        </div>
        <div data-site-notes-nesting="responsive">
          <SiteNotesCaptureCard
            projectId={projectId}
            initialNotes={initialNotes}
            totalNoteCount={totalNoteCount}
            variant="compact"
            showHeading={false}
          />
        </div>
        </section>
      ) : null}

      {!isAnalysing && (documents || submitted) ? (
        <section aria-label="Supporting information" className="space-y-3">
          {documents ? (
            <div className="rounded-xl bg-muted/35 px-3 py-3.5 ring-1 ring-border/60 sm:px-5 sm:py-4" data-capture-tile="files">
            <ProjectDocumentsSection
              projectId={projectId}
              centre={documents}
              variant="capture"
              canUpload={canUploadFiles}
            />
            </div>
          ) : null}
          {submitted ? (
            <AnalyseNotesSection
              projectId={projectId}
              pendingAnalysisCount={pendingAnalysisCount}
            />
          ) : null}
        </section>
      ) : null}
      </div>

      {showHeard ? (
        <CaptureHeardPanel briefText={briefText} noteCount={noteCount} />
      ) : null}
      </div>
      ) : null}

      {!submitted && onAnalyse && isAnalysing ? (
        <div className="space-y-3" data-analysis-submitted>
          <section
            aria-labelledby="project-brief-heading"
            className="space-y-2 rounded-xl border border-border/60 bg-card px-4 py-4"
          >
            <h4 id="project-brief-heading" className="text-sm font-semibold text-foreground">
              Job description
            </h4>
            <p
              className="whitespace-pre-wrap break-words text-base leading-6 text-foreground"
              data-analysis-submitted-brief
            >
              {briefText.trim() || "No written brief"}
            </p>
            {(totalNoteCount ?? initialNotes.length) > 0 ? (
              <p className="text-sm text-muted-foreground" data-analysis-submitted-notes>
                {(totalNoteCount ?? initialNotes.length) === 1
                  ? "1 site note included"
                  : `${totalNoteCount ?? initialNotes.length} site notes included`}
              </p>
            ) : null}
          </section>
          <AnalysisProgressBanner
            label={progressLabel}
            elapsedLabel={analyseJobElapsedLabel(progressElapsedMs)}
          />
        </div>
      ) : null}

      {!submitted && onAnalyse && !isAnalysing ? (
        <div className="space-y-3 pt-1">
          {analyseError && !manualRecovery ? (
            <div
              className="space-y-2 rounded-xl border border-destructive/30 bg-destructive/5 px-3.5 py-3"
              role="alert"
              data-analyse-error
            >
              <p className="text-sm text-destructive">{analyseError}</p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button
                  type="button"
                  className="h-11 min-h-11 w-full sm:w-auto"
                  data-analyse-retry
                  onClick={onRetryAnalyse ?? onAnalyse}
                  disabled={disabled}
                >
                  Try again
                </Button>
                <p className="self-center text-xs text-muted-foreground">
                  Your job details are still here.
                </p>
              </div>
            </div>
          ) : null}
          {manualRecovery && !isAnalysing ? (
            <div
              className="space-y-3 rounded-xl border border-border/60 bg-card px-3.5 py-3"
              data-manual-work-area-recovery="true"
            >
              {canEditProject && onContinueManual ? (
                <ManualPricingScopeForm
                  initialScope={briefText}
                  disabled={disabled}
                  isSaving={isAddingWorkArea}
                  error={addWorkAreaError}
                  submitHint={MANUAL_CONTINUE_ROLE}
                  onContinue={onContinueManual}
                />
              ) : (
                <>
                  <ManualPricingNotice />
                  <p className="text-sm text-muted-foreground">
                    You can read this job. Editing and pricing need project access.
                  </p>
                </>
              )}
              {canEditProject && onAddWorkArea ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 min-h-11 w-full sm:w-auto"
                    onClick={() => setAddWorkAreaOpen(true)}
                    disabled={disabled || isAddingWorkArea}
                  >
                    Add a supported work area
                  </Button>
                  <AddWorkAreaDialog
                    open={addWorkAreaOpen}
                    onOpenChange={setAddWorkAreaOpen}
                    workAreas={workAreas}
                    isSaving={isAddingWorkArea}
                    error={addWorkAreaError}
                    showManualPricing={false}
                    onAdd={async (workAreaType) => {
                      const out = await onAddWorkArea(workAreaType);
                      if (out.success) setAddWorkAreaOpen(false);
                    }}
                  />
                </>
              ) : null}
            </div>
          ) : null}
          {manualRecovery && !isAnalysing ? (
            <p className="text-xs leading-5 text-muted-foreground" data-analyse-job-role>
              {ANALYSE_JOB_ROLE}
            </p>
          ) : null}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4" data-capture-analyse>
            <Button
              type="button"
              onClick={onAnalyse}
              disabled={disabled || isAnalysing}
              className="h-12 min-h-12 w-full px-6 text-[15px] sm:w-auto"
            >
              {isAnalysing ? "Analysing your brief…" : "Analyse job"}
            </Button>
            <p className="text-xs leading-5 text-muted-foreground">
              Quotr suggests the work areas next. You check them before any
              pricing. Nothing goes to the client.
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}

const HEARD_KIND_LABEL: Record<CaptureHeardKind, string> = {
  work: "Work",
  size: "Sizes",
  material: "Materials",
  site: "Site",
};

/** Phone / narrow column: one compact row under the description box. */
function CaptureHeardInline({ briefText }: { briefText: string }) {
  const items = captureHeard(briefText);
  return (
    <div className="space-y-1.5 @3xl:hidden" aria-live="polite" data-capture-heard-inline>
      <p className="text-xs font-semibold text-foreground">What Quotr heard</p>
      {items.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          Sizes, materials and work types show here as you type.
        </p>
      ) : (
        <ul className="flex flex-wrap gap-1.5">
          {items.map((item) => (
            <li
              key={item.label}
              className={
                item.kind === "work"
                  ? "rounded-full bg-foreground px-2.5 py-1 text-xs font-semibold text-background"
                  : "rounded-full border border-border/70 bg-background px-2.5 py-1 text-xs font-medium text-foreground"
              }
            >
              {item.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function CaptureHeardPanel({
  briefText,
  noteCount,
}: {
  briefText: string;
  noteCount: number;
}) {
  const items = captureHeard(briefText);
  const kinds = (Object.keys(HEARD_KIND_LABEL) as CaptureHeardKind[]).filter(
    (kind) => items.some((item) => item.kind === kind)
  );
  return (
    <aside
      aria-labelledby="capture-heard-heading"
      className="hidden space-y-3 rounded-xl border border-border/60 bg-card px-4 py-4 @3xl:sticky @3xl:top-4 @3xl:block"
      data-capture-heard
    >
      <div className="space-y-0.5">
        <h4 id="capture-heard-heading" className="text-sm font-semibold text-foreground">
          What Quotr heard
        </h4>
        <p className="text-xs text-muted-foreground">
          A quick read as you type. Analyse job does the full check.
        </p>
      </div>
      <div aria-live="polite" className="space-y-2.5">
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Sizes, materials and work types show here as you type.
          </p>
        ) : (
          kinds.map((kind) => (
            <div key={kind} className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                {HEARD_KIND_LABEL[kind]}
              </p>
              <ul className="flex flex-wrap gap-1.5">
                {items
                  .filter((item) => item.kind === kind)
                  .map((item) => (
                    <li
                      key={item.label}
                      className={
                        kind === "work"
                          ? "rounded-full bg-foreground px-2.5 py-1 text-xs font-semibold text-background"
                          : "rounded-full border border-border/70 bg-background px-2.5 py-1 text-xs font-medium text-foreground"
                      }
                    >
                      {item.label}
                    </li>
                  ))}
              </ul>
            </div>
          ))
        )}
      </div>
      <p className="border-t border-border/60 pt-2.5 text-xs text-muted-foreground">
        {noteCount === 0
          ? "No site notes yet"
          : noteCount === 1
            ? "1 site note included"
            : `${noteCount} site notes included`}
      </p>
    </aside>
  );
}
