import { allocateFinalSell } from "@/lib/pricing/final-sell";
import type { PricingItem } from "@/lib/pricing/types";

/**
 * UI v5 margin protection for "Set my own price" (G3). Display only: it previews
 * the server's own allocation (allocateFinalSell) and never writes.
 *
 * - belowTarget: the new margin is under the job target → amber warning, still allowed.
 * - linesBelowCost: lines that the proportional spread would price under their own
 *   cost while the total is still above cost → the builder must confirm.
 * - Below total cost is refused by presentExpectedGrossMarginPercent / the server.
 */
export function finalSellProtection(input: {
  items: readonly Pick<PricingItem, "id" | "total_sell" | "total_cost" | "cost_known" | "notes_internal">[];
  currentSell: number;
  targetSell: number;
  marginPercent: number | null;
  targetMarginPercent: number | null;
}): { linesBelowCost: number; belowTarget: boolean } {
  const changed = Number.isFinite(input.targetSell) && input.targetSell > 0 && Math.abs(input.targetSell - input.currentSell) >= 0.005;
  let linesBelowCost = 0;
  if (changed) {
    const preview = allocateFinalSell(input.items, input.targetSell);
    if (preview.ok) {
      for (const allocation of preview.allocations) {
        const item = input.items.find((row) => row.id === allocation.itemId);
        if (item && item.cost_known !== false && item.total_cost > 0 && allocation.totalSell < item.total_cost - 0.005) {
          linesBelowCost += 1;
        }
      }
    }
  }
  const belowTarget =
    input.marginPercent != null &&
    input.targetMarginPercent != null &&
    input.marginPercent < input.targetMarginPercent - 0.05;
  return { linesBelowCost, belowTarget };
}
