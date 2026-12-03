import { parseLineItemNotes } from "@/lib/estimate/line-item-metadata";

/**
 * Lines the builder deleted from a pricing sheet (owner decision 2026-12-02,
 * migration 127: pricing_documents.removed_lines).
 *
 * Deleting a generated line used to be forgotten: "Update pricing" re-added
 * every estimate line with no matching sheet row, so a deleted line came
 * back. Each deletion is now remembered by a stable key that survives the
 * estimate being rebuilt (rebuilding replaces estimate line ids).
 */
export type RemovedLine = {
  readonly key: string;
  readonly label: string;
  readonly work_area_id: string | null;
  readonly removed_at: string;
};

export type LineIdentity = {
  readonly notes: string | null | undefined;
  readonly work_area_id: string | null | undefined;
  readonly component_key: string | null | undefined;
  readonly label: string | null | undefined;
};

/**
 * The requirement scope key in the line notes when there is one (the same
 * identity "Update pricing" matches on), else work area + component + label.
 */
export function removedLineKey(line: LineIdentity): string {
  const scope = parseLineItemNotes(line.notes ?? null).metadata.scopeKey?.trim();
  if (scope) return `scope:${scope}`;
  const label = (line.label ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  return `line:${line.work_area_id ?? ""}|${line.component_key ?? ""}|${label}`;
}

export function parseRemovedLines(value: unknown): RemovedLine[] {
  if (!Array.isArray(value)) return [];
  const rows: RemovedLine[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const row = entry as Record<string, unknown>;
    if (typeof row.key !== "string" || !row.key) continue;
    rows.push({
      key: row.key,
      label: typeof row.label === "string" ? row.label : "",
      work_area_id: typeof row.work_area_id === "string" ? row.work_area_id : null,
      removed_at: typeof row.removed_at === "string" ? row.removed_at : "",
    });
  }
  return rows;
}

export function withRemovedLine(current: readonly RemovedLine[], next: RemovedLine): RemovedLine[] {
  return [...current.filter((row) => row.key !== next.key), next];
}

export function withoutRemovedLine(current: readonly RemovedLine[], key: string): RemovedLine[] {
  return current.filter((row) => row.key !== key);
}

/** Estimate line ids the builder removed from the sheet. */
export function removedEstimateLineIds(
  lines: readonly (LineIdentity & { readonly id: string })[],
  removed: readonly RemovedLine[]
): Set<string> {
  if (removed.length === 0) return new Set();
  const keys = new Set(removed.map((row) => row.key));
  return new Set(lines.filter((line) => keys.has(removedLineKey(line))).map((line) => line.id));
}

/**
 * "Update pricing" input: estimate lines minus the ones the builder deleted.
 * A line that still has a sheet row is always kept.
 */
export function withoutRemovedEstimateLines<
  T extends { readonly id: string; readonly notes: string | null; readonly work_area_id: string | null; readonly label: string; readonly component_key?: string | null }
>(
  lines: readonly T[],
  sheetSourceIds: ReadonlySet<string>,
  removed: readonly RemovedLine[]
): T[] {
  if (removed.length === 0) return [...lines];
  const keys = new Set(removed.map((row) => row.key));
  return lines.filter(
    (line) =>
      sheetSourceIds.has(line.id) ||
      !keys.has(
        removedLineKey({
          notes: line.notes,
          work_area_id: line.work_area_id,
          component_key: line.component_key ?? null,
          label: line.label,
        })
      )
  );
}
