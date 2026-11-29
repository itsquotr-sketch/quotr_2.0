"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { PublicRfqView } from "@/lib/rfqs/load";
import { saveRfqScheduleResponse, uploadRfqResponsePdf } from "@/lib/rfqs/public-actions";
import { scheduleExtended, scheduleRoleLabel, scheduleUnitLabel } from "@/lib/rfqs/schedule";
import { GstChoice, publicFieldClass as fieldClass, publicTextareaClass } from "@/components/rfqs/rfq-public-parts";
import { cn } from "@/lib/utils";

type OpenView = Extract<PublicRfqView, { state: "open" }>;
type LineDraft = {
  decision: "priced" | "not_priced" | "unanswered";
  unitPrice: string;
  reason: string;
  qualification: string;
};

export function RfqScheduleResponse({
  view,
  revise,
  pending,
  onDone,
}: {
  view: OpenView;
  revise: boolean;
  pending: boolean;
  onDone: (error: string | null) => void;
}) {
  const draft = view.responses.find((response) => response.status === "draft");
  const source = draft ?? view.responses.filter((response) => response.status === "submitted").at(-1);
  const [lines, setLines] = useState<Record<string, LineDraft>>(() => {
    const next: Record<string, LineDraft> = {};
    for (const item of view.schedule) {
      const saved = source?.lines.find((line) => line.scheduleItemId === item.id);
      next[item.id] = {
        decision: saved?.decision === "priced" || saved?.decision === "not_priced" ? saved.decision : "unanswered",
        unitPrice: saved?.unitPriceExGst == null ? "" : String(saved.unitPriceExGst),
        reason: saved?.reason ?? "",
        qualification: saved?.qualification ?? "",
      };
    }
    return next;
  });
  const [gst, setGst] = useState(source?.gstTreatment ?? "unknown");
  const [included, setIncluded] = useState(source?.includedScope ?? "");
  const [excluded, setExcluded] = useState(source?.excludedScope ?? "");
  const [assumptions, setAssumptions] = useState(source?.assumptions ?? "");
  const [leadTime, setLeadTime] = useState(source?.leadTime ?? "");
  const [validUntil, setValidUntil] = useState(source?.validUntil ?? "");
  const [message, setMessage] = useState(source?.message ?? "");
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  function update(id: string, patch: Partial<LineDraft>) {
    setLines((current) => ({ ...current, [id]: { ...current[id], ...patch } }));
  }

  const review = view.schedule.map((item) => {
    const line = lines[item.id];
    const price = Number(line?.unitPrice);
    const amount = line?.decision === "priced" && Number.isFinite(price) ? scheduleExtended(item.unit, item.quantity, price) : null;
    return { item, line, amount };
  });
  const base = roundShown(review.filter((row) => row.item.role === "required" && row.amount != null).reduce((sum, row) => sum + (row.amount ?? 0), 0));
  const optional = roundShown(review.filter((row) => row.item.role === "optional" && row.amount != null).reduce((sum, row) => sum + (row.amount ?? 0), 0));
  const alternative = roundShown(review.filter((row) => row.item.role === "alternative" && row.amount != null).reduce((sum, row) => sum + (row.amount ?? 0), 0));
  const notPriced = review.filter((row) => row.item.role === "required" && row.line?.decision === "not_priced");
  const complete = review.filter((row) => row.item.role === "required").every((row) => row.line?.decision === "priced");
  const qualified = assumptions.trim().length > 0 || review.some((row) => row.line?.qualification.trim());

  async function submit(confirming: boolean) {
    if (busy || pending) return null;
    setBusy(true);
    const payloadLines: Array<{
      scheduleItemId: string;
      decision: "priced" | "not_priced" | "excluded";
      unitPrice: string;
      reason: string;
      qualification: string;
    }> = [];
    for (const item of view.schedule) {
      const line = lines[item.id];
      if (!line || line.decision === "unanswered") {
        if (item.role !== "required") {
          payloadLines.push({ scheduleItemId: item.id, decision: "excluded", unitPrice: "", reason: "", qualification: line?.qualification ?? "" });
        }
        continue;
      }
      const decision = line.decision === "priced" ? "priced" : item.role === "required" ? "not_priced" : "excluded";
      payloadLines.push({
        scheduleItemId: item.id,
        decision,
        unitPrice: line.unitPrice,
        reason: line.reason,
        qualification: line.qualification,
      });
    }
    const saved = await saveRfqScheduleResponse({
      token: view.token,
      confirm: confirming,
      revise,
      requestSentAt: view.requestSentAt ?? "",
      gstTreatment: gst,
      includedScope: included,
      excludedScope: excluded,
      assumptions,
      leadTime,
      validUntil,
      message,
      lines: payloadLines,
    });
    setBusy(false);
    onDone(saved.error ?? null);
    return saved.responseId ?? null;
  }

  return (
    <div className="grid gap-4" data-rfq-schedule-response>
      <div className="divide-y divide-border/70 rounded-xl border border-border">
        {view.schedule.map((item) => (
          <article key={item.id} className="grid gap-3 p-3 text-sm sm:p-4">
            <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
              <div className="min-w-0">
                <p className="font-semibold break-words">{item.scope}</p>
                {item.specification ? <p className="break-words text-muted-foreground">{item.specification}</p> : null}
              </div>
              <p className="tabular-nums text-muted-foreground">
                {item.unit === "lump_sum" ? "Lump sum, one total" : `${item.quantity ?? ""} × ${scheduleUnitLabel(item.unit)}`} · {scheduleRoleLabel(item.role)}
              </p>
            </div>
            <PriceControls item={item} line={lines[item.id]} onChange={(patch) => update(item.id, patch)} />
          </article>
        ))}
      </div>

      <GstChoice value={gst} onChange={setGst} />
      <details className="rounded-xl border border-border px-3" open={Boolean(included || excluded || assumptions || leadTime || validUntil || message) || undefined}>
        <summary className="min-h-11 cursor-pointer text-sm font-medium leading-[2.75rem]">Qualifications: what’s included, left out and more</summary>
        <div className="grid gap-3 pb-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1.5 text-sm font-medium">Inclusions
              <textarea className={publicTextareaClass} value={included} onChange={(event) => setIncluded(event.target.value)} />
            </label>
            <label className="grid gap-1.5 text-sm font-medium">Exclusions
              <textarea className={publicTextareaClass} value={excluded} onChange={(event) => setExcluded(event.target.value)} />
            </label>
          </div>
          <label className="grid gap-1.5 text-sm font-medium">Assumptions
            <textarea className={publicTextareaClass} value={assumptions} onChange={(event) => setAssumptions(event.target.value)} />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1.5 text-sm font-medium">Availability
              <input className={fieldClass} value={leadTime} onChange={(event) => setLeadTime(event.target.value)} />
            </label>
            <label className="grid gap-1.5 text-sm font-medium">Valid until
              <input className={fieldClass} type="date" value={validUntil} onChange={(event) => setValidUntil(event.target.value)} />
            </label>
          </div>
          <label className="grid gap-1.5 text-sm font-medium">Message
            <textarea className={publicTextareaClass} value={message} onChange={(event) => setMessage(event.target.value)} />
          </label>
        </div>
      </details>

      <section className="grid gap-2 rounded-xl bg-muted/50 p-3 text-sm sm:p-4" data-rfq-schedule-review>
        <h2 className="text-base font-semibold">Review before you submit</h2>
        <p>Status: {complete ? "Complete" : "Partial"}{qualified ? " · Qualified" : ""}. A partial price is not a complete bid.</p>
        <dl className="grid gap-1 tabular-nums">
          <div className="flex justify-between gap-3 text-base font-semibold"><dt>Base total ex GST</dt><dd>{money(base)}</dd></div>
          <div className="flex justify-between gap-3"><dt>Optional items ex GST</dt><dd>{money(optional)}</dd></div>
          <div className="flex justify-between gap-3"><dt>Alternatives ex GST</dt><dd>{money(alternative)}</dd></div>
        </dl>
        <p className="text-muted-foreground">Optional and alternative totals are separate from the base total.</p>
        <p>Priced required items: {review.filter((row) => row.item.role === "required" && row.line?.decision === "priced").map((row) => row.item.scope).join(", ") || "None"}</p>
        <p>Not priced: {notPriced.map((row) => `${row.item.scope} (${row.line?.reason || "reason needed"})`).join(", ") || "None"}</p>
        {qualified ? <p>This response will be labelled Qualified.</p> : null}
      </section>

      <label className="flex min-h-11 items-center gap-3 text-sm">
        <input type="checkbox" className="size-5" checked={confirm} onChange={(event) => setConfirm(event.target.checked)} />
        I confirm this is my response for this schedule
      </label>
      <div className="flex flex-wrap gap-2">
        <Button type="button" className="h-11 min-h-11 px-5" disabled={pending || busy || !confirm} onClick={() => void submit(true)}>Send prices</Button>
        <Button type="button" variant="outline" className="h-11 min-h-11" disabled={pending || busy} onClick={() => void submit(false)}>Save draft</Button>
      </div>
      <PdfUpload token={view.token} responseId={draft?.id ?? null} onNeedDraft={() => submit(false)} />
    </div>
  );
}

function PriceControls({
  item,
  line,
  onChange,
}: {
  item: OpenView["schedule"][number];
  line: LineDraft;
  onChange: (patch: Partial<LineDraft>) => void;
}) {
  const pricedLabel = item.unit === "lump_sum" ? "Total ex GST" : "Unit price ex GST";
  return (
    <div className="grid gap-2">
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1" role="radiogroup" aria-label={`${item.scope}: price or not`}>
        {([["priced", "Price this item"], ["not_priced", "Not priced"]] as const).map(([value, label]) => (
          <label key={value} className={cn("flex min-h-10 cursor-pointer items-center justify-center rounded-lg text-sm font-semibold focus-within:ring-2 focus-within:ring-[var(--brand-orange)]", line.decision === value ? "bg-card shadow-sm" : "text-foreground/70")}>
            <input type="radio" className="sr-only" name={`decision-${item.id}`} checked={line.decision === value} onChange={() => onChange({ decision: value })} />
            {label}
          </label>
        ))}
      </div>
      {line.decision === "priced" ? (
        <label className="grid gap-1.5 font-medium">
          {pricedLabel}
          <input className={fieldClass} inputMode="decimal" value={line.unitPrice} onChange={(event) => onChange({ unitPrice: event.target.value })} />
          <span className="font-normal tabular-nums text-muted-foreground">Extended total ex GST: {extendedLabel(item, line.unitPrice)}</span>
        </label>
      ) : null}
      {line.decision === "not_priced" && item.role === "required" ? (
        <label className="grid gap-1.5 font-medium">
          Reason
          <input className={fieldClass} value={line.reason} onChange={(event) => onChange({ reason: event.target.value })} />
        </label>
      ) : null}
      <details>
        <summary className="min-h-11 cursor-pointer leading-[2.75rem] text-muted-foreground">Add a note on this item</summary>
        <label className="grid gap-1.5 font-medium">
          Item qualification
          <input className={fieldClass} value={line.qualification} onChange={(event) => onChange({ qualification: event.target.value })} />
        </label>
      </details>
    </div>
  );
}

function PdfUpload({
  token,
  responseId,
  onNeedDraft,
}: {
  token: string;
  responseId: string | null;
  onNeedDraft: () => Promise<string | null>;
}) {
  const [error, setError] = useState<string | null>(null);
  return (
    <label className="grid gap-1.5 text-sm font-medium">
      PDF quotation (optional)
      <span className="text-xs font-normal text-muted-foreground">This file is evidence beside your prices. Quotr does not read it into the totals.</span>
      <input className="block min-h-11 w-full text-sm file:mr-3 file:min-h-11 file:rounded-xl file:border file:border-border file:bg-white file:px-3 file:font-semibold" type="file" accept="application/pdf,.pdf" onChange={async (event) => {
        const file = event.target.files?.[0];
        if (!file) return;
        const id = responseId ?? await onNeedDraft();
        if (!id) {
          setError("Save a draft before attaching the PDF.");
          return;
        }
        const body = new FormData();
        body.set("token", token);
        body.set("responseId", id);
        body.set("file", file);
        const result = await uploadRfqResponsePdf(body);
        setError(result.error ?? null);
      }} />
      {error ? <span className="text-red-700">{error}</span> : null}
    </label>
  );
}

function extendedLabel(item: OpenView["schedule"][number], unitPrice: string): string {
  const price = Number(unitPrice);
  if (!Number.isFinite(price)) return "Enter a price";
  return money(scheduleExtended(item.unit, item.quantity, price));
}

function money(value: number): string {
  return value.toLocaleString("en-NZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function roundShown(value: number): number {
  return Math.round(value * 100) / 100;
}
