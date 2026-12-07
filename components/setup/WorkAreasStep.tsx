"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useContinueSubmit } from "./use-continue-submit";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  saveOrganisationWorkAreas,
  savePrimaryWorkAreas,
} from "@/lib/setup/actions";
import { SCOPE_CATALOGUE, SCOPE_CATEGORIES } from "@/lib/scopes/catalogue";
import { getFirstRunPrimaryWorkAreas } from "@/lib/setup/first-run-work-areas";
import {
  FIRST_RUN_LABOUR_PATH,
  FIRST_RUN_TAX_PATH,
} from "@/lib/setup/first-run-stage";
import { ScopeSelectionCard } from "./ScopeSelectionCard";
import {
  Bath,
  BrickWall,
  Columns3,
  CookingPot,
  Fence,
  Hammer,
  LayoutGrid,
  PaintRoller,
  PanelsTopLeft,
  Rows3,
  type LucideIcon,
} from "lucide-react";

const WORK_AREA_ICONS: Record<string, LucideIcon> = {
  deck: Rows3,
  fence: Fence,
  retaining_wall: BrickWall,
  bathroom: Bath,
  kitchen: CookingPot,
  pergola: Columns3,
  internal_walls: PanelsTopLeft,
  flooring: LayoutGrid,
  painting: PaintRoller,
  demolition: Hammer,
};
import { OnboardingActions, OnboardingSurface } from "./OnboardingSurface";
import type { SetupState } from "./types";

export type WorkAreasStepMode = "first-run" | "improve";

type WorkAreasStepProps = {
  state: SetupState;
  mode?: WorkAreasStepMode;
  /** Called after a successful save — stay in Setup (do not force Dashboard). */
  onSaved?: () => void;
  /** Skip without writing preferences. Improve mode only. */
  onSkip?: () => void;
};

/**
 * Initial selections: only persisted user choices count as preferences.
 * Catalogue defaultEnabled must not silently claim company preference.
 */
function getInitialSelections(
  state: SetupState,
  catalogueTypes: string[]
): Record<string, boolean> {
  const saved = new Map(
    state.workAreas.map((area) => [area.work_area_type, area.enabled])
  );

  return Object.fromEntries(
    catalogueTypes.map((type) => [
      type,
      saved.has(type) ? Boolean(saved.get(type)) : false,
    ])
  );
}

export function WorkAreasStep({
  state,
  mode = "improve",
  onSaved,
  onSkip,
}: WorkAreasStepProps) {
  const router = useRouter();
  const isFirstRun = mode === "first-run";
  const catalogue = useMemo(
    () => (isFirstRun ? getFirstRunPrimaryWorkAreas() : [...SCOPE_CATALOGUE]),
    [isFirstRun]
  );

  const [selections, setSelections] = useState<Record<string, boolean>>(() =>
    getInitialSelections(
      state,
      catalogue.map((item) => item.type)
    )
  );
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const { saving, run } = useContinueSubmit();

  const scopesByCategory = useMemo(() => {
    return SCOPE_CATEGORIES.map((category) => ({
      category,
      scopes: catalogue.filter((item) => item.category === category),
    })).filter((group) => group.scopes.length > 0);
  }, [catalogue]);

  const selectedCount = useMemo(
    () => Object.values(selections).filter(Boolean).length,
    [selections]
  );

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (isFirstRun && selectedCount < 1) {
      setError("Choose at least one kind of work you usually price.");
      return;
    }

    const payload = {
      selections: Object.entries(selections).map(([work_area_type, enabled]) => ({
        work_area_type,
        enabled,
      })),
    };

    const result = await run(
      () =>
        isFirstRun ? savePrimaryWorkAreas(payload) : saveOrganisationWorkAreas(payload),
      isFirstRun
    );
    if (!result) return;

    if (result.error) {
      setError(result.error);
      return;
    }

    if (isFirstRun) {
      router.push(FIRST_RUN_LABOUR_PATH);
      return;
    }

    setSuccess(
      selectedCount > 0
        ? "Work type preferences saved."
        : "Preferences cleared. Quotr can still estimate any supported work type."
    );
    onSaved?.();
  }

  if (isFirstRun) {
    return (
      <OnboardingSurface
        mode="work"
        title="What do you price most?"
        description="Tap all that fit. Quotr asks sharper questions for these. You can still price any supported work later."
      >
        <form data-onboarding-form onSubmit={handleSubmit}>
          {error ? (
            <p
              role="alert"
              data-onboarding-field-error="selections"
              className="mb-3 text-sm text-destructive"
            >
              {error}
            </p>
          ) : null}
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Work you price">
            {catalogue.map((scope) => {
              const selected = selections[scope.type] ?? false;
              const Icon = WORK_AREA_ICONS[scope.type] ?? LayoutGrid;
              return (
                <label
                  key={scope.type}
                  data-work-area-tile={scope.type}
                  className={[
                    "relative flex min-h-[5.75rem] cursor-pointer flex-col justify-between gap-2.5 rounded-2xl p-3 text-[15px] leading-snug transition-colors",
                    "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[var(--brand-orange)] has-[:focus-visible]:ring-offset-2",
                    selected
                      ? "border-2 border-[var(--brand-orange)] bg-[var(--brand-orange-muted)] font-semibold"
                      : "border border-border bg-white font-medium hover:bg-neutral-50",
                  ].join(" ")}
                >
                  <input
                    type="checkbox"
                    className="absolute top-2.5 right-2.5 size-5 accent-foreground"
                    checked={selected}
                    onChange={(event) =>
                      setSelections((prev) => ({
                        ...prev,
                        [scope.type]: event.target.checked,
                      }))
                    }
                  />
                  <Icon
                    aria-hidden="true"
                    className={selected ? "size-6 text-foreground" : "size-6 text-muted-foreground"}
                    strokeWidth={1.7}
                  />
                  <span className="min-w-0 break-words pr-1">{scope.label}</span>
                </label>
              );
            })}
          </div>
          <OnboardingActions
            backHref={FIRST_RUN_TAX_PATH}
            pending={saving}
            note={selectedCount > 0 ? `${selectedCount} chosen` : "Choose at least one"}
          />
        </form>
      </OnboardingSurface>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Your work</CardTitle>
        <CardDescription>
          <span className="md:hidden">
            Choose the work you usually price. This does not limit later jobs.
          </span>
          <span className="hidden md:inline">
            What kind of work do you usually price? Choose the work your company
            normally does. This does not limit the jobs you can estimate later.
          </span>
        </CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-6">
          {error ? (
            <p className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          ) : null}
          {success ? (
            <p className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-800 dark:text-emerald-200">
              {success}
            </p>
          ) : null}

          {scopesByCategory.map(({ category, scopes }) => (
            <section key={category} className="space-y-3">
              <h3 className="text-sm font-medium text-foreground">{category}</h3>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {scopes.map((scope) => (
                  <ScopeSelectionCard
                    key={scope.type}
                    scope={scope}
                    compact={isFirstRun}
                    enabled={selections[scope.type] ?? false}
                    onToggle={(enabled) =>
                      setSelections((prev) => ({
                        ...prev,
                        [scope.type]: enabled,
                      }))
                    }
                  />
                ))}
              </div>
            </section>
          ))}
        </CardContent>
        <CardFooter className="flex flex-wrap justify-between gap-2 border-t">
          {!isFirstRun ? (
            <Button
              type="button"
              variant="ghost"
              onClick={() => onSkip?.()}
              disabled={saving}
            >
              Skip for now
            </Button>
          ) : (
            <span />
          )}
          <Button type="submit" className="h-11" disabled={saving}>
            {saving
              ? "Saving…"
              : isFirstRun
                ? "Continue"
                : "Save preferences"}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
