import type { ClarifyCandidate } from "@/lib/assistant/clarify/types";
import type {
  DetailsSection,
  DetailsWorkAreaGroup,
} from "@/lib/assistant/clarify/details-groups";

/**
 * Details keeps answered questions in place.
 *
 * The server drops an answered question from the next Details view. Without a
 * memory of where it was, everything below it jumps up and, once the last one
 * is answered, the whole list disappears. This merges each new view into the
 * previous layout: questions still asked take the new order, and questions the
 * builder answered in this visit (`keep`) stay where they were, so they can
 * fold to one line with Change.
 *
 * Display only. It never decides what is required or what is saved.
 */
export function detailsGroupKey(group: DetailsWorkAreaGroup): string {
  return group.workAreaId ?? "project";
}

export function detailsSectionKey(section: DetailsSection): string {
  return `${section.id}:${section.nestedItemId ?? section.wallTypeId ?? ""}`;
}

function mergeOrdered<T>(
  prev: readonly T[],
  next: readonly T[],
  keyOf: (item: T) => string,
  combine: (previous: T | undefined, current: T) => T,
  carry: (previous: T) => T | null
): T[] {
  const nextKeys = new Set(next.map(keyOf));
  const prevByKey = new Map(prev.map((item) => [keyOf(item), item] as const));
  const out: T[] = [];
  const emitted = new Set<string>();
  let cursor = 0;
  const emitNextThrough = (key: string | null) => {
    while (cursor < next.length) {
      const item = next[cursor];
      cursor += 1;
      const itemKey = keyOf(item);
      if (!emitted.has(itemKey)) {
        emitted.add(itemKey);
        out.push(combine(prevByKey.get(itemKey), item));
      }
      if (key != null && itemKey === key) return;
    }
  };
  for (const item of prev) {
    const key = keyOf(item);
    if (emitted.has(key)) continue;
    if (nextKeys.has(key)) {
      emitNextThrough(key);
      continue;
    }
    const kept = carry(item);
    if (kept) {
      emitted.add(key);
      out.push(kept);
    }
  }
  emitNextThrough(null);
  return out;
}

function carrySection(
  section: DetailsSection,
  keep: ReadonlySet<string>
): DetailsSection | null {
  const candidates = section.candidates.filter((row) => keep.has(row.id));
  return candidates.length > 0 ? { ...section, candidates } : null;
}

function carryGroup(
  group: DetailsWorkAreaGroup,
  keep: ReadonlySet<string>
): DetailsWorkAreaGroup | null {
  const sections = group.sections
    .map((section) => carrySection(section, keep))
    .filter((section): section is DetailsSection => section != null);
  return sections.length > 0 ? { ...group, sections } : null;
}

export function mergeDetailsLayout(
  previous: readonly DetailsWorkAreaGroup[] | null,
  next: readonly DetailsWorkAreaGroup[],
  keep: ReadonlySet<string>
): DetailsWorkAreaGroup[] {
  if (!previous) return [...next];
  return mergeOrdered(
    previous,
    next,
    detailsGroupKey,
    (prevGroup, group) => ({
      ...group,
      sections: mergeOrdered(
        prevGroup?.sections ?? [],
        group.sections,
        detailsSectionKey,
        (prevSection, section) => ({
          ...section,
          candidates: mergeOrdered<ClarifyCandidate>(
            prevSection?.candidates ?? [],
            section.candidates,
            (row) => row.id,
            (_prevRow, row) => row,
            (row) => (keep.has(row.id) ? row : null)
          ),
        }),
        (prevSection) => carrySection(prevSection, keep)
      ),
    }),
    (prevGroup) => carryGroup(prevGroup, keep)
  );
}
