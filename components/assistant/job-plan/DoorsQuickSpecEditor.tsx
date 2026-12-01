import { Label } from "@/components/ui/label";
import type { QuickSpecFactWrite } from "@/components/assistant/job-plan/DeckQuickSpecEditor";
import { resolveDoorsPortions } from "@/lib/estimate/doors-portions";
import type { EstimateFact } from "@/lib/estimate/types";
import { SpecInput } from "@/components/assistant/job-plan/QuickSpecFields";

/**
 * The existing Work confirmation Edit control. One quantity per door.
 * Other door fields stay on the stored portion.
 */
export function DoorsQuickSpecEditor({
  workAreaId,
  facts,
  onSpecFact,
}: {
  workAreaId: string;
  facts: readonly EstimateFact[];
  onSpecFact?: QuickSpecFactWrite;
}) {
  const portions = resolveDoorsPortions({ facts, workAreaId }).portions;
  if (portions.length === 0) {
    return (
      <p className="text-sm text-muted-foreground" data-quick-spec-empty>
        No door sets yet. Add door sets and their sizes in Details.
      </p>
    );
  }

  return (
    <div className="space-y-3" data-doors-quick-spec>
      {portions.map((portion, index) => {
        const inputId = `door-quantity-${workAreaId}-${portion.id}`;
        const title = portion.label?.trim() || `Door ${index + 1}`;
        return (
          <div key={portion.id} className="space-y-1.5" data-door-spec={portion.id}>
            <Label className="text-sm font-medium" htmlFor={inputId}>
              {title} quantity
            </Label>
            <SpecInput
              className="h-11 md:h-9"
              id={inputId}
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              defaultValue={portion.quantity ?? ""}
              data-door-quantity={portion.id}
              onFocus={(event) => {
                event.currentTarget.dataset.doorQuantityStart = event.currentTarget.value;
              }}
              onBlur={(event) => {
                const next = Number(event.target.value);
                if (!Number.isInteger(next) || next < 1) return;
                if (event.currentTarget.dataset.doorQuantityStart === String(next)) return;
                onSpecFact?.({
                  workAreaId,
                  key: "doors.portion.quantity",
                  label: `${title} quantity`,
                  value: next,
                  valueType: "number",
                  nestedItemId: portion.id,
                });
              }}
            />
          </div>
        );
      })}
    </div>
  );
}
