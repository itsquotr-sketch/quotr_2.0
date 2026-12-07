"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, FileText, MapPin, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { RFQ_WITHHELD } from "@/lib/rfqs/shared";
import { RfqScheduleEditor } from "@/components/rfqs/RfqScheduleEditor";
import { draftRfqFromJobDetails, saveRfqDraft, sendRfq } from "@/lib/rfqs/actions";
import { dueDateIsFuture, localToday, scopeIsMeaningful } from "@/lib/rfqs/validate";
import type { DraftSource } from "@/lib/rfqs/draft-compose";
import {
  rowFromSuggestion,
  scheduleProblems,
  scheduleRoleLabel,
  scheduleUnitLabel,
  type ScheduleDraftRow,
} from "@/lib/rfqs/schedule";
import type { ScheduleSuggestion } from "@/lib/rfqs/scope-selection";

type WorkArea = { id: string; type: string; name: string };
type Contact = { id: string; name: string; email: string };
type Business = {
  id: string;
  tradingName: string;
  workAreaTypes: string[];
  suggestedFor: string[];
  contacts: Contact[];
};
type DocumentChoice = { versionId: string; title: string; filename: string; visibility: string };
type FieldError = { id: string; message: string };

// UI v5 (mock): simple cards, plain labels, the same four steps.
const fieldClass =
  "h-11 min-h-11 w-full rounded-xl border border-border bg-background px-3 text-base text-foreground md:text-sm";
const textareaClass =
  "w-full rounded-xl border border-border bg-background px-3 py-2.5 text-base leading-6 text-foreground md:text-sm";
const cardClass = "grid min-w-0 gap-4 [&>*]:min-w-0 rounded-2xl bg-card p-4 shadow-(--shadow-lift) sm:p-5";
const STEPS = ["What to price", "Subbies", "Site and files", "Review and send"] as const;

export function RfqComposer({
  projectId,
  rfqId = null,
  workAreas,
  subcontractors,
  documents,
  siteAddress,
  initial,
}: {
  projectId: string;
  rfqId?: string | null;
  workAreas: WorkArea[];
  subcontractors: Business[];
  documents: DocumentChoice[];
  siteAddress: string;
  initial?: {
    scopeKind: "work_area" | "written";
    workAreaId: string | null;
    scopeLabel: string;
    requestedScope: string;
    measurementNotes: string;
    responseDueOn: string | null;
    includeSiteAddress: boolean;
    siteDetails: string;
    questions: string;
    message: string;
    recipients: Array<{ subcontractorId: string; contactId: string; selectionSource: "suggested" | "manual" }>;
    documentVersionIds: string[];
    pricingRequest?: "lump_sum" | "schedule";
    schedule?: ScheduleDraftRow[];
  };
}) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [scopeKind, setScopeKind] = useState<"work_area" | "written">(initial?.scopeKind ?? "work_area");
  const [workAreaId, setWorkAreaId] = useState(initial?.workAreaId ?? workAreas[0]?.id ?? "");
  const [writtenLabel, setWrittenLabel] = useState(initial?.scopeKind === "written" ? initial.scopeLabel : "");
  const [requestedScope, setRequestedScope] = useState(initial?.requestedScope ?? "");
  const [measurementNotes, setMeasurementNotes] = useState(initial?.measurementNotes ?? "");
  const [responseDueOn, setResponseDueOn] = useState(initial?.responseDueOn ?? "");
  const [includeSiteAddress, setIncludeSiteAddress] = useState(initial?.includeSiteAddress ?? false);
  const [siteDetails, setSiteDetails] = useState(initial?.siteDetails ?? "");
  const [questions, setQuestions] = useState(initial?.questions ?? "");
  const [message, setMessage] = useState(initial?.message ?? "");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Record<string, { contactId: string; source: "suggested" | "manual" }>>(() => {
    const next: Record<string, { contactId: string; source: "suggested" | "manual" }> = {};
    for (const recipient of initial?.recipients ?? []) {
      next[recipient.subcontractorId] = { contactId: recipient.contactId, source: recipient.selectionSource };
    }
    return next;
  });
  const [files, setFiles] = useState<string[]>(initial?.documentVersionIds ?? []);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldError[]>([]);
  const [pending, setPending] = useState<"save" | "send" | "draft" | null>(null);
  const [sources, setSources] = useState<DraftSource[]>([]);
  const [withheld, setWithheld] = useState<Array<{ source: string; reason: string }>>([]);
  const [suggestions, setSuggestions] = useState<ScheduleSuggestion[]>([]);
  const [chosenSuggestions, setChosenSuggestions] = useState<string[]>([]);
  const [fallback, setFallback] = useState<string | null>(null);
  const [formatNote, setFormatNote] = useState<string | null>(null);
  const [areaChoice, setAreaChoice] = useState<string | null>(null);
  const [replacePrompt, setReplacePrompt] = useState(false);
  const [previewApproved, setPreviewApproved] = useState(false);
  const [pricingRequest, setPricingRequest] = useState<"lump_sum" | "schedule">(initial?.pricingRequest ?? "lump_sum");
  const [rows, setRows] = useState<ScheduleDraftRow[]>(initial?.schedule ?? []);
  const [draftNote, setDraftNote] = useState<string | null>(null);
  const storageKey = `quotr-rfq-draft:${projectId}:${rfqId ?? "new"}`;
  const edited = useRef({ scope: Boolean(initial?.requestedScope), notes: Boolean(initial?.measurementNotes) });
  const draftGeneration = useRef(0);
  const saveLock = useRef(false);
  useLayoutEffect(() => {
    document.documentElement.removeAttribute("data-rfq-nav");
  }, []);
  const summaryRef = useRef<HTMLDivElement>(null);
  const area = workAreas.find((item) => item.id === workAreaId) ?? null;
  const scopeLabel = scopeKind === "work_area" ? area?.name || "Work area" : writtenLabel.trim() || "Written scope";
  const suggested = subcontractors.filter((business) => area && business.suggestedFor.includes(area.type));
  const manual = subcontractors.filter((business) => {
    const needle = search.trim().toLowerCase();
    if (!needle) return true;
    return business.tradingName.toLowerCase().includes(needle);
  });
  const chosen = Object.entries(selected).map(([id, value]) => {
    const business = subcontractors.find((item) => item.id === id);
    return { business, value };
  }).filter((item) => item.business);
  const mismatches = chosen.filter((item) => item.value.source === "manual" && area && !item.business!.workAreaTypes.includes(area.type) && !item.business!.suggestedFor.includes(area.type));

  function payload() {
    return {
      id: rfqId,
      projectId,
      scopeKind,
      workAreaId: scopeKind === "work_area" ? workAreaId : null,
      writtenScopeLabel: scopeKind === "written" ? writtenLabel : null,
      requestedScope,
      measurementNotes,
      responseDueOn: responseDueOn || null,
      includeSiteAddress,
      siteDetails,
      questions,
      message,
      recipients: Object.entries(selected).map(([subcontractorId, value]) => ({
        subcontractorId,
        contactId: value.contactId,
        selectionSource: value.source,
      })),
      documentVersionIds: files,
      previewApproved,
      pricingRequest,
      schedule: rows.map((row) => ({
        id: row.id,
        scope: row.scope,
        specification: row.specification,
        quantity: row.quantity,
        unit: row.unit,
        role: row.role,
      })),
    };
  }

  function sendProblems(): FieldError[] {
    const problems: FieldError[] = [];
    if (scopeKind === "work_area" && !workAreaId) problems.push({ id: "work-area", message: "Choose a Work Area." });
    if (scopeKind === "written" && writtenLabel.trim().length < 2) problems.push({ id: "scope-name", message: "Name the written scope." });
    if (!scopeIsMeaningful(requestedScope)) problems.push({ id: "requested-scope", message: "Write the work you want priced. A placeholder such as “as” is not enough." });
    if (!dueDateIsFuture(responseDueOn, localToday())) problems.push({ id: "response-due", message: "Choose a due date after today, or leave it blank." });
    const recipients = Object.values(selected);
    if (recipients.length === 0) problems.push({ id: "recipients", message: "Choose at least one business with an email contact." });
    if (recipients.some((recipient) => !recipient.contactId)) problems.push({ id: "recipients", message: "Each recipient needs an email contact." });
    if (pricingRequest === "schedule") {
      for (const problem of scheduleProblems(rows, measurementNotes)) {
        const row = rows.find((item) => scheduleProblems([item], measurementNotes).includes(problem));
        problems.push({ id: row ? `schedule-${row.id}` : "schedule", message: problem });
      }
    }
    if (!previewApproved) problems.push({ id: "preview-approval", message: "Review the request the recipient will see, then approve it." });
    return problems;
  }

  function showProblems(problems: FieldError[]) {
    setFieldErrors(problems);
    setError(problems.map((problem) => problem.message).join(" "));
  }

  useEffect(() => {
    if (!error) return;
    summaryRef.current?.focus();
    const id = fieldErrors[0]?.id;
    if (id) document.getElementById(id)?.scrollIntoView({ block: "center" });
  }, [error, fieldErrors, step]);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      try {
        const raw = sessionStorage.getItem(storageKey);
        if (!raw) return;
        const saved = JSON.parse(raw) as {
          requestedScope?: string;
          measurementNotes?: string;
          rows?: ScheduleDraftRow[];
          pricingRequest?: "lump_sum" | "schedule";
          workAreaId?: string;
          step?: number;
        };
        if (typeof saved.requestedScope === "string") setRequestedScope(saved.requestedScope);
        if (typeof saved.measurementNotes === "string") setMeasurementNotes(saved.measurementNotes);
        if (Array.isArray(saved.rows)) setRows(saved.rows);
        if (saved.pricingRequest === "lump_sum" || saved.pricingRequest === "schedule") setPricingRequest(saved.pricingRequest);
        if (typeof saved.workAreaId === "string" && saved.workAreaId) setWorkAreaId(saved.workAreaId);
        if (typeof saved.step === "number") setStep(Math.min(3, Math.max(0, saved.step)));
      } catch {
        sessionStorage.removeItem(storageKey);
      }
    }, 0);
    return () => window.clearTimeout(handle);
  }, [storageKey]);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      sessionStorage.setItem(storageKey, JSON.stringify({
        requestedScope,
        measurementNotes,
        rows,
        pricingRequest,
        workAreaId,
        step,
      }));
    }, 200);
    return () => window.clearTimeout(handle);
  }, [storageKey, requestedScope, measurementNotes, rows, pricingRequest, workAreaId, step]);

  async function onSave() {
    if (pending || saveLock.current) return;
    saveLock.current = true;
    setPending("save");
    setError(null);
    setFieldErrors([]);
    try {
      const result = await saveRfqDraft(payload());
      if (!result.ok) {
        saveLock.current = false;
        setPending(null);
        setError(result.error);
        summaryRef.current?.focus();
        return;
      }
      sessionStorage.removeItem(storageKey);
      router.push(`/app/projects/${projectId}/requests/${result.id}`);
      router.refresh();
    } catch {
      saveLock.current = false;
      setPending(null);
      setError("Could not save this request. Try again.");
      summaryRef.current?.focus();
    }
  }

  function problemsForStep(index: number): FieldError[] {
    return sendProblems().filter((problem) => {
      if (index === 0) return problem.id === "work-area" || problem.id === "scope-name" || problem.id === "requested-scope" || problem.id === "response-due" || problem.id === "schedule" || problem.id.startsWith("schedule-");
      if (index === 1) return problem.id === "recipients";
      if (index === 3) return problem.id === "preview-approval";
      return false;
    });
  }

  function continueStep() {
    const problems = problemsForStep(step);
    if (problems.length > 0) {
      showProblems(problems);
      return;
    }
    setFieldErrors([]);
    setError(null);
    setStep((current) => Math.min(3, current + 1));
  }

  async function onSend() {
    if (pending) return;
    const problems = sendProblems();
    if (problems.length > 0) {
      if (problems.some((problem) => problem.id === "requested-scope" || problem.id === "work-area" || problem.id === "scope-name" || problem.id === "response-due" || problem.id === "schedule" || problem.id.startsWith("schedule-"))) setStep(0);
      else if (problems.some((problem) => problem.id === "recipients")) setStep(1);
      showProblems(problems);
      return;
    }
    setPending("send");
    setError(null);
    setFieldErrors([]);
    const result = await sendRfq(payload());
    setPending(null);
    if (!result.ok) {
      setError(result.error);
      summaryRef.current?.focus();
      return;
    }
    sessionStorage.removeItem(storageKey);
    const delivery = result.failed > 0 ? "failed" : "accepted";
    router.push(`/app/projects/${projectId}/requests/${result.id}?delivery=${delivery}`);
    router.refresh();
  }

  function chooseArea(nextId: string) {
    if (nextId === workAreaId) return;
    const filled = Boolean(requestedScope.trim() || measurementNotes.trim() || rows.some((row) => row.scope.trim()) || suggestions.length > 0);
    if (filled) {
      setAreaChoice(nextId);
      return;
    }
    setWorkAreaId(nextId);
    setSources([]);
    setSuggestions([]);
    setFallback(null);
  }

  function applyArea(nextId: string, replace: boolean) {
    setWorkAreaId(nextId);
    setAreaChoice(null);
    setPreviewApproved(false);
    if (!replace) return;
    setRequestedScope("");
    setMeasurementNotes("");
    setRows([]);
    setSuggestions([]);
    setChosenSuggestions([]);
    setSources([]);
    setWithheld([]);
    setFallback(null);
    edited.current = { scope: false, notes: false };
  }

  function addChosenSuggestions() {
    setRows((current) => {
      const titles = new Set(current.map((row) => row.scope.trim().toLowerCase()).filter(Boolean));
      const next = [...current];
      for (const suggestion of suggestions) {
        if (!chosenSuggestions.includes(suggestion.id)) continue;
        const key = suggestion.title.trim().toLowerCase();
        if (!key || titles.has(key)) continue;
        titles.add(key);
        next.push(rowFromSuggestion(suggestion));
      }
      return next;
    });
    setChosenSuggestions([]);
    setPreviewApproved(false);
  }

  async function draftFromJob(force = false) {
    if (!workAreaId || pending) return;
    if (!force && (edited.current.scope || edited.current.notes)) {
      setReplacePrompt(true);
      return;
    }
    const generation = draftGeneration.current + 1;
    draftGeneration.current = generation;
    setPending("draft");
    setDraftNote(null);
    const result = await draftRfqFromJobDetails({ projectId, workAreaId });
    if (generation !== draftGeneration.current) return;
    setPending(null);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    const kept: string[] = [];
    if (!edited.current.scope || force) {
      setRequestedScope(result.requestedScope);
      edited.current.scope = false;
    } else kept.push("requested scope");
    if (!edited.current.notes || force) {
      setMeasurementNotes(result.measurementNotes);
      edited.current.notes = false;
    } else kept.push("measurements");
    setPreviewApproved(false);
    setReplacePrompt(false);
    setSources(result.sources);
    setWithheld(result.withheld);
    setSuggestions(result.suggestions);
    setChosenSuggestions([]);
    setFallback(result.fallback);
    const missing = result.missing.join(" ");
    const keptNote = kept.length > 0 ? `Your ${kept.join(" and ")} stayed as you wrote it.` : "";
    const aiNote = result.aiUsed ? "Relevant facts were ordered with help. Nothing was invented." : "The draft uses recorded facts for this Work Area.";
    const itemNote = result.suggestions.length > 0 ? "Suggested items from the job appear under Price specific items. Nothing is added until you choose it." : "";
    setDraftNote([result.fallback, aiNote, missing, keptNote, itemNote].filter(Boolean).join(" "));
  }

  function toggleBusiness(business: Business, source: "suggested" | "manual") {
    setPreviewApproved(false);
    setSelected((current) => {
      const next = { ...current };
      if (next[business.id]) delete next[business.id];
      else if (business.contacts[0]) next[business.id] = { contactId: business.contacts[0].id, source };
      return next;
    });
  }

  function messageFor(id: string) {
    return fieldErrors.find((problem) => problem.id === id)?.message;
  }

  const stepDone = (index: number) => index < step;
  const otherBusinesses = scopeKind === "work_area" ? manual.filter((business) => !suggested.includes(business)) : manual;
  const chosenFiles = documents.filter((document) => files.includes(document.versionId));
  const measurementLines = measurementNotes.split("\n").map((line) => line.trim()).filter(Boolean);
  const extrasOpen = Boolean(questions.trim() || message.trim());

  return (
    <div className="grid w-full min-w-0 max-w-[880px] gap-5 overflow-x-hidden pb-56 md:pb-0" data-rfq-composer data-rfq-reading data-rfq-step={STEPS[step]}>
      {/* UI v5: one clear stepper; finished steps can be reopened. */}
      <nav data-rfq-progress aria-label="This request">
        <ol className="flex flex-wrap items-center gap-x-1 gap-y-2">
          {STEPS.map((label, index) => (
            <li key={label} className="flex items-center gap-1">
              <button
                type="button"
                disabled={!stepDone(index)}
                onClick={() => setStep(index)}
                aria-current={index === step ? "step" : undefined}
                className={cn(
                  "inline-flex min-h-9 items-center gap-2 rounded-full px-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-orange)] disabled:cursor-default",
                  index === step ? "bg-card font-semibold text-foreground shadow-sm" : stepDone(index) ? "text-foreground/80 hover:bg-card" : "text-foreground/50"
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "grid size-5 place-items-center rounded-full text-[11px] font-bold",
                    stepDone(index) ? "bg-foreground text-background" : index === step ? "bg-[var(--brand-orange)] text-white" : "bg-muted text-foreground/60"
                  )}
                >
                  {stepDone(index) ? <Check className="size-3" /> : index + 1}
                </span>
                <span className={index === step ? undefined : "hidden sm:inline"}>{label}</span>
              </button>
              {index < STEPS.length - 1 ? <span aria-hidden className="h-px w-4 bg-border" /> : null}
            </li>
          ))}
        </ol>
      </nav>
      <div ref={summaryRef} tabIndex={-1} role={error ? "alert" : undefined} className="outline-none">
        {error ? <p className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{error}</p> : null}
      </div>

      {step === 0 ? (
        <>
          <section className={cardClass}>
            <div>
              <h2 className="text-lg font-semibold tracking-tight">What do you need priced?</h2>
              <p className="mt-1 text-sm text-foreground/70">Describe the work and give the quantities. The subbie gets a link to reply with a price.</p>
            </div>
            {scopeKind === "work_area" ? (
              <div className="grid gap-2" id="work-area">
                <span className="text-sm font-medium">Work area</span>
                {workAreas.length <= 6 ? (
                  <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Work area">
                    {workAreas.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        role="radio"
                        aria-checked={item.id === workAreaId}
                        onClick={() => chooseArea(item.id)}
                        className={cn(
                          "min-h-11 rounded-full border px-4 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-orange)]",
                          item.id === workAreaId ? "border-foreground bg-foreground text-background" : "border-border bg-background text-foreground/80 hover:border-foreground/40"
                        )}
                      >
                        {item.name}
                      </button>
                    ))}
                  </div>
                ) : (
                  <select className={fieldClass} aria-label="Work area" value={workAreaId} onChange={(event) => chooseArea(event.target.value)}>
                    {workAreas.map((item) => (
                      <option key={item.id} value={item.id}>{item.name}</option>
                    ))}
                  </select>
                )}
                {messageFor("work-area") ? <span className="text-sm text-destructive">{messageFor("work-area")}</span> : null}
                <button type="button" className="w-fit text-sm text-foreground/70 underline underline-offset-4" onClick={() => setScopeKind("written")}>
                  Not a work area? Write your own scope
                </button>
              </div>
            ) : (
              <div className="grid gap-2" id="scope-name">
                <label className="grid gap-1.5 text-sm font-medium">
                  What is it called?
                  <input className={fieldClass} value={writtenLabel} placeholder="e.g. Electrical rough-in" onChange={(event) => setWrittenLabel(event.target.value)} maxLength={160} />
                </label>
                {messageFor("scope-name") ? <span className="text-sm text-destructive">{messageFor("scope-name")}</span> : null}
                {workAreas.length > 0 ? (
                  <button type="button" className="w-fit text-sm text-foreground/70 underline underline-offset-4" onClick={() => setScopeKind("work_area")}>
                    Use a work area instead
                  </button>
                ) : null}
              </div>
            )}
            {areaChoice ? (
              <div className="grid gap-2 rounded-xl bg-warning-soft p-3" role="group" aria-labelledby="area-change-title">
                <p id="area-change-title" className="text-sm">This draft already has writing for the previous Work Area. Keep it, or clear it before using the new Work Area.</p>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" className="h-11 min-h-11" onClick={() => applyArea(areaChoice, false)}>Keep this writing</Button>
                  <Button type="button" className="h-11 min-h-11" onClick={() => applyArea(areaChoice, true)}>Replace with the new Work Area</Button>
                </div>
              </div>
            ) : null}
            {replacePrompt ? (
              <div className="grid gap-2 rounded-xl bg-warning-soft p-3" role="group" aria-labelledby="replace-scope-title">
                <p id="replace-scope-title" className="text-sm">Replace the requested scope and measurements you wrote? Item rows stay until you remove them.</p>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" className="h-11 min-h-11" onClick={() => setReplacePrompt(false)}>Keep what I wrote</Button>
                  <Button type="button" className="h-11 min-h-11" onClick={() => void draftFromJob(true)}>Replace scope</Button>
                </div>
              </div>
            ) : null}
            <div className="grid gap-1.5" id="requested-scope">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <label htmlFor="rfq-scope" className="text-sm font-medium">Requested scope</label>
                {scopeKind === "work_area" ? (
                  <Button type="button" variant="outline" className="h-10 min-h-10 gap-1.5 px-3" disabled={pending != null || !workAreaId} onClick={() => void draftFromJob()}>
                    <Sparkles className="size-4" aria-hidden />
                    {pending === "draft" ? "Drafting…" : "Draft from job details"}
                  </Button>
                ) : null}
              </div>
              <textarea
                id="rfq-scope"
                className={textareaClass}
                rows={6}
                placeholder="e.g. Supply and install 12 m² of kwila decking on new framing, 0.6 m above ground, with 2 steps."
                value={requestedScope}
                onChange={(event) => { edited.current.scope = true; setPreviewApproved(false); setRequestedScope(event.target.value); }}
              />
              {messageFor("requested-scope") ? <span className="text-sm text-destructive">{messageFor("requested-scope")}</span> : null}
            </div>
            {draftNote ? <p className="text-xs text-foreground/70" data-rfq-draft-note>{draftNote}</p> : null}
            {fallback ? <p className="text-sm" data-rfq-scope-fallback>{fallback}</p> : null}
            <label className="grid gap-1.5 text-sm font-medium">
              Quantities and measurements
              <textarea
                className={textareaClass}
                rows={4}
                placeholder={"One per line, e.g.\nDeck area: 12 m²\nDeck height: 0.6 m"}
                value={measurementNotes}
                onChange={(event) => { edited.current.notes = true; setPreviewApproved(false); setMeasurementNotes(event.target.value); }}
              />
            </label>
            {sources.length > 0 || withheld.length > 0 ? (
              <details className="rounded-xl bg-muted/50 px-3 py-2" data-rfq-sources>
                <summary className="min-h-9 cursor-pointer text-sm font-medium leading-9">What Quotr used from the job ({sources.length})</summary>
                <div className="grid gap-2 pb-2">
                  <SourceList sources={sources} />
                  {withheld.length > 0 ? (
                    <ul className="grid gap-1 text-xs text-foreground/70" data-rfq-draft-withheld>
                      {withheld.map((item) => <li key={`${item.source}-${item.reason}`}>Held back · {item.source}: {item.reason}</li>)}
                    </ul>
                  ) : null}
                </div>
              </details>
            ) : null}
          </section>

          <section className={cardClass}>
            <h2 className="text-base font-semibold tracking-tight">How should they price it?</h2>
            <fieldset className="grid gap-2 sm:grid-cols-2" id="schedule">
              <legend className="sr-only">How should they price this?</legend>
              {([
                ["lump_sum", "One price for this scope", "They reply with one total."],
                ["schedule", "Price specific items", "They price each item you list."],
              ] as const).map(([value, label, hint]) => (
                <label
                  key={value}
                  className={cn(
                    "flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm",
                    pricingRequest === value ? "border-foreground bg-background" : "border-border"
                  )}
                >
                  <input
                    type="radio"
                    name="pricing-request"
                    className="mt-0.5 size-4 accent-[var(--brand-orange)]"
                    checked={pricingRequest === value}
                    onChange={() => {
                      setPreviewApproved(false);
                      if (value === "lump_sum") {
                        setPricingRequest("lump_sum");
                        if (rows.some((row) => row.scope.trim())) setFormatNote("These item rows stay in this draft. They are not sent while you ask for one price.");
                      } else {
                        setFormatNote(null);
                        setPricingRequest("schedule");
                      }
                    }}
                  />
                  <span>
                    <span className="block font-semibold">{label}</span>
                    <span className="block text-foreground/70">{hint}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            {formatNote ? <p className="text-sm text-foreground/70">{formatNote}</p> : null}
            {messageFor("schedule") ? <p className="text-sm text-destructive">{messageFor("schedule")}</p> : null}
            {pricingRequest === "schedule" ? (
              <>
                {suggestions.length > 0 ? (
                  <fieldset className="grid gap-2 rounded-xl bg-muted/50 p-3" data-rfq-suggestions>
                    <legend className="sr-only">Suggested items</legend>
                    <p className="text-sm font-medium">Suggested items from the job</p>
                    <p className="text-xs text-foreground/70">Nothing is added until you choose it.</p>
                    {suggestions.map((suggestion) => (
                      <label key={suggestion.id} className="flex min-h-11 items-start gap-2 text-sm">
                        <input
                          type="checkbox"
                          className="mt-1 size-4 accent-[var(--brand-orange)]"
                          checked={chosenSuggestions.includes(suggestion.id)}
                          onChange={(event) => setChosenSuggestions((current) => event.target.checked ? [...current, suggestion.id] : current.filter((id) => id !== suggestion.id))}
                        />
                        <span>
                          <span className="font-medium">{suggestion.title}</span>
                          <span className="block text-xs text-foreground/70">
                            {suggestion.quantity ? `${suggestion.quantity} ${scheduleUnitLabel(suggestion.unit)}` : "No quantity recorded"}
                            {suggestion.confidence === "check" ? " · check this quantity" : ""}
                          </span>
                        </span>
                      </label>
                    ))}
                    <Button type="button" variant="outline" className="h-10 min-h-10 w-fit" disabled={chosenSuggestions.length === 0} onClick={addChosenSuggestions}>Add selected items</Button>
                  </fieldset>
                ) : null}
                <RfqScheduleEditor rows={rows} onChange={(next) => { setPreviewApproved(false); setRows(next); }} messageFor={messageFor} />
              </>
            ) : null}
            <label className="grid gap-1.5 text-sm font-medium sm:max-w-xs" id="response-due">
              Price needed by <span className="font-normal text-foreground/60">Optional</span>
              <input className={fieldClass} type="date" value={responseDueOn} onChange={(event) => { setPreviewApproved(false); setResponseDueOn(event.target.value); }} />
              {messageFor("response-due") ? <span className="text-destructive">{messageFor("response-due")}</span> : null}
            </label>
          </section>
        </>
      ) : null}

      {step === 1 ? (
        <section className={cardClass} id="recipients">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">Who should price it?</h2>
            <p className="mt-1 text-sm text-foreground/70">Choose one or more subbies. Each gets their own link and email.</p>
          </div>
          {messageFor("recipients") ? <p className="text-sm text-destructive">{messageFor("recipients")}</p> : null}
          {mismatches.length > 0 ? (
            <p className="rounded-xl bg-warning-soft px-3 py-2 text-sm" data-capability-warning>
              {mismatches.map((item) => item.business!.tradingName).join(", ")} {mismatches.length === 1 ? "does" : "do"} not list this Work Area. You can still send the request.
            </p>
          ) : null}
          {subcontractors.length === 0 ? (
            <div className="rounded-xl bg-muted/50 px-4 py-6 text-center text-sm">
              <p className="font-semibold">No subbies saved yet</p>
              <p className="mt-1 text-foreground/70">Add a subbie with an email contact, then come back to this draft.</p>
              <Link href="/app/contacts/subcontractors" className="mt-2 inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Open Subbies</Link>
            </div>
          ) : (
            <>
              {subcontractors.length > 6 ? (
                <input className={fieldClass} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search subbies by name" aria-label="Find a business" />
              ) : null}
              <ul className="grid gap-2">
                {scopeKind === "work_area"
                  ? suggested
                      .filter((business) => manual.includes(business))
                      .map((business) => (
                        <BusinessRow key={business.id} business={business} reason={`Works on ${area?.name ?? "this work"}`} selected={selected[business.id]} onToggle={() => toggleBusiness(business, "suggested")} onContact={(contactId) => setSelected((current) => ({ ...current, [business.id]: { contactId, source: "suggested" } }))} />
                      ))
                  : null}
                {otherBusinesses.map((business) => (
                  <BusinessRow key={business.id} business={business} reason={null} selected={selected[business.id]} onToggle={() => toggleBusiness(business, area && business.suggestedFor.includes(area.type) ? "suggested" : "manual")} onContact={(contactId) => setSelected((current) => ({ ...current, [business.id]: { contactId, source: current[business.id]?.source ?? "manual" } }))} />
                ))}
              </ul>
              {scopeKind === "work_area" && suggested.length === 0 ? (
                <p className="text-xs text-foreground/60">No saved subbie lists {area?.name ?? "this work area"} as a trade. You can still choose anyone.</p>
              ) : null}
              <p className="text-sm font-medium" aria-live="polite">{chosen.length} selected</p>
            </>
          )}
        </section>
      ) : null}

      {step === 2 ? (
        <section className={cardClass}>
          <div>
            <h2 className="text-lg font-semibold tracking-tight">Site and files</h2>
            <p className="mt-1 text-sm text-foreground/70">Share only what they need to price it. Nothing is shared until you select it.</p>
          </div>
          <label className={cn("flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border p-3", includeSiteAddress ? "border-foreground" : "border-border")}>
            <MapPin className="mt-0.5 size-5 shrink-0 text-foreground/60" aria-hidden />
            <span className="min-w-0 flex-1 text-sm">
              <span className="block font-semibold">Share the site address</span>
              <span className="block text-foreground/70">{siteAddress || "No address on this job yet"}</span>
            </span>
            <input type="checkbox" className="mt-1 size-5 accent-[var(--brand-orange)]" checked={includeSiteAddress} onChange={(event) => { setPreviewApproved(false); setIncludeSiteAddress(event.target.checked); }} />
          </label>
          <label className="grid gap-1.5 text-sm font-medium">
            Site notes <span className="font-normal text-foreground/60">Access, parking, hazards — optional</span>
            <textarea className={textareaClass} rows={3} placeholder="e.g. Side access only, 1 m wide. Dog on site." value={siteDetails} onChange={(event) => { setPreviewApproved(false); setSiteDetails(event.target.value); }} />
          </label>
          <fieldset className="grid gap-2">
            <legend className="text-sm font-medium">Project files</legend>
            {documents.length > 0 ? <p className="text-xs text-foreground/60">A later file change will not replace this version after send.</p> : null}
            {documents.length === 0 ? (
              <p className="rounded-xl bg-muted/50 px-3 py-3 text-sm text-foreground/70">This job has no files ready to share. Add plans or photos on the Details page.</p>
            ) : (
              <ul className="grid gap-2 sm:grid-cols-2">
                {documents.map((document) => {
                  const on = files.includes(document.versionId);
                  return (
                    <li key={document.versionId}>
                      <label className={cn("flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm", on ? "border-foreground" : "border-border")}>
                        <FileText className="size-5 shrink-0 text-foreground/60" aria-hidden />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold">{document.title}</span>
                          <span className="block truncate text-xs text-foreground/60">
                            {document.filename}
                            {document.visibility === "internal" ? " · Internal" : ""}
                          </span>
                        </span>
                        <input type="checkbox" className="size-5 accent-[var(--brand-orange)]" checked={on} onChange={(event) => { setPreviewApproved(false); setFiles((current) => event.target.checked ? [...current, document.versionId] : current.filter((id) => id !== document.versionId)); }} />
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
          </fieldset>
          <details className="rounded-xl border border-border px-3" open={extrasOpen}>
            <summary className="min-h-11 cursor-pointer text-sm font-medium leading-[2.75rem]">Add a message or questions</summary>
            <div className="grid gap-3 pb-3">
              <label className="grid gap-1.5 text-sm font-medium">
                Message
                <textarea className={textareaClass} rows={3} placeholder="e.g. Hi Phil, could you price this by Friday?" value={message} onChange={(event) => { setPreviewApproved(false); setMessage(event.target.value); }} />
              </label>
              <label className="grid gap-1.5 text-sm font-medium">
                Questions for them
                <textarea className={textareaClass} rows={3} placeholder="e.g. Can you start in January?" value={questions} onChange={(event) => { setPreviewApproved(false); setQuestions(event.target.value); }} />
              </label>
            </div>
          </details>
        </section>
      ) : null}

      {step === 3 ? (
        <section className={cardClass} data-rfq-review>
          <div>
            <h2 className="text-lg font-semibold tracking-tight">Review and send</h2>
            <p className="mt-1 text-sm text-foreground/70">This is the request the recipient will open. Sending does not award the work.</p>
          </div>
          <article className="overflow-hidden rounded-xl border border-border bg-background text-sm">
            <header className="border-b border-border px-4 py-4">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-foreground/60">Request for price</p>
              <h3 className="mt-1 text-xl font-semibold tracking-tight">{scopeLabel}</h3>
              <p className="mt-1 text-foreground/70">
                {pricingRequest === "schedule" ? "Price specific items" : "One price for this scope"}
                {" · "}
                {responseDueOn ? `Price needed by ${responseDueOn}` : "No due date"}
              </p>
            </header>
            <ReviewBlock title="Scope" onEdit={() => setStep(0)}>
              <p className="whitespace-pre-wrap">{requestedScope.trim() || "Not written yet"}</p>
            </ReviewBlock>
            <ReviewBlock title="Quantities and measurements" onEdit={() => setStep(0)}>
              {measurementLines.length > 0 ? (
                <ul className="grid gap-0.5">
                  {measurementLines.map((line, index) => <li key={`${index}-${line}`}>{line}</li>)}
                </ul>
              ) : (
                <p className="text-foreground/60">None recorded</p>
              )}
            </ReviewBlock>
            {pricingRequest === "schedule" ? (
              <ReviewBlock title="Items to price" onEdit={() => setStep(0)}>
                <ol className="grid gap-1.5" data-rfq-schedule-preview>
                  {rows.map((row, index) => (
                    <li key={row.id} className="flex flex-wrap justify-between gap-x-3">
                      <span>{index + 1}. {row.scope.trim() || "Scope not written"}{row.specification.trim() ? ` — ${row.specification.trim()}` : ""}</span>
                      <span className="text-foreground/70">{row.unit === "lump_sum" ? "Lump sum, one total" : `${row.quantity || "quantity needed"} ${scheduleUnitLabel(row.unit)}`} · {scheduleRoleLabel(row.role)}</span>
                    </li>
                  ))}
                </ol>
              </ReviewBlock>
            ) : null}
            <ReviewBlock title="Site" onEdit={() => setStep(2)}>
              <p>{includeSiteAddress ? siteAddress || "None on the project" : "Address not shared"}</p>
              {siteDetails.trim() ? <p className="mt-1 whitespace-pre-wrap">{siteDetails.trim()}</p> : null}
            </ReviewBlock>
            <ReviewBlock title="Files" onEdit={() => setStep(2)}>
              {chosenFiles.length === 0 ? (
                <p className="text-foreground/60">None</p>
              ) : (
                <ul className="flex flex-wrap gap-1.5">
                  {chosenFiles.map((document) => (
                    <li key={document.versionId} className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs font-medium">
                      <FileText className="size-3.5" aria-hidden />
                      {document.filename}
                    </li>
                  ))}
                </ul>
              )}
            </ReviewBlock>
            {message.trim() ? (
              <ReviewBlock title="Message" onEdit={() => setStep(2)}>
                <p className="whitespace-pre-wrap">{message.trim()}</p>
              </ReviewBlock>
            ) : null}
            {questions.trim() ? (
              <ReviewBlock title="Questions" onEdit={() => setStep(2)}>
                <p className="whitespace-pre-wrap">{questions.trim()}</p>
              </ReviewBlock>
            ) : null}
          </article>
          <div className="grid gap-1.5">
            <p className="text-sm font-medium">Sending to</p>
            {chosen.length === 0 ? (
              <p className="text-sm text-foreground/60">No one yet</p>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {chosen.map((item) => {
                  const contact = item.business!.contacts.find((person) => person.id === item.value.contactId);
                  return (
                    <li key={item.business!.id} className="rounded-xl bg-muted/60 px-3 py-2 text-sm">
                      <span className="block font-semibold">{item.business!.tradingName}</span>
                      {contact ? <span className="block text-xs text-foreground/70">{contact.name} · {contact.email}</span> : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <p className="text-xs text-foreground/60">Never shared: {RFQ_WITHHELD.join(", ")}.</p>
          {sources.length > 0 || withheld.length > 0 ? (
            <details className="rounded-xl bg-muted/50 px-3 py-2">
              <summary className="min-h-9 cursor-pointer text-sm font-medium leading-9">What Quotr used and held back</summary>
              {sources.length > 0 ? (
                <ul className="grid gap-1 pb-2 text-xs text-foreground/70" data-rfq-review-sources>
                  {sources.map((source) => <li key={`${source.source}-${source.text.slice(0, 24)}`}>{source.source}: {source.text}</li>)}
                </ul>
              ) : null}
              {withheld.length > 0 ? (
                <ul className="grid gap-1 pb-2 text-xs text-foreground/70" data-rfq-draft-withheld>
                  {withheld.map((item) => <li key={`${item.source}-${item.reason}`}>Held back · {item.source}: {item.reason}</li>)}
                </ul>
              ) : null}
            </details>
          ) : null}
          <label className="flex min-h-11 items-start gap-3 rounded-xl border border-border p-3 text-sm" id="preview-approval">
            <input type="checkbox" className="mt-0.5 size-5 accent-[var(--brand-orange)]" checked={previewApproved} onChange={(event) => setPreviewApproved(event.target.checked)} />
            <span>I have reviewed this request. It is what the recipient will see.</span>
          </label>
          {messageFor("preview-approval") ? <p className="text-sm text-destructive">{messageFor("preview-approval")}</p> : null}
        </section>
      ) : null}

      <div className="z-30 flex flex-wrap items-center gap-2 border-border bg-background max-md:fixed max-md:inset-x-0 max-md:flex-nowrap max-md:bottom-[var(--mnav-h)] max-md:border-t max-md:px-4 max-md:py-3 sm:max-md:px-6" data-dialog-actions>
        {step > 0 ? (
          <Button type="button" variant="outline" className="h-11 min-h-11" onClick={() => setStep((current) => current - 1)}>Back</Button>
        ) : null}
        {step < 3 ? (
          <Button type="button" className="h-11 min-h-11 px-5" onClick={continueStep}>Continue</Button>
        ) : (
          <Button type="button" className="h-11 min-h-11 px-5" disabled={pending != null} onClick={() => void onSend()}>
            {pending === "send" ? (
              <span className="inline-flex items-center gap-2">
                <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" aria-hidden />
                Sending request…
              </span>
            ) : chosen.length > 1 ? `Send to ${chosen.length} subbies` : "Send request"}
          </Button>
        )}
        <span className="ml-auto flex gap-2">
          <Button type="button" variant="ghost" className="h-11 min-h-11" disabled={pending != null} onClick={() => void onSave()}>
            {pending === "save" ? "Saving draft…" : "Save draft"}
          </Button>
          <Button type="button" variant="ghost" className="h-11 min-h-11 max-md:hidden" render={<Link href={`/app/projects/${projectId}/requests`} />}>
            Cancel
          </Button>
        </span>
      </div>
    </div>
  );
}

function ReviewBlock({ title, onEdit, children }: { title: string; onEdit: () => void; children: React.ReactNode }) {
  return (
    <div className="border-b border-border px-4 py-3 last:border-0">
      <div className="mb-1 flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-foreground/60">{title}</p>
        <button type="button" className="min-h-9 px-1 text-xs font-semibold underline underline-offset-4" onClick={onEdit} aria-label={`Edit ${title.toLowerCase()}`}>
          Edit
        </button>
      </div>
      {children}
    </div>
  );
}

function SourceList({ sources }: { sources: DraftSource[] }) {
  if (sources.length === 0) return null;
  return (
    <ul className="grid gap-1 text-xs text-foreground/70" data-rfq-draft-sources>
      {sources.map((source) => (
        <li key={`${source.source}-${source.text.slice(0, 24)}`}>{source.source}{source.uncertain ? " · check this" : ""}: {source.text}</li>
      ))}
    </ul>
  );
}

function BusinessRow({
  business,
  reason,
  selected,
  onToggle,
  onContact,
}: {
  business: Business;
  reason: string | null;
  selected: { contactId: string; source: "suggested" | "manual" } | undefined;
  onToggle: () => void;
  onContact: (contactId: string) => void;
}) {
  const noContact = business.contacts.length === 0;
  return (
    <li className={cn("min-w-0 overflow-hidden rounded-xl border p-3", selected ? "border-foreground bg-background" : "border-border")}>
      <label className={cn("flex min-h-11 items-center gap-3 text-sm", noContact ? "cursor-not-allowed" : "cursor-pointer")}>
        <input type="checkbox" className="size-5 accent-[var(--brand-orange)]" checked={Boolean(selected)} disabled={noContact} onChange={onToggle} />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold [overflow-wrap:anywhere]">{business.tradingName}</span>
          {noContact ? (
            <span className="block text-xs text-foreground/70">Add an email contact on the business profile first.</span>
          ) : !selected ? (
            <span className="block truncate text-xs text-foreground/70">{business.contacts[0].name} · {business.contacts[0].email}</span>
          ) : null}
        </span>
        {reason ? <span className="max-w-[45%] truncate rounded-full bg-success-soft px-2.5 py-0.5 text-xs font-semibold text-success">{reason}</span> : null}
      </label>
      {selected && business.contacts.length > 1 ? (
        <label className="mt-2 grid min-w-0 gap-1 pl-8 text-xs font-medium">
          Email contact
          <select className={cn(fieldClass, "w-full min-w-0 max-w-full truncate")} value={selected.contactId} onChange={(event) => onContact(event.target.value)}>
            {business.contacts.map((contact) => (
              <option key={contact.id} value={contact.id}>{contact.name} · {contact.email}</option>
            ))}
          </select>
        </label>
      ) : selected ? (
        <p className="mt-1 pl-8 text-xs text-foreground/70 [overflow-wrap:anywhere]">{business.contacts[0].name} · {business.contacts[0].email}</p>
      ) : null}
    </li>
  );
}
