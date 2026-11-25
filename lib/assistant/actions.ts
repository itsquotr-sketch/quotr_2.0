"use server";

import { revalidatePath } from "next/cache";
import { runConfirmTrace, traceOp, traceSync } from "@/lib/perf/confirm-trace";
import { z } from "zod";
import type { QualityLevel } from "@/components/assistant/types";
import {
  NO_CAPTURE_ERROR,
  NO_WORK_AREAS_ERROR,
  UNKNOWN_ANALYSIS_ERROR,
  classifyAnalysisError,
  userMessageForAnalysisError,
} from "@/lib/ai/analyse-job-contract";
import { extractFromBrief, getExtractionInvocation } from "@/lib/ai/extract";
import { persistAiUsageEvent } from "@/lib/ai/usage-events";
import {
  logAnalyseJobTiming,
  startAnalyseJobTiming,
} from "@/lib/ai/analyse-job-timing";
import {
  aiFactsToRows,
  aiWorkAreasToRows,
  factDedupeKey,
  dedupePendingFactRows,
  CONFIRMED_ANSWER_CONFLICT,
  reanalysisFactWrite,
} from "@/lib/ai/mappers";
import { factKeysForCondition } from "@/lib/project-conditions/from-facts";
import { CLARIFY_IS_PRIMARY } from "@/lib/assistant/clarify/flags";
import type { ComposeClarifyInput } from "@/lib/assistant/clarify/types";
import {
  composeClarifyInputFromEstimateContext,
  evaluateGenerateEstimatePermission,
} from "@/lib/assistant/readiness/clarify-estimate";
import { canRunStageAction } from "@/lib/assistant/state";
import { permissionDeniedError } from "@/lib/team/permission-server";
import { legacyQualityRequiresScopeReview } from "@/lib/assistant/clarify/quality-gate";
import { isStageAtOrBeyond } from "@/lib/assistant/stage";
import { filterEstimateBlockingProjectConditionKeys } from "@/lib/scopes/level1-blocking";
import {
  WORK_AREA_IDENTITY_UNRESOLVED_MESSAGE,
  existingWorkAreaInstanceKeys,
  planWorkAreaInstanceActions,
  shouldInsertWorkAreaInstance,
} from "@/lib/work-areas/instances";
import { staleSuggestedOwnedWorkAreasToDrop } from "@/lib/work-areas/ownership";
import {
  type AnalysePersistFailureClass,
  type TouchedConstraintSnapshot,
  planConstraintRollback,
  snapshotTouchedConstraints,
} from "@/lib/assistant/analyse-persist-safety";
import type {
  AssistantActionState,
  ConstraintInput,
  QuestionAnswerInput,
  WorkAreaSelection,
} from "@/lib/assistant/types";
import {
  calculateEstimate,
  EstimateEngineError,
} from "@/lib/estimate/calculate-estimate";
import { workAreaTypeHasDetailedCalculator } from "@/lib/estimate/calculator-availability";
import { MANUAL_ESTIMATE_SKIPPED_MESSAGE } from "@/lib/work-areas/manual-pricing-route";
import { loadProjectStage } from "@/lib/assistant/load-project-stage";
import { getEstimateContextWithContext } from "@/lib/estimate/context";
import {
  factsWithPersistedStatedDoorOpening,
  INTERNAL_WALLS_WALL_TYPES_FACT_KEY,
  parseInternalWallsCollectionEnvelope,
  parseInternalWallsWallTypes,
} from "@/lib/estimate/internal-walls-wall-types";
import type { EstimateFact } from "@/lib/estimate/types";
import { preparePreliminariesForEstimate } from "@/lib/estimate/preliminaries-store";
import { markEstimateStaleWithContext } from "@/lib/estimate/stale";
import { persistEstimateResult } from "@/lib/estimate/persist-estimate";
import { advanceBusinessStatusOnEstimate } from "@/lib/projects/status-progression";
import { evaluateEstimateGenerationSuccess } from "@/lib/estimate/estimate-generation-success";
import { loadEstimateGenerationResult } from "@/lib/assistant/load-estimate-generation-result";
import { completeAssistantMutation } from "@/lib/assistant/complete-assistant-mutation";
import { measureServerLoad } from "@/lib/perf/timing";
import { getAnthropicModel } from "@/lib/ai/anthropic";
import { buildInitialAnalysisInput } from "@/lib/project-notes/build-analysis-source";
import { isInternalProjectNote } from "@/lib/project-notes/types";
import { toUserError, USER_ERRORS } from "@/lib/errors/user-message";
import { buildLiveProjectConditionsSnapshot } from "@/lib/assistant/builder-interview-live";
import { createClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SCOPE_CATALOGUE } from "@/lib/scopes/catalogue";
import { getAnalysisCapableWorkAreaTypes } from "@/lib/scopes/capability";
import { persistDerivedFactsForProject } from "@/lib/assistant/persist-derived-facts";
import { mergePersistedInternalWallTypesOnReanalyse } from "@/lib/estimate/internal-walls-brief";
import { mergePersistedCeilingPortionsOnReanalyse } from "@/lib/estimate/ceilings-brief";
import { CEILINGS_PORTIONS_FACT_KEY } from "@/lib/estimate/ceilings-portions";
import {
  confirmedDoorLeafConflicts,
  DOORS_PORTIONS_FACT_KEY,
  mergePersistedDoorsPortionsOnReanalyse,
} from "@/lib/estimate/doors-portions";
import {
  FLOORING_IDENTITY_UNRESOLVED_MESSAGE,
  FLOORING_PORTIONS_FACT_KEY,
  flooringPortionHasUserAuthority,
  flooringReanalysisIdentityUnresolved,
  mergePersistedFlooringPortionsOnReanalyse,
} from "@/lib/estimate/flooring-portions";
import {
  CLADDING_PORTIONS_FACT_KEY,
  claddingPortionHasUserAuthority,
  mergePersistedCladdingPortionsOnReanalyse,
  nextCladdingCollectionEnvelope,
} from "@/lib/estimate/cladding-portions";
import { ensureMissingDetailsQuestionBlock } from "@/lib/assistant/missing-questions";
import { filterPersistableAnswers } from "@/lib/assistant/answer-persistence";
import {
  commitUserAnswerToScope,
  upsertProjectConstraintRecord,
} from "@/lib/assistant/scope-persistence";
import { buildQuestionBlockFromProjectState } from "@/lib/scopes/questions";
import { buildLiveBuilderInterviewInput } from "@/lib/assistant/builder-interview-live";
import { previewProjectConditionAskCandidates } from "@/lib/builder-interview/project-filter";
import { normalizeAnswerForStorage, factHasValue } from "@/lib/scopes/fact-values";
import {
  logQuestionInputTypeFailure,
  resolveUiQuestionInputType,
  toPersistedQuestionInputType,
  toQuestionBlockUserError,
  validateQuestionInputTypes,
  type AppQuestionInputType,
} from "@/lib/scopes/question-input-types";
import { getQuestionTemplateByKey } from "@/lib/scopes/registry";
import {
  requireAuthOrgContext,
  runInsideAuthScope,
} from "@/lib/security/auth-org-context";
import { isScopeDiscoveryEnabled } from "@/lib/scope-discovery/configuration";

const BRIEF_MAX_LENGTH = 5000;

function logBriefAnalysisFailure(
  projectId: string,
  context: {
    briefLength: number;
    noteCount: number;
    combinedInputLength: number;
    reason: string;
    failureClass?: string;
  }
) {
  console.error("[saveBriefAndSeedWorkAreas]", {
    projectId,
    briefLength: context.briefLength,
    noteCount: context.noteCount,
    combinedInputLength: context.combinedInputLength,
    model: getAnthropicModel(),
    failureClass: context.failureClass ?? null,
    reason: context.reason,
  });
}

const CATALOGUE_TYPES = SCOPE_CATALOGUE.map((item) => item.type);
const CATALOGUE_BY_TYPE = new Map(
  SCOPE_CATALOGUE.map((item) => [item.type, item])
);

const qualityLevelSchema = z.enum([
  "budget",
  "standard",
  "premium",
  "unknown",
]);

const workAreaSelectionSchema = z.object({
  work_area_id: z.string().uuid(),
  status: z.enum(["confirmed", "excluded"]),
});

function revalidateAssistantPaths(projectId: string) {
  revalidatePath("/app/dashboard");
  revalidatePath(`/app/projects/${projectId}`);
}

/** Targeted revalidation for answer saves — avoid dashboard reload every edit. */
function revalidateProjectAssistantPath(projectId: string) {
  revalidatePath(`/app/projects/${projectId}`);
}

function toSafeAssistantError(fallback: string): string {
  return fallback;
}

/**
 * Analyse Job capability types — full Quotr catalogue.
 * Company Setup preferences must not restrict extraction (3.1C.3-R2B).
 */
function loadAnalysisCapableWorkAreaTypes(): string[] {
  return getAnalysisCapableWorkAreaTypes();
}

async function restoreTouchedConstraints(
  supabase: Awaited<ReturnType<typeof createClient>>,
  params: {
    projectId: string;
    snapshots: readonly TouchedConstraintSnapshot[];
  }
): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (params.snapshots.length === 0) return { ok: true };
  const plan = planConstraintRollback(params.snapshots);
  for (const key of plan.deleteKeys) {
    const { error } = await supabase
      .from("constraints")
      .delete()
      .eq("project_id", params.projectId)
      .eq("key", key);
    if (error) {
      return { ok: false, reason: `delete ${key}: ${error.message}` };
    }
  }
  for (const prior of plan.restore) {
    const { error } = await supabase
      .from("constraints")
      .update({
        label: prior.label,
        value: prior.value,
        source: prior.source,
      })
      .eq("id", prior.id)
      .eq("project_id", params.projectId);
    if (error) {
      return { ok: false, reason: `restore ${prior.key}: ${error.message}` };
    }
  }
  return { ok: true };
}

async function rollbackThisAttemptSuggestedWorkAreas(
  supabase: Awaited<ReturnType<typeof createClient>>,
  params: {
    projectId: string;
    insertedWorkAreaIds: readonly string[];
    revertStage: boolean;
    constraintSnapshots?: readonly TouchedConstraintSnapshot[];
  }
): Promise<void> {
  const constraintRollback = await restoreTouchedConstraints(supabase, {
    projectId: params.projectId,
    snapshots: params.constraintSnapshots ?? [],
  });
  if (!constraintRollback.ok) {
    console.error("[saveBriefAndSeedWorkAreas] constraint rollback failed", {
      projectId: params.projectId,
      keys: (params.constraintSnapshots ?? []).map((row) => row.key),
      reason: constraintRollback.reason,
    });
  }
  if (params.insertedWorkAreaIds.length > 0) {
    await supabase
      .from("project_facts")
      .delete()
      .eq("project_id", params.projectId)
      .in("work_area_id", [...params.insertedWorkAreaIds]);
    await supabase
      .from("work_areas")
      .delete()
      .eq("project_id", params.projectId)
      .eq("status", "suggested")
      .in("id", [...params.insertedWorkAreaIds]);
  }
  if (params.revertStage) {
    await supabase
      .from("projects")
      .update({ stage: "brief" })
      .eq("id", params.projectId);
  }
}

export async function saveBriefAndSeedWorkAreas(
  projectId: string,
  briefText: string
): Promise<AssistantActionState> {
  const trimmed = briefText.trim();
  if (trimmed.length > BRIEF_MAX_LENGTH) {
    return {
      error: `Brief must be ${BRIEF_MAX_LENGTH} characters or fewer.`,
    };
  }

  const timing = startAnalyseJobTiming();
  let lastErrorClass: string | null = null;
  let insertedWorkAreaIds: string[] = [];
  let stageUpdated = false;
  let constraintSnapshots: TouchedConstraintSnapshot[] = [];
  let supabaseForRollback: Awaited<ReturnType<typeof createClient>> | null = null;

  try {
  const loaded = await loadProjectStage(projectId);
  timing.mark("T1");
  if ("error" in loaded) {
    timing.mark("T13");
    logAnalyseJobTiming({
      marks: timing.marks,
      success: false,
      errorClass: "setup",
    });
    return { error: loaded.error };
  }

  const { auth, stage } = loaded;
  const { supabase, orgId } = auth;
  supabaseForRollback = supabase;

  const analyseDenied = await permissionDeniedError({
    orgId,
    userId: auth.user.id,
    permission: "projects.edit",
    entitlement: "projects.create",
  });
  if (analyseDenied) return analyseDenied;

  if (isStageAtOrBeyond(stage, "confirm_work_areas")) {
    timing.mark("T13");
    logAnalyseJobTiming({
      marks: timing.marks,
      success: true,
      errorClass: null,
    });
    return { success: true };
  }

  if (!canRunStageAction(stage, "save_brief")) {
    timing.mark("T13");
    logAnalyseJobTiming({
      marks: timing.marks,
      success: false,
      errorClass: "setup",
    });
    return { error: "This action is not available at the current stage." };
  }

  const { data: savedNoteRows, error: notesError } = await supabase
    .from("project_notes")
    .select("id, content, note_type, captured_at")
    .eq("project_id", projectId)
    .eq("org_id", orgId)
    .is("deleted_at", null)
    .order("captured_at", { ascending: true });
  timing.mark("T2");

  if (notesError) {
    logBriefAnalysisFailure(projectId, {
      briefLength: trimmed.length,
      noteCount: 0,
      combinedInputLength: 0,
      reason: `notes query failed: ${notesError.message}`,
    });
    timing.mark("T13");
    logAnalyseJobTiming({
      marks: timing.marks,
      success: false,
      errorClass: "unknown",
    });
    return { error: UNKNOWN_ANALYSIS_ERROR };
  }

  const noteRows = (savedNoteRows ?? []).filter(
    (note) => !isInternalProjectNote(note.note_type)
  );

  if (!trimmed && noteRows.length === 0) {
    timing.mark("T13");
    logAnalyseJobTiming({
      marks: timing.marks,
      success: false,
      errorClass: "setup",
    });
    return { error: NO_CAPTURE_ERROR };
  }

  const { error: briefError } = await supabase
    .from("projects")
    .update({ brief_text: trimmed || null })
    .eq("id", projectId);

  if (briefError) {
    timing.mark("T13");
    logAnalyseJobTiming({
      marks: timing.marks,
      success: false,
      errorClass: "unknown",
    });
    logBriefAnalysisFailure(projectId, {
      briefLength: trimmed.length,
      noteCount: noteRows.length,
      combinedInputLength: trimmed.length,
      reason: `brief persist failed: ${briefError.message}`,
    });
    return { error: UNKNOWN_ANALYSIS_ERROR };
  }
  timing.mark("T3");

  // Capability catalogue — not organisation_work_areas preferences.
  const allowedTypes = loadAnalysisCapableWorkAreaTypes();

  const analysisSource = buildInitialAnalysisInput({
    briefText: trimmed,
    notes: noteRows,
  });

  let extractionResult;
  try {
    extractionResult = await extractFromBrief({
      briefText: analysisSource,
      allowedTypes,
      catalogueTypes: CATALOGUE_TYPES,
      mark: timing.mark,
    });
    await persistAiUsageEvent(auth, projectId, extractionResult.invocation);
  } catch (error) {
    lastErrorClass = classifyAnalysisError(error);
    const invocation = getExtractionInvocation(error);
    if (invocation) {
      await persistAiUsageEvent(auth, projectId, invocation);
    }
    logBriefAnalysisFailure(projectId, {
      briefLength: trimmed.length,
      noteCount: noteRows.length,
      combinedInputLength: analysisSource.length,
      reason: error instanceof Error ? error.message : "AI extraction failed",
    });
    timing.mark("T13");
    logAnalyseJobTiming({
      marks: timing.marks,
      success: false,
      errorClass: lastErrorClass,
    });
    return { error: userMessageForAnalysisError(error) };
  }

  const extraction = extractionResult.output;

  const failPersist = async (
    failureClass: AnalysePersistFailureClass,
    reason: string
  ): Promise<AssistantActionState> => {
    await rollbackThisAttemptSuggestedWorkAreas(supabase, {
      projectId,
      insertedWorkAreaIds,
      revertStage: stageUpdated,
      constraintSnapshots,
    });
    timing.mark("T13");
    logAnalyseJobTiming({
      marks: timing.marks,
      success: false,
      errorClass: failureClass,
    });
    logBriefAnalysisFailure(projectId, {
      briefLength: trimmed.length,
      noteCount: noteRows.length,
      combinedInputLength: analysisSource.length,
      failureClass,
      reason,
    });
    return { error: UNKNOWN_ANALYSIS_ERROR };
  };

  const { data: existingWorkAreas } = await supabase
    .from("work_areas")
    .select("id, type, name, status")
    .eq("project_id", projectId);

  const staleIds = staleSuggestedOwnedWorkAreasToDrop({
    existing: existingWorkAreas ?? [],
    extractedTypes: extraction.workAreas.map((row) => row.type),
  });
  if (staleIds.length > 0) {
    await supabase
      .from("project_facts")
      .delete()
      .eq("project_id", projectId)
      .in("work_area_id", staleIds);
    await supabase
      .from("work_areas")
      .delete()
      .eq("project_id", projectId)
      .eq("status", "suggested")
      .in("id", staleIds);
  }

  const remainingExisting = (existingWorkAreas ?? []).filter(
    (row) => !staleIds.includes(row.id)
  );

  const existingInstanceKeys = existingWorkAreaInstanceKeys(
    remainingExisting.map((row) => ({
      type: row.type,
      name: row.name,
    }))
  );

  const candidateWorkAreas = aiWorkAreasToRows({
    output: extraction,
    orgId,
    projectId,
    catalogueByType: CATALOGUE_BY_TYPE,
  });
  const instancePlan = planWorkAreaInstanceActions(
    candidateWorkAreas.map((row) => ({ type: row.type, name: row.name })),
    remainingExisting.map((item) => ({
      id: item.id,
      type: item.type,
      name: item.name,
    }))
  );
  const reusedIds = new Set(
    instancePlan.flatMap((decision) =>
      decision.action === "reuse" ? [decision.id] : []
    )
  );
  const unresolvedTypes = new Set(
    candidateWorkAreas
      .filter((row, index) => instancePlan[index]?.action === "unresolved")
      .map((row) => row.type)
  );
  const unresolvedWorkAreaIds = remainingExisting
    .filter((row) => unresolvedTypes.has(row.type) && !reusedIds.has(row.id))
    .map((row) => row.id);
  if (unresolvedWorkAreaIds.length > 0) {
    const { error: identityError } = await supabase
      .from("project_facts")
      .update({ conflict_warning: WORK_AREA_IDENTITY_UNRESOLVED_MESSAGE })
      .eq("project_id", projectId)
      .in("work_area_id", unresolvedWorkAreaIds);
    if (identityError) {
      return failPersist(
        "persist_facts",
        `work area identity note failed: ${identityError.message}`
      );
    }
  }
  const workAreaRows = candidateWorkAreas.filter((row, index) => {
    if (instancePlan[index]?.action !== "insert") return false;
    return shouldInsertWorkAreaInstance(
      { type: row.type, name: row.name },
      existingInstanceKeys
    );
  });

  if (workAreaRows.length > 0) {
    const { data: insertedWorkAreas, error: insertError } = await supabase
      .from("work_areas")
      .insert(workAreaRows)
      .select("id");

    if (insertError) {
      return failPersist(
        "persist_work_areas",
        `work area insert failed: ${insertError.message}`
      );
    }
    insertedWorkAreaIds = (insertedWorkAreas ?? []).map((row) => row.id);
  }
  timing.mark("T7");

  const { data: allWorkAreas, error: workAreasError } = await supabase
    .from("work_areas")
    .select("id, type, name")
    .eq("project_id", projectId);

  if (workAreasError || !allWorkAreas || allWorkAreas.length === 0) {
    if (insertedWorkAreaIds.length > 0) {
      await rollbackThisAttemptSuggestedWorkAreas(supabase, {
        projectId,
        insertedWorkAreaIds,
        revertStage: false,
      });
    }
    timing.mark("T13");
    logAnalyseJobTiming({
      marks: timing.marks,
      success: false,
      errorClass: "no_work_areas",
    });
    return { error: NO_WORK_AREAS_ERROR };
  }

  const workAreaIdByType = new Map(
    allWorkAreas.map((wa) => [wa.type, wa.id])
  );

  const factRows = aiFactsToRows({
    output: extraction,
    orgId,
    projectId,
    workAreaIdByType,
    workAreas: allWorkAreas,
  });

  if (factRows.length > 0) {
    const { data: existingFacts } = await supabase
      .from("project_facts")
      .select("id, key, work_area_id, source, value")
      .eq("project_id", projectId);

    const existingByKey = new Map(
      (existingFacts ?? []).map((fact) => [
        factDedupeKey(fact.work_area_id, fact.key),
        fact,
      ])
    );

    const factsToInsert: typeof factRows = [];

    for (const row of factRows) {
      const dedupeKey = factDedupeKey(row.work_area_id, row.key);
      const existing = existingByKey.get(dedupeKey);

      if (existing && row.key === CEILINGS_PORTIONS_FACT_KEY) {
        const merged = mergePersistedCeilingPortionsOnReanalyse({
          extracted: row.value,
          persisted: existing.value,
          briefText: trimmed,
        });
        const keepsUserSource = merged.some(
          (portion) =>
            portion.finish.stopping_authority === "user" ||
            portion.finish.painting_authority === "user" ||
            portion.finish.insulation_authority === "user" ||
            portion.lining.thickness_authority === "user" ||
            portion.bulkheads.some((bulkhead) => bulkhead.form_authority === "user")
        );
        const { error: mergeError } = await supabase
          .from("project_facts")
          .update({
            label: row.label,
            value: merged,
            unit: row.unit,
            source:
              keepsUserSource && existing.source === "user"
                ? "user"
                : "ai_extracted",
            confidence: row.confidence,
          })
          .eq("id", existing.id)
          .eq("project_id", projectId);
        if (mergeError) {
          return failPersist(
            "persist_facts",
            `fact update failed: ${mergeError.message}`
          );
        }
        continue;
      }

      if (existing && row.key === DOORS_PORTIONS_FACT_KEY) {
        const merged = mergePersistedDoorsPortionsOnReanalyse({
          extracted: row.value,
          persisted: existing.value,
        });
        const keepsUserSource = merged.some(
          (portion) =>
            portion.installation_authority === "user" ||
            portion.leaf_authority === "user" ||
            portion.height_authority === "user" ||
            portion.width_authority === "user" ||
            portion.quantity_authority === "user" ||
            portion.hardware_authority === "user" ||
            portion.label_authority === "user" ||
            portion.other_description_authority === "user"
        );
        const leafConflict = confirmedDoorLeafConflicts({
          persisted: existing.value,
          extracted: row.value,
        });
        const { error: mergeError } = await supabase
          .from("project_facts")
          .update({
            label: row.label,
            value: merged,
            unit: row.unit,
            source:
              keepsUserSource && existing.source === "user"
                ? "user"
                : "ai_extracted",
            confidence: row.confidence,
            conflict_warning: leafConflict ? CONFIRMED_ANSWER_CONFLICT : null,
          })
          .eq("id", existing.id)
          .eq("project_id", projectId);
        if (mergeError) {
          return failPersist(
            "persist_facts",
            `fact update failed: ${mergeError.message}`
          );
        }
        continue;
      }

      if (existing && row.key === CLADDING_PORTIONS_FACT_KEY) {
        const merged = mergePersistedCladdingPortionsOnReanalyse({
          extracted: row.value,
          persisted: existing.value,
        });
        const envelope = nextCladdingCollectionEnvelope(existing.value, merged);
        const keepsUserSource = merged.some(claddingPortionHasUserAuthority);
        const { error: mergeError } = await supabase
          .from("project_facts")
          .update({
            label: row.label,
            value: envelope,
            unit: row.unit,
            source:
              keepsUserSource && existing.source === "user"
                ? "user"
                : "ai_extracted",
            confidence: row.confidence,
          })
          .eq("id", existing.id)
          .eq("project_id", projectId);
        if (mergeError) {
          return failPersist(
            "persist_facts",
            `fact update failed: ${mergeError.message}`
          );
        }
        continue;
      }

      if (existing && row.key === FLOORING_PORTIONS_FACT_KEY) {
        const merged = mergePersistedFlooringPortionsOnReanalyse({
          extracted: row.value,
          persisted: existing.value,
        });
        const identityUnresolved = flooringReanalysisIdentityUnresolved({
          extracted: row.value,
          persisted: existing.value,
        });
        const keepsUserSource = merged.some(flooringPortionHasUserAuthority);
        const { error: mergeError } = await supabase
          .from("project_facts")
          .update({
            label: row.label,
            value: merged,
            unit: row.unit,
            source:
              keepsUserSource && existing.source === "user"
                ? "user"
                : "ai_extracted",
            confidence: row.confidence,
            conflict_warning: identityUnresolved
              ? FLOORING_IDENTITY_UNRESOLVED_MESSAGE
              : null,
          })
          .eq("id", existing.id)
          .eq("project_id", projectId);
        if (mergeError) {
          return failPersist(
            "persist_facts",
            `fact update failed: ${mergeError.message}`
          );
        }
        continue;
      }

      if (existing && row.key === INTERNAL_WALLS_WALL_TYPES_FACT_KEY) {
        const decision = reanalysisFactWrite({
          existingSource: existing.source,
          existingValue: existing.value,
          extractedValue: row.value,
        });
        if (decision.action === "keep") {
          const { error: conflictError } = await supabase
            .from("project_facts")
            .update({ conflict_warning: decision.conflictWarning })
            .eq("id", existing.id)
            .eq("project_id", projectId);
          if (conflictError) {
            return failPersist(
              "persist_facts",
              `fact conflict note failed: ${conflictError.message}`
            );
          }
          continue;
        }
        const merged = mergePersistedInternalWallTypesOnReanalyse({
          extracted: row.value,
          persisted: existing.value,
        });
        const { error: mergeError } = await supabase
          .from("project_facts")
          .update({
            label: row.label,
            value: merged,
            unit: row.unit,
            source: "ai_extracted",
            confidence: row.confidence,
            conflict_warning: null,
          })
          .eq("id", existing.id)
          .eq("project_id", projectId);
        if (mergeError) {
          return failPersist(
            "persist_facts",
            `fact update failed: ${mergeError.message}`
          );
        }
        continue;
      }

      if (existing) {
        const decision = reanalysisFactWrite({
          existingSource: existing.source,
          existingValue: existing.value,
          extractedValue: row.value,
        });
        if (decision.action === "keep") {
          const { error: conflictError } = await supabase
            .from("project_facts")
            .update({ conflict_warning: decision.conflictWarning })
            .eq("id", existing.id)
            .eq("project_id", projectId);
          if (conflictError) {
            return failPersist(
              "persist_facts",
              `fact conflict note failed: ${conflictError.message}`
            );
          }
          continue;
        }
      }

      if (existing?.source === "user") {
        continue;
      }

      if (existing) {
        const { error: updateError } = await supabase
          .from("project_facts")
          .update({
            label: row.label,
            value: row.value,
            unit: row.unit,
            source: "ai_extracted",
            confidence: row.confidence,
            conflict_warning: null,
          })
          .eq("id", existing.id)
          .eq("project_id", projectId);

        if (updateError) {
          return failPersist(
            "persist_facts",
            `fact update failed: ${updateError.message}`
          );
        }
        continue;
      }

      factsToInsert.push(row);
    }

    if (factsToInsert.length > 0) {
      const { error: factsError } = await supabase
        .from("project_facts")
        .insert(dedupePendingFactRows(factsToInsert));

      if (factsError) {
        return failPersist(
          "persist_facts",
          `fact insert failed: ${factsError.message}`
        );
      }
    }
  }
  timing.mark("T8");

  const { error: stageError } = await supabase
    .from("projects")
    .update({
      stage: "confirm_work_areas",
      ...(extractionResult.qualityLevel
        ? { quality_level: extractionResult.qualityLevel }
        : {}),
    })
    .eq("id", projectId);

  if (stageError) {
    return failPersist(
      "persist_stage",
      `stage update failed: ${stageError.message}`
    );
  }
  stageUpdated = true;
  timing.mark("T10");

  if (extractionResult.constraints.length > 0) {
    const { data: existingConstraints } = await supabase
      .from("constraints")
      .select("id, key, label, value, source")
      .eq("project_id", projectId);

    const existingByKey = new Map(
      (existingConstraints ?? []).map((row) => [row.key, row])
    );

    const writes: {
      key: string;
      write: PromiseLike<{ error: { message: string } | null }>;
    }[] = [];
    for (const constraint of extractionResult.constraints) {
      const existing = existingByKey.get(constraint.key);
      if (existing?.source === "user") {
        // User-confirmed constraints remain authoritative.
        if (JSON.stringify(existing.value) !== JSON.stringify(constraint.value)) {
          const factKeys = factKeysForCondition(constraint.key);
          if (factKeys.length > 0) {
            const { error: conflictError } = await supabase
              .from("project_facts")
              .update({ conflict_warning: CONFIRMED_ANSWER_CONFLICT })
              .eq("project_id", projectId)
              .in("key", factKeys);
            if (conflictError) {
              return failPersist(
                "persist_constraints",
                `constraint conflict note failed: ${conflictError.message}`
              );
            }
          }
        }
        continue;
      }
      if (existing) {
        writes.push({
          key: constraint.key,
          write: supabase
            .from("constraints")
            .update({
              label: constraint.label,
              value: constraint.value,
              source: "ai_extracted",
            })
            .eq("id", existing.id)
            .eq("project_id", projectId),
        });
      } else {
        writes.push({
          key: constraint.key,
          write: supabase.from("constraints").insert({
            org_id: orgId,
            project_id: projectId,
            key: constraint.key,
            label: constraint.label,
            value: constraint.value,
            source: "ai_extracted",
          }),
        });
      }
    }
    constraintSnapshots = snapshotTouchedConstraints(
      (existingConstraints ?? []).map((row) => ({
        id: row.id,
        key: row.key,
        label: row.label,
        value: row.value,
        source: row.source,
      })),
      writes.map((row) => row.key)
    );
    if (writes.length > 0) {
      const results = await Promise.all(writes.map((row) => row.write));
      const failed = results.find((r) => r.error);
      if (failed?.error) {
        return failPersist(
          "persist_constraints",
          `constraint persist failed: ${failed.error.message}`
        );
      }
    }
  }
  timing.mark("T9");

  // Stage 3.2.2-R1: project-scoped revalidate only — avoid dashboard remount
  // extending the Analyse → Work Areas UI gap (PERF-FUTURE-01 still owns deeper work).
  revalidateProjectAssistantPath(projectId);
  timing.mark("T11");
  const assistantResult = await completeAssistantMutation(auth, projectId);
  timing.mark("T12");
  timing.mark("T13");
  logAnalyseJobTiming({
    marks: timing.marks,
    success: !assistantResult.error,
    errorClass: assistantResult.error ? "unknown" : null,
  });
  return assistantResult;
  } catch (error) {
    lastErrorClass = classifyAnalysisError(error);
    if (supabaseForRollback) {
      await rollbackThisAttemptSuggestedWorkAreas(supabaseForRollback, {
        projectId,
        insertedWorkAreaIds,
        revertStage: stageUpdated,
        constraintSnapshots,
      });
    }
    logBriefAnalysisFailure(projectId, {
      briefLength: trimmed.length,
      noteCount: 0,
      combinedInputLength: 0,
      reason:
        error instanceof Error ? error.message : "unexpected analysis failure",
    });
    timing.mark("T13");
    logAnalyseJobTiming({
      marks: timing.marks,
      success: false,
      errorClass: lastErrorClass,
    });
    return { error: userMessageForAnalysisError(error) };
  }
}

export async function confirmWorkAreas(
  projectId: string,
  selections: WorkAreaSelection[]
): Promise<AssistantActionState> {
  return runConfirmTrace(projectId, () =>
    runInsideAuthScope(() => confirmWorkAreasTraced(projectId, selections))
  );
}

async function confirmWorkAreasTraced(
  projectId: string,
  selections: WorkAreaSelection[]
): Promise<AssistantActionState> {
  const parsed = z.array(workAreaSelectionSchema).safeParse(selections);
  if (!parsed.success) {
    return { error: "Invalid work area selections." };
  }

  const confirmedCount = parsed.data.filter(
    (s) => s.status === "confirmed"
  ).length;
  if (confirmedCount === 0) {
    return { error: "At least one work area must be confirmed." };
  }

  const authResult = await requireAuthOrgContext();
  if (!authResult.ok) {
    return {
      error:
        authResult.code === "organisation_required"
          ? authResult.error
          : "Not authenticated.",
    };
  }

  const [loaded, confirmDenied, estimateLookup] = await traceOp("wave.checks", () =>
    Promise.all([
      loadProjectStage(projectId),
      permissionDeniedError({
        orgId: authResult.orgId,
        userId: authResult.user.id,
        permission: "projects.edit",
        entitlement: "projects.create",
      }),
      traceOp("db.estimateLookup", () =>
        authResult.supabase
          .from("estimates")
          .select("id")
          .eq("project_id", projectId)
          .eq("org_id", authResult.orgId)
          .maybeSingle()
      ),
    ])
  );
  if ("error" in loaded) {
    return { error: loaded.error };
  }
  if (confirmDenied) return confirmDenied;

  const { auth, stage } = loaded;
  const { supabase } = auth;

  traceSync("stage.check", () => {
    if (isStageAtOrBeyond(stage, "quality") || !canRunStageAction(stage, "confirm_work_areas")) {
      return;
    }
  });

  if (isStageAtOrBeyond(stage, "quality")) {
    return { success: true };
  }

  if (!canRunStageAction(stage, "confirm_work_areas")) {
    return { error: "This action is not available at the current stage." };
  }

  const confirmedIds = parsed.data
    .filter((selection) => selection.status === "confirmed")
    .map((selection) => selection.work_area_id);
  const excludedIds = parsed.data
    .filter((selection) => selection.status === "excluded")
    .map((selection) => selection.work_area_id);
  for (const [status, ids] of [
    ["confirmed", confirmedIds],
    ["excluded", excludedIds],
  ] as const) {
    if (ids.length === 0) continue;
    const { error } = await traceOp("db.workAreaStatus", () =>
      supabase.from("work_areas").update({ status }).in("id", ids).eq("project_id", projectId)
    );

    if (error) {
      console.error("[confirmWorkAreas] work area update failed:", error.message);
      return { error: toUserError(error, "confirmWorkAreas", USER_ERRORS.workAreaSaveFailed) };
    }
  }

  const { error: stageError } = await traceOp("db.projectStageWrite", () =>
    supabase.from("projects").update({ stage: "quality" }).eq("id", projectId)
  );

  if (stageError) {
    console.error("[confirmWorkAreas] stage update failed:", stageError.message);
    return {
      error: toUserError(stageError, "confirmWorkAreas", USER_ERRORS.workAreaSaveFailed),
    };
  }

  if (estimateLookup.error || estimateLookup.data?.id) {
    await markEstimateStaleWithContext(auth, projectId);
  }

  // The project route is dynamic. Revalidating here rebuilds the full project
  // page inside this action, which holds the confirmation button until that
  // render finishes. The client projects the committed stage immediately and
  // refreshes the router cache in the background.
  const result = { success: true as const };
  traceSync("response.serialize", () => {
    JSON.stringify(result);
  });
  return result;
}

async function createDynamicQuestionBlockIfNeeded(
  supabase: Awaited<ReturnType<typeof createClient>>,
  orgId: string,
  projectId: string,
  qualityLevel: QualityLevel
): Promise<
  | { error: string }
  | {
      blockId: string | null;
      nextStage: "work_area_questions" | "constraints";
      /** True only when a new question block was inserted in this call. */
      didCreateBlock: boolean;
    }
> {
  const { data: existingBlocks } = await supabase
    .from("question_blocks")
    .select("id, status")
    .eq("project_id", projectId)
    .eq("stage", "work_area_questions")
    .in("status", ["active", "submitted"]);

  // 7F-R6-R1: never reuse an orphan empty block (failed question insert after
  // R6 multi-WA expansion left Scope Details with zero questions).
  // Only delete blocks with zero questions for THIS project_id.
  if (existingBlocks && existingBlocks.length > 0) {
    const usable: string[] = [];
    for (const block of existingBlocks) {
      const { count, error: countError } = await supabase
        .from("questions")
        .select("id", { count: "exact", head: true })
        .eq("question_block_id", block.id)
        .eq("project_id", projectId);
      if (countError) {
        console.error("[createDynamicQuestionBlockIfNeeded] count failed:", countError.message);
        return { error: toUserError(countError, "question-block", USER_ERRORS.generic) };
      }
      if ((count ?? 0) > 0) {
        usable.push(block.id);
      } else {
        await supabase
          .from("question_blocks")
          .delete()
          .eq("id", block.id)
          .eq("project_id", projectId);
      }
    }
    if (usable.length > 0) {
      return {
        blockId: usable[0],
        nextStage: "work_area_questions",
        didCreateBlock: false,
      };
    }
  }

  const [{ data: workAreas }, { data: projectFactsRaw }, { data: constraintRows }] =
    await Promise.all([
    supabase
      .from("work_areas")
      .select("id, type, name, status, sort_order")
      .eq("project_id", projectId)
      .eq("status", "confirmed")
      .order("sort_order"),
    supabase
      .from("project_facts")
      .select("key, work_area_id, value, source, conflict_warning")
      .eq("project_id", projectId),
    supabase
      .from("constraints")
      .select("key, value")
      .eq("project_id", projectId),
  ]);

  const derivedPersist = await persistDerivedFactsForProject(
    supabase,
    orgId,
    projectId,
    workAreas ?? [],
    projectFactsRaw ?? []
  );
  if (derivedPersist.error) {
    return { error: derivedPersist.error };
  }
  const projectFacts = derivedPersist.facts;

  let excludedScopeItemTypes: ReadonlySet<string> | undefined;
  if (isScopeDiscoveryEnabled()) {
    const { loadExcludedScopeItemTypes } = await import(
      "@/lib/scope-discovery/application/load-scope-item-exclusions"
    );
    excludedScopeItemTypes = await loadExcludedScopeItemTypes(
      { supabase, orgId, userId: "" },
      projectId
    );
  }

  const interviewInput = buildLiveBuilderInterviewInput({
    projectId,
    qualityLevel,
    workAreas: workAreas ?? [],
    facts: (projectFacts ?? []).map((fact) => ({
      key: fact.key,
      workAreaId: fact.work_area_id,
      value: fact.value,
      source: fact.source ?? null,
    })),
    constraints: (constraintRows ?? []).map((row) => ({
      key: row.key,
      value: row.value,
      source: null,
    })),
    excludedScopeItemTypes: excludedScopeItemTypes
      ? [...excludedScopeItemTypes]
      : undefined,
  });
  const pcPreview = previewProjectConditionAskCandidates(interviewInput);

  const built = buildQuestionBlockFromProjectState({
    project: {
      quality_level: qualityLevel,
      constraints: (constraintRows ?? []).map((row) => ({
        key: row.key,
        value: row.value,
      })),
    },
    confirmedWorkAreas: workAreas ?? [],
    projectFacts,
    excludedScopeItemTypes,
    pcCandidatesForPlanning: pcPreview,
  });

  if (built.questions.length === 0) {
    return {
      blockId: null,
      nextStage: "constraints",
      didCreateBlock: false,
    };
  }

  const inputTypeCheck = validateQuestionInputTypes(built.questions);
  if (!inputTypeCheck.ok) {
    logQuestionInputTypeFailure({
      category: "unsupported_input_type",
      questionKey: inputTypeCheck.key,
      inputType: inputTypeCheck.inputType,
      detail: inputTypeCheck.message,
    });
    return { error: toQuestionBlockUserError(inputTypeCheck.message) };
  }

  const { data: block, error: blockError } = await supabase
    .from("question_blocks")
    .insert({
      org_id: orgId,
      project_id: projectId,
      stage: "work_area_questions",
      title: built.title,
      description: built.description,
      status: "active",
      sort_order: 1,
    })
    .select("id")
    .single();

  if (blockError || !block) {
    return {
      error: toQuestionBlockUserError(
        blockError?.message ?? "Failed to create question block."
      ),
    };
  }

  const questionRows = built.questions.map((question) => ({
    org_id: orgId,
    project_id: projectId,
    question_block_id: block.id,
    work_area_id: question.workAreaId,
    key: question.key,
    label: question.label,
    question_text: question.questionText,
    input_type: toPersistedQuestionInputType(question.inputType),
    options: question.options ?? null,
    required: question.required,
    unit: question.unit ?? null,
    sort_order: question.sortOrder,
    answer_value:
      question.initialAnswerValue === null ||
      question.initialAnswerValue === undefined ||
      question.initialAnswerValue === ""
        ? null
        : normalizeAnswerForStorage(
            question.initialAnswerValue,
            question.inputType
          ),
    answer_source: question.initialAnswerSource ?? null,
  }));

  // Chunk inserts — multi-WA Fitout can exceed a comfortable single payload.
  // On failure, roll back ONLY this newly created block (not other blocks).
  const QUESTION_INSERT_CHUNK = 25;
  for (let i = 0; i < questionRows.length; i += QUESTION_INSERT_CHUNK) {
    const chunk = questionRows.slice(i, i + QUESTION_INSERT_CHUNK);
    const { error: questionsError } = await supabase
      .from("questions")
      .insert(chunk);
    if (questionsError) {
      logQuestionInputTypeFailure({
        category: "question_insert_failed",
        detail: questionsError.message,
      });
      await supabase
        .from("questions")
        .delete()
        .eq("question_block_id", block.id)
        .eq("project_id", projectId);
      await supabase
        .from("question_blocks")
        .delete()
        .eq("id", block.id)
        .eq("project_id", projectId);
      return { error: toQuestionBlockUserError(questionsError.message) };
    }
  }

  return {
    blockId: block.id,
    nextStage: "work_area_questions",
    didCreateBlock: true,
  };
}

export async function saveQuality(
  projectId: string,
  qualityLevel: QualityLevel
): Promise<AssistantActionState> {
  const parsed = qualityLevelSchema.safeParse(qualityLevel);
  if (!parsed.success) {
    return { error: "Invalid quality level." };
  }

  const loaded = await loadProjectStage(projectId);
  if ("error" in loaded) {
    return { error: loaded.error };
  }

  const { auth, stage } = loaded;
  const { supabase, orgId } = auth;

  // 7F-R6-R1: if already past Specification, still persist the selected tier and
  // heal orphan/empty Scope Details blocks so Budget/Standard/Premium all work.
  // Only reopen work_area_questions when a block was newly created (heal).
  // Do not regress a complete project that already has populated questions.
  // Does not run Scope Discovery.
  if (isStageAtOrBeyond(stage, "work_area_questions")) {
    const heal = await createDynamicQuestionBlockIfNeeded(
      supabase,
      orgId,
      projectId,
      parsed.data
    );
    if ("error" in heal) {
      return { error: heal.error };
    }

    const reopenQuestions =
      heal.didCreateBlock && Boolean(heal.blockId);

    const { error: updateError } = await supabase
      .from("projects")
      .update({
        quality_level: parsed.data,
        ...(reopenQuestions ? { stage: "work_area_questions" as const } : {}),
      })
      .eq("id", projectId);

    if (updateError) {
      console.error("[saveQuality] update failed:", updateError.message);
      return { error: toUserError(updateError, "saveQuality", USER_ERRORS.generic) };
    }

    revalidateAssistantPaths(projectId);
    return { success: true };
  }

  if (!canRunStageAction(stage, "save_quality")) {
    return { error: "This action is not available at the current stage." };
  }

  // RECOVERY-4-R2: Job Plan / Clarify own scope confirmation. Do not block
  // Estimate now on the retired Scope Review → Specification gate.
  if (legacyQualityRequiresScopeReview()) {
    try {
      const auth = await requireAuthOrgContext();
      if (auth.ok) {
        const { getScopeDiscoveryResults } = await import(
          "@/lib/scope-discovery/application/get-results"
        );
        const { evaluateScopeReviewCompletion } = await import(
          "@/lib/scope-discovery/ui/scope-review-completion"
        );
        const results = await getScopeDiscoveryResults(
          { projectId },
          {
            ctx: {
              supabase: auth.supabase,
              orgId: auth.orgId,
              userId: auth.user.id,
            },
          }
        );
        if (results.ok) {
          const completion = evaluateScopeReviewCompletion(
            results.allSuggestions,
            { hasRun: Boolean(results.runId) }
          );
          if (!completion.complete) {
            return {
              error:
                "Confirm the scope items above before selecting the specification level.",
            };
          }
        } else {
          return {
            error:
              "Confirm the scope items above before selecting the specification level.",
          };
        }
      }
    } catch {
      return {
        error:
          "Confirm the scope items above before selecting the specification level.",
      };
    }
  }

  const blockResult = await createDynamicQuestionBlockIfNeeded(
    supabase,
    orgId,
    projectId,
    parsed.data
  );
  if ("error" in blockResult) {
    return { error: blockResult.error };
  }

  const nextStage = blockResult.nextStage;

  const { error: updateError } = await supabase
    .from("projects")
    .update({
      quality_level: parsed.data,
      stage: nextStage,
    })
    .eq("id", projectId);

  if (updateError) {
    console.error("[saveQuality] stage update failed:", updateError.message);
    return { error: toUserError(updateError, "saveQuality", USER_ERRORS.generic) };
  }

  revalidateAssistantPaths(projectId);
  return { success: true };
}

export async function updateProjectQualityLevel(
  projectId: string,
  qualityLevel: QualityLevel
): Promise<AssistantActionState> {
  const parsed = qualityLevelSchema.safeParse(qualityLevel);
  if (!parsed.success) {
    return { error: "Invalid quality level." };
  }

  const loaded = await loadProjectStage(projectId);
  if ("error" in loaded) {
    return { error: loaded.error };
  }

  const { auth, stage } = loaded;
  const { supabase } = auth;

  if (!isStageAtOrBeyond(stage, "work_area_questions")) {
    return { error: "Quality can only be changed after the initial quality step." };
  }

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("quality_level")
    .eq("id", projectId)
    .maybeSingle();

  if (projectError || !project) {
    return { error: "Project not found." };
  }

  if (project.quality_level === parsed.data) {
    return { success: true };
  }

  const { error: updateError } = await supabase
    .from("projects")
    .update({ quality_level: parsed.data })
    .eq("id", projectId);

  if (updateError) {
    console.error("[updateQualityLevel] update failed:", updateError.message);
    return { error: toUserError(updateError, "updateQualityLevel", USER_ERRORS.generic) };
  }

  await markEstimateStaleWithContext(auth, projectId);
  revalidateAssistantPaths(projectId);
  return { success: true };
}

export async function saveQuestionBlockAnswers(
  projectId: string,
  questionBlockId: string,
  answers: QuestionAnswerInput[]
): Promise<AssistantActionState> {
  const ANSWER_SAVE_FAILED = "Could not save answers. Please try again.";

  const answerSchema = z.object({
    question_id: z.string().uuid(),
    value: z.union([
      z.string(),
      z.number(),
      z.boolean(),
      z.array(z.string()),
    ]),
  });

  const filtered = filterPersistableAnswers(answers);
  const parsed = z.array(answerSchema).safeParse(filtered);
  if (!parsed.success) {
    return { error: "Invalid answers." };
  }

  if (parsed.data.length === 0) {
    return { success: true };
  }

  const loaded = await loadProjectStage(projectId);
  if ("error" in loaded) {
    return { error: loaded.error };
  }

  const { auth, stage } = loaded;
  const { supabase, orgId } = auth;

  const { data: block } = await supabase
    .from("question_blocks")
    .select("id, status")
    .eq("id", questionBlockId)
    .eq("project_id", projectId)
    .maybeSingle();

  if (!block) {
    return { error: "Question block not found." };
  }

  const isAdditionalBlock =
    isStageAtOrBeyond(stage, "constraints") && block.status === "active";

  if (!isAdditionalBlock) {
    if (isStageAtOrBeyond(stage, "constraints")) {
      return { success: true };
    }

    if (!canRunStageAction(stage, "save_question_answers")) {
      return { error: "This action is not available at the current stage." };
    }
  }

  const { data: blockQuestions } = await supabase
    .from("questions")
    .select("id, key, label, unit, work_area_id, input_type, options")
    .eq("question_block_id", questionBlockId)
    .eq("project_id", projectId);

  const questionById = new Map(
    (blockQuestions ?? []).map((question) => [question.id, question])
  );

  const commits: Array<
    Promise<{ ok: true } | { ok: false; error: string }>
  > = [];

  for (const answer of parsed.data) {
    const question = questionById.get(answer.question_id);
    if (!question) {
      continue;
    }

    const template = getQuestionTemplateByKey(question.key);
    const inputType = resolveUiQuestionInputType({
      persistedInputType: question.input_type,
      options: question.options,
      key: question.key,
      templateInputType: template?.inputType,
    }) as AppQuestionInputType;

    // Stage 3.1D: Fact SoT first, then question capture mirror.
    commits.push(
      commitUserAnswerToScope(supabase, {
        orgId,
        projectId,
        questionId: answer.question_id,
        questionBlockId,
        workAreaId: question.work_area_id,
        key: question.key,
        label: question.label,
        unit: question.unit,
        inputType,
        value: answer.value,
      })
    );
  }

  const commitResults = await Promise.all(commits);
  if (commitResults.some((commit) => !commit.ok)) {
    return { error: toSafeAssistantError(ANSWER_SAVE_FAILED) };
  }

  if (block.status !== "submitted") {
    const { data: updatedQuestions } = await supabase
      .from("questions")
      .select("answer_value")
      .eq("question_block_id", questionBlockId)
      .eq("project_id", projectId);

    const allAnswered = (updatedQuestions ?? []).every((question) =>
      factHasValue(question.answer_value)
    );

    if (allAnswered || !isAdditionalBlock) {
      const { error: blockError } = await supabase
        .from("question_blocks")
        .update({
          status: "submitted",
          submitted_at: new Date().toISOString(),
        })
        .eq("id", questionBlockId);

      if (blockError) {
        return { error: toSafeAssistantError(ANSWER_SAVE_FAILED) };
      }
    }
  }

  if (!isAdditionalBlock) {
    const { error: stageError } = await supabase
      .from("projects")
      .update({ stage: "constraints" })
      .eq("id", projectId);

    if (stageError) {
      return { error: toSafeAssistantError(ANSWER_SAVE_FAILED) };
    }
  }

  const [{ data: workAreas }, { data: projectFactsRaw }] = await Promise.all([
    supabase
      .from("work_areas")
      .select("id, type, status")
      .eq("project_id", projectId),
    supabase
      .from("project_facts")
      .select("key, work_area_id, value, source, conflict_warning")
      .eq("project_id", projectId),
  ]);

  const derivedPersist = await persistDerivedFactsForProject(
    supabase,
    orgId,
    projectId,
    workAreas ?? [],
    projectFactsRaw ?? []
  );
  if (derivedPersist.error) {
    return { error: toSafeAssistantError(ANSWER_SAVE_FAILED) };
  }

  const ensureStage = isAdditionalBlock ? stage : "constraints";

  const ensureResult = await ensureMissingDetailsQuestionBlock(
    supabase,
    orgId,
    projectId,
    { stage: ensureStage, skipDerivedPersist: true }
  );

  if (ensureResult.error) {
    return { error: toSafeAssistantError(ANSWER_SAVE_FAILED) };
  }

  await markEstimateStaleWithContext(auth, projectId);
  const mutation = await completeAssistantMutation(auth, projectId);
  revalidateProjectAssistantPath(projectId);
  return mutation;
}

export async function saveConstraints(
  projectId: string,
  constraints: ConstraintInput[]
): Promise<AssistantActionState> {
  const constraintSchema = z.object({
    key: z.string().min(1),
    label: z.string().min(1),
    value: z.union([z.string(), z.number(), z.boolean()]),
  });

  const parsed = z.array(constraintSchema).safeParse(constraints);
  if (!parsed.success) {
    return { error: "Invalid constraints." };
  }

  const loaded = await loadProjectStage(projectId);
  if ("error" in loaded) {
    return { error: loaded.error };
  }

  const { auth, stage } = loaded;
  const { supabase, orgId } = auth;

  if (isStageAtOrBeyond(stage, "ready_to_estimate")) {
    return { success: true };
  }

  if (!canRunStageAction(stage, "save_constraints")) {
    return { error: "This action is not available at the current stage." };
  }

  for (const constraint of parsed.data) {
    const result = await upsertProjectConstraintRecord(supabase, {
      orgId,
      projectId,
      key: constraint.key,
      label: constraint.label,
      value: constraint.value,
      source: "user",
    });

    if (!result.ok) {
      return { error: result.error };
    }
  }

  const { error: stageError } = await supabase
    .from("projects")
    .update({ stage: "ready_to_estimate" })
    .eq("id", projectId);

  if (stageError) {
    console.error("[saveConstraints] stage update failed:", stageError.message);
    return { error: toUserError(stageError, "saveConstraints", USER_ERRORS.generic) };
  }

  await markEstimateStaleWithContext(auth, projectId);
  revalidateAssistantPaths(projectId);
  return { success: true };
}

async function storeStatedDoorOpeningFact(params: {
  supabase: SupabaseClient;
  orgId: string;
  projectId: string;
  workAreaId: string;
  facts: readonly EstimateFact[];
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const next = params.facts.find(
    (fact) =>
      fact.key === INTERNAL_WALLS_WALL_TYPES_FACT_KEY &&
      fact.work_area_id === params.workAreaId
  );
  if (!next) return { ok: false, error: "The stated opening could not be stored." };
  const { data: row, error: readError } = await params.supabase
    .from("project_facts")
    .select("id, value, source")
    .eq("project_id", params.projectId)
    .eq("work_area_id", params.workAreaId)
    .eq("key", INTERNAL_WALLS_WALL_TYPES_FACT_KEY)
    .maybeSingle();
  if (readError) return { ok: false, error: readError.message };
  const envelope = parseInternalWallsCollectionEnvelope(row?.value);
  const value = {
    v: envelope.v + 1,
    types: parseInternalWallsWallTypes(next.value),
  };
  if (row) {
    const { error } = await params.supabase
      .from("project_facts")
      .update({ label: "Wall types", value })
      .eq("id", row.id)
      .eq("project_id", params.projectId);
    return error ? { ok: false, error: error.message } : { ok: true };
  }
  const { error } = await params.supabase.from("project_facts").insert({
    org_id: params.orgId,
    project_id: params.projectId,
    work_area_id: params.workAreaId,
    key: INTERNAL_WALLS_WALL_TYPES_FACT_KEY,
    label: "Wall types",
    value,
    source: "ai_extracted",
    confidence: 1,
  });
  return error ? { ok: false, error: error.message } : { ok: true };
}

async function runEstimateGeneration(
  projectId: string,
  options: { allowRegenerate: boolean }
): Promise<AssistantActionState> {
  const loaded = await loadProjectStage(projectId);
  if ("error" in loaded) {
    return { error: loaded.error };
  }

  const { auth, stage } = loaded;
  const { supabase, orgId } = auth;

  if (stage === "estimate_ready") {
    if (!options.allowRegenerate) {
      const existing = await measureServerLoad(
        "estimateGenerationResult",
        () => loadEstimateGenerationResult(auth, projectId)
      );
      if ("error" in existing) {
        return { success: true, recoveryRefresh: true };
      }
      revalidateProjectAssistantPath(projectId);
      return { success: true, estimateGeneration: existing };
    }
  } else if (!canRunStageAction(stage, "generate_estimate")) {
    return { error: "This action is not available at the current stage." };
  }

  const denied = await permissionDeniedError({
    orgId,
    userId: auth.user.id,
    permission: "estimates.run",
    entitlement: "estimates.create",
  });
  if (denied) return denied;

  const [{ data: existingEstimate }, contextResult, { data: projectRow }] = await Promise.all([
    supabase
      .from("estimates")
      .select("id, target_margin_percent")
      .eq("project_id", projectId)
      .maybeSingle(),
    getEstimateContextWithContext(auth, projectId),
    supabase
      .from("projects")
      .select("brief_text")
      .eq("id", projectId)
      .maybeSingle(),
  ]);

  if ("error" in contextResult) {
    return { error: contextResult.error };
  }

  const projectConditions = buildLiveProjectConditionsSnapshot({
    projectId,
    qualityLevel: contextResult.project.qualityLevel,
    workAreas: contextResult.confirmedWorkAreas.map((wa) => ({
      id: wa.id,
      type: wa.type,
      name: wa.name,
      status: "confirmed" as const,
    })),
    facts: contextResult.facts.map((fact) => ({
      key: fact.key,
      workAreaId: fact.work_area_id,
      value: fact.value,
      source: fact.source ?? null,
    })),
    constraints: contextResult.constraints.map((constraint) => ({
      key: constraint.key,
      value:
        typeof constraint.value === "string" ||
        typeof constraint.value === "number" ||
        typeof constraint.value === "boolean"
          ? constraint.value
          : String(constraint.value ?? ""),
      source: null,
    })),
  });

  const briefText =
    contextResult.briefText ??
    (typeof projectRow?.brief_text === "string" ? projectRow.brief_text : null);
  const internalWallIds = contextResult.confirmedWorkAreas
    .filter((area) => area.type === "internal_walls")
    .map((area) => area.id);
  const statedOpening = factsWithPersistedStatedDoorOpening({
    facts: contextResult.facts,
    internalWallWorkAreaIds: internalWallIds,
    briefText,
  });
  const factsForEstimate = statedOpening.changed
    ? statedOpening.facts
    : contextResult.facts;

  if (CLARIFY_IS_PRIMARY && !statedOpening.changed) {
    const compose = composeClarifyInputFromEstimateContext({
      stage: stage as ComposeClarifyInput["stage"],
      briefText,
      qualityLevel: contextResult.project.qualityLevel,
      workAreas: contextResult.confirmedWorkAreas.map((wa) => ({
        id: wa.id,
        type: wa.type,
        name: wa.name,
        status: "confirmed",
      })),
      facts: factsForEstimate,
      constraints: contextResult.constraints.map((row) => ({
        key: row.key,
        value: row.value,
      })),
    });
    const permission = evaluateGenerateEstimatePermission({
      compose,
      workAreas: contextResult.confirmedWorkAreas.map((wa) => ({
        id: wa.id,
        type: wa.type,
        status: "confirmed",
      })),
      facts: factsForEstimate,
      unresolvedRequiredProjectConditionKeys:
        filterEstimateBlockingProjectConditionKeys(
          projectConditions.unresolvedRequiredKeys
        ),
    });
    if (!permission.ready) {
      return {
        error:
          permission.builderCopy ?? USER_ERRORS.projectConditionsIncomplete,
      };
    }
  } else if (!projectConditions.readiness.canGenerateQuickEstimate) {
    return { error: USER_ERRORS.projectConditionsIncomplete };
  }

  const estimateContext = { ...contextResult, facts: factsForEstimate, briefText };
  const prepared = await preparePreliminariesForEstimate({
    supabase,
    orgId,
    projectId,
    context: estimateContext,
  });
  if ("error" in prepared) {
    return { error: prepared.error };
  }

  const calculableWorkAreas = prepared.context.confirmedWorkAreas.filter((area) =>
    workAreaTypeHasDetailedCalculator(area.type)
  );
  if (calculableWorkAreas.length === 0) {
    return { error: MANUAL_ESTIMATE_SKIPPED_MESSAGE };
  }

  let estimateResult;
  try {
    estimateResult = calculateEstimate({
      ...prepared.context,
      confirmedWorkAreas: calculableWorkAreas,
      briefText,
    });
  } catch (error) {
    if (error instanceof EstimateEngineError) {
      return { error: USER_ERRORS.estimateGenerateFailed };
    }
    return { error: USER_ERRORS.estimateGenerateFailed };
  }

  const targetMargin =
    existingEstimate?.target_margin_percent != null
      ? Number(existingEstimate.target_margin_percent)
      : null;

  if (targetMargin != null) {
    const { applyTargetMarginToLineItems, aggregateEstimateLineTotals } =
      await import("@/lib/estimate/margin-override");
    const adjustedItems = applyTargetMarginToLineItems(
      estimateResult.lineItems,
      targetMargin,
      contextResult.organisationSettings
    );
    const totals = aggregateEstimateLineTotals(adjustedItems);
    estimateResult = {
      ...estimateResult,
      lineItems: adjustedItems,
      recommendedCost: totals.recommendedCost,
      costLow: totals.costLow,
      costHigh: totals.costHigh,
      recommendedSell: totals.recommendedSell,
      sellLow: totals.sellLow,
      sellHigh: totals.sellHigh,
      grossProfit: totals.grossProfit,
      marginPercent: totals.marginPercent,
      markupPercent: totals.markupPercent,
      estimateSellAuthority: "project_target_margin" as const,
    };
  }

  const generationSuccess = evaluateEstimateGenerationSuccess({
    confirmedWorkAreas: contextResult.confirmedWorkAreas,
    facts: contextResult.facts,
    result: estimateResult,
  });
  if (!generationSuccess.ok) {
    console.error("[runEstimateGeneration] empty mature estimate refused", {
      projectId,
      classification: generationSuccess.classification,
      lineCount: estimateResult.lineItems.length,
      includedLineCount: estimateResult.lineItems.filter(
        (item) => item.includedInTotal !== false
      ).length,
      missingInfo: estimateResult.missingInfo,
      requirementCount: estimateResult.requirements?.length ?? 0,
      workAreaTypes: contextResult.confirmedWorkAreas.map((area) => area.type),
    });
    return { error: USER_ERRORS.estimateUnusable };
  }

  const persistResult = await persistEstimateResult(
    supabase,
    orgId,
    projectId,
    estimateResult
  );

  if ("error" in persistResult) {
    return { error: persistResult.error };
  }
  // UI v5: a saved estimate moves an early-stage job to Estimating (forward only, best effort).
  await advanceBusinessStatusOnEstimate(supabase, orgId, projectId);


  if (statedOpening.changed) {
    const workAreaId = internalWallIds[0];
    if (workAreaId) {
      const storedOpening = await storeStatedDoorOpeningFact({
        supabase,
        orgId,
        projectId,
        workAreaId,
        facts: statedOpening.facts,
      });
      if (!storedOpening.ok) {
        return { error: storedOpening.error };
      }
    }
  }

  if (stage !== "estimate_ready") {
    const { error: stageError } = await supabase
      .from("projects")
      .update({ stage: "estimate_ready" })
      .eq("id", projectId);

    if (stageError) {
      console.error("[runEstimateGeneration] stage update failed:", stageError.message);
      return { error: toUserError(stageError, "generateEstimate", USER_ERRORS.estimateGenerateFailed) };
    }
  }

  const generationId =
    persistResult.snapshot.ok === true
      ? persistResult.snapshot.generationId
      : persistResult.estimateId;

  const estimateGeneration = await measureServerLoad(
    "estimateGenerationResult",
    () =>
      loadEstimateGenerationResult(auth, projectId, { generationId })
  );

  revalidateProjectAssistantPath(projectId);

  if ("error" in estimateGeneration) {
    return { success: true, recoveryRefresh: true };
  }

  return { success: true, estimateGeneration };
}

export async function generateStaticEstimate(
  projectId: string
): Promise<AssistantActionState> {
  return runEstimateGeneration(projectId, { allowRegenerate: false });
}

export async function regenerateStaticEstimate(
  projectId: string
): Promise<AssistantActionState> {
  const loaded = await loadProjectStage(projectId);
  if ("error" in loaded) {
    return { error: loaded.error };
  }

  if (loaded.stage !== "estimate_ready") {
    return { error: "Estimate can only be regenerated once a draft exists." };
  }

  return runEstimateGeneration(projectId, { allowRegenerate: true });
}

/** Deterministic estimate engine entry point (Phase 5A). */
export const generateEstimate = generateStaticEstimate;
