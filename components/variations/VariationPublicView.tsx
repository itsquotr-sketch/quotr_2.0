import Link from "next/link";
import { CheckCircle2, XCircle } from "lucide-react";
import { VariationDocument } from "@/components/variations/VariationDocument";
import { VariationClientResponse } from "@/components/variations/VariationClientResponse";
import { VariationPublicPrint } from "@/components/variations/VariationPublicPrint";
import { Button } from "@/components/ui/button";
import type { VariationResponseDeliveryState } from "@/lib/variations/response-actions";
import type { VariationPublicView as PublicView } from "@/lib/variations/public-lookup";

function formatWhen(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-NZ", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

/**
 * UI v5 (mock): the client's variation page, the same shape as the quote page —
 * a header card, one status message or the decision card, then the document.
 */
export function VariationPublicView({
  view,
  clientEmail,
  onClientEmail,
}: {
  view: PublicView;
  clientEmail?: VariationResponseDeliveryState | null;
  onClientEmail?: (state: VariationResponseDeliveryState) => void;
}) {
  if (view.state === "withdrawn") {
    return (
      <main className="mx-auto w-full max-w-xl px-4 py-16 print:bg-white">
        <section className="rounded-2xl bg-card p-5 text-sm shadow-(--shadow-lift)" role="status">
          <p>This Variation has been withdrawn. Contact the builder if you received this link in error.</p>
        </section>
      </main>
    );
  }
  if (view.state === "unavailable") {
    return (
      <main className="mx-auto w-full max-w-xl px-4 py-16 print:bg-white">
        <section className="rounded-2xl bg-card p-5 text-sm shadow-(--shadow-lift)" role="status">
          <p>This Variation is unavailable.</p>
        </section>
      </main>
    );
  }

  const doc = view.document;
  const quote =
    doc.quoteNumber && doc.quoteRevision != null
      ? `This relates to accepted Quote ${doc.quoteNumber}, Revision ${doc.quoteRevision}.`
      : null;
  const pill =
    view.state === "accepted"
      ? { label: "Accepted", className: "bg-emerald-100 text-emerald-900" }
      : view.state === "declined"
        ? { label: "Declined", className: "bg-muted text-foreground/75" }
        : { label: "Awaiting your response", className: "bg-brand-orange-muted text-brand-ink" };

  return (
    <main className="mx-auto w-full min-w-0 max-w-[880px] overflow-x-hidden px-3 py-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-4 sm:py-8 print:bg-white print:p-0" data-variation-public-page>
      <div className="mb-4 space-y-3 print:hidden">
        <header className="flex items-center justify-between gap-3 rounded-2xl bg-card px-4 py-3 shadow-(--shadow-lift) sm:px-5">
          <div className="min-w-0 space-y-0.5">
            {doc.companyName ? <p className="truncate text-base font-semibold">{doc.companyName}</p> : null}
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
              <span className="break-words">Variation {doc.variationNumber} · Revision {doc.revisionNumber}</span>
              <span className={`inline-flex min-h-6 items-center rounded-full px-2.5 text-xs font-semibold ${pill.className}`}>{pill.label}</span>
            </p>
          </div>
          <VariationPublicPrint />
        </header>

        {clientEmail === "failed" ? (
          <p role="alert" className="rounded-2xl border border-red-200 bg-white px-4 py-3 text-sm text-red-700" data-variation-client-email="failed">
            Your response is recorded. The confirmation email could not be sent.
          </p>
        ) : null}
        {clientEmail === "sent" ? (
          <p role="status" className="rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-950" data-variation-client-email="sent">
            A confirmation email has been sent.
          </p>
        ) : null}
        {view.state === "accepted" ? (
          <section className="flex min-w-0 gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-950" data-variation-public-accepted="true" role="status">
            <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden />
            <div className="min-w-0">
              <h1 className="text-base font-semibold">Variation accepted</h1>
              {formatWhen(view.outcome.respondedAt) ? <p className="mt-1 break-words">Accepted {formatWhen(view.outcome.respondedAt)}</p> : null}
              {view.outcome.responderName ? <p className="break-words">Accepted by {view.outcome.responderName}</p> : null}
              <p className="break-words">Accepted adjustment: {view.outcome.adjustmentInclLabel} incl GST</p>
              <p className="break-words">Revised accepted contract: {view.outcome.revisedContractInclLabel} incl GST</p>
              {quote ? <p className="break-words">{quote}</p> : null}
              <Button className="mt-3" size="touch" variant="outline" render={<Link href={view.recordPath} />}>View response record</Button>
            </div>
          </section>
        ) : null}
        {view.state === "declined" ? (
          <section className="flex min-w-0 gap-3 rounded-2xl border border-neutral-300 bg-neutral-50 px-4 py-3 text-sm text-neutral-800" data-variation-public-declined="true" role="status">
            <XCircle className="mt-0.5 size-5 shrink-0" aria-hidden />
            <div className="min-w-0">
              <h1 className="text-base font-semibold">Variation declined</h1>
              {formatWhen(view.outcome.respondedAt) ? <p className="mt-1 break-words">Declined {formatWhen(view.outcome.respondedAt)}</p> : null}
              {view.outcome.responderName ? <p className="break-words">Declined by {view.outcome.responderName}</p> : null}
              {view.outcome.declineReason ? <p className="break-words">Reason: {view.outcome.declineReason}</p> : null}
              <p className="break-words">Contract value unchanged. This decline did not change the accepted contract value.</p>
              {view.outcome.revisedContractInclLabel ? <p>Accepted contract: {view.outcome.revisedContractInclLabel} incl GST</p> : null}
              <Button className="mt-3" size="touch" variant="outline" render={<Link href={view.recordPath} />}>View response record</Button>
            </div>
          </section>
        ) : null}
        {view.state === "proposed" ? (
          <VariationClientResponse token={view.token} document={view.document} attachmentCount={view.attachmentCount} onClientEmail={onClientEmail} />
        ) : null}
      </div>
      <VariationDocument model={view.document} />
    </main>
  );
}
