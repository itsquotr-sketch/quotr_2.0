/**
 * A price a subbie gave by phone, email or text, recorded by the builder on
 * their behalf. Pure checks; the server action does the scoped write.
 */
export type ManualResponseInput = {
  price: string;
  gst: "extra" | "none" | "unknown";
  includedScope: string;
  excludedScope: string;
  note: string;
};

export type ManualResponseParsed = {
  priceExGst: number;
  gst: "extra" | "none" | "unknown";
  includedScope: string;
  excludedScope: string;
  message: string;
};

export const MANUAL_RESPONSE_PREFIX = "Recorded by the builder from a price given outside Quotr.";

/** Accepts "4,250", "$4250.5", " 4250 ". Rejects negatives, blanks and over 99,999,999.99. */
export function parseManualPrice(value: string): number | null {
  const cleaned = value.replace(/[$,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const price = Number(cleaned);
  if (!Number.isFinite(price) || price < 0 || price > 99_999_999.99) return null;
  return Math.round(price * 100) / 100;
}

export function parseManualResponse(input: ManualResponseInput): { ok: true; value: ManualResponseParsed } | { ok: false; error: string } {
  const priceExGst = parseManualPrice(input.price);
  if (priceExGst == null) return { ok: false, error: "Enter their price ex GST, for example 4250." };
  if (!["extra", "none", "unknown"].includes(input.gst)) return { ok: false, error: "Choose how GST applies." };
  const included = input.includedScope.trim();
  const excluded = input.excludedScope.trim();
  const note = input.note.trim();
  if (included.length > 4000 || excluded.length > 4000 || note.length > 3800) {
    return { ok: false, error: "Keep each note under 4,000 characters." };
  }
  return {
    ok: true,
    value: {
      priceExGst,
      gst: input.gst,
      includedScope: included,
      excludedScope: excluded,
      message: note ? `${MANUAL_RESPONSE_PREFIX} ${note}` : MANUAL_RESPONSE_PREFIX,
    },
  };
}

export function isManualResponse(message: string | null | undefined): boolean {
  return Boolean(message?.startsWith(MANUAL_RESPONSE_PREFIX));
}
