"use client";

import { CheckCircle2, Clock, Info, Printer, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  formatQuoteDateTime,
  formatQuoteNumberRevision,
  getCompanyDisplayName,
} from "@/lib/quotes/display";
import { formatPricingDate } from "@/lib/pricing/format";
import { resolveQuoteIssuerSettings } from "@/lib/quotes/issuer-snapshot";
import { resolveDisplayTimezone } from "@/lib/org/timezone";
import { formatClientQuoteStatusLabel } from "@/lib/quotes/status";
import { isQuoteExpired } from "@/lib/quotes/transaction";
import type { Quote } from "@/lib/quotes/types";
import type { PublicQuoteAcceptanceSummary } from "@/lib/quotes/acceptance-types";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * UI v5 (mock): the client's quote page. One header card — who it is from,
 * which quote, where it stands, Print — then one clear status message, then
 * the decision card (total and Accept / Decline) above the document.
 */
export function QuotePublicShell({
  quote,
  superseded,
  acceptance,
  actions,
}: {
  quote: Quote;
  superseded: boolean;
  acceptance?: PublicQuoteAcceptanceSummary | null;
  actions?: ReactNode;
}) {
  const expired = isQuoteExpired(quote);
  const issuer = resolveQuoteIssuerSettings(quote, null);
  const companyName = getCompanyDisplayName(issuer);
  const displayTimeZone = resolveDisplayTimezone(issuer?.timezone);
  const statusLabel = formatClientQuoteStatusLabel(quote.status, {
    superseded,
    expired,
  });
  const acceptedAt = formatQuoteDateTime(
    acceptance?.accepted_at ?? quote.accepted_at,
    displayTimeZone
  );
  const tone: PillTone = superseded || expired
    ? "muted"
    : quote.status === "accepted"
      ? "ok"
      : quote.status === "declined"
        ? "muted"
        : "open";

  return (
    <div className="space-y-3 print:hidden" data-quote-public-shell>
      <header className="flex items-center justify-between gap-3 rounded-2xl bg-card px-4 py-3 shadow-(--shadow-lift) sm:px-5">
        <div className="min-w-0 space-y-0.5">
          {companyName ? (
            <p className="truncate text-base font-semibold text-foreground">
              {companyName}
            </p>
          ) : null}
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
            <span>{formatQuoteNumberRevision(quote)}</span>
            <StatusPill tone={tone}>{statusLabel}</StatusPill>
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          className="h-11 shrink-0"
          aria-label="Print / Save PDF"
          onClick={() => window.print()}
        >
          <Printer className="size-4 sm:mr-2" aria-hidden />
          <span className="sm:hidden">PDF</span>
          <span className="hidden sm:inline">Print / Save PDF</span>
        </Button>
      </header>

      <div data-quote-acceptance-seam="true" />

      {superseded ? (
        <Banner tone="warn" icon={<Info className="size-5" aria-hidden />}>
          <p className="font-medium">This quote has been superseded by a newer revision.</p>
          <p className="mt-0.5">Ask the builder for the latest link before you go ahead.</p>
        </Banner>
      ) : null}
      {expired && quote.status !== "superseded" && !superseded ? (
        <Banner tone="muted" icon={<Clock className="size-5" aria-hidden />}>
          <p className="font-medium">
            {quote.valid_until
              ? `This quote expired on ${formatPricingDate(quote.valid_until)}.`
              : "This quote has expired and is shown as a record only."}
          </p>
          <p className="mt-0.5">Contact the builder if you would still like to go ahead.</p>
        </Banner>
      ) : null}
      {quote.status === "accepted" && !superseded ? (
        <Banner tone="ok" icon={<CheckCircle2 className="size-5" aria-hidden />}>
          <p className="font-medium">Quote accepted</p>
          {acceptance?.source === "client" && acceptance.signer_name ? (
            <p className="mt-0.5">
              Accepted by {acceptance.signer_name}
              {acceptedAt ? ` · ${acceptedAt}` : ""}
            </p>
          ) : acceptedAt ? (
            <p className="mt-0.5">Accepted {acceptedAt}</p>
          ) : null}
          <p className="mt-0.5">Your acceptance has been recorded.</p>
        </Banner>
      ) : null}
      {quote.status === "declined" && !superseded ? (
        <Banner tone="muted" icon={<XCircle className="size-5" aria-hidden />}>
          <p className="font-medium">Quote declined</p>
          {quote.declined_at && formatQuoteDateTime(quote.declined_at, displayTimeZone) ? (
            <p className="mt-0.5">
              {formatQuoteDateTime(quote.declined_at, displayTimeZone)}
            </p>
          ) : null}
          <p className="mt-0.5">Your response has been recorded.</p>
        </Banner>
      ) : null}

      {actions}
    </div>
  );
}

type PillTone = "open" | "ok" | "muted";

function StatusPill({ tone, children }: { tone: PillTone; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex min-h-6 items-center rounded-full px-2.5 text-xs font-semibold",
        tone === "ok" && "bg-emerald-100 text-emerald-900",
        tone === "open" && "bg-brand-orange-muted text-brand-ink",
        tone === "muted" && "bg-muted text-foreground/75"
      )}
      data-quote-public-status
    >
      {children}
    </span>
  );
}

export function Banner({
  tone,
  icon,
  children,
}: {
  tone: "ok" | "warn" | "muted";
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <div
      role="status"
      className={cn(
        "flex gap-3 rounded-2xl px-4 py-3 text-sm",
        tone === "ok" && "bg-emerald-50 text-emerald-950 ring-1 ring-emerald-200",
        tone === "warn" && "bg-amber-50 text-amber-950 ring-1 ring-amber-200",
        tone === "muted" && "bg-card text-foreground ring-1 ring-border"
      )}
    >
      <span className="mt-0.5 shrink-0">{icon}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
