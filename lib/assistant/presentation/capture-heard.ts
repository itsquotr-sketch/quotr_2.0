/**
 * "What Quotr heard" — a live, client-side read of the job description while
 * the builder types. Presentation only: it never writes data and never feeds
 * the analysis. "Analyse job" still does the real work.
 */

export type CaptureHeardKind = "size" | "material" | "work" | "site";

export type CaptureHeardItem = { kind: CaptureHeardKind; label: string };

const WORK: Array<[RegExp, string]> = [
  [/\bdecks?\b|\bdecking\b/i, "Deck"],
  [/\bfenc(e|es|ing)\b/i, "Fence"],
  [/\bpergolas?\b/i, "Pergola"],
  [/\bretaining\s+walls?\b/i, "Retaining wall"],
  [/\bsteps?\b|\bstairs?\b/i, "Steps"],
  [/\bscreens?\b/i, "Screen"],
  [/\bgates?\b/i, "Gate"],
  [/\b(remove|removal|demo(lish|lition)?|rip\s*out|pull\s*(up|out)|replace\s+(the\s+)?(existing|old))\b/i, "Remove existing"],
  [/\b(floor(ing)?|laminate|vinyl\s+plank|carpet|floorboards?)\b/i, "Flooring"],
  [/\bpaint(ing)?\b/i, "Painting"],
  [/\bcladding\b/i, "Cladding"],
  [/\bbathroom\b/i, "Bathroom"],
  [/\bkitchen\b/i, "Kitchen"],
  [/\binternal\s+walls?\b|\bwall\s+linings?\b/i, "Internal walls"],
  [/\bdoors?\b/i, "Doors"],
];

const MATERIAL: Array<[RegExp, string]> = [
  [/\bkwila\b/i, "Kwila"],
  [/\bmerbau\b/i, "Merbau"],
  [/\bspotted\s+gum\b/i, "Spotted gum"],
  [/\bblackbutt\b/i, "Blackbutt"],
  [/\bhardwood\b/i, "Hardwood"],
  [/\btreated\s+pine\b|\bH[345]\b/i, "Treated pine"],
  [/\bcomposite\b/i, "Composite"],
  [/\bcolou?rbond\b/i, "Colorbond"],
  [/\bconcrete\b/i, "Concrete"],
  [/\bsleepers?\b/i, "Sleepers"],
  [/\bsteel\b/i, "Steel"],
  [/\bplasterboard\b|\bgib\b/i, "Plasterboard"],
  [/\btiles?\b|\btiling\b/i, "Tiles"],
  [/\blaminate\b/i, "Laminate"],
  [/\bunderlay\b/i, "Underlay"],
];

const SITE: Array<[RegExp, string]> = [
  [/\b(side\s+of\s+(the\s+)?house|narrow|tight)\s*(access)?\b/i, "Tight access"],
  [/\bslop(e|ed|ing)\b|\bfall\b/i, "Sloping site"],
  [/\b(stairs?|steps?)\s+to\s+(the\s+)?(back|site)\b|\bcarry\b/i, "Carry in"],
  [/\b(occupied|living\s+in|tenants?)\b/i, "Occupied home"],
];

const SIZE =
  /(\d+(?:\.\d+)?)\s*(?:m)?\s*(?:x|×|by)\s*(\d+(?:\.\d+)?)\s*(m|mm)?\b|(\d+(?:\.\d+)?)\s*(m2|m²|sqm|lm|mm|m)\b(?:\s*(high|tall|long|wide|deep))?/gi;

function sizeLabels(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(SIZE)) {
    if (m[1] && m[2]) {
      out.push(`${m[1]} × ${m[2]}${m[3] ?? "m"}`);
    } else if (m[4] && m[5]) {
      const unit = m[5].toLowerCase() === "m2" || m[5].toLowerCase() === "sqm" ? "m²" : m[5];
      out.push(`${m[4]}${unit}${m[6] ? ` ${m[6].toLowerCase()}` : ""}`);
    }
    if (out.length >= 4) break;
  }
  return out;
}

const NEGATION = /\b(no|not|without|exclud\w*|nothing|don'?t|doesn'?t)\b[^.;:!?\n]*$/i;

/** True when the phrase appears at least once without a negation before it ("No removal" does not count). */
function mentioned(re: RegExp, text: string): boolean {
  const global = new RegExp(re.source, re.flags.includes("g") ? re.flags : `${re.flags}g`);
  for (const m of text.matchAll(global)) {
    const at = m.index ?? 0;
    if (!NEGATION.test(text.slice(Math.max(0, at - 40), at))) return true;
  }
  return false;
}

export function captureHeard(text: string): CaptureHeardItem[] {
  const t = text ?? "";
  if (!t.trim()) return [];
  const items: CaptureHeardItem[] = [];
  const seen = new Set<string>();
  const add = (kind: CaptureHeardKind, label: string) => {
    if (seen.has(label)) return;
    seen.add(label);
    items.push({ kind, label });
  };
  for (const [re, label] of WORK) if (mentioned(re, t)) add("work", label);
  for (const label of sizeLabels(t)) add("size", label);
  for (const [re, label] of MATERIAL) if (mentioned(re, t)) add("material", label);
  for (const [re, label] of SITE) if (mentioned(re, t)) add("site", label);
  return items.slice(0, 12);
}

export function captureWordCount(text: string): number {
  return (text ?? "").trim().split(/\s+/).filter(Boolean).length;
}
