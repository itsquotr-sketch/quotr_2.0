"use client";

/**
 * UI v5 line panel editing (mock): quantity, cost rate, client price (target
 * margin or your own sell rate), client label, optional extra, leave out.
 * Saves to the pricing sheet through the existing actions. Totals shown here
 * are the same labelled preview the Price page uses; the server recalculates
 * authoritatively on save.
 */
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { itemToForm } from "@/components/pricing/PricingItemEditForm";
import {
  pricingItemToCalculationInput,
  type PricingItemCalculationInput,
} from "@/lib/pricing/pricing-item-calculation";
import { previewPricingItemEdit } from "@/lib/pricing/presentation-item-preview";
import type { PricingActionState, PricingItem, PricingItemInput } from "@/lib/pricing/types";
import { cn } from "@/lib/utils";
import { parseLineItemNotes } from "@/lib/estimate/line-item-metadata";
import { PILE_REPLACEMENT_ITEM_KEY } from "@/lib/estimate/deck-scope-2c";
import dynamic from "next/dynamic";

// Loaded only when deleting the pile allowance: it carries a server action.
const LeavePileReplacementOut = dynamic(() =>
  import("@/components/assistant/LeavePileReplacementOut").then((mod) => mod.LeavePileReplacementOut)
);
import { boardPricing, type BoardLine } from "@/lib/estimate/board-model";
import type { PricingSheet } from "@/components/assistant/mode/usePricingSheet";

function num(value: string): number | null {
  const trimmed = value.replace(/[$,\s]/g, "");
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

const money = (value: number) =>
  `$${value.toLocaleString("en-NZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function buildLineEdit(
  item: PricingItem,
  edit: {
    quantity: number | null;
    unitCost: number | null;
    unitSell: number | null;
    clientLabel: string;
    optional: boolean;
    excluded: boolean;
  }
): PricingItemInput {
  // Apply each change through the engine, in the order a person would type them.
  let calc: PricingItemCalculationInput = pricingItemToCalculationInput(item);
  const step = (changedField: PricingItemCalculationInput["changedField"], patch: Partial<PricingItemCalculationInput>) => {
    const out = previewPricingItemEdit({ ...calc, ...patch, changedField });
    calc = {
      ...calc,
      calculationMode: out.calculationMode,
      quantity: out.quantity,
      unit: out.unit,
      unitCost: out.unitCost,
      unitSell: out.unitSell,
      totalCost: out.totalCost,
      totalSell: out.totalSell,
      productivityRate: out.productivityRate,
      productivityUnit: out.productivityUnit,
      calculatedQuantity: out.calculatedQuantity,
    };
  };
  if (edit.quantity !== calc.quantity) step("quantity", { quantity: edit.quantity });
  if (edit.unitCost !== calc.unitCost) step("unitCost", { unitCost: edit.unitCost });
  if (edit.unitSell !== calc.unitSell) step("unitSell", { unitSell: edit.unitSell });
  const base = itemToForm(item);
  return {
    ...base,
    quantity: calc.quantity ?? null,
    unit: calc.unit ?? base.unit,
    unit_cost: calc.unitCost ?? null,
    unit_sell: calc.unitSell ?? null,
    total_cost: calc.totalCost ?? base.total_cost,
    total_sell: calc.totalSell ?? base.total_sell,
    productivity_rate: calc.productivityRate ?? base.productivity_rate,
    calculated_quantity: calc.calculatedQuantity ?? base.calculated_quantity,
    client_label: edit.clientLabel.trim() || item.internal_label,
    optional: edit.optional,
    visible_on_quote: !edit.excluded,
  };
}

export function LineEditForm({
  item,
  targetMarginPercent,
  onSave,
  onDuplicate,
  onDelete,
  onDone,
}: {
  item: PricingItem;
  targetMarginPercent: number | null;
  onSave: (input: PricingItemInput) => Promise<PricingActionState>;
  onDuplicate: () => Promise<PricingActionState>;
  onDelete: () => Promise<PricingActionState>;
  onDone: () => void;
}) {
  const labour = item.calculation_mode === "productivity_labour";
  const unitLabel = item.unit ?? "unit";
  const [quantity, setQuantity] = useState(item.quantity == null ? "" : String(item.quantity));
  const [unitCost, setUnitCost] = useState(item.unit_cost == null ? "" : String(item.unit_cost));
  const [sellMode, setSellMode] = useState<"target" | "own">("own");
  const [unitSell, setUnitSell] = useState(item.unit_sell == null ? "" : String(item.unit_sell));
  const [clientLabel, setClientLabel] = useState(item.client_label === item.internal_label ? "" : item.client_label);
  const [optional, setOptional] = useState(item.optional);
  const [excluded, setExcluded] = useState(!item.visible_on_quote);
  const [busy, setBusy] = useState<null | "save" | "duplicate" | "delete">(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const isPileAllowance =
    parseLineItemNotes(item.notes_internal).metadata.itemKey === PILE_REPLACEMENT_ITEM_KEY;

  const target = targetMarginPercent != null && targetMarginPercent > 0 && targetMarginPercent < 100 ? targetMarginPercent : null;
  const costNum = num(unitCost);
  const sellFromTarget = target != null && costNum != null ? Math.round((costNum / (1 - target / 100)) * 100) / 100 : null;
  const effectiveSell = sellMode === "target" ? sellFromTarget : num(unitSell);
  const preview = buildLineEdit(item, {
    quantity: num(quantity),
    unitCost: costNum,
    unitSell: effectiveSell,
    clientLabel,
    optional,
    excluded,
  });
  const previewMargin =
    preview.total_sell && preview.total_sell > 0 && preview.total_cost != null
      ? ((preview.total_sell - preview.total_cost) / preview.total_sell) * 100
      : null;

  const run = async (kind: "save" | "duplicate" | "delete", fn: () => Promise<PricingActionState>) => {
    setBusy(kind);
    setError(null);
    try {
      const result = await fn();
      if (result.error) {
        setError(result.error);
        return;
      }
      onDone();
    } finally {
      setBusy(null);
    }
  };

  return (
    <form
      className="space-y-5"
      data-line-edit-form
      onSubmit={(event) => {
        event.preventDefault();
        void run("save", () => onSave(preview));
      }}
    >
      <section className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-foreground/70">Cost</p>
        <div className="grid grid-cols-2 gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="line-qty">Quantity ({unitLabel})</Label>
            <Input id="line-qty" inputMode="decimal" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="line-cost">{labour ? "Hourly cost ($/h)" : `Cost rate ($ per ${unitLabel})`}</Label>
            <Input id="line-cost" inputMode="decimal" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} />
          </div>
        </div>
        {labour && item.productivity_rate != null ? (
          <p className="text-xs text-foreground/70">
            {item.productivity_rate} h per {item.productivity_unit ?? unitLabel} · change productivity on the Price page.
          </p>
        ) : null}
      </section>

      <fieldset className="space-y-2">
        <legend className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-foreground/70">Client price</legend>
        {target != null ? (
          <label
            className={cn(
              "flex cursor-pointer gap-3 rounded-xl border p-3",
              sellMode === "target" ? "border-[var(--brand-orange)] bg-accent" : "border-border"
            )}
          >
            <input type="radio" name="sell-mode" className="mt-1" checked={sellMode === "target"} onChange={() => setSellMode("target")} />
            <span>
              <span className="block text-sm font-semibold">Use your {target}% target margin</span>
              <span className="block text-xs text-foreground/70">
                {sellFromTarget != null ? `${money(sellFromTarget)} per ${unitLabel}. ` : ""}Sets this line&apos;s price now.
              </span>
            </span>
          </label>
        ) : null}
        <label
          className={cn(
            "flex cursor-pointer gap-3 rounded-xl border p-3",
            sellMode === "own" ? "border-[var(--brand-orange)] bg-accent" : "border-border"
          )}
        >
          <input type="radio" name="sell-mode" className="mt-1" checked={sellMode === "own"} onChange={() => setSellMode("own")} />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">Set my own sell rate</span>
            <span className="block text-xs text-foreground/70">A fixed client price per {unitLabel}, separate from your cost.</span>
            {sellMode === "own" ? (
              <Input
                aria-label={`Sell rate per ${unitLabel}`}
                inputMode="decimal"
                className="mt-2"
                value={unitSell}
                onChange={(e) => setUnitSell(e.target.value)}
              />
            ) : null}
          </span>
        </label>
        <p className="pt-1 text-sm tabular-nums" data-line-edit-preview>
          Client price ex GST <span className="font-semibold">{money(preview.total_sell ?? 0)}</span>
          {previewMargin != null ? <span className="text-foreground/70"> · {previewMargin.toFixed(1)}% margin</span> : null}
        </p>
      </fieldset>

      <section className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-foreground/70">On the quote</p>
        <div className="grid gap-1.5">
          <Label htmlFor="line-client-label">
            Client label <span className="font-normal text-foreground/60">optional</span>
          </Label>
          <Input
            id="line-client-label"
            value={clientLabel}
            placeholder={item.internal_label}
            onChange={(e) => setClientLabel(e.target.value)}
          />
          <p className="text-xs text-foreground/70">What the client reads instead of your internal name.</p>
        </div>
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <Checkbox checked={optional} onCheckedChange={(value) => setOptional(value === true)} />
          Optional extra — priced on the quote, not in the total
        </label>
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <Checkbox checked={excluded} onCheckedChange={(value) => setExcluded(value === true)} />
          Leave out of this quote (listed as &ldquo;Not included&rdquo;)
        </label>
      </section>

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      {confirmDelete && isPileAllowance && item.work_area_id ? (
        // Owner decision 2026-12-02: deleting the only price for requested
        // pile replacement does not leave that work out of the job.
        <section className="space-y-2 rounded-xl border border-warning/40 bg-warning-soft/40 p-3" data-pile-allowance-delete-note>
          <p className="text-sm leading-6 text-foreground">
            This line prices the pile replacement that was asked for. Deleting it keeps the job incomplete. To drop
            that work from the job, leave it out instead.
          </p>
          <LeavePileReplacementOut projectId={item.project_id} workAreaId={item.work_area_id} />
        </section>
      ) : null}

      <div className="sticky bottom-0 -mx-6 flex items-center gap-2 border-t border-border bg-popover px-6 py-3">
        {confirmDelete ? (
          <>
            <span className="mr-auto text-sm">Delete this line?</span>
            <Button type="button" variant="ghost" className="h-11" onClick={() => setConfirmDelete(false)}>
              Keep
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="h-11"
              disabled={busy != null}
              onClick={() => void run("delete", onDelete)}
            >
              {busy === "delete" ? "Deleting…" : "Delete"}
            </Button>
          </>
        ) : (
          <>
            <Button type="button" variant="ghost" className="h-11 text-destructive" disabled={busy != null} onClick={() => setConfirmDelete(true)}>
              Delete
            </Button>
            <Button type="button" variant="outline" className="h-11" disabled={busy != null} onClick={() => void run("duplicate", onDuplicate)}>
              {busy === "duplicate" ? "Duplicating…" : "Duplicate"}
            </Button>
            <Button type="submit" className="ml-auto h-11 bg-[var(--brand-orange)] text-white hover:bg-[var(--brand-orange-hover)]" disabled={busy != null}>
              {busy === "save" ? "Saving…" : "Save line"}
            </Button>
          </>
        )}
      </div>
    </form>
  );
}

/** The editing half of the line panel, for every sheet state. */
export function LinePanelEditor({
  line,
  sheet,
  targetMarginPercent,
  onClose,
}: {
  line: BoardLine;
  sheet: PricingSheet;
  targetMarginPercent: number | null;
  onClose: () => void;
}) {
  const [starting, setStarting] = useState(false);
  const pricingItemId = boardPricing(line).pricingItemId;
  const item = sheet.data?.items.find((row) => row.id === pricingItemId) ?? null;
  // UI v5: line edits live on the job's pricing sheet (the estimate stays
  // Quotr's recommendation). Opening a line starts that sheet in the
  // background, so a line can be edited straight from Estimate with no extra
  // step. Nothing is sent to the client and the page does not change.
  const autoStarted = useRef(false);
  const needsSheet = !sheet.pricingId;
  const { create } = sheet;
  useEffect(() => {
    if (!needsSheet || autoStarted.current) return;
    autoStarted.current = true;
    setStarting(true);
    void create().finally(() => setStarting(false));
  }, [needsSheet, create]);
  if (!sheet.pricingId) {
    return (
      <section className="space-y-2 rounded-xl border border-border p-4" data-line-edit-start>
        {sheet.error && !starting ? (
          <>
            <p className="text-sm text-destructive" role="alert">{sheet.error}</p>
            <Button
              type="button"
              variant="outline"
              className="h-11"
              onClick={() => {
                setStarting(true);
                void create().finally(() => setStarting(false));
              }}
            >
              Try again
            </Button>
          </>
        ) : (
          <p className="text-sm text-foreground/70" role="status">Opening this line…</p>
        )}
      </section>
    );
  }
  if (!sheet.data) {
    return <p className="text-sm text-foreground/70" role="status">{sheet.error ?? "Loading the pricing line…"}</p>;
  }
  if (!item && line.removed) {
    // Deleted on the pricing sheet. It stays visible on the estimate (struck
    // through) so the generated estimate is never rewritten, and it stays
    // deleted when the estimate or pricing is updated.
    return <DeletedLinePanel line={line} sheet={sheet} onClose={onClose} />;
  }
  if (!item) {
    return (
      <p className="rounded-xl border border-border p-4 text-sm text-foreground/75" data-line-edit-missing>
        This line is not on the pricing sheet. Update the estimate, then it can be edited here.
      </p>
    );
  }
  return (
    <LineEditForm
      key={item.id + item.updated_at}
      item={item}
      targetMarginPercent={targetMarginPercent}
      onSave={(input) => sheet.save(item.id, input)}
      onDuplicate={() => sheet.duplicate(item.id)}
      onDelete={() => sheet.remove(item.id)}
      onDone={onClose}
    />
  );
}

/** Deleted line: what it means, and one tap to put it back. */
function DeletedLinePanel({
  line,
  sheet,
  onClose,
}: {
  line: BoardLine;
  sheet: PricingSheet;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <section className="space-y-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4" data-line-edit-deleted>
      <div className="space-y-1.5">
        <p className="text-sm font-semibold text-destructive">Deleted from pricing</p>
        <p className="text-sm leading-6 text-foreground/80">
          This line is not in your price or the quote, and it stays deleted when the estimate is updated.
        </p>
      </div>
      <Button
        type="button"
        variant="outline"
        className="min-h-11"
        disabled={busy}
        data-line-restore
        onClick={async () => {
          setBusy(true);
          setError(null);
          const result = await sheet.restore(line.id);
          setBusy(false);
          if (result.error) {
            setError(result.error);
            return;
          }
          onClose();
        }}
      >
        {busy ? "Adding it back…" : "Add it back"}
      </Button>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}
