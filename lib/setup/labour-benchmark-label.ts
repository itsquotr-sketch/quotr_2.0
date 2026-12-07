import { resolveLabourRate } from "@/lib/estimate/rates";

/**
 * Dollar amount comes from the labour resolver with no company rate.
 * Do not keep a separate dollar constant here.
 */
export function quotrLabourBenchmarkDollars(
  trade: "carpenter" | "labourer"
): string {
  const resolved = resolveLabourRate({
    rates: [],
    organisationSettings: null,
    trade: trade === "labourer" ? "labourer" : undefined,
  });
  return Number.isInteger(resolved.costRate)
    ? `$${resolved.costRate}`
    : `$${resolved.costRate.toFixed(2)}`;
}

/** The person-hour unit is the benchmark's cost unit. */
export function quotrLabourBenchmarkLabel(
  trade: "carpenter" | "labourer"
): string {
  return `${quotrLabourBenchmarkDollars(trade)} per person-hour`;
}
