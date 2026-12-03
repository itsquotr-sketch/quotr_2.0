"use client";

/**
 * UI v5 Estimate board (owner-approved overhaul 2026-11-26), following the mock:
 * All / Materials / Labour / Subbies filter, work-area cards with cost, price
 * and hours, expandable lines (item · cost · price · margin), and a line panel.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronDown, ChevronRight, Plus, Search } from "lucide-react";
import { formatCurrencyCents } from "@/components/assistant/format";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  boardPricing,
  filterBoard,
  type BoardArea,
  type BoardFilter,
  type BoardLine,
} from "@/lib/estimate/board-model";
import { cn } from "@/lib/utils";

const FILTERS: { id: BoardFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "materials", label: "Materials" },
  { id: "labour", label: "Labour" },
  { id: "subbies", label: "Subbies" },
];

function money(value: number | null): string {
  return value == null ? "—" : formatCurrencyCents(value);
}

function pct(value: number | null): string | null {
  return value == null ? null : `${value.toFixed(1)}%`;
}

function hoursLabel(value: number): string {
  return `${value.toFixed(1)} h`;
}

/**
 * "Take me to it" from a review item (UI v5, 2026-12-02). The overview and
 * the board are siblings, so the review button sends this event and the
 * board opens the matching line's panel (price and edit) and highlights it.
 */
export const OPEN_BOARD_LINE_EVENT = "quotr:open-board-line";
export type OpenBoardLineDetail = {
  readonly lineId?: string | null;
  readonly areaId?: string | null;
  /** Line name from a review item, matched without case or spacing. */
  readonly name?: string | null;
  /** Pick the first line that still needs a price. */
  readonly needsPrice?: boolean;
};
export function openBoardLine(detail: OpenBoardLineDetail) {
  window.dispatchEvent(new CustomEvent<OpenBoardLineDetail>(OPEN_BOARD_LINE_EVENT, { detail }));
}

function findBoardLine(areas: readonly BoardArea[], detail: OpenBoardLineDetail): BoardLine | null {
  const lines = areas.flatMap((area) => area.lines);
  if (detail.lineId) {
    const exact = lines.find((line) => line.id === detail.lineId);
    if (exact) return exact;
  }
  const scoped = detail.areaId ? lines.filter((line) => line.areaId === detail.areaId) : lines;
  const norm = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  if (detail.name) {
    const want = norm(detail.name);
    const named =
      scoped.find((line) => norm(line.name) === want) ??
      scoped.find((line) => norm(line.name).includes(want) || want.includes(norm(line.name)));
    if (named) return named;
  }
  if (detail.needsPrice) {
    return scoped.find((line) => line.needsPrice) ?? lines.find((line) => line.needsPrice) ?? null;
  }
  return null;
}

export type EstimateBoardProps = {
  areas: readonly BoardArea[];
  initialFilter?: BoardFilter;
  /** Open and scroll to this work area (e.g. from a review item). */
  focusAreaId?: string | null;
  onFocusApplied?: () => void;
  /** Extra panel content for a line (productivity review, price recovery, editing). */
  renderLineActions?: (line: BoardLine, close: () => void) => ReactNode;
  /** Adds a line to a work area; resolves to the new board line id to open. */
  onAddLine?: (areaId: string) => Promise<string | null>;
  /** "On the quote" text with its editor (Edit / Save / generate). */
  renderQuoteText?: (area: BoardArea) => ReactNode;
};

export function EstimateBoard({
  areas,
  initialFilter = "all",
  focusAreaId = null,
  onFocusApplied,
  renderLineActions,
  onAddLine,
  renderQuoteText,
}: EstimateBoardProps) {
  const [adding, setAdding] = useState<string | null>(null);
  const [filter, setFilter] = useState<BoardFilter>(initialFilter);
  const [areaId, setAreaId] = useState("");
  const [query, setQuery] = useState("");
  const [closed, setClosed] = useState<ReadonlySet<string>>(() => new Set());
  const [openLineId, setOpenLineId] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [flashLineId, setFlashLineId] = useState<string | null>(null);
  const areasRef = useRef(areas);
  useEffect(() => {
    areasRef.current = areas;
  }, [areas]);

  useEffect(() => {
    const onOpen = (event: Event) => {
      const detail = (event as CustomEvent<OpenBoardLineDetail>).detail ?? {};
      const line = findBoardLine(areasRef.current, detail);
      const areaTarget = line?.areaId ?? detail.areaId ?? null;
      // Clear anything that could hide the line, and open its work area.
      setFilter("all");
      setAreaId("");
      setQuery("");
      if (areaTarget) {
        setClosed((current) => {
          if (!current.has(areaTarget)) return current;
          const next = new Set(current);
          next.delete(areaTarget);
          return next;
        });
      }
      window.requestAnimationFrame(() => {
        const node = line
          ? rootRef.current?.querySelector<HTMLElement>(`[data-board-line="${CSS.escape(line.id)}"]`)
          : areaTarget
            ? rootRef.current?.querySelector<HTMLElement>(`[data-board-area="${CSS.escape(areaTarget)}"]`)
            : null;
        node?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
      if (line) {
        setFlashLineId(line.id);
        // Let the scroll land first so the builder sees where the line lives.
        window.setTimeout(() => setOpenLineId(line.id), 350);
        if (line.needsPrice) {
          // The fix is the cost: put the cursor there, ready to type.
          window.setTimeout(() => {
            const panel = document.querySelector("[data-board-line-panel]");
            const label = [...(panel?.querySelectorAll("label") ?? [])].find((node) =>
              /^cost rate/i.test(node.textContent?.trim() ?? "")
            );
            const field = label?.htmlFor ? document.getElementById(label.htmlFor) : label?.querySelector("input");
            if (field instanceof HTMLInputElement) {
              field.focus({ preventScroll: true });
              field.select();
            }
          }, 800);
        }
        window.setTimeout(() => setFlashLineId((current) => (current === line.id ? null : current)), 2400);
      }
    };
    window.addEventListener(OPEN_BOARD_LINE_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_BOARD_LINE_EVENT, onOpen);
  }, []);

  const visible = useMemo(() => filterBoard(areas, filter, areaId, query), [areas, filter, areaId, query]);
  const openLine = useMemo(
    () => areas.flatMap((area) => area.lines).find((line) => line.id === openLineId) ?? null,
    [areas, openLineId]
  );

  useEffect(() => {
    if (!focusAreaId) return;
    const node = rootRef.current?.querySelector<HTMLElement>(`[data-board-area="${CSS.escape(focusAreaId)}"]`);
    node?.scrollIntoView({ behavior: "smooth", block: "start" });
    onFocusApplied?.();
  }, [focusAreaId, onFocusApplied]);

  const toggle = (id: string) =>
    setClosed((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div ref={rootRef} className="min-w-0 space-y-3" data-estimate-board>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center" data-estimate-board-tools>
        <div
          role="radiogroup"
          aria-label="Show"
          className="grid grid-cols-4 gap-1 rounded-xl bg-muted p-1 sm:inline-flex sm:w-fit"
          data-estimate-board-filter
        >
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={filter === item.id}
              className={cn(
                "min-h-10 rounded-lg px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                filter === item.id ? "bg-card text-foreground shadow-sm" : "text-foreground/70 hover:text-foreground"
              )}
              onClick={() => setFilter(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2 sm:flex sm:flex-1">
          {areas.length > 1 ? (
            <select
              aria-label="Work area"
              value={areaId}
              onChange={(event) => setAreaId(event.target.value)}
              className="min-h-11 rounded-lg border border-border bg-card px-3 text-sm sm:w-48"
            >
              <option value="">All work areas</option>
              {areas.map((area) => (
                <option key={area.id} value={area.id}>
                  {area.name}
                </option>
              ))}
            </select>
          ) : null}
          <label className={cn("relative min-w-0 sm:flex-1", areas.length > 1 ? "" : "col-span-2")}>
            <span className="sr-only">Search lines</span>
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-foreground/50" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search lines"
              className="min-h-11 w-full rounded-lg border border-border bg-card pr-3 pl-9 text-base sm:text-sm"
            />
          </label>
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card px-4 py-8 text-center" data-estimate-board-empty>
          <p className="font-semibold">No lines match</p>
          <p className="mt-1 text-sm text-foreground/70">Try another filter, work area or search.</p>
          <button
            type="button"
            className="mt-3 min-h-11 rounded-lg border border-border px-4 text-sm font-semibold"
            onClick={() => {
              setFilter("all");
              setAreaId("");
              setQuery("");
            }}
          >
            Show everything
          </button>
        </div>
      ) : (
        visible.map((area) => {
          // A focused area always shows open (no state change needed).
          const open = !closed.has(area.id) || area.id === focusAreaId;
          const panelId = `board-area-${area.id}`;
          return (
            <section
              key={area.id}
              className="overflow-hidden rounded-2xl border border-border/70 bg-card"
              data-board-area={area.id}
            >
              <button
                type="button"
                className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3 px-4 py-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-5"
                aria-expanded={open}
                aria-controls={panelId}
                onClick={() => toggle(area.id)}
              >
                <span className="pt-1 text-foreground/60">
                  {open ? <ChevronDown className="size-4" aria-hidden /> : <ChevronRight className="size-4" aria-hidden />}
                </span>
                <span className="min-w-0">
                  <span className="block break-words text-lg font-semibold leading-6 tracking-tight">{area.name}</span>
                  <span className="mt-0.5 block text-sm text-foreground/70 tabular-nums">
                    {area.lines.length} line{area.lines.length === 1 ? "" : "s"}
                    {area.hours > 0 ? ` · ${hoursLabel(area.hours)}` : ""}
                    {area.needsPriceCount > 0 ? (
                      <span className="font-semibold text-warning"> · {area.needsPriceCount} need a price</span>
                    ) : null}
                  </span>
                  {open && area.spec ? (
                    <span className="mt-0.5 block break-words text-sm text-foreground/70">{area.spec}</span>
                  ) : null}
                </span>
                <span className="text-right text-sm leading-6 tabular-nums">
                  <span className="block text-foreground/70">
                    Cost <span className="text-foreground">{money(area.cost)}</span>
                  </span>
                  <span className="block text-foreground/70">
                    Price <span className="font-semibold text-foreground">{money(area.price)}</span>
                  </span>
                </span>
              </button>

              {open ? (
                <div id={panelId}>
                  {renderQuoteText ? (
                    <div className="border-t border-border/70 bg-muted/30 px-4 py-3 sm:px-5" data-board-quote-text>
                      {renderQuoteText(area)}
                    </div>
                  ) : area.quoteText ? (
                    <div className="border-t border-border/70 bg-muted/30 px-4 py-3 sm:px-5" data-board-quote-text>
                      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-foreground/70">On the quote</p>
                      <p className="mt-1 line-clamp-2 text-sm leading-6 sm:line-clamp-none">{area.quoteText}</p>
                    </div>
                  ) : null}
                  <div className="hidden grid-cols-[minmax(0,1fr)_7.5rem_9rem_1.5rem] gap-3 border-t border-border/70 px-5 py-2 text-xs font-semibold uppercase tracking-[0.08em] text-foreground/60 md:grid">
                    <span>Item</span>
                    <span className="text-right">Cost</span>
                    <span className="text-right">Price · margin</span>
                    <span />
                  </div>
                  <ul className="divide-y divide-border/70 border-t border-border/70">
                    {area.lines.map((line) => (
                      <li key={line.id}>
                        <BoardLineRow
                          line={line}
                          flash={flashLineId === line.id}
                          onOpen={() => setOpenLineId(line.id)}
                        />
                      </li>
                    ))}
                  </ul>
                  {onAddLine ? (
                    <div className="border-t border-border/70 px-4 py-2 sm:px-5">
                      <button
                        type="button"
                        className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-foreground/80 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
                        disabled={adding != null}
                        data-board-add-line={area.id}
                        onClick={async () => {
                          setAdding(area.id);
                          try {
                            const id = await onAddLine(area.id);
                            if (id) setOpenLineId(id);
                          } finally {
                            setAdding(null);
                          }
                        }}
                      >
                        <Plus className="size-4" aria-hidden />
                        {adding === area.id ? "Adding…" : "Add line"}
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </section>
          );
        })
      )}

      <Sheet open={openLine != null} onOpenChange={(next) => (next ? null : setOpenLineId(null))}>
        <SheetContent
          side="right"
          className="w-full overflow-y-auto data-[side=right]:w-full data-[side=right]:max-w-md"
          data-board-line-panel
        >
          {openLine ? (
            <>
              <SheetHeader className="pb-2">
                <SheetTitle className="text-lg">{openLine.name}</SheetTitle>
                <SheetDescription>
                  {openLine.areaName} · {openLine.kindLabel}
                </SheetDescription>
              </SheetHeader>
              <div className="space-y-5 px-6 pb-6">
                <LinePricedSummary line={openLine} />
                {renderLineActions?.(openLine, () => setOpenLineId(null))}
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function LineTag({ line }: { line: BoardLine }) {
  const pricing = boardPricing(line);
  if (line.removed) {
    return (
      <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-semibold text-destructive" data-board-line-deleted>
        Deleted
      </span>
    );
  }
  if (line.needsPrice) {
    return <span className="rounded-full bg-warning-soft px-2 py-0.5 text-xs font-semibold text-warning">Needs a price</span>;
  }
  if (pricing.excluded) {
    return <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-foreground/70">Not included</span>;
  }
  if (pricing.optional) {
    return (
      <span className="rounded-full border border-sky-700/40 bg-sky-50 px-2 py-0.5 text-xs font-semibold text-sky-800">
        Optional extra
      </span>
    );
  }
  return null;
}

function BoardLineRow({ line, flash = false, onOpen }: { line: BoardLine; flash?: boolean; onOpen: () => void }) {
  const margin = pct(line.marginPercent);
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        "grid w-full grid-cols-[minmax(0,1fr)_1.5rem] items-center gap-x-3 px-4 py-3 text-left hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-5 md:grid-cols-[minmax(0,1fr)_7.5rem_9rem_1.5rem]",
        line.needsPrice && "bg-warning-soft/30",
        line.removed && "opacity-70",
        // Reached from a review item: a short orange pulse marks the line.
        flash && "ring-2 ring-inset ring-brand-orange bg-brand-orange/10 transition-colors duration-700"
      )}
      data-board-line={line.id}
      data-board-line-kind={line.kind}
      aria-label={`${line.name}: open line details`}
    >
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-2 text-sm font-semibold leading-5">
          <span
            className={cn(
              "break-words [overflow-wrap:anywhere]",
              (boardPricing(line).excluded || line.removed) && "line-through text-foreground/60"
            )}
          >
            {line.name}
          </span>
          <LineTag line={line} />
        </span>
        <span className="mt-0.5 block break-words text-xs leading-5 text-foreground/70 tabular-nums">
          {[line.working, line.source].filter(Boolean).join(" · ")}
        </span>
        {/* Phone: cost left, price + margin right, as in the mock. */}
        <span className="mt-1.5 flex items-baseline justify-between gap-3 text-sm tabular-nums md:hidden">
          <span className="text-foreground/70">{line.removed ? "Not in the price" : `Cost ${money(line.cost)}`}</span>
          <span>
            <span className="font-semibold">{money(line.price)}</span>
            {margin ? <span className="ml-1.5 text-xs text-foreground/70">{margin}</span> : null}
          </span>
        </span>
      </span>
      <span className="hidden text-right text-sm tabular-nums md:block">{money(line.cost)}</span>
      <span className="hidden text-right tabular-nums md:block">
        <span className="block text-sm font-semibold">{money(line.price)}</span>
        {margin ? <span className="block text-xs text-foreground/70">{margin}</span> : null}
      </span>
      <ChevronRight className="size-4 text-foreground/50" aria-hidden />
    </button>
  );
}

function LinePricedSummary({ line }: { line: BoardLine }) {
  const margin = pct(line.marginPercent);
  const profit = line.cost != null && line.price != null ? line.price - line.cost : null;
  return (
    <section aria-label="How this line is priced" data-board-line-summary>
      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-foreground/70">How this line is priced</p>
      <dl className="mt-2 divide-y divide-border/70 text-sm">
        <div className="flex items-baseline justify-between gap-3 py-2">
          <dt className="font-medium tabular-nums">{line.working || "—"}</dt>
          <dd className="text-right text-xs text-foreground/70">{line.source ?? ""}</dd>
        </div>
        {line.hours != null && line.kind === "labour" ? (
          <div className="flex items-baseline justify-between gap-3 py-2">
            <dt className="text-foreground/75">Labour hours</dt>
            <dd className="font-medium tabular-nums">{hoursLabel(line.hours)}</dd>
          </div>
        ) : null}
        <div className="flex items-baseline justify-between gap-3 py-2">
          <dt className="flex items-center gap-2 font-semibold">
            Cost to you
            <span className="rounded bg-foreground px-1.5 py-0.5 text-[10px] font-semibold text-background">Internal</span>
          </dt>
          <dd className="font-semibold tabular-nums">{line.removed ? "Deleted" : line.needsPrice ? "Needs a price" : money(line.cost)}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-3 py-2">
          <dt className="font-semibold">Client price ex GST</dt>
          <dd className="font-semibold tabular-nums">{money(line.price)}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-3 py-2">
          <dt className="text-foreground/75">Margin on this line</dt>
          <dd className="tabular-nums text-foreground/75">
            {margin ? `${margin}${profit != null ? ` · ${money(profit)}` : ""}` : "—"}
          </dd>
        </div>
      </dl>
    </section>
  );
}
