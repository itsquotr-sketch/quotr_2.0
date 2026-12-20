/**
 * Rates → Materials grouped by material type, not by work area.
 *
 * Display and sort only: item keys, units, labels, benchmarks, company
 * overrides and rate resolution must not move with the heading.
 *
 * Run: npx --yes tsx scripts/verify-rates-materials-by-type.ts
 */
import { readFileSync } from "node:fs";
import type { OrganisationRate } from "../components/setup/types";
import { resolveRate } from "../lib/estimate/rates";
import {
  MATERIAL_CATEGORY_NAMES,
  MATERIAL_CATEGORY_ORDER,
} from "../lib/rates/material-presentation-map";
import {
  buildMaterialRegistry,
  filterMaterialCategories,
  listMaterialsPageCatalogueEntries,
  type MaterialRegistryItem,
} from "../lib/rates/material-registry";
import {
  plantRatesCatalogue,
  subcontractRatesCatalogue,
} from "../lib/rates/rates-workspace-summary";
import type { RatesPageRate } from "../lib/rates/types";

let failed = 0;
function check(name: string, ok: boolean, detail = ""): void {
  if (ok) {
    console.log(`PASS ${name}`);
  } else {
    failed += 1;
    console.error(`FAIL ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

const NON_MATERIAL_KEYS = new Set(
  [...subcontractRatesCatalogue(), ...plantRatesCatalogue()].map((entry) => entry.item_key)
);
const { categories, items } = buildMaterialRegistry({
  rates: [],
  editable: true,
  excludeKeys: NON_MATERIAL_KEYS,
});
const shown = categories.flatMap((category) =>
  category.families.flatMap((family) => [...family.ordinaryItems, ...family.legacyItems])
);
const shownKeys = new Set(shown.map((item) => item.canonicalKey));
const byKey = new Map(shown.map((item) => [item.canonicalKey, item]));

console.log("\n=== Headings ===\n");

const EXPECTED_ORDER = [
  "Plasterboard",
  "Fibre cement and other sheet",
  "Timber",
  "Steel and metal",
  "Cladding",
  "Concrete and masonry",
  "Insulation",
  "Ceiling systems",
  "Fixings and consumables",
  "Paint and stopping",
  "Trim",
  "Flooring finishes",
  "Doors and hardware",
  "Bathroom and wet-area finishes",
  "Drainage and aggregates",
  "Fence panels",
  "Waste and disposal",
];
check(
  "1. Material groups are defined in the required order",
  JSON.stringify(MATERIAL_CATEGORY_ORDER.map((id) => MATERIAL_CATEGORY_NAMES[id])) ===
    JSON.stringify(EXPECTED_ORDER)
);

const headings = categories.map((category) => category.categoryName);
const headingOrder = headings.map((name) => EXPECTED_ORDER.indexOf(name));
check(
  "2. Shown headings follow that order",
  headingOrder.every((index, i) => index >= 0 && (i === 0 || index > headingOrder[i - 1]!)),
  headings.join(" / ")
);

const WORK_AREA_HEADINGS = [
  "Deck",
  "Fence",
  "Retaining walls",
  "Flooring",
  "Doors",
  "Bathroom finishes",
  "Timber framing",
  "Steel framing",
];
check(
  "3. No work-area headings remain",
  !headings.some((name) => WORK_AREA_HEADINGS.includes(name)),
  headings.join(" / ")
);

const wasteShown = shown.some((item) => item.categoryId === "waste_disposal");
check(
  "4. Waste and disposal shows only when its rows are on Materials",
  headings.includes("Waste and disposal") === wasteShown
);

console.log("\n=== Placement ===\n");

function under(categoryId: string, keys: string[]): void {
  const wrong = keys.filter((key) => byKey.get(key)?.categoryId !== categoryId);
  const missing = keys.filter((key) => !byKey.has(key));
  check(
    `${categoryId}: ${keys.length} named rows`,
    wrong.length === 0 && missing.length === 0,
    [...missing.map((key) => `missing ${key}`), ...wrong.map((key) => `${key} → ${byKey.get(key)?.categoryId}`)].join(", ")
  );
}

under("timber", [
  "timber.framing.90x45.h1.2.lm",
  "timber.framing.140x45.h1.2.lm",
  "timber.structural_framing.90x45.sg8.h3.2.kd.lm",
  "timber.structural_framing.140x45.sg8.h3.2.kd.lm",
  "deck.material.treated_pine.lm",
  "deck.material.kwila.lm",
  "deck.fascia.lm",
  "deck.skirting.lm",
  "timber.pile.125x125.h5.lm",
  "timber.post.100x100.h5.lm",
  "fence.timber.post.100x100.h4",
  "fence.rail.75x50.h4",
  "fence.board.radiata_pine.150x19",
  "fence.capping.cedar.65x40",
  "fence.gate.frame.75x50.h4",
  "retaining_wall.timber.face_board.150x50.h4",
  "retaining_wall.timber.pile.h5_sed.150_175.2_4m",
  "cornice.wall.scotia.pine.lm",
  "flooring.hardwood.supply.lm",
]);
under("steel_metal", [
  "steel.framing.track.lm",
  "steel.framing.stud.lm",
  "steel.ceiling.primary_channel.lm",
  "retaining_wall.sleeper.steel_post",
  "fence.section.metal_slat.steel",
  "fence.section.metal_slat.aluminium",
  "fence.post.metal.steel",
  "fence.post.metal.aluminium",
]);
under("fence_panels", [
  "fence.section.plastic_composite",
  "fence.post.plastic_composite",
]);
under("concrete_masonry", [
  "deck.concrete.premix.20kg.bag",
  "fence.concrete.premix.20kg.bag",
  "retaining_wall.sleeper.precast",
  "retaining_wall.masonry.block.150_series",
]);
under("drainage_aggregates", [
  "retaining_wall.backfill.m3",
  "retaining_wall.drainage.sock.lm",
]);
under("trim", ["skirting.wall.lm", "cornice.wall.scotia.mdf.lm"]);

const cladding = shown.filter((item) => item.canonicalKey.startsWith("cladding."));
check(
  "Every cladding row is under Cladding",
  cladding.length > 0 && cladding.every((item) => item.categoryId === "cladding"),
  cladding.filter((item) => item.categoryId !== "cladding").map((item) => item.canonicalKey).join(", ")
);
check(
  "Cladding holds only cladding rows",
  shown
    .filter((item) => item.categoryId === "cladding")
    .every((item) => item.canonicalKey.startsWith("cladding."))
);

function isOrdinaryTimber(item: MaterialRegistryItem): boolean {
  if (item.canonicalKey.startsWith("cladding.")) return false;
  const key = item.canonicalKey;
  return (
    key.startsWith("timber.") ||
    key.startsWith("deck.material.") ||
    key === "deck.fascia.lm" ||
    key === "deck.skirting.lm" ||
    key.startsWith("fence.board.") ||
    key.startsWith("fence.capping.") ||
    key.startsWith("fence.rail.") ||
    key.startsWith("fence.timber.") ||
    key.startsWith("fence.gate.frame") ||
    key.startsWith("retaining_wall.timber.face_board") ||
    key.startsWith("retaining_wall.timber.pile")
  );
}
const timberRows = shown.filter(isOrdinaryTimber);
check(
  "Every non-cladding timber row is under Timber",
  timberRows.length > 0 && timberRows.every((item) => item.categoryId === "timber"),
  timberRows.filter((item) => item.categoryId !== "timber").map((item) => `${item.canonicalKey} → ${item.categoryId}`).join(", ")
);

const deckSkirting = byKey.get("deck.skirting.lm");
check(
  "Deck skirting says Used in: Deck",
  JSON.stringify(deckSkirting?.workAreaLabels) === JSON.stringify(["Deck"])
);
const joist = byKey.get("timber.structural_framing.90x45.sg8.h3.2.kd.lm");
check(
  "Rows keep Used in and their family",
  joist?.workAreaLabels.includes("Deck") === true &&
    joist.familyId === "deck-framing-timber" &&
    byKey.get("cladding.timber.bevelback.142x18.lm")?.familyId === "cladding-bevelback" &&
    byKey.get("sheet.plasterboard.standard.13mm.2700x1200.each")?.familyId === "gib-standard"
);

console.log("\n=== Filters ===\n");

const deckOnly = filterMaterialCategories({
  categories,
  query: "",
  status: "all",
  categoryId: "all",
  workArea: "deck",
});
check(
  "Work-area filter narrows rows but headings stay material groups",
  deckOnly.length > 0 &&
    deckOnly.every((category) =>
      category.families.every((family) =>
        [...family.ordinaryItems, ...family.legacyItems].every((item) =>
          item.workAreaTypes.includes("deck")
        )
      )
    ) &&
    deckOnly.some((category) => category.categoryId === "timber") &&
    deckOnly.some((category) => category.categoryId === "concrete_masonry") &&
    !deckOnly.some((category) => category.categoryName === "Deck")
);
const timberOnly = filterMaterialCategories({
  categories,
  query: "",
  status: "all",
  categoryId: "timber",
  workArea: "all",
});
check(
  "Category filter selects a material group",
  timberOnly.length === 1 && timberOnly[0]!.categoryName === "Timber"
);

console.log("\n=== Identity and rates unchanged ===\n");

const catalogueKeys = new Set(listMaterialsPageCatalogueEntries().map((entry) => entry.item_key));
check(
  "Every catalogue material row is still shown once",
  [...catalogueKeys].filter((key) => !NON_MATERIAL_KEYS.has(key)).every((key) => shownKeys.has(key)) &&
    shownKeys.size === shown.length
);
check(
  "Rows keep catalogue key, unit and label",
  items.every(
    (item) =>
      item.alias ||
      (item.catalogueEntry.item_key === item.canonicalKey &&
        item.catalogueEntry.unit === item.unit &&
        item.catalogueEntry.label === item.label)
  )
);

// Rate resolution reads only the item key, rate type and unit. Seed a
// company rate on every row and confirm the estimator still resolves the
// same key to that rate, wherever the row is now shown.
const seeded: RatesPageRate[] = items.map((item, index) => ({
  id: `seed-${index}`,
  item_key: item.canonicalKey,
  rate_type: item.catalogueEntry.rate_type,
  trade: item.catalogueEntry.trade ?? null,
  work_area_type: item.catalogueEntry.work_area_type ?? null,
  label: item.label,
  unit: item.unit,
  cost_rate: 100 + index,
  sell_rate: null,
  markup_percent: null,
  active: true,
})) as unknown as RatesPageRate[];
const mismatched = items.filter((item, index) => {
  const resolved = resolveRate({
    rates: seeded as unknown as OrganisationRate[],
    rateType: item.catalogueEntry.rate_type,
    itemKey: item.canonicalKey,
    unit: item.unit,
    fallbackCostRate: item.quotrBenchmarkCost ?? 0,
    organisationSettings: {
      allow_benchmark_rates: true,
      default_margin_percent: 20,
    } as never,
  });
  return resolved.itemKey !== item.canonicalKey || resolved.costRate !== 100 + index;
});
check(
  "An estimate resolves each item key to its own company rate",
  mismatched.length === 0,
  mismatched.slice(0, 5).map((item) => item.canonicalKey).join(", ")
);

const benchmarkMismatch = items.filter(
  (item) =>
    item.benchmarkKind === "direct" &&
    item.quotrBenchmarkCost !== Number(item.catalogueEntry.defaultCostRate)
);
check("Quotr benchmarks still come from the catalogue", benchmarkMismatch.length === 0);

console.log("\n=== Materials tab ===\n");

const ui = readFileSync("components/rates/MaterialsByProductFamily.tsx", "utf8");
check(
  "Category filter lists groups in MATERIAL_CATEGORY_ORDER",
  ui.includes("MATERIAL_CATEGORY_ORDER.filter")
);
check(
  "Work-area filter, status filter and Used in remain",
  ui.includes('aria-label="Filter by work area"') &&
    ui.includes('aria-label="Filter by material status"') &&
    ui.includes("Used in: ")
);

console.log(`\n${failed === 0 ? "All checks passed." : `${failed} check(s) failed.`}`);
process.exit(failed === 0 ? 0 : 1);
