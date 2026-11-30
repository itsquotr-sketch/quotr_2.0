"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { BillingAccessDenied } from "@/components/billing/BillingAccessDenied";
import { QuotrProgress } from "@/components/brand/QuotrProgress";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { createQuoteFromPricing } from "@/lib/quotes/actions";
import type { QuoteSummary } from "@/lib/quotes/types";
import { cn } from "@/lib/utils";

type CreateQuoteButtonProps = {
  projectId: string;
  pricingDocumentId: string;
  isReviewed: boolean;
  quoteSummary: QuoteSummary | null;
  presentation?: "default" | "bar";
  quoteBlockedReason?: string | null;
  /**
   * UI v5 "Prepare quote" (G7): when pricing is not reviewed yet, run the existing
   * review step first (it saves pending edits), then create the quote. Returns
   * true when pricing is now reviewed.
   */
  onPrepare?: () => Promise<boolean>;
};

/** UI v5: the responsibility note, shown once in a confirm pop-up instead of under the button. */
export const PREPARE_QUOTE_DISCLAIMER =
  "Preparing the quote marks this pricing as checked. Quotr’s figures are a guide; you’re responsible for the final price, quantities and what’s included.";

export function CreateQuoteButton({
  projectId,
  pricingDocumentId,
  isReviewed,
  quoteSummary,
  presentation = "default",
  quoteBlockedReason = null,
  onPrepare,
}: CreateQuoteButtonProps) {
  const prepareMode = !isReviewed && Boolean(onPrepare);
  const [isPending, startTransition] = useTransition();
  const createLockRef = useRef(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [denial, setDenial] = useState<{
    reasonCode?: string;
    upgradeTarget?: "builder" | "business" | "builder_or_business" | null;
  } | null>(null);

  if (quoteSummary) {
    return (
      <Button
        type="button"
        size="touch"
        className="h-11 min-h-11 w-full"
        nativeButton={false}
        render={
          <Link href={`/app/projects/${projectId}/quotes/${quoteSummary.id}`} />
        }
      >
        Open quote
      </Button>
    );
  }

  const handleCreate = () => {
    if (isPending || createLockRef.current) return;
    createLockRef.current = true;
    setConfirmOpen(false);
    setError(null);
    setDenial(null);
    startTransition(async () => {
      if (prepareMode && onPrepare) {
        const reviewed = await onPrepare();
        if (!reviewed) {
          createLockRef.current = false;
          return;
        }
      }
      const result = await createQuoteFromPricing({ projectId, pricingDocumentId });
      if (result?.error) {
        createLockRef.current = false;
        setError(result.error);
        if (result.reasonCode) {
          setDenial({
            reasonCode: result.reasonCode,
            upgradeTarget: result.upgradeTarget,
          });
        }
      }
    });
  };

  return (
    <div className="space-y-2">
      <Button
        type="button"
        size="touch"
        variant={(isReviewed || prepareMode) && !quoteBlockedReason ? "default" : "outline"}
        className={cn(
          "h-11 min-h-11 w-full",
          isReviewed && presentation !== "bar" && "font-semibold"
        )}
        disabled={(!isReviewed && !prepareMode) || isPending || Boolean(quoteBlockedReason)}
        data-pricing-create-quote-ready={
          (isReviewed || prepareMode) && !quoteBlockedReason ? "true" : "false"
        }
        data-pricing-prepare-quote={prepareMode ? "true" : undefined}
        onClick={() => (prepareMode ? setConfirmOpen(true) : handleCreate())}
      >
        {isPending ? (prepareMode ? "Preparing quote…" : "Creating quote…") : prepareMode ? "Prepare quote" : "Create quote"}
      </Button>
      {quoteBlockedReason ? (
        <p
          className="text-xs leading-relaxed text-amber-800 dark:text-amber-200"
          data-quote-blocked-pricing-required
        >
          {quoteBlockedReason}
        </p>
      ) : null}
      {!isReviewed && !prepareMode ? (
        <p className="text-xs leading-relaxed text-muted-foreground">
          Mark pricing as reviewed before creating a quote.
        </p>
      ) : null}
      {error ? (
        denial ? (
          <BillingAccessDenied
            error={error}
            reasonCode={denial.reasonCode}
            upgradeTarget={denial.upgradeTarget}
          />
        ) : (
          <p className="text-xs text-destructive" role="alert">
            {error}
          </p>
        )
      ) : null}

      {prepareMode ? (
        <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
          <DialogContent className="sm:max-w-md" data-prepare-quote-confirm>
            <DialogHeader>
              <DialogTitle>Prepare the quote?</DialogTitle>
              <DialogDescription data-prepare-quote-disclaimer>{PREPARE_QUOTE_DISCLAIMER}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button type="button" variant="outline" className="h-11" onClick={() => setConfirmOpen(false)}>
                Not yet
              </Button>
              <Button type="button" className="h-11" onClick={handleCreate}>
                Prepare quote
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : null}

      {isPending ? (
        <QuotrProgress
          title={prepareMode ? "Preparing your quote" : "Creating your quote"}
          steps={[
            "Checking your pricing",
            "Building the client quote",
            "Opening it for you",
          ]}
        />
      ) : null}
    </div>
  );
}
