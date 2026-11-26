"use client";

/**
 * UI v5 Estimate "Site conditions" card (mock): the labour loading from saved
 * conditions (G5) and every condition that applies to this job, answered or
 * not, each changeable in place through the existing constraint save.
 */
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { ConstraintRow } from "@/lib/assistant/types";
import { isNotSureValue } from "@/lib/estimate/facts";
import {
  listConsumedProjectConditionDefs,
  projectConsumesConsumedCondition,
} from "@/lib/project-conditions/consumed-authority";
import { siteConditionImpact } from "@/lib/project-conditions/labour-impact";
import { cn } from "@/lib/utils";

type SaveInput = {
  key: string;
  label: string;
  value: string | number | boolean;
  inputType?: "select" | "boolean";
};

function shown(value: unknown): string | null {
  if (value == null || value === "") return null;
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value);
}

export function EstimateSiteConditions({
  constraints,
  workAreaTypes,
  onSave,
  savingKey = null,
  error = null,
}: {
  constraints: readonly ConstraintRow[];
  workAreaTypes: readonly string[];
  onSave?: (input: SaveInput) => Promise<void> | void;
  savingKey?: string | null;
  error?: string | null;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const impact = siteConditionImpact(constraints);
  const defs = listConsumedProjectConditionDefs().filter((def) =>
    projectConsumesConsumedCondition(workAreaTypes, def.key)
  );
  if (defs.length === 0 && constraints.length === 0) return null;
  const percentFor = (key: string) =>
    impact.parts.find((part) => part.key === key || (key === "occupied_site" && part.key === "occupied"))?.percent ?? 0;

  return (
    <section className="rounded-2xl border border-border/70 bg-card" data-estimate-site-conditions>
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4">
        <h2 className="text-base font-semibold">Site conditions</h2>
        <span
          className={cn(
            "rounded-full px-2.5 py-0.5 text-xs font-semibold",
            impact.totalPercent > 0 ? "bg-accent text-accent-foreground" : "bg-muted text-foreground/70"
          )}
          data-site-conditions-labour
        >
          {impact.totalPercent > 0 ? `Labour +${impact.totalPercent}%` : "No labour adjustment"}
        </span>
      </div>
      <dl className="grid border-t border-border/70 sm:grid-cols-2">
        {defs.map((def) => {
          const row = constraints.find((item) => item.key === def.key);
          const value = shown(row?.value);
          const open = value == null || isNotSureValue(value);
          const pct = percentFor(def.key);
          const isEditing = editing === def.key;
          return (
            <div
              key={def.key}
              className="border-b border-border/60 px-5 py-3 sm:odd:border-r"
              data-site-condition={def.key}
            >
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-sm text-foreground/75">{def.label}</dt>
                <dd className="flex items-baseline gap-2 text-right text-sm">
                  <span className={cn("font-semibold", open && "text-warning")}>
                    {value == null ? "Not answered" : value}
                  </span>
                  {pct > 0 ? <span className="text-xs text-foreground/70">+{pct}%</span> : null}
                </dd>
              </div>
              {onSave ? (
                isEditing ? (
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <label className="sr-only" htmlFor={`cond-${def.key}`}>
                      {def.question}
                    </label>
                    <select
                      id={`cond-${def.key}`}
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                      className="min-h-11 flex-1 rounded-lg border border-border bg-background px-3 text-base sm:text-sm"
                    >
                      <option value="" disabled>
                        Choose…
                      </option>
                      {def.options.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                    <Button
                      type="button"
                      className="h-11"
                      disabled={!draft || savingKey === def.key}
                      onClick={async () => {
                        await onSave({ key: def.key, label: def.label, value: draft, inputType: "select" });
                        setEditing(null);
                      }}
                    >
                      {savingKey === def.key ? "Saving…" : "Save"}
                    </Button>
                    <Button type="button" variant="ghost" className="h-11" onClick={() => setEditing(null)}>
                      Cancel
                    </Button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="mt-1 min-h-9 text-sm font-semibold text-[var(--brand-ink)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    onClick={() => {
                      setDraft(value && def.options.includes(value) ? value : "");
                      setEditing(def.key);
                    }}
                  >
                    {open ? "Answer" : "Change"}
                  </button>
                )
              ) : null}
            </div>
          );
        })}
      </dl>
      {error ? (
        <p className="px-5 py-3 text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <p className="px-5 py-3 text-xs text-foreground/70">
        Changing a condition updates the labour loading; the estimate then needs updating.
      </p>
    </section>
  );
}
