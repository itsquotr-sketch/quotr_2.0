"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ClarifyCandidate } from "@/lib/assistant/clarify/types";
import {
  clarifyFieldIdentity,
  parsePositiveClarifyNumber,
  resolveClarifyUnit,
} from "@/lib/assistant/clarify/numeric";
import { ASSISTANT_ACTION_LABELS } from "@/lib/assistant/presentation/action-labels";

type ClarifyValueFieldProps = {
  candidate: ClarifyCandidate;
  isSaving?: boolean;
  disabled?: boolean;
  compact?: boolean;
  onSubmit: (value: string | number) => void;
};

type LocalField = {
  identity: string;
  draft: string;
  error: string | null;
  lastSubmitted: string | null;
};

function emptyLocal(identity: string): LocalField {
  return { identity, draft: "", error: null, lastSubmitted: null };
}

export function ClarifyValueField({
  candidate,
  isSaving,
  disabled = false,
  compact = false,
  onSubmit,
}: ClarifyValueFieldProps) {
  const isNumber = candidate.inputType === "number";
  const fieldKey = clarifyFieldIdentity(candidate);
  const unit = isNumber
    ? resolveClarifyUnit({
        unit: candidate.unit,
        questionKey: candidate.questionKey,
        factKey: candidate.factKey,
      })
    : undefined;
  const [local, setLocal] = useState<LocalField>(() => emptyLocal(fieldKey));

  // Reset draft when the asked fact changes without unmounting. A React `key`
  // remount would abort an in-flight Save server action started from this field.
  if (local.identity !== fieldKey) {
    setLocal(emptyLocal(fieldKey));
  }
  const active = local.identity === fieldKey ? local : emptyLocal(fieldKey);
  const draft = active.draft;
  const error = active.error;
  const lastSubmitted = active.lastSubmitted;

  const commit = () => {
    if (isSaving) return;
    if (isNumber) {
      const parsed = parsePositiveClarifyNumber(draft);
      if (!parsed.ok) {
        setLocal({ ...active, error: parsed.error });
        return;
      }
      const token = `${fieldKey}:${parsed.value}`;
      if (lastSubmitted === token) return;
      setLocal({ ...active, error: null, lastSubmitted: token });
      onSubmit(parsed.value);
      return;
    }
    const trimmed = draft.trim();
    if (!trimmed) {
      setLocal({ ...active, error: "Enter an answer." });
      return;
    }
    const token = `${fieldKey}:${trimmed}`;
    if (lastSubmitted === token) return;
    setLocal({ ...active, error: null, lastSubmitted: token });
    onSubmit(trimmed);
  };

  return (
    <div
      className="space-y-2"
      data-clarify-value-field="true"
      data-clarify-field-key={fieldKey}
      data-clarify-fact-key={candidate.factKey ?? undefined}
      data-clarify-input-type={candidate.inputType}
    >
      {/* UI v5 (2026-12-02): the answer, its unit and Next share one row, and
          the phone keyboard shows "next". A full-width orange Save under every
          number question made the page loud and pushed the next card down. */}
      <div className="flex items-center gap-2">
        <Input
          type={isNumber ? "number" : "text"}
          inputMode={isNumber ? "decimal" : "text"}
          enterKeyHint="next"
          min={isNumber ? "0" : undefined}
          step={isNumber ? "any" : undefined}
          value={draft}
          disabled={isSaving || disabled}
          aria-label={
            unit ? `${candidate.label} in ${unit}` : candidate.label
          }
          aria-invalid={error ? true : undefined}
          className={
            isNumber
              ? "min-h-11 w-28 min-w-0 text-base md:text-sm"
              : "min-h-11 min-w-0 flex-1 text-base md:text-sm"
          }
          data-clarify-numeric={isNumber ? "true" : undefined}
          onChange={(event) => {
            setLocal({
              ...active,
              draft: event.target.value,
              error: null,
              lastSubmitted: null,
            });
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              commit();
            }
          }}
        />
        {unit ? (
          <span
            className="shrink-0 text-sm font-medium text-muted-foreground"
            data-clarify-unit={unit}
          >
            {unit}
          </span>
        ) : null}
        <Button
          type="button"
          variant={draft.trim() ? "default" : "outline"}
          className="ml-auto min-h-11 shrink-0 px-5"
          disabled={isSaving || disabled}
          data-clarify-value-submit="true"
          onMouseDown={(event) => event.preventDefault()}
          onClick={commit}
        >
          {compact ? "Next" : ASSISTANT_ACTION_LABELS.save}
        </Button>
      </div>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <div className="flex flex-col gap-2 empty:hidden sm:flex-row">
      {candidate.assumable && !candidate.blocksEstimate ? (
        <Button
          type="button"
          variant="outline"
          className="min-h-11 w-full sm:w-auto"
          disabled={isSaving || disabled}
          data-clarify-use-assumption="true"
          onClick={() => onSubmit("Not sure")}
        >
          {ASSISTANT_ACTION_LABELS.useQuotrAssumption}
        </Button>
      ) : null}
      {candidate.assumable && !candidate.blocksEstimate && !compact ? (
        <p className="text-xs text-muted-foreground" data-clarify-assumption-hint>
          We&apos;ll use a typical assumption and show it in your estimate.
        </p>
      ) : null}
      </div>
    </div>
  );
}
