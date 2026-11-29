"use client";

import type { QuoteLedgerMargin } from "@/lib/quotes/ledger-margin";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useRef, useState, useTransition } from "react";
import { Printer } from "lucide-react";
import { QuoteHeader } from "@/components/quotes/QuoteHeader";
import { mobileQuoteContentPadClass } from "@/components/layout/mobile-nav-metrics";
import { QuoteMobileActionBar } from "@/components/quotes/QuoteMobileActionBar";
import { QuoteDisplayControl } from "@/components/quotes/QuoteDisplayControl";
import { QuoteClientViewBar } from "@/components/quotes/QuoteClientViewBar";
import { QuoteTemplate } from "@/components/quotes/QuoteTemplate";
import { QuoteSummaryPanel } from "@/components/quotes/QuoteSummaryPanel";
import { QuoteTermsCard } from "@/components/quotes/QuoteTermsCard";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  canIssueQuoteDelivery,
  canMarkQuoteAccepted,
  canMutateQuoteSnapshot,
  canResendQuoteDelivery,
  quoteHasActiveSendLock,
  assertQuoteSnapshotMutable,
} from "@/lib/quotes/transaction";
import {
  markQuoteAccepted,
  markQuoteDeclined,
  markQuoteExpired,
  markQuoteSent,
  reviseQuoteFromFinalPricing,
  updateQuote,
} from "@/lib/quotes/actions";
import { REFRESH_FROM_PRICING_STATUSES } from "@/lib/quotes/revision";
import type { QuoteDisplayOptions } from "@/lib/quotes/display-options";
import {
  resolveQuoteDisplayOptions,
} from "@/lib/quotes/display-options";
import type { QuotePresentationMode } from "@/lib/quotes/presentation";
import type { QuoteInput, QuoteWorkspaceData } from "@/lib/quotes/types";
import { QuoteTransactionHistory } from "@/components/quotes/QuoteTransactionHistory";
import { QuoteDeliveryHistory } from "@/components/quotes/QuoteDeliveryHistory";
import { QuoteAcceptanceDetails } from "@/components/quotes/QuoteAcceptanceDetails";
import { QuoteSendSheet } from "@/components/quotes/QuoteSendSheet";
import { resolveDisplayTimezone } from "@/lib/org/timezone";
import { formatQuoteDateTime } from "@/lib/quotes/display";
import { quoteItemViewModel } from "@/lib/quotes/financial-view-model";
import { arrayToTextList } from "@/lib/pricing/calculations";
import { useIsDesktop } from "@/lib/hooks/use-media-query";
import { formatPricingMoney } from "@/lib/pricing/format";
import { groupQuoteItemsBySection } from "@/lib/quotes/mappers";
import {
  parseQuotePresentationMode,
  presentQuoteClientDocument,
} from "@/lib/quotes/presentation";
import { cn } from "@/lib/utils";

type QuoteWorkspaceProps = {
  initialData: QuoteWorkspaceData;
  /** Internal margin for the ledger (from the linked pricing while it still matches). */
  ledgerMargin?: QuoteLedgerMargin | null;
  projectClientName?: string | null;
  projectSiteAddress?: string | null;
};

function excerpt(value: string | null | undefined): string | null {
  const text = value?.replace(/\s+/g, " ").trim() ?? "";
  if (!text) return null;
  return text.length > 90 ? `${text.slice(0, 90)}…` : text;
}

function sameText(left: string | null | undefined, right: string | null | undefined) {
  return (left?.trim() ?? "") === (right?.trim() ?? "");
}

function sameDisplayOptions(
  quote: { display_options?: QuoteDisplayOptions | null },
  options: QuoteDisplayOptions
) {
  const saved = resolveQuoteDisplayOptions(quote);
  const next = resolveQuoteDisplayOptions({ display_options: options });
  return (
    saved.show_quantity === next.show_quantity &&
    saved.show_unit === next.show_unit &&
    saved.show_unit_price === next.show_unit_price &&
    saved.show_line_total === next.show_line_total
  );
}

export function QuoteWorkspace({
  initialData,
  ledgerMargin = null,
  projectClientName = null,
  projectSiteAddress = null,
}: QuoteWorkspaceProps) {
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const [isSaving, startSave] = useTransition();
  const [choicePending, setChoicePending] = useState<
    null | "presentation" | "display"
  >(null);
  const [savedPresentation, setSavedPresentation] =
    useState<QuotePresentationMode | null>(null);
  const [savedDisplay, setSavedDisplay] = useState<QuoteDisplayOptions | null>(
    null
  );
  const choiceLockRef = useRef(false);
  const [isRevising, startRevise] = useTransition();
  const [isStatusPending, startStatus] = useTransition();
  const [saveError, setSaveError] = useState<string | null>(null);
  const [sendOpen, setSendOpen] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [assumptionText, setAssumptionText] = useState(() =>
    arrayToTextList(initialData.quote.assumptions)
  );
  const [exclusionText, setExclusionText] = useState(() =>
    arrayToTextList(initialData.quote.exclusions)
  );
  const [termsText, setTermsText] = useState(initialData.quote.terms ?? "");
  const [notesText, setNotesText] = useState(initialData.quote.notes_to_client ?? "");
  const [openWorkAreas, setOpenWorkAreas] = useState<Record<string, boolean>>({});
  const quoteDraftRef = useRef<QuoteInput>({});

  const {
    quote: serverQuote,
    items,
    projectTitle,
    projectClientEmail = null,
    pricingDocumentUpdatedAt,
    latestRevisionQuoteId,
    threadRevisions = [],
    recentEvents = [],
    deliveries = [],
    acceptance = null,
    companySettings,
  } = initialData;
  if (
    savedPresentation &&
    parseQuotePresentationMode(serverQuote.presentation_mode) === savedPresentation
  ) {
    setSavedPresentation(null);
  }
  if (savedDisplay && sameDisplayOptions(serverQuote, savedDisplay)) {
    setSavedDisplay(null);
  }
  const quote = {
    ...serverQuote,
    presentation_mode: savedPresentation ?? serverQuote.presentation_mode,
    display_options: savedDisplay ?? serverQuote.display_options,
  };
  const displayTimeZone = resolveDisplayTimezone(companySettings?.timezone);
  const quoteId = quote.id;
  const projectId = quote.project_id;

  const isEditable = canMutateQuoteSnapshot(quote);
  const sendLockActive = quoteHasActiveSendLock(quote);
  const isSuperseded = quote.superseded_by_quote_id != null;
  const canRefreshFromPricing =
    REFRESH_FROM_PRICING_STATUSES.includes(quote.status) && !isSuperseded;
  const isDraftRefresh = quote.status === "draft";

  const pricingChangedAfterQuote =
    pricingDocumentUpdatedAt != null &&
    new Date(pricingDocumentUpdatedAt).getTime() >
      new Date(quote.created_at).getTime();

  const handleQuoteChange = useCallback((updates: QuoteInput) => {
    quoteDraftRef.current = {
      ...quoteDraftRef.current,
      ...updates,
    };
    setHasUnsavedChanges(true);
  }, []);

  const handleSaveQuote = () => {
    if (!isEditable) return;
    setSaveError(null);
    startSave(async () => {
      const result = await updateQuote(quoteId, quoteDraftRef.current);
      if (result.error) {
        setSaveError(result.error);
        return;
      }
      quoteDraftRef.current = {};
      setHasUnsavedChanges(false);
      router.refresh();
    });
  };

  const handleMarkSent = async () => {
    const result = await markQuoteSent(quoteId);
    if (!result.error) router.refresh();
    return result;
  };

  const handleMarkAccepted = async () => {
    const result = await markQuoteAccepted(quoteId);
    if (!result.error) router.refresh();
    return result;
  };

  const handleMarkDeclined = async () => {
    const result = await markQuoteDeclined(quoteId);
    if (!result.error) router.refresh();
    return result;
  };

  const handleMarkExpired = async () => {
    const result = await markQuoteExpired(quoteId);
    if (!result.error) router.refresh();
    return result;
  };

  const handleRefreshFromPricing = () => {
    setSaveError(null);
    startRevise(async () => {
      const result = await reviseQuoteFromFinalPricing({ projectId, quoteId });
      if (result.error) {
        setSaveError(result.error);
      }
    });
  };

  const releaseChoice = () => {
    choiceLockRef.current = false;
    setChoicePending(null);
  };

  const handlePresentationModeChange = (mode: QuotePresentationMode) => {
    if (!isEditable || choiceLockRef.current || choicePending) return;
    if (parseQuotePresentationMode(quote.presentation_mode) === mode) return;
    choiceLockRef.current = true;
    setSaveError(null);
    setChoicePending("presentation");
    void (async () => {
      try {
        const result = await updateQuote(quoteId, { presentation_mode: mode });
        if (result.error) {
          releaseChoice();
          setSaveError(result.error);
          return;
        }
        setSavedPresentation(mode);
        releaseChoice();
        router.refresh();
      } catch {
        releaseChoice();
        setSaveError("Could not save this choice. Try again.");
      }
    })();
  };

  const handleDisplayOptionsChange = (options: QuoteDisplayOptions) => {
    if (!isEditable || choiceLockRef.current || choicePending) return;
    choiceLockRef.current = true;
    setSaveError(null);
    setChoicePending("display");
    void (async () => {
      try {
        const result = await updateQuote(quoteId, { display_options: options });
        if (result.error) {
          releaseChoice();
          setSaveError(result.error);
          return;
        }
        setSavedDisplay(options);
        releaseChoice();
        router.refresh();
      } catch {
        releaseChoice();
        setSaveError("Could not save this choice. Try again.");
      }
    })();
  };

  const clientMissing = !quote.client_name?.trim();
  const siteMissing = !quote.site_address?.trim();
  const clientContextMissing = clientMissing || siteMissing;
  const projectDetailsDiffer =
    isEditable &&
    (!sameText(projectClientName, quote.client_name) ||
      !sameText(projectSiteAddress, quote.site_address));
  const presentation = presentQuoteClientDocument(quote, items);
  const workAreas = groupQuoteItemsBySection(items);
  const visibleItemCount = items.filter((item) => item.visible !== false).length;
  const presentationLabel =
    parseQuotePresentationMode(quote.presentation_mode) === "detailed"
      ? "Itemised"
      : parseQuotePresentationMode(quote.presentation_mode) === "lump_sum"
        ? "Lump sum"
        : "By work area";

  const deliveryAndHistory = (
    <>
      {deliveries.length > 0 || quote.viewed_at ? (
        <QuoteDeliveryHistory
          deliveries={deliveries}
          viewedAt={quote.viewed_at}
          timeZone={displayTimeZone}
        />
      ) : null}
      {threadRevisions.length > 0 ? (
        <QuoteTransactionHistory
          projectId={projectId}
          currentQuoteId={quoteId}
          revisions={threadRevisions}
          events={recentEvents}
          timeZone={displayTimeZone}
        />
      ) : null}
    </>
  );

  const handlePrint = () => {
    const printUrl = `/app/projects/${projectId}/quotes/${quoteId}/print`;
    window.open(printUrl, "_blank", "noopener,noreferrer");
  };

  const actionPanel = (
    <div className="space-y-3">
      <QuoteSummaryPanel
        quote={quote}
        margin={ledgerMargin}
        figures="full"
        showActions
        onSendQuote={
          canIssueQuoteDelivery(quote.status) ? () => setSendOpen(true) : undefined
        }
        onResendQuote={
          canResendQuoteDelivery(quote.status)
            ? () => setSendOpen(true)
            : undefined
        }
        onMarkSent={
          canIssueQuoteDelivery(quote.status) && !sendLockActive
            ? handleMarkSent
            : undefined
        }
        onMarkAccepted={
          canMarkQuoteAccepted(quote.status) && quote.status !== "accepted"
            ? handleMarkAccepted
            : undefined
        }
        onMarkDeclined={
          quote.status === "sent" || quote.status === "viewed"
            ? handleMarkDeclined
            : undefined
        }
        onMarkExpired={
          quote.status === "sent" || quote.status === "viewed"
            ? handleMarkExpired
            : undefined
        }
      />
      <div className="space-y-3" data-quote-document-tools>
      <Button
        type="button"
        variant="quiet"
        className="w-full"
        onClick={handlePrint}
      >
        <Printer className="mr-2 size-4" />
        Print / Save as PDF
      </Button>

      {canRefreshFromPricing ? (
        <div className="space-y-2">
          <Button
            type="button"
            className="w-full"
            variant="quiet"
            disabled={isRevising}
            onClick={handleRefreshFromPricing}
          >
            {isRevising
              ? "Updating…"
              : isDraftRefresh
                ? "Update from Pricing"
                : "Create revision"}
          </Button>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {isDraftRefresh
              ? "Replace this draft with a new snapshot from reviewed pricing."
              : "Create a new draft revision without changing this quote."}
          </p>
        </div>
      ) : null}
      </div>
      <QuoteAcceptanceDetails
        quote={quote}
        acceptance={acceptance}
        timeZone={displayTimeZone}
      />
      {deliveryAndHistory}
    </div>
  );

  // UI v5: shared blocks — the phone keeps its Finalise / Client preview tabs;
  // desktop (lg+) shows the quote document with these around it, as in the mock.
  const detailsSection = (
    <section id="quote-edit-details" className="scroll-mt-24 px-4 py-4">
      <h2 className="text-base font-semibold">Quote details</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Shown on the client document. Dates and scope are optional.
      </p>
      {isEditable ? (
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="quote-title">Quote title</Label>
            <p className="min-h-8 text-xs text-muted-foreground">Optional label on the quote.</p>
            <Input
              id="quote-title"
              className="min-h-11 text-base md:text-sm"
              defaultValue={quote.title}
              onChange={(event) =>
                handleQuoteChange({ title: event.target.value })
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="quote-issue-date">Issue date</Label>
            <p className="min-h-8 text-xs text-muted-foreground">Shown on the client Quote.</p>
            <Input
              id="quote-issue-date"
              className="min-h-11 text-base md:text-sm"
              type="date"
              defaultValue={quote.issue_date ?? ""}
              onChange={(event) =>
                handleQuoteChange({
                  issue_date: event.target.value || null,
                })
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="quote-valid-until">Valid until</Label>
            <p className="min-h-8 text-xs text-muted-foreground">
              Shown to the client. Does not block sending.
            </p>
            <Input
              id="quote-valid-until"
              className="min-h-11 text-base md:text-sm"
              type="date"
              defaultValue={quote.valid_until ?? ""}
              onChange={(event) =>
                handleQuoteChange({
                  valid_until: event.target.value || null,
                })
              }
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="quote-scope">Scope summary</Label>
            <p className="min-h-8 text-xs text-muted-foreground">Optional client-facing summary.</p>
            <Textarea
              id="quote-scope"
              className="text-base md:text-sm"
              rows={3}
              defaultValue={quote.scope_summary ?? ""}
              onChange={(event) =>
                handleQuoteChange({
                  scope_summary: event.target.value || null,
                })
              }
            />
          </div>
        </div>
      ) : (
        <dl className="mt-3 space-y-2 text-sm">
          <div>
            <dt className="text-muted-foreground">Quote title</dt>
            <dd>{quote.title || "Not set"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Scope summary</dt>
            <dd>{quote.scope_summary?.trim() || "Optional · not added"}</dd>
          </div>
        </dl>
      )}
    </section>
  );
  const workReviewSection = (
    <section id="quote-work-review" className="scroll-mt-24 space-y-2 px-4 py-4">
      <h2 className="text-base font-semibold">Scope and Work Areas</h2>
      <p className="text-sm text-muted-foreground">
        {presentationLabel}. Hidden lines stay on the quote. They are not deleted.
      </p>
      {workAreas.length === 0 ? (
        <p className="text-sm text-muted-foreground">No Work Areas on this quote.</p>
      ) : (
        workAreas.map((section) => {
          const visible = section.items.filter((item) => item.visible !== false);
          const hidden = section.items.filter((item) => item.visible === false);
          const grouped = presentation.groupedSections.find(
            (row) => row.sectionTitle === section.sectionTitle
          );
          const areaKey = section.sectionTitle ?? "general";
          return (
            <details
              key={areaKey}
              className="rounded-xl border border-border/60 bg-card"
              onToggle={(event) => {
                const open = (event.currentTarget as HTMLDetailsElement).open;
                setOpenWorkAreas((current) =>
                  current[areaKey] === open
                    ? current
                    : { ...current, [areaKey]: open }
                );
              }}
            >
              <summary
                className="min-h-11 cursor-pointer list-none px-4 py-3 marker:content-none [&::-webkit-details-marker]:hidden"
                aria-expanded={openWorkAreas[areaKey] === true}
              >
                <span className="flex items-start justify-between gap-3 text-sm">
                  <span>
                    <span className="font-medium">
                      {section.sectionTitle?.trim() || "Work"}
                    </span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {section.sectionDescription?.trim()
                        ? "Client description added"
                        : "No client description · optional"}
                      {" · "}
                      {visible.length} visible
                      {hidden.length > 0 ? ` · ${hidden.length} hidden from the client` : ""}
                      {" · Review"}
                    </span>
                  </span>
                  {presentation.mode === "grouped" && grouped ? (
                    <span className="shrink-0 tabular-nums">
                      {formatPricingMoney(grouped.total)}
                    </span>
                  ) : null}
                </span>
              </summary>
              <div className="space-y-2 border-t border-border/60 px-4 py-3 text-sm">
                <p>
                  {section.sectionDescription?.trim() ||
                    "No client description. Optional. Update this draft from Pricing to bring in the latest client wording."}
                </p>
                <p className="text-muted-foreground">
                  Hidden lines stay on the quote. They are not deleted.
                </p>
              <ul className="space-y-2">
                {section.items.map((item) => {
                  const line = quoteItemViewModel(item);
                  return (
                    <li key={item.id} className="flex justify-between gap-3">
                      <span>
                        {item.label}
                        {item.visible === false ? " · Hidden from the client" : ""}
                      </span>
                      <span className="tabular-nums">{line.totalFormatted}</span>
                    </li>
                  );
                })}
              </ul>
              </div>
            </details>
          );
        })
      )}
    </section>
  );
  const termsSection = (
    <section id="quote-terms" className="scroll-mt-24 px-4 py-4">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-base font-semibold">Terms, assumptions and exclusions</h2>
        {isEditable ? (
          <Button
            type="button"
            variant="outline"
            className="min-h-11 shrink-0"
            aria-expanded={termsOpen}
            onClick={() => setTermsOpen(true)}
          >
            Edit
          </Button>
        ) : null}
      </div>
      <ul className="mt-3 space-y-2 text-sm">
        <li className="flex justify-between gap-3">
          <span>Validity</span>
          <span>{quote.valid_until ? "Complete" : "Optional"}</span>
        </li>
        <li className="flex justify-between gap-3">
          <span>Assumptions</span>
          <span>
            {quote.assumptions.length > 0 ? `${quote.assumptions.length} added` : "Optional"}
            {excerpt(quote.assumptions[0]) ? ` · ${excerpt(quote.assumptions[0])}` : ""}
          </span>
        </li>
        <li className="flex justify-between gap-3">
          <span>Exclusions</span>
          <span>{quote.exclusions.length > 0 ? `${quote.exclusions.length} added` : "Optional"}</span>
        </li>
        <li className="flex justify-between gap-3">
          <span>Quote terms</span>
          <span>{quote.terms?.trim() ? "Complete" : "Optional"}</span>
        </li>
        <li className="flex justify-between gap-3">
          <span>Notes to client</span>
          <span>{quote.notes_to_client?.trim() ? "Complete" : "Optional"}</span>
        </li>
        {quote.inclusions.length > 0 ? (
          <li className="flex justify-between gap-3">
            <span>Inclusions</span>
            <span>{quote.inclusions.length} added</span>
          </li>
        ) : null}
      </ul>
    </section>
  );
  // One quote document element, placed by whichever layout is showing.
  const quoteDocument = (
    <QuoteTemplate
      quote={quote}
      quoteItems={items}
      companySettings={companySettings}
      acceptance={acceptance}
    />
  );
  const clientFirstName = quote.client_name?.trim().split(/\s+/)[0] || "your client";
  const beforeSending = [
    { key: "document", label: "Quote document", ok: visibleItemCount > 0, missing: "Needs attention", blocking: true },
    { key: "client", label: "Client on Quote", ok: Boolean(quote.client_name?.trim()), missing: "Not added", blocking: false },
    { key: "site", label: "Site on Quote", ok: Boolean(quote.site_address?.trim()), missing: "Not added", blocking: false },
    { key: "terms", label: "Terms", ok: Boolean(quote.terms?.trim()), missing: "Optional", blocking: false },
  ];
  const beforeSendingCard = isEditable ? (
    <section className="rounded-2xl border border-border/70 bg-card px-4 py-4" data-quote-before-sending>
      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">Before sending</p>
      <ul className="mt-2 space-y-1.5 text-sm">
        {beforeSending.map((row) => (
          <li key={row.key} className="flex items-center gap-2" data-quote-check={row.key} data-quote-check-ok={row.ok ? "true" : "false"}>
            <span
              aria-hidden
              className={cn(
                "grid size-5 shrink-0 place-items-center rounded-full text-[11px] font-bold",
                row.ok ? "bg-success-soft text-success" : row.blocking ? "bg-[#fbe9e7] text-destructive" : "bg-warning-soft text-warning"
              )}
            >
              {row.ok ? "✓" : "!"}
            </span>
            <span className="min-w-0 flex-1">{row.label}</span>
            {row.ok ? null : <span className="text-xs text-muted-foreground">{row.missing}</span>}
          </li>
        ))}
      </ul>
      <div className="mt-4 space-y-2" data-quote-draft-actions>
        <Button
          type="button"
          className="min-h-11 w-full"
          disabled={!canIssueQuoteDelivery(quote.status) || sendLockActive}
          onClick={() => setSendOpen(true)}
        >
          Send quote
        </Button>
        <p className="text-xs text-muted-foreground">You choose the client name and email when you send. Recipient: Chosen when sending.</p>
        <Button
          type="button"
          variant="outline"
          className="min-h-11 w-full"
          onClick={() => {
            const panel = globalThis.document.querySelector<HTMLDetailsElement>("[data-quote-wide] [data-quote-edit-details]");
            if (panel) {
              panel.open = true;
              panel.scrollIntoView({ behavior: "smooth", block: "start" });
            }
          }}
        >
          Edit quote details
        </Button>
        <Button type="button" variant="quiet" className="min-h-11 w-full" onClick={handlePrint}>
          <Printer className="mr-2 size-4" aria-hidden />
          Download PDF
        </Button>
        <details className="pt-1 text-sm">
          <summary className="cursor-pointer text-xs text-muted-foreground">More options</summary>
          <div className="mt-2 space-y-2">
            {canIssueQuoteDelivery(quote.status) && !sendLockActive ? (
              <Button type="button" variant="ghost" className="w-full text-muted-foreground" onClick={() => void handleMarkSent()}>
                Mark sent without email
              </Button>
            ) : null}
            {canRefreshFromPricing ? (
              <Button type="button" variant="ghost" className="w-full text-muted-foreground" disabled={isRevising} onClick={handleRefreshFromPricing}>
                {isRevising ? "Updating…" : "Update from Pricing"}
              </Button>
            ) : null}
          </div>
        </details>
      </div>
      {clientContextMissing ? (
        <div className="mt-3 text-xs text-muted-foreground" role="status" data-quote-client-warning="true">
          <p>Client or site details are missing on this Quote. You can still send this Quote.</p>
          <Link
            href={`/app/projects/${projectId}/information#project-client-site`}
            className="inline-flex min-h-11 items-center text-sm font-semibold text-foreground underline-offset-4 hover:underline"
          >
            Edit project client and site
          </Link>
        </div>
      ) : null}
      {projectDetailsDiffer ? (
        <p className="mt-2 text-xs text-muted-foreground" role="status">
          Project details have changed since this Quote was created. Update the Draft to use the latest details.
        </p>
      ) : null}
    </section>
  ) : null;
  const wideLayout = (
    <div
      className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(17rem,20rem)] print:block xl:grid-cols-[minmax(0,1fr)_minmax(280px,320px)]"
      data-quote-view="document"
    >
      <div className="min-w-0 space-y-3">
        <QuoteClientViewBar
          presentation={quote.presentation_mode}
          display={resolveQuoteDisplayOptions(quote)}
          clientName={clientFirstName}
          disabled={isSaving || choicePending != null}
          readOnly={!isEditable}
          pendingLabel={choicePending ? "Saving…" : null}
          onPresentationChange={handlePresentationModeChange}
          onDisplayChange={handleDisplayOptionsChange}
        />
        <details className="rounded-2xl border border-border/70 bg-card print:hidden" data-quote-edit-details>
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold marker:content-none [&::-webkit-details-marker]:hidden">
            {isEditable ? "Edit quote details" : "Quote details"}
            <span className="text-xs font-normal text-muted-foreground">Title, dates, columns, terms</span>
          </summary>
          <div className="divide-y divide-border/60 border-t border-border/60">
            {isEditable ? null : (
              <p className="px-4 py-3 text-sm text-muted-foreground">
                This issued snapshot is not edited here. Create revision to change it.
              </p>
            )}
            {detailsSection}
            {isEditable && parseQuotePresentationMode(quote.presentation_mode) === "detailed" ? (
              <section className="px-4 py-4" data-quote-customise-columns>
                <QuoteDisplayControl
                  quote={quote}
                  disabled={isSaving || choicePending != null}
                  onChange={handleDisplayOptionsChange}
                />
              </section>
            ) : null}
            {workReviewSection}
            {termsSection}
          </div>
        </details>
        <div
          className="rounded-2xl border border-border/60 bg-card p-3 shadow-none sm:p-4 print:border-0 print:bg-transparent print:p-0 print:shadow-none"
          data-quote-customer-preview="wide"
        >
          <h2 className="sr-only">What the client will see</h2>
          <div className="mx-auto w-full max-w-[760px] overflow-x-hidden">
            {quoteDocument}
          </div>
        </div>
      </div>
      <aside data-quote-sidebar="true" className="print:hidden">
        <div data-quote-sidebar-stack="true" className="space-y-3 lg:sticky lg:top-0 lg:self-start xl:sticky">
          {beforeSendingCard}
          {isEditable ? (
            <>
              <QuoteSummaryPanel quote={quote} margin={ledgerMargin} figures="full" showActions={false} />
              <QuoteAcceptanceDetails quote={quote} acceptance={acceptance} timeZone={displayTimeZone} />
              {deliveryAndHistory}
            </>
          ) : (
            actionPanel
          )}
        </div>
      </aside>
    </div>
  );

  return (
    <div className={`min-w-0 space-y-4 overflow-x-hidden ${mobileQuoteContentPadClass}`}>
      <div className="print:hidden">
        <QuoteHeader
          quote={quote}
          projectTitle={projectTitle}
          acceptance={acceptance}
          isSaving={isSaving}
          hasUnsavedChanges={hasUnsavedChanges}
          onSave={isEditable ? handleSaveQuote : undefined}
          timeZone={displayTimeZone}
        />
      </div>

      {sendLockActive ? (
        <div
          className="rounded-xl border border-border/60 bg-card px-4 py-3 text-sm print:hidden"
          role="status"
        >
          <p className="font-medium">This quote cannot be edited while it is being sent.</p>
          <p className="mt-1 text-muted-foreground">
            {deliveries.some((row) => row.status === "accepted")
              ? "Email submitted — finalising Quote status."
              : "Wait for send to finish, or try again if the email failed."}
          </p>
        </div>
      ) : isSuperseded && latestRevisionQuoteId ? (
        <div
          className="rounded-xl border border-border/60 bg-card px-4 py-3 text-sm print:hidden"
          role="status"
        >
          <p className="font-medium">This quote has been superseded.</p>
          <p className="mt-1 text-muted-foreground">
            View the{" "}
            <Link
              href={`/app/projects/${projectId}/quotes/${latestRevisionQuoteId}`}
              className="font-medium underline underline-offset-2"
            >
              latest revision
            </Link>
            . This snapshot stays as issued.
          </p>
        </div>
      ) : (quote.status === "sent" || quote.status === "viewed") &&
        deliveries[0] ? (
        <div
          className="rounded-xl border border-border/60 bg-card px-4 py-3 text-sm print:hidden"
          data-quote-send-success
          role="status"
        >
          <p>
            {quote.status === "viewed" ? "The client has viewed this quote." : "Sent and awaiting a response."}{" "}
            {deliveries[0].recipient_email}
            {deliveries[0].submitted_at
              ? ` · ${formatQuoteDateTime(deliveries[0].submitted_at, displayTimeZone)}`
              : ""}
            {" "}This issued snapshot is not rewritten when Pricing changes.
          </p>
        </div>
      ) : !isEditable ? (
        <div
          className="rounded-xl border border-border/60 bg-card px-4 py-3 text-sm print:hidden"
          role="status"
          data-quote-readonly-reason
        >
          <p>{assertQuoteSnapshotMutable(quote)}</p>
        </div>
      ) : pricingChangedAfterQuote ? (
        <div className="space-y-2 rounded-xl border border-border/60 bg-card px-4 py-3 text-sm print:hidden" role="status">
          <p>
            Pricing has changed since this quote was created. This snapshot stays unchanged until you update it.
          </p>
          {canRefreshFromPricing ? (
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              disabled={isRevising}
              onClick={handleRefreshFromPricing}
            >
              {isRevising ? "Updating…" : "Update quote"}
            </Button>
          ) : null}
        </div>
      ) : null}

      {saveError ? (
        <p className="text-sm text-destructive print:hidden" role="alert">
          {saveError}
        </p>
      ) : null}

      {/* UI v5 (mock): one simple layout at every size — the document with its
          controls, then the send card and ledger (stacked on phone). */}
      <div data-quote-wide>
        {wideLayout}
      </div>

      <QuoteMobileActionBar
        quote={quote}
        margin={ledgerMargin}
        canSave={isEditable}
        hasUnsavedChanges={hasUnsavedChanges}
        isSaving={isSaving}
        isRevising={isRevising}
        isStatusPending={isStatusPending}
        onSave={handleSaveQuote}
        onPrint={handlePrint}
        onRefreshFromPricing={
          canRefreshFromPricing ? handleRefreshFromPricing : undefined
        }
        refreshLabel={
          canRefreshFromPricing
            ? isDraftRefresh
              ? "Update from Pricing"
              : "Create revision"
            : undefined
        }
        onSendQuote={
          canIssueQuoteDelivery(quote.status)
            ? () => setSendOpen(true)
            : undefined
        }
        onResendQuote={
          canResendQuoteDelivery(quote.status)
            ? () => setSendOpen(true)
            : undefined
        }
        onMarkAccepted={
          quote.status === "sent" || quote.status === "viewed"
            ? () => {
                startStatus(async () => {
                  await handleMarkAccepted();
                });
              }
            : undefined
        }
      />
      {isEditable ? (
        isDesktop ? (
          <Dialog open={termsOpen} onOpenChange={setTermsOpen}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>Terms, assumptions and exclusions</DialogTitle>
              </DialogHeader>
              {saveError ? (
                <p className="text-sm text-destructive" role="alert">
                  {saveError}
                </p>
              ) : null}
              <QuoteTermsCard
                assumptions={quote.assumptions}
                exclusions={quote.exclusions}
                inclusions={quote.inclusions}
                terms={quote.terms}
                notesToClient={quote.notes_to_client}
                assumptionText={assumptionText}
                exclusionText={exclusionText}
                termsText={termsText}
                notesText={notesText}
                onAssumptionTextChange={setAssumptionText}
                onExclusionTextChange={setExclusionText}
                onTermsTextChange={setTermsText}
                onNotesTextChange={setNotesText}
                onChange={handleQuoteChange}
                bare
              />
            </DialogContent>
          </Dialog>
        ) : (
          <Sheet open={termsOpen} onOpenChange={setTermsOpen}>
            <SheetContent side="bottom" className="max-h-[90dvh] overflow-y-auto">
              <SheetHeader>
                <SheetTitle>Terms, assumptions and exclusions</SheetTitle>
              </SheetHeader>
              {saveError ? (
                <p className="text-sm text-destructive" role="alert">
                  {saveError}
                </p>
              ) : null}
              <QuoteTermsCard
                assumptions={quote.assumptions}
                exclusions={quote.exclusions}
                inclusions={quote.inclusions}
                terms={quote.terms}
                notesToClient={quote.notes_to_client}
                assumptionText={assumptionText}
                exclusionText={exclusionText}
                termsText={termsText}
                notesText={notesText}
                onAssumptionTextChange={setAssumptionText}
                onExclusionTextChange={setExclusionText}
                onTermsTextChange={setTermsText}
                onNotesTextChange={setNotesText}
                onChange={handleQuoteChange}
                bare
              />
            </SheetContent>
          </Sheet>
        )
      ) : null}
      {canIssueQuoteDelivery(quote.status) ||
      canResendQuoteDelivery(quote.status) ? (
        <QuoteSendSheet
          key={`${quote.id}:${sendOpen ? "open" : "closed"}`}
          quote={quote}
          projectTitle={projectTitle}
          projectClientEmail={projectClientEmail}
          deliveries={deliveries}
          open={sendOpen}
          onOpenChange={setSendOpen}
          mode={canIssueQuoteDelivery(quote.status) ? "send" : "resend"}
        />
      ) : null}
    </div>
  );
}
