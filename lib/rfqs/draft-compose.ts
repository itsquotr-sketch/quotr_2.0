import { isSupplierFactLabel } from "@/lib/rfqs/draft-privacy";

export type DraftFact = {
  id: string;
  field: "scope" | "measurements";
  source: string;
  text: string;
  uncertain: boolean;
};

export type DraftSource = {
  field: "scope" | "measurements";
  source: string;
  text: string;
  uncertain: boolean;
};

export function factIsSafe(key: string, label: string): boolean {
  return isSupplierFactLabel(key, label);
}

/**
 * UI v5: a fact value the subbie can read, or null for internal machine
 * values (encoded setups, "confirmed:0.7", "invalid", internal link flags).
 */
export function supplierFactValue(label: string, value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.includes("|")) return null;
  if (/^(confirmed|assumed|invalid|unknown|null|undefined|n\/a)\b/i.test(trimmed)) return null;
  // Internal flags ("Post embedment link: yes", "Spoil haulage choice: …") are not scope.
  if (/\b(productivity|link|choice)\b/i.test(label)) return null;
  return trimmed.replace(/_/g, " ");
}

export function composeJobDraft(facts: DraftFact[], preferredOrder: string[] = []): {
  requestedScope: string;
  measurementNotes: string;
  sources: DraftSource[];
  missing: string[];
} {
  const byId = new Map(facts.map((fact) => [fact.id, fact]));
  const seen = new Set<string>();
  const ordered: DraftFact[] = [];
  for (const id of preferredOrder) {
    const fact = byId.get(id);
    if (!fact || seen.has(fact.id)) continue;
    seen.add(fact.id);
    ordered.push(fact);
  }
  for (const fact of facts) {
    if (seen.has(fact.id)) continue;
    ordered.push(fact);
  }
  const scope = ordered.filter((fact) => fact.field === "scope");
  const measurements = ordered.filter((fact) => fact.field === "measurements");
  const missing: string[] = [];
  if (measurements.length === 0) {
    missing.push("No measured quantity is recorded. Review the measurements before sending.");
  }
  if (measurements.some((fact) => fact.uncertain)) {
    missing.push("A recorded quantity is uncertain. Check it before sending.");
  }
  const measurementLines = measurements.map((fact) =>
    fact.uncertain ? `${fact.text} (check this quantity)` : fact.text
  );
  return {
    requestedScope: scope.map((fact) => fact.text).join("\n"),
    measurementNotes: measurementLines.join("\n"),
    sources: ordered.map((fact) => ({
      field: fact.field,
      source: fact.source,
      text: fact.text,
      uncertain: fact.uncertain,
    })),
    missing,
  };
}
