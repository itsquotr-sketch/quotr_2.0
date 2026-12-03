"use client";

import { useState } from "react";

import {
  jobPlanBoolean,
  jobPlanNumber,
  jobPlanString,
} from "@/lib/assistant/job-plan/facts";
import { deckStepsIncluded } from "@/lib/estimate/deck-steps-physical";
import type { EstimateFact } from "@/lib/estimate/types";
import {
  ChoiceField,
  NumberField,
  SpecSection,
} from "@/components/assistant/job-plan/QuickSpecFields";

export type QuickSpecFactWrite = (input: {
  workAreaId: string;
  key: string;
  label: string;
  value: string | number;
  valueType: "number" | "select" | "text";
  nestedItemId?: string | null;
}) => void | Promise<unknown>;

export function DeckQuickSpecEditor({
  workAreaId,
  facts,
  onSpecFact,
}: {
  workAreaId: string;
  facts: readonly EstimateFact[];
  postHoleFocusId?: string | null;
  onBooleanFact?: (input: {
    workAreaId: string;
    key: string;
    label: string;
    value: boolean;
  }) => void;
  onSpecFact?: QuickSpecFactWrite;
  onSpecFacts?: (input: {
    workAreaId: string;
    facts: readonly {
      key: string;
      label: string;
      value: string | number;
      valueType: "number" | "select" | "text";
    }[];
  }) => Promise<{ error?: string } | void> | void;
  constraints?: readonly { key: string; value: unknown }[];
  onConstraint?: (input: {
    key: string;
    label: string;
    value: string;
    inputType?: "select" | "boolean";
  }) => void;
}) {
  const material = jobPlanString(facts, workAreaId, "deck.board_material") ?? "";
  const width = jobPlanNumber(facts, workAreaId, "deck.board_width_mm");
  const height = jobPlanNumber(facts, workAreaId, "deck.height_m");
  const substructure =
    jobPlanBoolean(facts, workAreaId, "deck.substructure_included") ?? true;
  const fascia =
    jobPlanBoolean(facts, workAreaId, "deck.vertical_face_boards_required") ===
    true;
  const steps = deckStepsIncluded({
    accessType: jobPlanString(facts, workAreaId, "deck.access_type"),
    hasStairs: jobPlanBoolean(facts, workAreaId, "deck.has_stairs"),
    facts,
    workAreaId,
  });
  const joist = jobPlanString(facts, workAreaId, "deck.joist_section") ?? "";
  const bearer = jobPlanString(facts, workAreaId, "deck.bearer_section") ?? "";
  const fasciaMaterial =
    jobPlanString(facts, workAreaId, "deck.fascia_material") ?? "";
  const stepWidth = jobPlanNumber(facts, workAreaId, "deck.step_width_m");
  const stepCount = jobPlanNumber(facts, workAreaId, "deck.step_count");
  const commonWidth = width === 90 || width === 140;
  const [otherWidth, setOtherWidth] = useState(width != null && !commonWidth);

  const save = (
    key: string,
    label: string,
    value: string | number,
    valueType: "number" | "select"
  ) => onSpecFact?.({ workAreaId, key, label, value, valueType });

  const MATERIALS = [
    ["Treated Pine", "Treated pine"],
    ["Hardwood", "Hardwood"],
    ["Kwila", "Kwila"],
    ["Composite", "Composite"],
  ] as const;

  return (
    <div className="grid gap-4" data-deck-sizes-materials>
      <SpecSection title="Decking boards">
        <ChoiceField
          id={`deck-material-${workAreaId}`}
          label="Material"
          value={material}
          options={MATERIALS}
          onChoose={(value) => save("deck.board_material", "Decking board material", value, "select")}
        />
        <ChoiceField
          id={`deck-width-${workAreaId}`}
          label="Board width"
          value={otherWidth ? "other" : width != null ? String(width) : ""}
          options={[
            ["90", "90 mm"],
            ["140", "140 mm"],
            ["other", "Other"],
          ]}
          onChoose={(value) => {
            if (value === "other") {
              setOtherWidth(true);
              return false;
            }
            setOtherWidth(false);
            return save("deck.board_width_mm", "Decking board width", Number(value), "number");
          }}
        />
        {otherWidth ? (
          <NumberField
            id={`deck-width-other-${workAreaId}`}
            label="Other board width"
            unit="mm"
            integer
            value={commonWidth ? null : width}
            placeholder="e.g. 120"
            onSave={(value) => save("deck.board_width_mm", "Decking board width", value, "number")}
          />
        ) : null}
      </SpecSection>

      <SpecSection title="Deck height" hint="From the ground to the top of the deck boards.">
        <NumberField
          id={`deck-height-${workAreaId}`}
          label="Height"
          unit="m"
          step="0.01"
          value={height}
          placeholder="e.g. 0.6"
          onSave={(value) => save("deck.height_m", "Deck height", value, "number")}
        />
      </SpecSection>

      {substructure ? (
        <SpecSection
          title="Framing sizes"
          hint="Quotr prices standard sizes. Change them only if you know the job needs bigger timber. This is for pricing, not an engineering design."
        >
          <div data-deck-substructure-assumptions className="grid gap-3">
            <ChoiceField
              id={`deck-joist-${workAreaId}`}
              label="Joists"
              value={joist === "" ? "90x45" : joist}
              options={[
                ["90x45", "90×45 H3.2 (standard)"],
                ["140x45", "140×45 H3.2"],
              ]}
              onChoose={(value) => save("deck.joist_section", "Joist section", value, "select")}
            />
            <ChoiceField
              id={`deck-bearer-${workAreaId}`}
              label="Bearers"
              value={bearer === "" ? "140x45" : bearer}
              options={[
                ["140x45", "140×45 H3.2 (standard)"],
                ["190x45", "190×45 H3.2"],
              ]}
              onChoose={(value) => save("deck.bearer_section", "Bearer section", value, "select")}
            />
            <p className="text-xs text-muted-foreground">Post size is chosen with the post holes in Details.</p>
          </div>
        </SpecSection>
      ) : null}

      {fascia ? (
        <SpecSection title="Fascia boards">
          <ChoiceField
            id={`deck-fascia-${workAreaId}`}
            label="Material"
            value={fasciaMaterial}
            options={[["", "Same as decking"], ...MATERIALS]}
            onChoose={(value) => save("deck.fascia_material", "Fascia material", value, "select")}
          />
        </SpecSection>
      ) : null}

      {steps ? (
        <SpecSection title="Steps" hint="Leave the number empty and Quotr works it out from the deck height.">
          <NumberField
            id={`deck-step-count-${workAreaId}`}
            label="Number of steps"
            unit="steps"
            integer
            value={stepCount != null && stepCount > 0 ? stepCount : null}
            placeholder="Auto"
            onSave={(value) => save("deck.step_count", "Number of steps", value, "number")}
          />
          <NumberField
            id={`deck-step-width-${workAreaId}`}
            label="Step width"
            unit="m"
            step="0.01"
            value={stepWidth}
            placeholder="1.0"
            onSave={(value) => save("deck.step_width_m", "Step width", value, "number")}
          />
        </SpecSection>
      ) : null}
    </div>
  );
}
