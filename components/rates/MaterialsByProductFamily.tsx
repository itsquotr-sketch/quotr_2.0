"use client";

import { useMemo, useState } from "react";
import {
  COMPANY_RATE_SAVED_NOTICE,
  RateSavedNotice,
} from "@/components/rates/RateSavedNotice";
import { ChevronDown, Pencil } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatRateUnit } from "@/lib/rates/catalogue";
import { upsertRate } from "@/lib/rates/actions";
import { formatMoney } from "@/lib/rates/cost-first-presentation";
import {
  RateField,
  RateGridHeader,
  RateGridRow,
  moneyRateColumns,
  ratesFilterActionClass,
  ratesFilterControlClass,
  ratesFilterRowClass,
} from "@/components/rates/rate-row-grid";
import { RatesEmpty, RatesGroupHeader, RatesSectionHeader, RatesToolbar, ratesGroupCardClass } from "./rates-section-chrome";
import {
  MATERIAL_CATEGORY_NAMES,
  MATERIAL_CATEGORY_ORDER,
  type MaterialCategoryId,
} from "@/lib/rates/material-presentation-map";
import {
  buildMaterialRegistry,
  filterMaterialCategories,
  listMaterialWorkAreaFilterOptions,
  materialEffectiveSourceLabel,
  materialLegacyLabel,
  type MaterialFamilyGroup,
  type MaterialRegistryItem,
  type MaterialStatusFilter,
} from "@/lib/rates/material-registry";
import type { RatesPageRate } from "@/lib/rates/types";
import { cn } from "@/lib/utils";
import { plantRatesCatalogue, subcontractRatesCatalogue } from "@/lib/rates/rates-workspace-summary";
import { DEFAULT_MARGIN_PERCENT } from "@/lib/estimate/constants";
import {
  RateEditDialog,
  parseOptionalNumber,
  type RateEditValues,
} from "./RateEditDialog";

type MaterialsByProductFamilyProps = {
  rates: RatesPageRate[];
  readOnly?: boolean;
  companyGrossMarginPercent?: number;
  onRatesChange: (rates: RatesPageRate[]) => void;
  focusItemKey?: string | null;
  returnHref?: string | null;
};

const NON_MATERIAL_KEYS: ReadonlySet<string> = new Set(
  [...subcontractRatesCatalogue(), ...plantRatesCatalogue()].map((entry) => entry.item_key)
);

const STATUS_OPTIONS: { value: MaterialStatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "customised", label: "Customised" },
  { value: "benchmark", label: "Quotr benchmark" },
  { value: "pricing_required", label: "Pricing Required" },
];


function familySummary(family: MaterialFamilyGroup): string {
  const parts = [
    `${family.variantCount} variant${family.variantCount === 1 ? "" : "s"}`,
  ];
  if (family.statusSummary) parts.push(family.statusSummary);
  return parts.join(" · ");
}

export function MaterialsByProductFamily({
  rates,
  readOnly = false,
  companyGrossMarginPercent = DEFAULT_MARGIN_PERCENT,
  onRatesChange,
  focusItemKey = null,
  returnHref = null,
}: MaterialsByProductFamilyProps) {
  const [query, setQuery] = useState(focusItemKey ?? "");
  const [status, setStatus] = useState<MaterialStatusFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [workAreaFilter, setWorkAreaFilter] = useState("all");
  const [openCategories, setOpenCategories] = useState<Record<string, boolean>>(
    {}
  );
  const [openFamilies, setOpenFamilies] = useState<Record<string, boolean>>({});
  const [editingKey, setEditingKey] = useState<string | null>(focusItemKey);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [showKeys, setShowKeys] = useState(false);

  const { categories: allCategories, items: allItems } = useMemo(
    () =>
      buildMaterialRegistry({
        rates,
        editable: !readOnly,
        // UI v5: supply-and-install subbie items and hire live in their own
        // sections, so Materials and its tab count agree.
        excludeKeys: NON_MATERIAL_KEYS,
      }),
    [rates, readOnly]
  );

  const filteredCategories = useMemo(
    () =>
      filterMaterialCategories({
        categories: allCategories,
        query,
        status,
        categoryId: categoryFilter,
        workArea: workAreaFilter,
      }),
    [allCategories, query, status, categoryFilter, workAreaFilter]
  );

  // Material-group headings in their fixed order; groups with no rows are left out.
  const categoryOptions = useMemo<MaterialCategoryId[]>(() => {
    const present = new Set(allCategories.map((category) => category.categoryId));
    return MATERIAL_CATEGORY_ORDER.filter((id) => present.has(id));
  }, [allCategories]);

  const workAreaOptions = useMemo(
    () => listMaterialWorkAreaFilterOptions(allItems),
    [allItems]
  );

  const rateMap = useMemo(
    () => new Map(rates.map((rate) => [rate.item_key, rate])),
    [rates]
  );

  const editingItem =
    allItems.find((item) => item.canonicalKey === editingKey) ?? null;

  const searching =
    query.trim().length > 0 ||
    status !== "all" ||
    categoryFilter !== "all" ||
    workAreaFilter !== "all";

  function setAllExpanded(expanded: boolean) {
    const nextCategories: Record<string, boolean> = {};
    const nextFamilies: Record<string, boolean> = {};
    for (const category of filteredCategories) {
      nextCategories[category.categoryId] = expanded;
      for (const family of category.families) {
        nextFamilies[`${category.categoryId}::${family.familyId}`] = expanded;
      }
    }
    setOpenCategories(nextCategories);
    setOpenFamilies(nextFamilies);
  }

  async function handleSave(values: RateEditValues): Promise<boolean> {
    if (!editingItem) return false;
    setSaving(true);
    setNotice(null);
    const existing = rateMap.get(editingItem.canonicalKey);
    const cost = parseOptionalNumber(values.cost_rate);
    const sell =
      values.sellMode === "derived"
        ? null
        : parseOptionalNumber(values.sell_rate);
    const result = await upsertRate({
      id: existing?.id,
      item_key: editingItem.catalogueEntry.item_key,
      rate_type: editingItem.catalogueEntry.rate_type,
      trade: editingItem.catalogueEntry.trade,
      work_area_type: editingItem.catalogueEntry.work_area_type,
      label: editingItem.catalogueEntry.label,
      unit: editingItem.catalogueEntry.unit,
      cost_rate: cost,
      sell_rate: sell,
      markup_percent: parseOptionalNumber(values.markup_percent),
      active: values.active,
    });
    setSaving(false);
    if (result.error) {
      setNotice(result.error);
      return false;
    }
    if (result.rate) {
      const nextRates = existing
        ? rates.map((rate) =>
            rate.id === result.rate!.id ? result.rate! : rate
          )
        : [...rates, result.rate];
      onRatesChange(nextRates);
      setNotice(
        returnHref
          ? COMPANY_RATE_SAVED_NOTICE
          : "Regenerate an estimate to apply updated rates."
      );
      setOpenCategories((prev) => ({
        ...prev,
        [editingItem.categoryId]: true,
      }));
      setOpenFamilies((prev) => ({
        ...prev,
        [`${editingItem.categoryId}::${editingItem.familyId}`]: true,
      }));
    }
    return true;
  }

  const categoryCount = filteredCategories.length;
  const totalPricingRequired = allCategories.reduce(
    (sum, category) => sum + category.pricingRequiredCount,
    0
  );
  const familyCount = filteredCategories.reduce(
    (sum, category) => sum + category.familyCount,
    0
  );
  const variantCount = filteredCategories.reduce(
    (sum, category) => sum + category.variantCount,
    0
  );

  return (
    <div className="space-y-3" data-materials-by-product-family>
      <RatesSectionHeader
        title="Materials"
        description="Exact products, from category to the variant an estimate uses. Your rate is used first; a Quotr benchmark fills the gap where one exists."
      />

      <RatesToolbar
        query={query}
        onQuery={setQuery}
        placeholder="Search e.g. GIB, H3.2, kwila"
        searchLabel="Search materials"
        needCount={totalPricingRequired}
        needOn={status === "pricing_required"}
        onNeedToggle={() => setStatus(status === "pricing_required" ? "all" : "pricing_required")}
        moreSummary={`${categoryCount} categor${categoryCount === 1 ? "y" : "ies"} · ${familyCount} famil${familyCount === 1 ? "y" : "ies"} · ${variantCount} variant${variantCount === 1 ? "" : "s"}`}
      >
        <div className={ratesFilterRowClass}>
          <select
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
            aria-label="Filter by category"
            className={ratesFilterControlClass}
          >
            <option value="all">All categories</option>
            {categoryOptions.map((id) => (
              <option key={id} value={id}>
                {MATERIAL_CATEGORY_NAMES[id]}
              </option>
            ))}
          </select>
          <select
            value={workAreaFilter}
            onChange={(event) => setWorkAreaFilter(event.target.value)}
            aria-label="Filter by work area"
            className={ratesFilterControlClass}
          >
            <option value="all">All work areas</option>
            {workAreaOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value as MaterialStatusFilter)}
            aria-label="Filter by material status"
            className={ratesFilterControlClass}
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <div className="flex gap-2 sm:col-span-2 lg:contents">
            <Button type="button" variant="outline" size="touch" className={ratesFilterActionClass} onClick={() => setAllExpanded(true)}>
              Expand all
            </Button>
            <Button type="button" variant="outline" size="touch" className={ratesFilterActionClass} onClick={() => setAllExpanded(false)}>
              Collapse all
            </Button>
          </div>
        </div>
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          <input type="checkbox" checked={showKeys} onChange={(event) => setShowKeys(event.target.checked)} className="size-4" />
          Show technical keys
        </label>
      </RatesToolbar>

      <RateSavedNotice notice={notice} returnHref={returnHref} />

      {filteredCategories.length === 0 ? (
        <RatesEmpty
          needOn={status === "pricing_required"}
          onShowAll={() => setStatus("all")}
          noMatch="No material rates match this search or filter."
          allPricedTitle="Every material has a price"
        />
      ) : (
        <div className="space-y-2">
          {filteredCategories.map((category) => {
            const open =
              searching || Boolean(openCategories[category.categoryId]);
            const panelId = `materials-category-panel-${category.categoryId}`;
            const headerId = `materials-category-header-${category.categoryId}`;
            return (
              <section
                key={category.categoryId}
                className={ratesGroupCardClass}
                data-materials-category={category.categoryId}
              >
                <RatesGroupHeader
                  id={headerId}
                  controls={panelId}
                  open={open}
                  onToggle={() =>
                    setOpenCategories((prev) => ({
                      ...prev,
                      [category.categoryId]: !open,
                    }))
                  }
                  title={category.categoryName}
                  count={category.variantCount}
                  noun={["variant", "variants"]}
                  yours={category.customisedCount}
                  need={category.pricingRequiredCount}
                />

                {open ? (
                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={headerId}
                    className="space-y-2 border-t border-border/60 px-2 py-2 sm:px-3 sm:py-3"
                  >
                    {category.families.map((family) => {
                      const familyKey = `${category.categoryId}::${family.familyId}`;
                      const familyOpen =
                        searching || Boolean(openFamilies[familyKey]);
                      const familyPanelId = `materials-family-panel-${category.categoryId}-${family.familyId}`;
                      const familyHeaderId = `materials-family-header-${category.categoryId}-${family.familyId}`;
                      return (
                        <div
                          key={family.familyId}
                          className="rounded-md border border-border/50"
                          data-materials-family={family.familyId}
                        >
                          <h4 className="m-0">
                            <button
                              type="button"
                              id={familyHeaderId}
                              aria-expanded={familyOpen}
                              aria-controls={familyPanelId}
                              className="flex min-h-11 w-full items-start gap-2 px-3 py-2.5 text-left"
                              onClick={() =>
                                setOpenFamilies((prev) => ({
                                  ...prev,
                                  [familyKey]: !familyOpen,
                                }))
                              }
                            >
                              <ChevronDown
                                className={cn(
                                  "mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform",
                                  familyOpen ? "rotate-0" : "-rotate-90"
                                )}
                                aria-hidden
                              />
                              <span className="min-w-0 flex-1">
                                <span className="block text-sm font-medium">
                                  {family.familyName}
                                </span>
                                {family.familyDescription ? (
                                  <span className="mt-0.5 block text-xs text-muted-foreground">
                                    {family.familyDescription}
                                  </span>
                                ) : null}
                                <span className="mt-0.5 block text-xs text-muted-foreground">
                                  {familySummary(family)}
                                </span>
                              </span>
                            </button>
                          </h4>

                          {familyOpen ? (
                            <div
                              id={familyPanelId}
                              role="region"
                              aria-labelledby={familyHeaderId}
                              className="border-t border-border/50 px-3 py-2"
                            >
                              <MaterialVariantsList
                                items={family.ordinaryItems}
                                layout={family.variantLayout}
                                showKeys={showKeys}
                                readOnly={readOnly}
                                onEdit={(item) => {
                                  setEditingKey(item.canonicalKey);
                                  setNotice(null);
                                }}
                              />
                              {family.legacyItems.length > 0 ? (
                                <details className="mt-2 rounded-md border border-dashed border-border/70 px-3 py-2">
                                  <summary className="cursor-pointer text-xs font-medium text-muted-foreground">
                                    Legacy / Advanced ({family.legacyItems.length})
                                    — kept for earlier estimates
                                  </summary>
                                  <div className="mt-2">
                                    <MaterialVariantsList
                                      items={family.legacyItems}
                                      layout={family.variantLayout}
                                      showKeys={showKeys}
                                      readOnly={readOnly}
                                      legacy
                                      onEdit={(item) => {
                                        setEditingKey(item.canonicalKey);
                                        setNotice(null);
                                      }}
                                    />
                                  </div>
                                </details>
                              ) : null}
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                ) : null}
              </section>
            );
          })}
        </div>
      )}

      {editingItem && !readOnly ? (
        <RateEditDialog
          key={`${editingItem.canonicalKey}-${rateMap.get(editingItem.canonicalKey)?.id ?? "new"}`}
          open={Boolean(editingItem)}
          onOpenChange={(open) => {
            if (!open) setEditingKey(null);
          }}
          catalogueEntry={editingItem.catalogueEntry}
          existingRate={rateMap.get(editingItem.canonicalKey) ?? null}
          companyGrossMarginPercent={companyGrossMarginPercent}
          onSave={handleSave}
          saving={saving}
        />
      ) : null}
    </div>
  );
}

function MaterialVariantsList({
  items,
  layout,
  showKeys,
  readOnly,
  legacy = false,
  onEdit,
}: {
  items: MaterialRegistryItem[];
  layout: MaterialFamilyGroup["variantLayout"];
  showKeys: boolean;
  readOnly: boolean;
  legacy?: boolean;
  onEdit: (item: MaterialRegistryItem) => void;
}) {
  if (items.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">No variants in this group.</p>
    );
  }

  const attrLabel =
    layout === "sheet"
      ? "Thickness / sheet"
      : layout === "framing"
        ? "Section / grade"
        : "Variant";

  return (
    <div className="min-w-0 overflow-hidden" data-rates-compact-list>
      {/* UI v5: same four columns as Labour, Subcontract and Plant. */}
      <RateGridHeader
        columns={moneyRateColumns}
        labels={[
          { text: attrLabel },
          { text: "Your cost", align: "end" },
          { text: "Quotr benchmark", align: "end" },
          { text: "Action", align: "end" },
        ]}
      />
      {items.map((item) => {
        const statusLabel =
          item.effectiveSource === "pricing_required"
            ? "Pricing Required"
            : materialEffectiveSourceLabel(
                item.effectiveSource,
                item.benchmarkKind
              );
        const legacyLabel = materialLegacyLabel(item.legacyKind);
        const primary =
          layout === "sheet"
            ? [item.thickness, item.sheetSize].filter(Boolean).join(" · ") ||
              item.label
            : layout === "framing"
              ? [item.section, item.gradeTreatment].filter(Boolean).join(" · ") ||
                item.label
              : item.colourType || item.label;
        return (
          <RateGridRow
            key={item.canonicalKey}
            columns={moneyRateColumns}
            className="sm:grid sm:grid-cols-1"
            data-materials-key={item.canonicalKey}
            data-materials-legacy={legacy ? "true" : "false"}
            data-materials-benchmark={item.benchmarkKind}
          >
            <div className="min-w-0">
              <p className="text-sm font-semibold leading-snug">{primary}</p>
              <p className="text-xs text-muted-foreground">
                per {formatRateUnit(item.unit)}
                {" · "}
                <span className={item.effectiveSource === "pricing_required" ? "font-semibold text-warning" : undefined}>{statusLabel}</span>
              </p>
              {primary !== item.label ? (
                <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                  {item.label}
                </p>
              ) : null}
              {item.workAreaLabels.length > 0 ? (
                <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                  Used in: {item.workAreaLabels.join(", ")}
                </p>
              ) : null}
              {item.benchmarkKind === "derived" && item.derivedHint ? (
                <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                  {item.derivedHint}
                </p>
              ) : null}
              {item.aliasOfKey ? (
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Alias of {item.aliasOfKey}
                </p>
              ) : null}
              {showKeys ? (
                <p className="mt-0.5 break-all font-mono text-[10px] text-muted-foreground/80">
                  {item.canonicalKey}
                </p>
              ) : null}
              {legacy && legacyLabel ? (
                <Badge variant="outline" className="mt-1 w-fit text-[10px]">
                  {legacyLabel}
                </Badge>
              ) : null}
            </div>
            <RateField label="Your cost" align="end" attention={item.effectiveSource === "pricing_required"}>
              {formatMoney(item.companyOverride)}
              <span className="sr-only">Your rate</span>
            </RateField>
            <RateField label="Quotr benchmark" align="end">
              <span className={item.companyOverride != null ? "text-muted-foreground" : undefined}>{formatMoney(item.quotrBenchmarkCost)}</span>
            </RateField>
            <div className="flex min-h-11 items-center justify-between gap-2 lg:min-h-0 lg:flex-col lg:items-stretch">
              <span className="text-xs text-muted-foreground lg:sr-only">
                Action
              </span>
              {readOnly ? (
                <span className="text-sm text-muted-foreground">—</span>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="touch"
                  className="h-11 min-h-11 lg:h-9 lg:min-h-9 lg:w-full"
                  onClick={() => onEdit(item)}
                >
                  <Pencil className="mr-1 size-3.5" />
                  {item.companyOverride != null ? "Edit" : "Add"}
                </Button>
              )}
            </div>
          </RateGridRow>
        );
      })}
    </div>
  );
}
