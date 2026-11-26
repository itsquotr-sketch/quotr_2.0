/**
 * UI v5: line saves from the Estimate page's line panel.
 *
 * Mirrors PricingWorkspace.handleSaveItem branch for branch (the Price page
 * keeps its own copy untouched); scripts/verify-ui-v5-line-edit.ts checks
 * both keep the same guards:
 *  1. manual-scope "pricing required" rows without an identity → updatePricingItem
 *  2. pending / pricing-required rows (except pile allowances that save in
 *     place) → setManualPriceForUnresolvedRequirement
 *  3. everything else → updatePricingItem
 * Returns the action result and how to update a local item list.
 */
import {
  setManualPriceForUnresolvedRequirement,
  updatePricingItem,
} from "@/lib/pricing/actions";
import { pricingItemViewModel } from "@/lib/pricing/financial-view-model";
import {
  identityFromPricingItem,
  isPendingPricingItemId,
} from "@/lib/pricing/manual-requirement-promotion";
import { parseLineItemNotes } from "@/lib/estimate/line-item-metadata";
import { pileReplacementAllowanceSavesInPlace } from "@/lib/estimate/deck-scope-2c";
import { isManualScopePricingRequiredNote } from "@/lib/work-areas/scope-items/pricing-bridge";
import type { PricingActionState, PricingItem, PricingItemInput } from "@/lib/pricing/types";

export type PricingItemSave = {
  result: PricingActionState;
  /** Apply to the local list when the save succeeded. */
  nextItems: ((current: PricingItem[]) => PricingItem[]) | null;
};

export async function savePricingItemEdit(args: {
  items: readonly PricingItem[];
  itemId: string;
  input: PricingItemInput;
  projectId: string;
  pricingDocumentId: string;
}): Promise<PricingItemSave> {
  const { items, itemId, input, projectId, pricingDocumentId } = args;
  const currentItem = items.find((item) => item.id === itemId);
  const promote =
    currentItem != null &&
    (isPendingPricingItemId(itemId) || pricingItemViewModel(currentItem).pricingRequired);

  const replaceOne = (result: PricingActionState): PricingItemSave => ({
    result,
    nextItems:
      !result.error && result.item && result.document
        ? (current) => current.map((item) => (item.id === itemId ? result.item! : item))
        : null,
  });

  if (
    promote &&
    currentItem &&
    isManualScopePricingRequiredNote(currentItem.notes_internal) &&
    !identityFromPricingItem(currentItem)
  ) {
    return replaceOne(await updatePricingItem(itemId, input));
  }
  if (
    promote &&
    currentItem &&
    !pileReplacementAllowanceSavesInPlace({
      itemKey: parseLineItemNotes(currentItem.notes_internal).metadata.itemKey,
      label: currentItem.internal_label,
    })
  ) {
    const identity = identityFromPricingItem(currentItem);
    if (!identity) {
      return {
        result: { error: "This item cannot be priced until its estimate requirement is identified." },
        nextItems: null,
      };
    }
    const result = await setManualPriceForUnresolvedRequirement({
      projectId,
      pricingDocumentId,
      workAreaId: identity.workAreaId,
      nestedItemId: identity.nestedItemId,
      componentKey: identity.componentKey,
      totalCost: input.total_cost ?? 0,
      totalSell: input.total_sell,
    });
    return {
      result,
      nextItems:
        !result.error && result.item
          ? (current) => {
              const next = current.map((item) =>
                item.id === itemId || item.id === result.item!.id ? result.item! : item
              );
              const seen = new Set<string>();
              return next.filter((item) => {
                if (seen.has(item.id)) return false;
                seen.add(item.id);
                return true;
              });
            }
          : null,
    };
  }
  return replaceOne(await updatePricingItem(itemId, input));
}
