"use client";

import { useState, useTransition } from "react";
import { cn } from "@/lib/utils";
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
  // UI v5 (mock): "By margin" or "By total price". Both save a total through the
  // same action; a margin is just a way of typing the total (cost ÷ (1 − margin)).
  const storedMarginText = Number.isFinite(document.margin_percent) ? document.margin_percent.toFixed(1) : "";
  const [mode, setMode] = useState<"recommended" | "own" | "margin">(selection.mode === "own" ? "own" : "margin");
  const [ownPrice, setOwnPrice] = useState(selection.field);
  const [marginInput, setMarginInput] = useState(storedMarginText);
  const [trackedStoredSell, setTrackedStoredSell] = useState(selection.field);
  if (trackedStoredSell !== selection.field) {
    setTrackedStoredSell(selection.field);
    setOwnPrice(selection.field);
    setMarginInput(storedMarginText);
    // Keep the method the person was using; otherwise follow what is stored.
    setMode((current) => (current === "margin" || current === "own" ? current : selection.mode === "own" ? "own" : "margin"));
  }
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const marginNumber = Number(marginInput);
  const marginSell =
    view.costKnown && marginInput.trim() !== "" && Number.isFinite(marginNumber) && marginNumber < 100
      ? Math.round((document.subtotal_cost / (1 - marginNumber / 100)) * 100) / 100
      : Number.NaN;
  const typedSell = mode === "margin" ? marginSell : Number(ownPrice);
  const choosing = mode === "own" || mode === "margin";
  const previewMargin = !view.costKnown
    ? ({ ok: false, error: "Margin unavailable until every cost is known." } as const)
    : choosing && Number.isFinite(typedSell)
      ? presentExpectedGrossMarginPercent(document.subtotal_cost, typedSell)
      : presentExpectedGrossMarginPercent(
          document.subtotal_cost,
          document.subtotal_sell
        );
  // UI v5 margin protection (G3). Uses the server's own allocation rule to preview each line.
  const ownMode = choosing && Number.isFinite(typedSell) && typedSell > 0;
  const { linesBelowCost, belowTarget: belowTargetRaw } = finalSellProtection({
    items,
    currentSell: document.subtotal_sell,
    targetSell: ownMode ? typedSell : Number.NaN,
    marginPercent: previewMargin.ok ? previewMargin.marginPercent : null,
    targetMarginPercent,
  });
  const belowTarget = ownMode && belowTargetRaw;
  const [belowCostConfirmed, setBelowCostConfirmed] = useState(false);
  const confirmKey = `${mode}:${mode === "margin" ? marginInput : ownPrice}`;
  const [confirmedFor, setConfirmedFor] = useState(confirmKey);
  if (confirmedFor !== confirmKey) {
    setConfirmedFor(confirmKey);
    setBelowCostConfirmed(false);
  }
  const markup =
    mode === "margin" && Number.isFinite(marginNumber) && marginNumber < 100
      ? (1 / (1 - marginNumber / 100) - 1) * 100
      : null;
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
      {/* UI v5: one short status line instead of a paragraph; the full
          explanation is one tap away. */}
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-lg font-semibold tracking-tight">Set your price</h2>
        <span className="shrink-0 rounded-full bg-foreground px-2.5 py-0.5 text-xs font-semibold text-background" title="Never shown on the quote">
          Internal
        </span>
      </div>
      <div className="space-y-1">
        <p className="text-sm">
          <span className="font-semibold">{priceCopy.heading}</span>
          {priceDifference != null && recommendedSell != null ? (
            <span className="text-muted-foreground" data-pricing-final-price-difference>
              {" · "}
              {Math.abs(priceDifference) < 0.005
                ? "Same as Quotr’s recommendation"
                : `${formatPricingMoney(Math.abs(priceDifference))} ${priceDifference > 0 ? "above" : "below"} the ${formatPricingMoney(recommendedSell)} recommendation`}
              {view.costKnown ? ` · ${storedMargin.marginLabel} margin` : ""}
            </span>
          ) : null}
        </p>
        <details className="text-xs text-muted-foreground">
          <summary className="min-h-8 cursor-pointer leading-8">What this means</summary>
          <p className="pb-1">{priceCopy.detail} This price is internal and never shown on the quote.</p>
        </details>
      </div>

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
        <div role="radiogroup" aria-label="Pricing method" className="grid w-full grid-cols-2 gap-1 rounded-xl bg-muted p-1 sm:w-fit" data-pricing-method>
          {(
            [
              ["margin", "By margin"],
              ["own", "By total price"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={mode === key}
              disabled={disabled}
              className={cn(
                "min-h-10 rounded-lg px-4 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                mode === key ? "bg-card text-foreground shadow-sm" : "text-foreground/70 hover:text-foreground"
              )}
              onClick={() => setMode(key)}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="sr-only">Set my own price</span>

        {mode === "margin" ? (
          <div className="space-y-2" data-pricing-margin-control>
            <div className="flex items-center gap-4">
              <div className="grid w-32 shrink-0 gap-1">
                <Label htmlFor="pricing-margin">Margin</Label>
                <div className="relative">
                  <Input
                    id="pricing-margin"
                    inputMode="decimal"
                    className="pr-8 tabular-nums"
                    value={marginInput}
                    disabled={disabled || isPending || !view.costKnown}
                    onChange={(event) => setMarginInput(event.target.value)}
                  />
                  <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">%</span>
                </div>
              </div>
              <input
                type="range"
                min={0}
                max={60}
                step={0.5}
                aria-label="Margin percentage"
                className="min-w-0 flex-1 accent-[var(--brand-orange)]"
                value={Number.isFinite(marginNumber) ? Math.min(Math.max(marginNumber, 0), 60) : 0}
                disabled={disabled || isPending || !view.costKnown}
                onChange={(event) => setMarginInput(event.target.value)}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              {markup != null ? `= ${markup.toFixed(1)}% markup on cost` : "Enter a margin below 100%."}
              {targetMarginPercent != null && Math.abs(marginNumber - targetMarginPercent) > 0.05 ? (
                <>
                  {" · "}
                  <button
                    type="button"
                    className="font-semibold text-foreground underline-offset-4 hover:underline"
                    onClick={() => setMarginInput(targetMarginPercent.toFixed(1))}
                  >
                    Reset to your {formatPricingPercent(targetMarginPercent)} target
                  </button>
                </>
              ) : targetMarginPercent != null ? (
                " · your target margin"
              ) : null}
            </p>
          </div>
        ) : null}

        {mode === "own" || mode === "margin" ? (
          <div className="space-y-2">
            {mode === "own" ? (
            <>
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
            </>
            ) : null}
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

        {mode === "own" || mode === "margin" ? (
          <Button
            type="button"
            className="h-11 w-full sm:w-auto"
            disabled={
              disabled ||
              isPending ||
              !previewMargin.ok ||
              !Number.isFinite(typedSell) ||
              // UI v5: nothing to apply until the price would change.
              Math.abs(typedSell - document.subtotal_sell) < 0.005 ||
              (linesBelowCost > 0 && !belowCostConfirmed)
            }
            onClick={() => apply(typedSell)}
          >
            {isPending ? "Updating…" : belowTarget || linesBelowCost > 0 ? "Apply anyway" : "Apply this price"}
          </Button>
        ) : null}
        {recommendedSell != null && !usingRecommended ? (
          <p className="text-sm text-muted-foreground" data-pricing-use-recommended>
            <button
              type="button"
              className="min-h-9 font-semibold text-foreground underline-offset-4 hover:underline disabled:opacity-60"
              disabled={disabled || isPending}
              onClick={() => apply(recommendedSell)}
            >
              Use Quotr recommendation
            </button>{" "}
            ({formatPricingMoney(recommendedSell)} ex GST)
          </p>
        ) : null}
      </div>
      )}
    </section>
  );
}
