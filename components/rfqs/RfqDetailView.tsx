"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { mobileNavPaddingClass } from "@/components/layout/mobile-nav-metrics";
import { RFQ_LIST_FILTER_KEYS, rfqListStorageKey, RfqReadingColumn } from "@/components/rfqs/rfq-layout";
import type { RfqDetail, RfqRecipientView, RfqResponseView } from "@/lib/rfqs/load";
import { gstTreatmentLabel } from "@/lib/rfqs/shared";
import { rfqDeliveryFailed, rfqDeliveryLabel } from "@/lib/rfqs/states";
import { answerRfqQuestion, resendRfqRecipient, revokeRfqRecipient, signRfqResponseFile } from "@/lib/rfqs/actions";
import { sharedAnswerLeak } from "@/lib/rfqs/draft-privacy";
import type { RfqPricingTarget } from "@/lib/rfqs/load";
import { RfqPricingApply, type RfqReviewRequest } from "@/components/rfqs/RfqPricingApply";
import { RfqScheduleCompare } from "@/components/rfqs/RfqScheduleCompare";
import { scheduleRoleLabel, scheduleUnitLabel } from "@/lib/rfqs/schedule";
import { SaveResponseAsRate } from "@/components/rfqs/SaveResponseAsRate";
import { RecordPriceDialog } from "@/components/rfqs/RecordPriceDialog";
import { isManualResponse } from "@/lib/rfqs/manual-response";
import { formatPricingMoney } from "@/lib/pricing/format";
import type { QuoteStatus } from "@/lib/quotes/types";
import { scrollWorkspaceTarget } from "@/lib/rfqs/scroll-workspace";
import { cn } from "@/lib/utils";

const focusClass = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-orange)]";

type AnswerDraft = {
  body: string;
  broadcast: string;
  audience: "private" | "all";
  effect: "clarifies" | "changes" | "";
  reviewed: boolean;
};

const emptyDraft: AnswerDraft = { body: "", broadcast: "", audience: "private", effect: "", reviewed: false };

export function RfqDetailView({
  detail,
  canEdit,
  canPrice,
  pricing,
  deliveryNotice = null,
  quote = null,
}: {
  detail: RfqDetail;
  canEdit: boolean;
  canPrice: boolean;
  pricing: RfqPricingTarget | null;
  deliveryNotice?: "accepted" | "failed" | null;
  quote?: { id: string; status: QuoteStatus } | null;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [reviewRequest, setReviewRequest] = useState<RfqReviewRequest | null>(null);
  const [activeResponseId, setActiveResponseId] = useState<string | null>(null);
  const [answerDrafts, setAnswerDrafts] = useState<Record<string, AnswerDraft>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const listHref = useRequestsHref(detail.projectId);
  const conversationRef = useRef<HTMLDetailsElement>(null);
  const reviewNonce = useRef(0);
  const submitted = detail.responses.filter((response) => response.status === "submitted");
  const respondedCount = detail.recipients.filter((recipient) => recipient.responseState !== "awaiting" && recipient.responseState !== "expired").length;
  const declineRecipientIds = new Set(detail.recipients.filter((recipient) => recipient.responseState === "declined").map((recipient) => recipient.id));
  const isQuestion = (note: (typeof detail.clarifications)[number]) => note.fromRecipient && !note.parentId && !declineRecipientIds.has(note.recipientId);
  const openQuestions = detail.clarifications.filter((note) => isQuestion(note) && !detail.clarifications.some((reply) => reply.parentId === note.id));
  const askedQuestions = detail.clarifications.filter((note) => isQuestion(note));
  const diagnostics = detail.events.filter((event) => event.kind.includes("delivery") || event.kind.includes("email") || event.kind === "link_prepared" || event.summary.startsWith("Mail service"));
  const onResponseId = useCallback((id: string | null) => {
    setActiveResponseId(id);
  }, []);
  const conversationSummary = openQuestions.length > 0
    ? `Conversation · ${openQuestions.length === 1 ? "1 open question" : `${openQuestions.length} open questions`}`
    : askedQuestions.length === 0
      ? "Conversation · No questions"
      : "Conversation · No open questions";
  const appliedIds = new Set(detail.applications.map((application) => application.responseId));

  function openConversation(anchor: string) {
    if (conversationRef.current) conversationRef.current.open = true;
    requestAnimationFrame(() => {
      const node = document.getElementById(anchor);
      if (node instanceof HTMLElement) scrollWorkspaceTarget(node);
      const field = node?.querySelector("textarea");
      if (field instanceof HTMLElement) field.focus({ preventScroll: true });
      else if (node instanceof HTMLElement) node.focus({ preventScroll: true });
    });
  }

  function reviewResponse(id: string, focus: "decision" | "compare" = "decision") {
    reviewNonce.current += 1;
    setReviewRequest({ id, nonce: reviewNonce.current, focus });
  }

  useEffect(() => {
    if (!reviewRequest || reviewRequest.focus !== "compare") return;
    const rows = [...document.querySelectorAll(`[data-rfq-response-row="${CSS.escape(reviewRequest.id)}"]`)]
      .filter((node): node is HTMLElement => node instanceof HTMLElement);
    const row = rows.find((node) => node.getClientRects().length > 0) ?? rows[0];
    if (!row) return;
    const details = row.closest("details");
    if (details) details.open = true;
    scrollWorkspaceTarget(row, { focus: true });
  }, [reviewRequest]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("question");
    const hash = window.location.hash.replace(/^#/, "");
    const responseId = params.get("response");
    const wantsConversation = Boolean(id) || hash.startsWith("question-") || hash === "rfq-conversation";
    const target = id ? `question-${id}` : hash;
    if (wantsConversation && conversationRef.current) conversationRef.current.open = true;
    if (responseId) {
      reviewNonce.current += 1;
      const nonce = reviewNonce.current;
      queueMicrotask(() => setReviewRequest({ id: responseId, nonce, focus: "compare" }));
    }
    if (!target || responseId) return;
    requestAnimationFrame(() => {
      const matches = [
        document.getElementById(target),
        ...document.querySelectorAll(`[data-rfq-anchor~="${CSS.escape(target)}"]`),
      ].filter((node): node is HTMLElement => node instanceof HTMLElement);
      const visible = matches.find((node) => node.getClientRects().length > 0) ?? matches[0];
      if (visible) scrollWorkspaceTarget(visible);
      if (wantsConversation) {
        const field = visible?.querySelector("textarea");
        if (field instanceof HTMLElement) field.focus({ preventScroll: true });
      }
    });
  }, []);

  async function resend(recipientId: string) {
    setError(null);
    const result = await resendRfqRecipient({
      projectId: detail.projectId,
      rfqId: detail.id,
      recipientId,
    });
    if (!result.ok) setError(result.error);
    else if (result.failed) setError("The link was replaced, but the email was not accepted.");
    router.refresh();
  }

  async function revoke(recipientId: string) {
    setError(null);
    const result = await revokeRfqRecipient({
      projectId: detail.projectId,
      rfqId: detail.id,
      recipientId,
    });
    if (!result.ok) setError(result.error);
    router.refresh();
  }

  async function openFile(responseId: string) {
    const result = await signRfqResponseFile({ projectId: detail.projectId, responseId });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    const link = document.createElement("a");
    link.href = result.url;
    link.rel = "noopener";
    link.click();
  }

  const sent = detail.status === "sent";
  const estimateHref = detail.workAreaId
    ? `/app/projects/${detail.projectId}?area=${detail.workAreaId}`
    : `/app/projects/${detail.projectId}`;
  const measurementLines = detail.measurementNotes.split("\n").map((line) => line.trim()).filter(Boolean);

  async function remind(recipientId: string) {
    setBusy(recipientId);
    setNotice(null);
    await resend(recipientId);
    setBusy(null);
    setNotice("Reminder sent with a fresh link.");
  }

  return (
    <RfqReadingColumn className={cn("grid gap-4", mobileNavPaddingClass)} data-rfq-detail>
      <DeliveryNotice notice={deliveryNotice} />
      {/* UI v5 (mock): simple like Variations — who was asked, what they said,
          one clear action each; the request itself and history underneath. */}
      <div className="grid gap-2">
        <Link
          href={listHref}
          className={cn("inline-flex min-h-11 w-fit items-center gap-1 text-sm font-medium text-foreground/70 hover:text-foreground", focusClass)}
          data-rfq-back
        >
          ← Subbie prices
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="break-words text-2xl font-semibold tracking-tight">{detail.scopeLabel || "Request"}</h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-foreground/70">
              <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", sent ? "bg-accent text-accent-foreground" : "bg-muted text-foreground/70")}>
                {sent ? "Sent" : "Draft"}
              </span>
              <span>{detail.pricingRequest === "schedule" ? "Item by item" : "One price"}</span>
              <span aria-hidden>·</span>
              <span>Due {dueLabel(detail.responseDueOn)}</span>
              <span aria-hidden>·</span>
              <span>{detail.recipients.length === 0 ? "No subbies yet" : `${respondedCount} of ${detail.recipients.length} replied`}</span>
            </p>
          </div>
          {canEdit && detail.status === "draft" ? (
            <Button className="h-11 min-h-11" render={<Link href={`/app/projects/${detail.projectId}/requests/${detail.id}/edit`} />}>
              Continue draft
            </Button>
          ) : null}
        </div>
        {openQuestions.length > 0 ? (
          <button
            type="button"
            className={cn("flex min-h-11 w-full items-center justify-between gap-3 rounded-xl bg-warning-soft px-4 py-2 text-left text-sm font-semibold", focusClass)}
            onClick={() => openConversation(openQuestions[0] ? `question-${openQuestions[0].id}` : "rfq-conversation")}
          >
            <span>{openQuestions.length === 1 ? "1 open question" : `${openQuestions.length} open questions`} from a subbie</span>
            <span className="underline underline-offset-4">Answer question</span>
          </button>
        ) : null}
      </div>

      <section className="overflow-hidden rounded-2xl bg-card shadow-(--shadow-lift)" id="rfq-compare" data-rfq-compare>
        <div className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3">
          <h2 className="text-base font-semibold">Prices</h2>
          <span className="text-xs text-foreground/60">Ex GST</span>
        </div>
        {detail.recipients.length === 0 ? (
          <p className="border-t border-border/70 px-4 py-4 text-sm text-foreground/70">No subbies on this request yet.</p>
        ) : (
          <ul className="divide-y divide-border/70 border-t border-border/70">
            {detail.recipients.map((recipient) => {
              const versions = submitted.filter((response) => response.recipientId === recipient.id).sort((a, b) => b.versionNumber - a.versionNumber);
              const latest = versions[0];
              const applied = versions.find((response) => appliedIds.has(response.id));
              const selectedId = versions.some((response) => response.id === activeResponseId) ? activeResponseId : null;
              const state = recipientState(recipient, latest);
              const waiting = !latest && sent && recipient.responseState !== "declined";
              return (
                <li
                  key={recipient.id}
                  className={cn("grid gap-3 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_auto]", selectedId && selectedId === latest?.id && "bg-[var(--brand-orange)]/5")}
                  data-rfq-response-card={recipient.id}
                  data-rfq-response-row={latest?.id || recipient.id}
                  tabIndex={-1}
                >
                  <div className="min-w-0">
                    <p className="break-words font-semibold">{recipient.tradingName}</p>
                    <p className="truncate text-xs text-foreground/60">{recipient.contactName} · {recipient.contactEmail}</p>
                    <p className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                      <span className={cn("rounded-full px-2.5 py-0.5 font-semibold", state.tone)}>{state.label}</span>
                      {latest ? (
                        <span className="text-foreground/70">
                          Version {latest.versionNumber} · {submittedOn(latest.submittedAt)} · {completenessLabel(latest, detail.pricingRequest)} · {conditionSummary(latest)}
                        </span>
                      ) : state.hint ? (
                        <span className="text-foreground/60">{state.hint}</span>
                      ) : null}
                      {latest && isManualResponse(latest.message) ? <span className="rounded-full bg-muted px-2.5 py-0.5 font-semibold text-foreground/70">Recorded by you</span> : null}
                      {applied ? <span className="rounded-full bg-success-soft px-2.5 py-0.5 font-semibold text-success">On Pricing</span> : null}
                    </p>
                  </div>
                  <div className={cn("sm:text-right", !latest && "hidden sm:block")}>
                    <p className={cn("text-xl font-semibold tabular-nums", !latest && "text-foreground/40")}>
                      {latest?.priceExGst != null ? formatPricingMoney(latest.priceExGst) : "—"}
                    </p>
                    {latest && (latest.optionalExGst != null || latest.alternativeExGst != null) ? (
                      <p className="text-xs text-foreground/60">
                        {[
                          latest.optionalExGst != null ? `+${formatPricingMoney(latest.optionalExGst)} optional` : null,
                          latest.alternativeExGst != null ? `${formatPricingMoney(latest.alternativeExGst)} alternative` : null,
                        ].filter(Boolean).join(" · ")}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
                    {canPrice && latest ? (
                      <Button
                        type="button"
                        variant={selectedId === latest.id ? "outline" : "default"}
                        className="h-11 min-h-11"
                        aria-pressed={selectedId === latest.id}
                        onClick={() => reviewResponse(latest.id)}
                      >
                        {selectedId === latest.id ? "Reviewing this price" : "Use this price"}
                      </Button>
                    ) : null}
                    {canEdit && waiting ? (
                      <Button type="button" variant="outline" className="h-11 min-h-11" disabled={busy === recipient.id} onClick={() => void remind(recipient.id)}>
                        {busy === recipient.id ? "Sending…" : rfqDeliveryFailed(recipient.deliveryState) ? "Send again" : "Send reminder"}
                      </Button>
                    ) : null}
                    {canEdit && waiting ? (
                      detail.pricingRequest === "lump_sum" ? (
                        <RecordPriceDialog
                          projectId={detail.projectId}
                          rfqId={detail.id}
                          recipientId={recipient.id}
                          recipientName={recipient.tradingName}
                          onRecorded={setNotice}
                        />
                      ) : (
                        <Button type="button" variant="ghost" className="h-11 min-h-11" render={<Link href={estimateHref} />}>
                          Set the price on Estimate
                        </Button>
                      )
                    ) : null}
                  </div>
                  <div className="text-sm sm:col-span-2">
                    <HistoryDetails
                      recipient={recipient}
                      versions={versions}
                      latest={latest}
                      appliedIds={appliedIds}
                      activeResponseId={activeResponseId}
                      canPrice={canPrice}
                      canEdit={canEdit}
                      pricingRequest={detail.pricingRequest}
                      events={detail.events.filter((event) => event.recipientId === recipient.id)}
                      onReview={(id) => reviewResponse(id)}
                      onOpenFile={openFile}
                      onRevoke={canEdit && sent && !latest ? () => void revoke(recipient.id) : null}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <p className="border-t border-border/70 bg-muted/30 px-4 py-3 text-xs text-foreground/70">
          {submitted.length === 0
            ? "No prices yet. Prices appear here as subbies reply through their link."
            : "Use a price to put it on Pricing; your quote only changes when you update it. A partial price is not ranked as a cheaper complete offer, and optional or alternative amounts stay out of the base total."}
        </p>
      </section>
      {notice ? <p className="text-sm" role="status">{notice}</p> : null}

      {detail.pricingRequest === "schedule" ? <RfqScheduleCompare detail={detail} onOpenFile={openFile} /> : null}

      <RfqPricingApply
        detail={detail}
        pricing={pricing}
        canPrice={canPrice}
        quote={quote}
        reviewRequest={reviewRequest}
        onResponseId={onResponseId}
      />

      <details
        id="rfq-conversation"
        ref={conversationRef}
        className="scroll-mt-6 rounded-2xl bg-card px-4 text-sm shadow-(--shadow-lift)"
        data-rfq-conversation
        data-open-questions={openQuestions.length}
        onToggle={() => {
          /* Collapsing keeps the unsent answer and does not send it. */
        }}
      >
        <summary className={cn("min-h-12 cursor-pointer py-3 text-base font-semibold", focusClass)}>{conversationSummary.replace("Conversation · ", "Questions · ")}</summary>
        <div className="grid gap-3 pb-4">
          {askedQuestions.length === 0 ? <p className="text-foreground/70">No questions from subbies.</p> : null}
          {askedQuestions.map((note) => {
            const recipient = detail.recipients.find((item) => item.id === note.recipientId);
            const replies = detail.clarifications.filter((item) => item.parentId === note.id && item.recipientId === note.recipientId);
            const draft = answerDrafts[note.id] ?? emptyDraft;
            return (
              <article key={note.id} id={`question-${note.id}`} tabIndex={-1} className="grid scroll-mt-6 gap-2 rounded-xl border border-border p-3 outline-none focus:ring-2 focus:ring-[var(--brand-orange)]">
                <p className="text-xs text-foreground/60">{recipient?.tradingName || "Recipient"} · {formatWhen(note.createdAt)}</p>
                <p className="whitespace-pre-wrap font-medium">{note.body}</p>
                {replies.map((reply) => (
                  <p key={reply.id} className="whitespace-pre-wrap rounded-lg bg-muted/40 p-3">
                    {reply.audience === "all" ? "Answer to every recipient" : "Answer to this subcontractor"}: {reply.body}
                    {reply.deliveryState === "sent" ? " Email sent." : reply.deliveryState === "failed" ? " Email not sent." : ""}
                  </p>
                ))}
                {canEdit && sent && recipient ? (
                  <AnswerForm
                    projectId={detail.projectId}
                    rfqId={detail.id}
                    clarificationId={note.id}
                    question={note.body}
                    asker={{ name: recipient.tradingName, contact: recipient.contactName, email: recipient.contactEmail }}
                    draft={draft}
                    onDraft={(next) => setAnswerDrafts((current) => ({ ...current, [note.id]: next }))}
                    onError={setError}
                  />
                ) : null}
              </article>
            );
          })}
        </div>
      </details>

      <details className="rounded-2xl bg-card px-4 text-sm shadow-(--shadow-lift)" data-rfq-request-disclosure data-sent-request>
        <summary className={cn("min-h-12 cursor-pointer py-3 text-base font-semibold", focusClass)}>What you asked for</summary>
        <div className="grid gap-0 pb-2">
          <RequestBlock title="Scope">
            <p className="whitespace-pre-wrap">{detail.requestedScope || "No scope written."}</p>
          </RequestBlock>
          <RequestBlock title="Quantities and measurements">
            {measurementLines.length > 0 ? (
              <ul className="grid gap-0.5">{measurementLines.map((line, index) => <li key={`${index}-${line}`}>{line}</li>)}</ul>
            ) : (
              <p className="text-foreground/60">None recorded</p>
            )}
          </RequestBlock>
          {detail.pricingRequest === "schedule" ? (
            <RequestBlock title="Items to price">
              <ol className="grid gap-1" data-rfq-frozen-schedule>
                {detail.schedule.map((item, index) => (
                  <li key={item.id} className="break-words">{index + 1}. {item.scope} · {item.unit === "lump_sum" ? "Lump sum" : `${item.quantity ?? ""} ${scheduleUnitLabel(item.unit)}`} · {scheduleRoleLabel(item.role)}</li>
                ))}
              </ol>
            </RequestBlock>
          ) : null}
          <RequestBlock title="Site and files">
            <p>{detail.includeSiteAddress ? detail.siteAddress || "No address on the job" : "Address not shared"}</p>
            {detail.siteDetails ? <p className="mt-1 whitespace-pre-wrap">{detail.siteDetails}</p> : null}
            <p className="mt-1 text-foreground/70">Files: {detail.files.length === 0 ? "None" : detail.files.map((file) => file.filename).join(", ")}</p>
          </RequestBlock>
          {detail.message || detail.questions ? (
            <RequestBlock title="Message">
              {detail.message ? <p className="whitespace-pre-wrap">{detail.message}</p> : null}
              {detail.questions ? <p className="mt-1 whitespace-pre-wrap">Questions: {detail.questions}</p> : null}
            </RequestBlock>
          ) : null}
          {sent ? (
            <p className="pt-3 text-xs text-foreground/70">
              This request stays as sent. To change the scope, quantities, due date or files,{" "}
              <Link className="font-semibold underline" href={`/app/projects/${detail.projectId}/requests/new`}>create a new request</Link>.
            </p>
          ) : null}
        </div>
      </details>

      <details className="rounded-2xl bg-card px-4 text-sm shadow-(--shadow-lift)" data-rfq-activity>
        <summary className={cn("min-h-12 cursor-pointer py-3 text-base font-semibold", focusClass)}>Email and link history</summary>
        <ol className="grid gap-2 pb-4">
          {diagnostics.map((event) => (
            <li key={event.id} className="text-foreground/80">
              <time dateTime={event.createdAt} className="text-foreground/60">{formatWhen(event.createdAt)}</time>
              {" · "}
              {event.summary}
            </li>
          ))}
          {diagnostics.length === 0 ? <li className="text-foreground/70">No delivery records yet.</li> : null}
        </ol>
      </details>
      {error ? <p className="text-sm text-destructive" role="alert">{error}</p> : null}
    </RfqReadingColumn>
  );
}

function recipientState(
  recipient: RfqRecipientView,
  latest: RfqResponseView | undefined
): { label: string; tone: string; hint: string | null } {
  if (latest) return { label: "Price received", tone: "bg-success-soft text-success", hint: null };
  if (recipient.responseState === "declined") return { label: "Declined to quote", tone: "bg-muted text-foreground/70", hint: null };
  if (rfqDeliveryFailed(recipient.deliveryState)) return { label: "Not delivered", tone: "bg-[#fbe9e7] text-destructive", hint: "The email did not arrive. Check the address, then send again." };
  if (recipient.responseState === "clarification") return { label: "Question asked", tone: "bg-warning-soft text-warning", hint: "Answer it below so they can price." };
  if (recipient.responseState === "expired") return { label: "Expired", tone: "bg-muted text-foreground/70", hint: "Their link has expired. A reminder sends a fresh one." };
  return {
    label: "Awaiting price",
    tone: "bg-accent text-accent-foreground",
    hint: recipient.viewed ? "Opened the request" : `${rfqDeliveryLabel(recipient.deliveryState)} · not opened yet`,
  };
}

function RequestBlock({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-border/70 py-3">
      <p className="mb-1 text-xs font-semibold uppercase tracking-[0.12em] text-foreground/60">{title}</p>
      {children}
    </div>
  );
}

// Same text on the server and in the browser (no hydration mismatch): fixed NZ format and zone.
function formatWhen(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-NZ", { timeZone: "Pacific/Auckland", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
}

function submittedOn(value: string | null): string {
  if (!value) return "Date not recorded";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date not recorded";
  return date.toLocaleDateString("en-NZ", { timeZone: "Pacific/Auckland", day: "numeric", month: "short", year: "numeric" });
}

function HistoryDetails({
  recipient,
  versions,
  latest,
  appliedIds,
  activeResponseId,
  canPrice,
  canEdit,
  pricingRequest,
  events,
  onReview,
  onOpenFile,
  onRevoke = null,
}: {
  recipient: RfqRecipientView;
  versions: RfqResponseView[];
  latest: RfqResponseView | undefined;
  appliedIds: Set<string>;
  activeResponseId: string | null;
  canPrice: boolean;
  canEdit: boolean;
  pricingRequest: RfqDetail["pricingRequest"];
  events: RfqDetail["events"];
  onReview: (id: string) => void;
  onOpenFile: (responseId: string) => void;
  onRevoke?: (() => void) | null;
}) {
  const earlier = versions.filter((response) => response.id !== latest?.id);
  return (
    <details>
      <summary className={cn("min-h-11 cursor-pointer py-2 text-sm font-medium text-foreground/70", focusClass)}>Details and history</summary>
      <div className="grid gap-2 rounded-xl bg-muted/40 p-3 text-sm">
        <p>Delivered: {rfqDeliveryLabel(recipient.deliveryState)}</p>
        <p>Viewed: {recipient.viewed ? "Viewed" : "Not viewed"}</p>
        <p>GST: {latest ? gstTreatmentLabel(latest.gstTreatment) : "Not stated"}</p>
        <p className="whitespace-pre-wrap">Inclusions: {latest?.includedScope || "None"}</p>
        <p className="whitespace-pre-wrap">Exclusions: {latest?.excludedScope || "None"}</p>
        <p>File: {latest?.fileReady ? (
          <button type="button" className={cn("inline-flex min-h-11 items-center underline", focusClass)} onClick={() => onOpenFile(latest.id)}>{latest.fileName || "PDF"}</button>
        ) : "None"}</p>
        {latest && pricingRequest !== "schedule" ? <SaveResponseAsRate responseId={latest.id} canSave={canEdit} /> : null}
        {rfqDeliveryFailed(recipient.deliveryState) && !latest ? <p>The email was not delivered.</p> : null}
        {events.length > 0 ? events.map((event) => (
          <p key={event.id}>{formatWhen(event.createdAt)} · {event.summary}</p>
        )) : <p>No response events yet.</p>}
        {onRevoke ? (
          <Button type="button" variant="ghost" className="h-11 min-h-11 w-fit px-2 text-destructive" onClick={onRevoke}>
            Revoke their link
          </Button>
        ) : null}
        {earlier.length === 0 ? <p>No earlier versions.</p> : earlier.map((response) => (
          <div key={response.id} className="grid gap-1" data-rfq-response-row={response.id} tabIndex={-1}>
            <p>
              Version {response.versionNumber}
              {" · "}
              {submittedOn(response.submittedAt)}
              {" · "}
              {amountLabel(response, "responded")}
              {" · "}
              {completenessLabel(response, pricingRequest)}
              {appliedIds.has(response.id) ? " · On draft Pricing" : ""}
              {response.id === activeResponseId ? " · Selected for pricing review" : ""}
            </p>
            {canPrice ? (
              <button type="button" className={cn("inline-flex min-h-11 w-fit items-center text-sm underline", focusClass)} onClick={() => onReview(response.id)}>
                Review version {response.versionNumber} for pricing
              </button>
            ) : null}
          </div>
        ))}
      </div>
    </details>
  );
}

function useRequestsHref(projectId: string): string {
  const base = `/app/projects/${projectId}/requests`;
  const [href, setHref] = useState(base);
  useEffect(() => {
    const current = new URLSearchParams(window.location.search);
    const kept = new URLSearchParams();
    for (const key of RFQ_LIST_FILTER_KEYS) {
      const value = current.get(key);
      if (value) kept.set(key, value);
    }
    let next = base;
    if ([...kept.keys()].length === 0) {
      try {
        const stored = sessionStorage.getItem(rfqListStorageKey(projectId));
        if (stored) next = `${base}?${stored}`;
      } catch {
        /* The plain list is still a valid return. */
      }
    } else {
      next = `${base}?${kept.toString()}`;
    }
    const timer = window.setTimeout(() => setHref(next), 0);
    return () => window.clearTimeout(timer);
  }, [projectId, base]);
  return href;
}

function dueLabel(value: string | null): string {
  if (!value) return "No due date";
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-NZ", { day: "numeric", month: "short", year: "numeric" });
}

function amountLabel(response: RfqResponseView | undefined, responseState: string): string {
  if (responseState === "declined" && !response) return "Declined to quote";
  if (!response || response.priceExGst == null) return "No price";
  const base = `${formatPricingMoney(response.priceExGst)} ex GST`;
  const extras: string[] = [];
  if (response.optionalExGst != null) extras.push(`Optional ${formatPricingMoney(response.optionalExGst)} ex GST`);
  if (response.alternativeExGst != null) extras.push(`Alternative ${formatPricingMoney(response.alternativeExGst)} ex GST`);
  return extras.length > 0 ? `${base}. ${extras.join(". ")}` : base;
}

function completenessLabel(response: RfqResponseView | undefined, pricingRequest: RfqDetail["pricingRequest"]): string {
  if (!response) return "No response";
  if (response.completeness === "partial") return "Partial";
  if (response.completeness === "complete") return "Complete";
  if (pricingRequest === "lump_sum" && response.priceExGst != null) return "Complete";
  if (response.priceExGst == null) return "No price";
  return "Not recorded";
}

function conditionSummary(response: RfqResponseView | undefined): string {
  if (!response) return "No qualifications or exclusions";
  const exclusions = response.excludedScope.trim() ? 1 : 0;
  const writtenQualifications = response.assumptions.trim() ? 1 : 0;
  const marked = response.qualified && writtenQualifications === 0 ? 1 : 0;
  const qualifications = writtenQualifications + marked;
  if (qualifications === 0 && exclusions === 0) return "No qualifications or exclusions";
  const parts: string[] = [];
  if (qualifications > 0) parts.push(qualifications === 1 ? "1 qualification" : `${qualifications} qualifications`);
  if (exclusions > 0) parts.push(exclusions === 1 ? "1 exclusion" : `${exclusions} exclusions`);
  return parts.join(" · ");
}

function DeliveryNotice({ notice }: { notice: string | null }) {
  if (notice === "accepted") {
    return <p className="rounded-md border border-border bg-card p-3 text-sm" role="status">The request was sent. The mail service accepted it for delivery. That is not the same as the recipient having opened it.</p>;
  }
  if (notice === "failed") {
    return <p className="rounded-md border border-red-200 bg-card p-3 text-sm text-red-700" role="alert">The request was saved, but email delivery failed. The draft content is unchanged. You can resend.</p>;
  }
  return null;
}

function AnswerForm({
  projectId,
  rfqId,
  clarificationId,
  question,
  asker,
  draft,
  onDraft,
  onError,
}: {
  projectId: string;
  rfqId: string;
  clarificationId: string;
  question: string;
  asker: { name: string; contact: string; email: string };
  draft: AnswerDraft;
  onDraft: (draft: AnswerDraft) => void;
  onError: (message: string | null) => void;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const outgoing = draft.audience === "all" ? draft.broadcast : draft.body;
  const leak = draft.audience === "all"
    ? sharedAnswerLeak(draft.broadcast, { names: [asker.name, asker.contact], emails: [asker.email], phones: [], question })
    : null;
  function patch(next: Partial<AnswerDraft>) {
    onDraft({ ...draft, ...next });
  }
  async function submit() {
    if (draft.effect === "changes") {
      onError("This would change the request already sent. Create a new request instead.");
      return;
    }
    if (draft.effect !== "clarifies") {
      onError("Review the answer next to the request already sent.");
      return;
    }
    if (!draft.reviewed || !outgoing.trim()) {
      onError("Review the exact message, then confirm it.");
      return;
    }
    if (leak) {
      onError(leak);
      return;
    }
    setPending(true);
    onError(null);
    const result = await answerRfqQuestion({
      projectId,
      rfqId,
      clarificationId,
      body: outgoing,
      reviewedBody: outgoing,
      audience: draft.audience,
      clarification: "clarifies",
    });
    setPending(false);
    if (!result.ok) {
      onError(result.error);
      return;
    }
    if (result.failed > 0) onError("The answer was saved. One or more emails were not sent.");
    onDraft(emptyDraft);
    router.refresh();
  }
  return (
    <form className="grid gap-3" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
      <label className="grid gap-1">
        Answer
        <textarea className="min-h-20 w-full rounded-md border border-border bg-card px-3 py-2 text-base" value={draft.body} onChange={(event) => patch({ reviewed: false, body: event.target.value })} />
      </label>
      <fieldset className="grid gap-1">
        <legend>Who receives this answer</legend>
        <label className="flex min-h-11 items-center gap-2">
          <input type="radio" name={`audience-${clarificationId}`} checked={draft.audience === "private"} onChange={() => patch({ audience: "private", reviewed: false })} />
          Only this subcontractor
        </label>
        <label className="flex min-h-11 items-center gap-2">
          <input type="radio" name={`audience-${clarificationId}`} checked={draft.audience === "all"} onChange={() => patch({ audience: "all", reviewed: false })} />
          All recipients
        </label>
      </fieldset>
      {draft.audience === "all" ? (
        <div className="grid gap-2 rounded-md border border-border p-3" data-answer-preview>
          <label className="grid gap-1">
            Message every recipient will see
            <textarea className="min-h-20 w-full rounded-md border border-border bg-card px-3 py-2 text-base" value={draft.broadcast} onChange={(event) => patch({ reviewed: false, broadcast: event.target.value })} />
          </label>
          <p>This is the exact message. It is not rewritten.</p>
          <p className="whitespace-pre-wrap" data-answer-exact>{draft.broadcast || "Write the shared message to preview it."}</p>
          {leak ? <p className="text-red-700" role="alert">{leak}</p> : null}
        </div>
      ) : (
        <p className="whitespace-pre-wrap rounded-md border border-border p-3" data-answer-exact>{draft.body || "Write the private answer to preview it."}</p>
      )}
      <fieldset className="grid gap-1">
        <legend>Compare this answer with the request already sent</legend>
        <label className="flex min-h-11 items-start gap-2">
          <input type="radio" name={`effect-${clarificationId}`} checked={draft.effect === "clarifies"} onChange={() => patch({ effect: "clarifies" })} />
          <span>This clarifies the request already sent</span>
        </label>
        <label className="flex min-h-11 items-start gap-2">
          <input type="radio" name={`effect-${clarificationId}`} checked={draft.effect === "changes"} onChange={() => patch({ effect: "changes" })} />
          <span>This changes the scope, quantities, due date, or files</span>
        </label>
      </fieldset>
      {draft.effect === "changes" ? (
        <p>
          <Link className="underline" href={`/app/projects/${projectId}/requests/new`}>Create a new request</Link>
          . Recipients keep the request they were sent.
        </p>
      ) : (
        <>
          <label className="flex min-h-11 items-start gap-2">
            <input type="checkbox" checked={draft.reviewed} onChange={(event) => patch({ reviewed: event.target.checked })} />
            <span>I have reviewed this exact message.</span>
          </label>
          <Button type="submit" className="h-11 min-h-11 w-fit" disabled={pending || Boolean(leak)}>Send answer</Button>
        </>
      )}
    </form>
  );
}
