"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PublicRfqView } from "@/lib/rfqs/load";
import { RfqScheduleResponse } from "@/components/rfqs/RfqScheduleResponse";
import {
  GstChoice,
  MoneyField,
  PublicCard,
  StatePill,
  publicFieldClass,
  publicTextareaClass,
} from "@/components/rfqs/rfq-public-parts";
import { clarifyRfq, declineRfq, saveRfqResponse, uploadRfqResponsePdf } from "@/lib/rfqs/public-actions";
import { scheduleRoleLabel, scheduleUnitLabel } from "@/lib/rfqs/schedule";
import { gstTreatmentLabel, pricingStructureLabel } from "@/lib/rfqs/shared";

/**
 * UI v5 (mock): the subbie's price page. What to price, the site and files,
 * then one simple price form. Extra detail, questions and declining are
 * there but tucked away so the price comes first.
 */
export function RfqPublicExperience({ view }: { view: PublicRfqView }) {
  if (view.state === "expired") {
    return <Shell><Notice title="This link has expired">Ask the builder to send a new one.</Notice></Shell>;
  }
  if (view.state === "limited") {
    return <Shell><Notice title="Too many attempts">Wait a few minutes and try again.</Notice></Shell>;
  }
  if (view.state !== "open") {
    return <Shell><Notice title="This request is unavailable">Contact the builder if you think this is wrong.</Notice></Shell>;
  }
  return <Open view={view} />;
}

function money(value: number | null): string {
  if (value == null) return "None";
  return value.toLocaleString("en-NZ", { style: "currency", currency: "NZD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function Open({ view }: { view: Extract<PublicRfqView, { state: "open" }> }) {
  const router = useRouter();
  const draft = view.responses.find((response) => response.status === "draft");
  const submitted = view.responses.filter((response) => response.status === "submitted");
  const latest = submitted[submitted.length - 1];
  const earlier = submitted.slice(0, -1);
  const [price, setPrice] = useState(draft?.priceExGst?.toString() ?? "");
  const [gst, setGst] = useState(draft?.gstTreatment ?? "unknown");
  const [included, setIncluded] = useState(draft?.includedScope ?? "");
  const [excluded, setExcluded] = useState(draft?.excludedScope ?? "");
  const [assumptions, setAssumptions] = useState(draft?.assumptions ?? "");
  const [leadTime, setLeadTime] = useState(draft?.leadTime ?? "");
  const [validUntil, setValidUntil] = useState(draft?.validUntil ?? "");
  const [message, setMessage] = useState(draft?.message ?? "");
  const [question, setQuestion] = useState("");
  const [declineMessage, setDeclineMessage] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [revise, setRevise] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const errorRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);
  const locked = view.responseState === "declined" || view.responseState === "expired";
  const schedule = view.pricingRequest === "schedule";
  const state =
    view.responseState === "declined"
      ? { tone: "muted" as const, label: "You declined" }
      : view.responseState === "expired"
        ? { tone: "muted" as const, label: "Closed" }
        : latest
          ? { tone: "ok" as const, label: "Price sent" }
          : { tone: "open" as const, label: "Waiting for your price" };

  async function run(action: () => Promise<{ error?: string }>) {
    if (pending) return;
    setPending(true);
    setError(null);
    const result = await action();
    setPending(false);
    if (result.error) setError(result.error);
    else router.refresh();
  }

  const lumpSumPayload = (confirming: boolean) => ({
    token: view.token, confirm: confirming, revise, priceExGst: price, gstTreatment: gst, pricingStructure: "lump_sum" as const,
    includedScope: included, excludedScope: excluded, assumptions, leadTime, validUntil, message,
  });

  return (
    <Shell>
      <div className="grid gap-4" data-rfq-public>
        <header className="grid gap-2 rounded-2xl bg-card p-4 shadow-(--shadow-lift) sm:p-5">
          <p className="text-sm font-medium text-muted-foreground">Price request from {view.builderName || "the builder"}</p>
          <h1 className="break-words text-2xl font-semibold tracking-tight">{view.scopeLabel || "Request for price"}</h1>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <StatePill tone={state.tone}>{state.label}</StatePill>
            <span className="text-muted-foreground">
              {view.responseDueOn ? `Reply by ${view.responseDueOn}` : "No reply date set"}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            This request is only for you. It does not show the client or other subcontractors.
          </p>
        </header>

        <PublicCard title="The work requested" description={schedule ? "Enter a price for each item." : "Enter one price for this work."} data-rfq-work>
          <p className="whitespace-pre-wrap leading-6">{view.requestedScope}</p>
          {schedule ? (
            <ol className="divide-y divide-border/70 rounded-xl border border-border" data-rfq-public-schedule>
              {view.schedule.map((item, index) => (
                <li key={item.id} className="grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-start gap-x-2 px-3 py-2.5">
                  <span className="tabular-nums text-muted-foreground">{index + 1}.</span>
                  <span className="min-w-0 break-words">
                    <span className="font-medium">{item.scope}</span>
                    {item.specification ? <span className="block text-muted-foreground">{item.specification}</span> : null}
                  </span>
                  <span className="text-right tabular-nums">
                    {item.unit === "lump_sum" ? "Lump sum" : `${item.quantity ?? ""} ${scheduleUnitLabel(item.unit)}`}
                    {item.role !== "required" ? <span className="block text-xs text-muted-foreground">{scheduleRoleLabel(item.role)}</span> : null}
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-xs text-muted-foreground">One price for this scope. A PDF can carry a breakdown. Quotr does not read that PDF into the price.</p>
          )}
        </PublicCard>

        <PublicCard title="Site and files">
          <dl className="grid gap-3 sm:grid-cols-2">
            <Fact label="Measurements" value={view.measurementNotes || "No measurements were included."} />
            <Fact label="Site" value={[view.siteAddress, view.siteDetails].filter(Boolean).join("\n") || "No site details were included."} />
          </dl>
          {view.message ? (
            <blockquote className="rounded-xl bg-muted/60 px-3 py-2.5">
              <span className="block text-xs font-medium text-muted-foreground">From {view.builderName || "the builder"}</span>
              <span className="whitespace-pre-wrap">{view.message}</span>
            </blockquote>
          ) : null}
          {view.files.length === 0 ? (
            <p className="text-muted-foreground">No files were shared.</p>
          ) : (
            <ul className="divide-y divide-border/70 rounded-xl border border-border" aria-label="Selected documents">
              {view.files.map((file) => {
                const viewable = file.mimeType === "application/pdf" || file.mimeType.startsWith("image/");
                const href = `/r/${view.token}/files/${file.id}`;
                return (
                  <li key={file.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
                    <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                    <span className="min-w-0 flex-1 break-words font-medium">{file.title || file.filename}</span>
                    {viewable ? (
                      <a className="inline-flex min-h-11 items-center px-2 font-semibold underline-offset-4 hover:underline" href={href} target="_blank" rel="noopener noreferrer">Open</a>
                    ) : null}
                    <a className="inline-flex min-h-11 items-center gap-1 px-2 font-semibold underline-offset-4 hover:underline" href={`${href}?download=1`} target="_blank" rel="noopener noreferrer">
                      <Download className="size-4" aria-hidden />Download
                    </a>
                  </li>
                );
              })}
            </ul>
          )}
        </PublicCard>

        {latest ? (
          <PublicCard title="Price you sent" data-rfq-public-sent>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-2xl font-semibold tabular-nums">{money(latest.priceExGst)} <span className="text-sm font-normal text-muted-foreground">ex GST</span></p>
              <span className="text-muted-foreground">Version {latest.versionNumber}</span>
            </div>
            {schedule ? (
              <p>{latest.completeness === "complete" ? "Complete" : "Partial"}{latest.qualified ? " · Qualified" : ""} · Optional {money(latest.optionalExGst ?? 0)} · Alternatives {money(latest.alternativeExGst ?? 0)}</p>
            ) : (
              <p className="text-muted-foreground">{gstTreatmentLabel(latest.gstTreatment)} · {pricingStructureLabel(latest.pricingStructure)}</p>
            )}
            {latest.includedScope ? <p><span className="font-medium">Included:</span> {latest.includedScope}</p> : null}
            {latest.excludedScope ? <p><span className="font-medium">Excluded:</span> {latest.excludedScope}</p> : null}
            {latest.fileReady ? (
              <a className="w-fit font-semibold underline underline-offset-4" href={`/r/${view.token}/responses/${latest.id}/file`} target="_blank" rel="noopener noreferrer">{latest.fileName || "PDF"}</a>
            ) : null}
            {earlier.length > 0 ? (
              <details>
                <summary className="min-h-11 cursor-pointer leading-[2.75rem] text-muted-foreground">Earlier versions ({earlier.length})</summary>
                <ul className="grid gap-1">
                  {earlier.map((response) => (
                    <li key={response.id}>Version {response.versionNumber}: {money(response.priceExGst)} ex GST</li>
                  ))}
                </ul>
              </details>
            ) : null}
          </PublicCard>
        ) : null}

        {!locked ? (
          <form className="grid gap-4 rounded-2xl bg-card p-4 shadow-(--shadow-lift) sm:p-5" onSubmit={(event) => event.preventDefault()} data-rfq-public-form>
            <div className="grid gap-0.5">
              <h2 className="text-base font-semibold">{latest && !revise ? "Need to change your price?" : "Your price"}</h2>
              <p className="text-sm text-muted-foreground">{latest && revise ? "This revision is a new version. The earlier price stays on record." : latest ? "Your response is submitted." : "Price the work described above. GST is separate from the price."}</p>
            </div>
            {latest && !revise ? (
              <Button type="button" variant="outline" className="h-11 min-h-11 w-fit" onClick={() => setRevise(true)}>Revise response</Button>
            ) : schedule ? (
              <RfqScheduleResponse view={view} revise={revise} pending={pending} onDone={(text) => {
                if (text) setError(text);
                else router.refresh();
              }} />
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <MoneyField label="Price ex GST" value={price} onChange={setPrice} />
                  <GstChoice value={gst} onChange={setGst} />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="grid gap-1.5 text-sm font-medium">What’s included
                    <textarea className={publicTextareaClass} value={included} onChange={(event) => setIncluded(event.target.value)} placeholder="e.g. Supply and install, all fittings" />
                  </label>
                  <label className="grid gap-1.5 text-sm font-medium">What’s left out
                    <textarea className={publicTextareaClass} value={excluded} onChange={(event) => setExcluded(event.target.value)} placeholder="e.g. Rubbish removal" />
                  </label>
                </div>
                <details className="rounded-xl border border-border px-3" open={Boolean(assumptions || leadTime || validUntil || message) || undefined}>
                  <summary className="min-h-11 cursor-pointer text-sm font-medium leading-[2.75rem]">Add more detail or a PDF</summary>
                  <div className="grid gap-3 pb-3">
                    <label className="grid gap-1.5 text-sm font-medium">Assumptions
                      <textarea className={publicTextareaClass} value={assumptions} onChange={(event) => setAssumptions(event.target.value)} />
                    </label>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="grid gap-1.5 text-sm font-medium">Lead time or availability
                        <input className={publicFieldClass} value={leadTime} onChange={(event) => setLeadTime(event.target.value)} />
                      </label>
                      <label className="grid gap-1.5 text-sm font-medium">Valid until
                        <input className={publicFieldClass} type="date" value={validUntil} onChange={(event) => setValidUntil(event.target.value)} />
                      </label>
                    </div>
                    <label className="grid gap-1.5 text-sm font-medium">Message to the builder
                      <textarea className={publicTextareaClass} value={message} onChange={(event) => setMessage(event.target.value)} />
                    </label>
                    <PdfUpload token={view.token} responseId={draft?.id ?? null} onNeedDraft={async () => {
                      const saved = await saveRfqResponse(lumpSumPayload(false));
                      return saved.responseId ?? null;
                    }} />
                  </div>
                </details>
                <p className="text-xs text-muted-foreground">This price is not applied to the job and does not change the builder&apos;s Quote GST.</p>
                <label className="flex min-h-11 items-center gap-3 text-sm">
                  <input type="checkbox" className="size-5" checked={confirm} onChange={(event) => setConfirm(event.target.checked)} />
                  I confirm this is my final response for this version
                </label>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" className="h-11 min-h-11 px-5" disabled={pending || !confirm} onClick={() => run(() => saveRfqResponse(lumpSumPayload(true)))}>Send price</Button>
                  <Button type="button" variant="outline" className="h-11 min-h-11" disabled={pending} onClick={() => run(() => saveRfqResponse(lumpSumPayload(false)))}>Save draft</Button>
                </div>
              </>
            )}
          </form>
        ) : null}

        {error ? <p ref={errorRef} tabIndex={-1} className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800 outline-none" role="alert">{error}</p> : null}

        <PublicCard title="Questions" description="A question is not a price and does not decline the request." data-rfq-questions>
          {view.clarifications.length === 0 ? <p className="text-muted-foreground">No questions yet.</p> : (
            <ul className="grid gap-2">
              {view.clarifications.map((note) => (
                <li key={note.id} className={note.fromRecipient ? "rounded-xl bg-muted/60 px-3 py-2" : "rounded-xl border border-border px-3 py-2"}>
                  <span className="block text-xs font-medium text-muted-foreground">{note.fromRecipient ? "Your question" : "Answer from the builder"}</span>
                  <span className="whitespace-pre-wrap">{note.body}</span>
                </li>
              ))}
            </ul>
          )}
          {!locked && view.responseState !== "responded" ? (
            <div className="grid gap-2">
              <label className="grid gap-1.5 font-medium">Ask a question
                <textarea className={publicTextareaClass} value={question} onChange={(event) => setQuestion(event.target.value)} />
              </label>
              <Button type="button" variant="outline" className="h-11 min-h-11 w-fit" disabled={pending} onClick={() => run(() => clarifyRfq({ token: view.token, body: question }))}>Send question</Button>
            </div>
          ) : null}
        </PublicCard>

        {!locked && view.responseState !== "responded" ? (
          <details className="rounded-2xl bg-card px-4 shadow-(--shadow-lift) sm:px-5">
            <summary className="min-h-12 cursor-pointer text-sm font-semibold leading-[3rem]">Can’t price this? Decline the request</summary>
            <div className="grid gap-2 pb-4">
              <p className="text-sm text-muted-foreground">Declining tells the builder you will not price this request. It is separate from a question.</p>
              <label className="grid gap-1.5 text-sm font-medium">Note to the builder (optional)
                <textarea className={publicTextareaClass} value={declineMessage} onChange={(event) => setDeclineMessage(event.target.value)} />
              </label>
              <Button type="button" variant="outline" className="h-11 min-h-11 w-fit" disabled={pending} onClick={() => run(() => declineRfq({ token: view.token, message: declineMessage }))}>Decline to quote</Button>
            </div>
          </details>
        ) : null}
      </div>
    </Shell>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 whitespace-pre-wrap break-words leading-6">{value}</dd>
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
      <span className="text-xs font-normal text-muted-foreground">This file is evidence beside your price. Quotr does not read it into the amount.</span>
      <input
        className="block w-full text-sm file:mr-3 file:min-h-11 file:rounded-xl file:border file:border-border file:bg-white file:px-3 file:font-semibold"
        type="file"
        accept="application/pdf,.pdf"
        onChange={async (event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          setError(null);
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
          if (result.error) setError(result.error);
        }}
      />
      {error ? <span className="font-normal text-red-700">{error}</span> : null}
    </label>
  );
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-1 rounded-2xl bg-card p-5 shadow-(--shadow-lift)" role="status">
      <h1 className="text-lg font-semibold">{title}</h1>
      <p className="text-sm text-muted-foreground">{children}</p>
    </section>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto grid w-full max-w-3xl gap-4 px-3 py-6 sm:px-4 sm:py-8">{children}</main>;
}
