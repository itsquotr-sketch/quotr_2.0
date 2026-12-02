"use client";

/**
 * UI v5: the job's pricing sheet on the Estimate page, so lines can be edited
 * where they are reviewed (owner decision 2026-11-26). Loads the existing sheet
 * and saves through the existing pricing actions; the first edit creates the
 * sheet exactly as "Continue to Pricing" does. Nothing is sent to anyone.
 */
import { useCallback, useEffect, useState } from "react";
import {
  addPricingItem,
  createPricingFromEstimate,
  deletePricingItem,
  duplicatePricingItem,
  getPricingWorkspaceData,
  restoreRemovedPricingLine,
} from "@/lib/pricing/actions";
import { isPendingPricingItemId } from "@/lib/pricing/manual-requirement-promotion";
import { savePricingItemEdit } from "@/lib/pricing/save-item-client";
import type {
  PricingActionState,
  PricingItemInput,
  PricingWorkspaceData,
} from "@/lib/pricing/types";

export type PricingSheet = {
  data: PricingWorkspaceData | null;
  pricingId: string | null;
  loading: boolean;
  error: string | null;
  /** Creates the sheet from the current estimate (same as Continue to Pricing). */
  create: () => Promise<string | null>;
  save: (itemId: string, input: PricingItemInput) => Promise<PricingActionState>;
  duplicate: (itemId: string) => Promise<PricingActionState>;
  remove: (itemId: string) => Promise<PricingActionState>;
  add: (workAreaId: string | null) => Promise<PricingActionState>;
  /** Puts a deleted estimate line back on the sheet. */
  restore: (estimateLineItemId: string) => Promise<PricingActionState>;
  reload: () => void;
};

export function usePricingSheet(input: {
  projectId: string;
  pricingId: string | null;
  estimateId?: string | null;
  enabled: boolean;
  /** Loaded with the page; skips the first client fetch. */
  initialData?: PricingWorkspaceData | null;
}): PricingSheet {
  const [pricingId, setPricingId] = useState<string | null>(input.pricingId);
  const [data, setData] = useState<PricingWorkspaceData | null>(input.initialData ?? null);
  const initialDocId = input.initialData?.document.id ?? null;
  // A page refresh (e.g. after Update estimate) hands in a fresh sheet: adopt it.
  const [seenInitial, setSeenInitial] = useState(input.initialData ?? null);
  if ((input.initialData ?? null) !== seenInitial) {
    setSeenInitial(input.initialData ?? null);
    if (input.initialData) setData(input.initialData);
  }
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  const activeId = pricingId ?? input.pricingId;

  // UI v5 (2026-12-02): the page can come back from the browser's cache with
  // an older sheet (back button, switching tabs). Refresh quietly once it is
  // on screen and whenever the tab is shown again, so a deleted or replaced
  // line never reappears and is never saved against.
  useEffect(() => {
    if (!input.enabled || !activeId) return;
    const refresh = () => {
      if (document.visibilityState === "visible") setNonce((n) => n + 1);
    };
    const first = window.setTimeout(refresh, 400);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      window.clearTimeout(first);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, [activeId, input.enabled]);

  useEffect(() => {
    if (!input.enabled || !activeId) return;
    // Already loaded with the page and nothing asked for a reload.
    if (nonce === 0 && activeId === initialDocId) return;
    let cancelled = false;
    void (async () => {
      setLoading(true);
      try {
        const next = await getPricingWorkspaceData(input.projectId, activeId);
        if (!cancelled) {
          setData(next);
          setError(null);
        }
      } catch {
        if (!cancelled) setError("Could not load the pricing lines.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeId, initialDocId, input.enabled, input.projectId, nonce]);

  const applyResult = useCallback((result: PricingActionState) => {
    // The line was deleted or replaced elsewhere: reload the sheet.
    if (result.error && /pricing item not found/i.test(result.error)) {
      setNonce((n) => n + 1);
      result.error = "This line changed or was removed elsewhere. The latest lines are now showing.";
      return;
    }
    if (result.error || !result.document) return;
    setData((current) => (current ? { ...current, document: result.document! } : current));
  }, []);

  const create = useCallback(async () => {
    if (activeId) return activeId;
    const result = await createPricingFromEstimate({
      projectId: input.projectId,
      estimateId: input.estimateId ?? undefined,
      // Editing a line on Estimate keeps you on Estimate.
      stay: true,
    });
    if (result.error || !result.pricingDocumentId) {
      setError(result.error ?? "Could not start pricing.");
      return null;
    }
    setPricingId(result.pricingDocumentId);
    return result.pricingDocumentId;
  }, [activeId, input.estimateId, input.projectId]);

  const save = useCallback(
    async (itemId: string, itemInput: PricingItemInput) => {
      if (!data || !activeId) return { error: "Pricing is still loading." };
      const { result, nextItems } = await savePricingItemEdit({
        items: data.items,
        itemId,
        input: itemInput,
        projectId: input.projectId,
        pricingDocumentId: activeId,
      });
      if (nextItems) setData((current) => (current ? { ...current, items: nextItems(current.items) } : current));
      applyResult(result);
      return result;
    },
    [activeId, applyResult, data, input.projectId]
  );

  const duplicate = useCallback(
    async (itemId: string) => {
      if (isPendingPricingItemId(itemId)) return { error: "Save a price before duplicating this item." };
      const result = await duplicatePricingItem(itemId);
      if (!result.error && result.item) {
        setData((current) => {
          if (!current) return current;
          const at = current.items.findIndex((item) => item.id === itemId);
          const items = [...current.items];
          items.splice(at < 0 ? items.length : at + 1, 0, result.item!);
          return { ...current, items };
        });
      }
      applyResult(result);
      return result;
    },
    [applyResult]
  );

  const remove = useCallback(
    async (itemId: string) => {
      if (isPendingPricingItemId(itemId)) return { error: "Save a price before deleting this item." };
      const result = await deletePricingItem(itemId);
      if (!result.error && result.deletedItemId) {
        setData((current) =>
          current ? { ...current, items: current.items.filter((item) => item.id !== result.deletedItemId) } : current
        );
      }
      applyResult(result);
      return result;
    },
    [applyResult]
  );

  const add = useCallback(
    async (workAreaId: string | null) => {
      const id = await create();
      if (!id) return { error: "Could not start pricing." };
      const result = await addPricingItem({ pricingDocumentId: id, projectId: input.projectId, workAreaId });
      if (!result.error && result.item) {
        setData((current) => (current ? { ...current, items: [...current.items, result.item!] } : current));
      }
      applyResult(result);
      if (!data) setNonce((n) => n + 1);
      return result;
    },
    [applyResult, create, data, input.projectId]
  );

  const restore = useCallback(
    async (estimateLineItemId: string) => {
      if (!activeId) return { error: "Pricing is still loading." };
      const result = await restoreRemovedPricingLine({
        pricingDocumentId: activeId,
        projectId: input.projectId,
        estimateLineItemId,
      });
      if (!result.error && result.item) {
        setData((current) => (current ? { ...current, items: [...current.items, result.item!] } : current));
      }
      applyResult(result);
      return result;
    },
    [activeId, applyResult, input.projectId]
  );

  return {
    data,
    pricingId: activeId,
    loading,
    error,
    create,
    save,
    duplicate,
    remove,
    add,
    restore,
    reload: () => setNonce((n) => n + 1),
  };
}
