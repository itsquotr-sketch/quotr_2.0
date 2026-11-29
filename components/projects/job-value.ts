import type { ProjectListItem } from "@/lib/projects/types";

/** UI v5 Jobs list: whole dollars, as in the mock. */
export function formatJobValue(value: number | null | undefined): string | null {
  if (value == null || !Number.isFinite(value) || value <= 0) return null;
  return value.toLocaleString("en-NZ", { style: "currency", currency: "NZD", maximumFractionDigits: 0 });
}

/** "3 lines unpriced" when the job's estimate still has lines without a price. */
export function unpricedNote(project: ProjectListItem): string | null {
  const count = project.missing_price_line_count ?? 0;
  if (count <= 0) return null;
  return `${count} line${count === 1 ? "" : "s"} unpriced`;
}
