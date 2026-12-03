"use client";

import { useMemo, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Loader2, Search } from "lucide-react";
import { SCOPE_CATALOGUE } from "@/lib/scopes/catalogue";
import { FIRST_RUN_PRIMARY_WORK_AREA_TYPES } from "@/lib/setup/first-run-work-areas";
import { workAreaTypeHasDetailedCalculator } from "@/lib/estimate/calculator-availability";
import type { WorkArea } from "@/components/assistant/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ManualPricingScopeForm } from "@/components/assistant/ManualPricingNotice";
import { cn } from "@/lib/utils";

type AddWorkAreaDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workAreas: WorkArea[];
  isSaving?: boolean;
  error?: string | null;
  onAdd: (workAreaType: string) => Promise<void>;
  showManualPricing?: boolean;
  manualScopeDefault?: string;
  manualSubmitLabel?: string;
  manualSubmitHint?: string | null;
  onContinueManual?: (input: {
    name: string;
    scopeDescription: string;
  }) => Promise<{ success: boolean; error?: string }>;
};

/**
 * Add another Work Area.
 *
 * Layout: fixed header and footer, one scrolling middle, so every option and
 * the Add button stay reachable on a phone. Every catalogue type is offered;
 * company preferences do not limit the list, they only change the order.
 * "Something else" opens a second view where the builder names the work and
 * prices it themselves.
 */
export function AddWorkAreaDialog({
  open,
  onOpenChange,
  workAreas,
  isSaving,
  error,
  onAdd,
  showManualPricing = false,
  manualScopeDefault = "",
  manualSubmitLabel,
  manualSubmitHint = null,
  onContinueManual,
}: AddWorkAreaDialogProps) {
  const [query, setQuery] = useState("");
  const [selectedType, setSelectedType] = useState<string | null>(null);
  const [view, setView] = useState<"pick" | "own">("pick");
  const canPriceOwn = showManualPricing && Boolean(onContinueManual);

  const options = useMemo(() => {
    // Full catalogue, ordered by company preference; SCOPE_CATALOGUE.filter is only the search.
    const preferred = new Map<string, number>(
      FIRST_RUN_PRIMARY_WORK_AREA_TYPES.map((type, index) => [type, index])
    );
    const rank = (type: string) => preferred.get(type) ?? 1000;
    const normalized = query.trim().toLowerCase();
    const matches = normalized
      ? SCOPE_CATALOGUE.filter(
          (item) =>
            item.label.toLowerCase().includes(normalized) ||
            item.category.toLowerCase().includes(normalized) ||
            item.description.toLowerCase().includes(normalized)
        )
      : [...SCOPE_CATALOGUE];
    return matches.sort((a, b) => {
      if (rank(a.type) !== rank(b.type)) return rank(a.type) - rank(b.type);
      return a.label.localeCompare(b.label);
    });
  }, [query]);

  const groups = useMemo(() => {
    const byCategory = new Map<string, typeof options>();
    for (const item of options) {
      const list = byCategory.get(item.category) ?? [];
      list.push(item);
      byCategory.set(item.category, list);
    }
    return [...byCategory.entries()];
  }, [options]);

  const selected =
    SCOPE_CATALOGUE.find((item) => item.type === selectedType) ?? null;

  const reset = () => {
    setSelectedType(null);
    setQuery("");
    setView("pick");
  };

  const handleOpenChange = (next: boolean) => {
    if (!next) reset();
    onOpenChange(next);
  };

  const handleAdd = async () => {
    if (!selectedType) return;
    await onAdd(selectedType);
    reset();
  };

  const note = (type: string, label: string): string | null => {
    const confirmed = workAreas.some(
      (area) => area.type === type && area.status === "confirmed"
    );
    if (confirmed) return `Adds another ${label} to this job.`;
    const excluded = workAreas.some(
      (area) => area.type === type && area.status === "excluded"
    );
    return excluded ? "Removed earlier. Adding it brings it back." : null;
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className="flex max-h-[calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom)-1.5rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-xl"
        data-add-work-area-dialog={view}
      >
        {view === "pick" ? (
          <>
            <DialogHeader className="shrink-0 px-5 pt-5 pb-3">
              <DialogTitle>Add another Work Area</DialogTitle>
              <DialogDescription>Pick the type of work to add to this job.</DialogDescription>
            </DialogHeader>

            <div className="shrink-0 px-5 pb-3">
              <div className="relative">
                <Search
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  className="h-10 min-h-10 pl-9 text-base md:text-sm"
                  placeholder="Search work types"
                  aria-label="Search work types"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  disabled={isSaving}
                />
              </div>
            </div>

            <div
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-border/60 px-5 py-3"
              data-add-work-area-list
            >
              {options.length === 0 ? (
                <p className="py-3 text-center text-sm text-muted-foreground">
                  No work type matches “{query.trim()}”.
                </p>
              ) : (
                <div className="space-y-3">
                  {groups.map(([category, items]) => (
                    <section key={category} aria-label={category}>
                      <h3 className="mb-1.5 text-xs font-medium text-muted-foreground">{category}</h3>
                      <ul className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                        {items.map((item) => {
                          const isSelected = selectedType === item.type;
                          const calculated = workAreaTypeHasDetailedCalculator(item.type);
                          return (
                            <li key={item.type} className="min-w-0">
                              <button
                                type="button"
                                disabled={isSaving}
                                aria-pressed={isSelected}
                                data-add-work-area-option={item.type}
                                onClick={() => setSelectedType(item.type)}
                                className={cn(
                                  "relative flex h-full min-h-12 w-full flex-col justify-center rounded-lg border px-3 py-2 pr-7 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                  isSelected
                                    ? "border-brand-orange bg-brand-orange/5 ring-1 ring-brand-orange"
                                    : "border-border bg-card hover:bg-muted/50"
                                )}
                              >
                                <span className="text-sm font-medium leading-tight [overflow-wrap:anywhere]">
                                  {item.label}
                                </span>
                                {calculated ? null : (
                                  <span className="mt-0.5 text-[11px] font-medium text-amber-800 dark:text-amber-200">
                                    You price it
                                  </span>
                                )}
                                {isSelected ? (
                                  <span
                                    aria-hidden
                                    className="absolute top-2 right-2 flex size-4 items-center justify-center rounded-full bg-brand-orange text-white"
                                  >
                                    <Check className="size-3" strokeWidth={3} />
                                  </span>
                                ) : null}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  ))}
                </div>
              )}

              {canPriceOwn ? (
                <button
                  type="button"
                  disabled={isSaving}
                  data-add-work-area-own
                  onClick={() => {
                    setSelectedType(null);
                    setView("own");
                  }}
                  className="mt-3 flex w-full items-center gap-3 rounded-lg border border-dashed border-border bg-background px-3 py-2.5 text-left hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">Something else? Price it yourself</span>
                    <span className="block text-xs text-muted-foreground">
                      Name and describe the work. You set the price in Pricing.
                    </span>
                  </span>
                  <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                </button>
              ) : null}
            </div>

            <div className="shrink-0 space-y-2 border-t border-border bg-card px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              {selected ? (
                <p className="line-clamp-2 text-xs leading-snug text-muted-foreground" data-add-work-area-selected-note>
                  <span className="font-medium text-foreground">{selected.label}: </span>
                  {note(selected.type, selected.label) ?? selected.description}
                </p>
              ) : null}
              {error ? (
                <p className="text-sm text-destructive" role="alert">
                  {error}
                </p>
              ) : null}
              <div className="flex gap-2 sm:justify-end">
                <Button
                  type="button"
                  variant="ghost"
                  className="min-h-11 flex-1 sm:flex-none"
                  disabled={isSaving}
                  onClick={() => handleOpenChange(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  className="min-h-11 flex-[2] sm:flex-none"
                  data-add-work-area-submit
                  disabled={!selectedType || isSaving}
                  onClick={() => void handleAdd()}
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="mr-1.5 size-4 animate-spin" />
                      Adding…
                    </>
                  ) : selected ? (
                    `Add ${selected.label}`
                  ) : (
                    "Choose a work type"
                  )}
                </Button>
              </div>
            </div>
          </>
        ) : (
          <>
            <DialogHeader className="shrink-0 px-5 pt-5 pb-3">
              <button
                type="button"
                className="-ml-1 inline-flex min-h-9 w-fit items-center gap-1 rounded-md px-1 text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                data-add-work-area-back
                disabled={isSaving}
                onClick={() => setView("pick")}
              >
                <ChevronLeft aria-hidden className="size-4" />
                All work types
              </button>
              <DialogTitle>Price it yourself</DialogTitle>
              <DialogDescription>
                Quotr adds this work to the job without calculating it. You enter
                the price in Pricing.
              </DialogDescription>
            </DialogHeader>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-border/60 px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
              {onContinueManual ? (
                <ManualPricingScopeForm
                  initialScope={manualScopeDefault}
                  disabled={isSaving}
                  isSaving={isSaving}
                  error={error}
                  submitLabel={manualSubmitLabel ?? "Add this work"}
                  submitHint={manualSubmitHint}
                  hideNotice
                  onContinue={async (input) => {
                    const out = await onContinueManual(input);
                    if (out.success) reset();
                    return out;
                  }}
                />
              ) : null}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
