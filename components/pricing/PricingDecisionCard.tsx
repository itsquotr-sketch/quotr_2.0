"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatPricingMoney, formatPricingPercent } from "@/lib/pricing/format";
import { pricingDocumentViewModel } from "@/lib/pricing/financial-view-model";
import { finalSellProtection } from "@/lib/pricing/final-sell-protection";
import {
  presentExpectedGrossMarginPercent,
  pricingDecisionSelection,
  sellsMatchRecommended,
} from "@/lib/pricing/final-sell";
import {
  clientPriceBasis,
  clientPriceCopy,
} from "@/lib/pricing/incomplete-price-label";
import { formatProfitabilityDisplay } from "@/lib/financial-presentation/format";
import type { PricingDocument, PricingItem, PricingWorkArea } from "@/lib/pricing/types";

type PricingDecisionCardProps = {
  document: PricingDocument;
  items: PricingItem[];
  workAreas: PricingWorkArea[];
  recommendedSell: number | null;
  disabled?: boolean;
  readOnly?: boolean;
  scopeUnresolved?: boolean;
  pricesUnresolved?: boolean;
  onApplyFinalSell: (finalSellExGst: number) => Promise<{ error?: string }>;
  /** Job target margin % (job target, else company default) for margin protection. */
  targetMarginPercent?: number | null;
};

export function PricingDecisionCard({
  document,
  items,
  recommendedSell,
  disabled = false,
  readOnly = false,
  scopeUnresolved = false,
  pricesUnresolved = false,
  onApplyFinalSell,
  targetMarginPercent = null,
}: PricingDecisionCardProps) {
  const view = pricingDocumentViewModel(document, items);
  const usingRecommended = sellsMatchRecommended(
    document.subtotal_sell,
    recommendedSell
  );
  const selection = pricingDecisionSelection({
    storedSell: document.subtotal_sell,
    recommendedSell,
  });
  const [mode, setMode] = useState<"recommended" | "own">(selection.mode);
  const [ownPrice, setOwnPrice] = useState(selection.field);
  const [trackedStoredSell, setTrackedStoredSell] = useState(selection.field);
  if (trackedStoredSell !== selection.field) {
    setTrackedStoredSell(selection.field);
    setOwnPrice(selection.field);
    setMode(selection.mode);
  }
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const typedSell = Number(ownPrice);
  const previewMargin = !view.costKnown
    ? ({ ok: false, error: "Margin unavailable until every cost is known." } as const)
    : mode === "own" && Number.isFinite(typedSell)
      ? presentExpectedGrossMarginPercent(document.subtotal_cost, typedSell)
      : presentExpectedGrossMarginPercent(
          document.subtotal_cost,
          document.subtotal_sell
        );
  // UI v5 margin protection (G3). Uses the server's own allocation rule to preview each line.
  const ownMode = mode === "own" && Number.isFinite(typedSell) && typedSell > 0;
  const { linesBelowCost, belowTarget: belowTargetRaw } = finalSellProtection({
    items,
    currentSell: document.subtotal_sell,
    targetSell: ownMode ? typedSell : Number.NaN,
    marginPercent: previewMargin.ok ? previewMargin.marginPercent : null,
    targetMarginPercent,
  });
  const belowTarget = ownMode && belowTargetRaw;
  const [belowCostConfirmed, setBelowCostConfirmed] = useState(false);
  const [confirmedFor, setConfirmedFor] = useState(ownPrice);
  if (confirmedFor !== ownPrice) {
    setConfirmedFor(ownPrice);
    setBelowCostConfirmed(false);
  }
  const youMake =
    ownMode && previewMargin.ok && view.costKnown ? formatPricingMoney(typedSell - document.subtotal_cost) : null;
  const storedMargin = formatProfitabilityDisplay({
    costKnown: view.costKnown,
    grossProfit: document.gross_profit,
    marginPercent: document.margin_percent,
  });
  const priceDifference =
    recommendedSell != null && !usingRecommended
      ? document.subtotal_sell - recommendedSell
      : null;
  const priceCopy = clientPriceCopy(
    clientPriceBasis({
      scopeUnresolved,
      pricesUnresolved,
      enteredOverride: recommendedSell != null && !usingRecommended,
    })
  );

  const apply = (target: number) => {
    setError(null);
    startTransition(async () => {
      const result = await onApplyFinalSell(target);
      if (result.error) {
        setError(result.error);
        return;
      }
      setOwnPrice(target.toFixed(2));
    });
  };

  return (
    <section
      id="pricing-final-sell-card"
      className="space-y-4 rounded-2xl bg-card px-5 py-4 shadow-(--shadow-lift)"
      data-pricing-decision-card="true"
      data-pricing-using-recommended={usingRecommended ? "true" : "false"}
    >
      <div>
        <h2 className="text-base font-semibold">{priceCopy.heading}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{priceCopy.detail}</p>
      </div>

      {priceDifference != null && recommendedSell != null ? (
        <p className="text-sm text-muted-foreground" data-pricing-final-price-difference>
          {formatPricingMoney(Math.abs(priceDifference))}{" "}
          {priceDifference > 0 ? "above" : "below"} the{" "}
          {formatPricingMoney(recommendedSell)} recommendation.
          {view.costKnown ? ` Expected gross margin ${storedMargin.marginLabel}.` : ""}
        </p>
      ) : null}

      {readOnly ? (
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">
            {priceCopy.fieldLabel}{view.showGst ? " (ex GST)" : ""}
          </p>
          <p className="text-sm font-medium tabular-nums">{view.subtotalSellFormatted}</p>
          {view.costKnown ? (
            <p className="text-sm text-muted-foreground">
              Expected gross margin {storedMargin.marginLabel}
            </p>
          ) : null}
        </div>
      ) : (
      <div className="space-y-3" data-pricing-final-price-control>
        <div className="flex flex-col gap-2">
          <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-border bg-background px-3 text-sm font-medium outline-none has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2 has-[:checked]:border-foreground/70 has-[:checked]:bg-accent">
            <input
              type="radio"
              name="pricing-final-mode"
              checked={mode === "recommended"}
              disabled={disabled || recommendedSell == null}
              onChange={() => setMode("recommended")}
            />
            Use Quotr recommendation
          </label>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-border bg-background px-3 text-sm font-medium outline-none has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2 has-[:checked]:border-foreground/70 has-[:checked]:bg-accent">
            <input
              type="radio"
              name="pricing-final-mode"
              checked={mode === "own"}
              disabled={disabled}
              onChange={() => setMode("own")}
            />
            Set my own price
          </label>
        </div>

        {mode === "own" ? (
          <div className="space-y-2">
            <Label htmlFor="pricing-final-sell">
              {priceCopy.fieldLabel}{view.showGst ? " (ex GST)" : ""}
            </Label>
            <Input
              id="pricing-final-sell"
              inputMode="decimal"
              value={ownPrice}
              disabled={disabled || isPending}
              onChange={(event) => setOwnPrice(event.target.value)}
            />
            {!view.costKnown ? (
              <p className="text-xs text-muted-foreground" data-pricing-own-margin-preview>
                Margin unavailable until every cost is known.
              </p>
            ) : previewMargin.ok ? (
              <div className="space-y-2" data-pricing-own-margin-preview>
                <dl className="grid grid-cols-2 gap-2 rounded-lg bg-muted px-3 py-2.5">
                  <div>
                    <dt className="text-xs text-muted-foreground">Client pays{view.showGst ? " (ex GST)" : ""}</dt>
                    <dd className="text-base font-semibold tabular-nums">{formatPricingMoney(typedSell)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">You make</dt>
                    <dd className="text-base font-semibold tabular-nums">
                      {youMake ?? "—"}{" "}
                      <span className="text-sm font-medium text-muted-foreground">
                        · {formatPricingPercent(previewMargin.marginPercent)}
                      </span>
                    </dd>
                  </div>
                </dl>
                <p className="sr-only">Expected gross margin {formatPricingPercent(previewMargin.marginPercent)}</p>
                {belowTarget ? (
                  <p className="rounded-lg bg-warning-soft px-3 py-2 text-xs font-medium text-warning" data-pricing-below-target>
                    Below your {formatPricingPercent(targetMarginPercent ?? 0)} target margin. You can still use this price.
                  </p>
                ) : null}
                {linesBelowCost > 0 ? (
                  <label
                    className="flex min-h-11 cursor-pointer items-start gap-2 rounded-lg bg-[#fbe9e7] px-3 py-2 text-xs font-medium text-destructive"
                    data-pricing-lines-below-cost={linesBelowCost}
                  >
                    <input
                      type="checkbox"
                      className="mt-0.5 size-4"
                      checked={belowCostConfirmed}
                      onChange={(event) => setBelowCostConfirmed(event.target.checked)}
                    />
                    <span>
                      {linesBelowCost === 1 ? "1 line" : `${linesBelowCost} lines`} would be priced below
                      {linesBelowCost === 1 ? " its" : " their"} own cost at this total. Tick to confirm you want this.
                    </span>
                  </label>
                ) : null}
              </div>
            ) : (
              <p className="text-xs text-destructive" role="alert">
                {previewMargin.error}
              </p>
            )}
          </div>
        ) : null}

        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}

        {mode === "recommended" && recommendedSell != null && !usingRecommended ? (
          <Button
            type="button"
            className="h-11 w-full sm:w-auto"
            disabled={disabled || isPending}
            onClick={() => apply(recommendedSell)}
          >
            {isPending ? "Updating…" : "Use recommended price"}
          </Button>
        ) : null}
        {mode === "own" ? (
          <Button
            type="button"
            className="h-11 w-full sm:w-auto"
            disabled={
              disabled ||
              isPending ||
              !previewMargin.ok ||
              !Number.isFinite(typedSell) ||
              (linesBelowCost > 0 && !belowCostConfirmed)
            }
            onClick={() => apply(typedSell)}
          >
            {isPending ? "Updating…" : belowTarget || linesBelowCost > 0 ? "Apply anyway" : "Apply this price"}
          </Button>
        ) : null}
      </div>
      )}
    </section>
  );
}
