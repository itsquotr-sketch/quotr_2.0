/**
 * UI v5 capture step 0: behaviour tests for QUOTR_QUESTION_INTERACTION_CONTRACT.
 * Guards the rules the capture / questions redesign must keep, whatever the UI.
 *
 * Run: npx --yes tsx scripts/verify-ui-v5-question-contract.ts
 */
import { readFileSync } from "node:fs";
import {
  currentClarifyCandidate,
  mergeConstraintSnapshotWithLaterOverlay,
  shouldRefreshAfterStaleMutation,
} from "../lib/assistant/clarify/interaction";
import { hasNotSureOption } from "../lib/assistant/clarify/question-contract";
import { mergeMultiSelectToggle, shouldAcceptPersistedAnswer } from "../lib/assistant/selection/latest-answer";
import {
  displayedOptionSelectValue,
  nextMultiSelectValue,
  shouldClearOptimisticSelect,
  shouldIgnorePendingSingleSelectActivation,
} from "../lib/assistant/selection/optimistic-select";
import { hasFactValue, isNotSureValue } from "../lib/estimate/facts";

let failed = 0;
let passed = 0;
function check(name: string, ok: boolean) {
  if (ok) {
    passed += 1;
    console.log(`PASS  ${name}`);
  } else {
    failed += 1;
    console.log(`FAIL  ${name}`);
  }
}
const read = (p: string) => readFileSync(p, "utf8");

console.log("=== E. Optimistic UI ===");
check("tap shows immediately over the stored value", displayedOptionSelectValue({ optimistic: "Difficult", committed: "Easy" }) === "Difficult");
check("a failed save shows the stored value again", displayedOptionSelectValue({ optimistic: "Difficult", committed: "Easy", persistFailed: true }) === "Easy");
check("local pick clears only once the stored value catches up", !shouldClearOptimisticSelect({ optimistic: "Difficult", committed: "Easy" }) && shouldClearOptimisticSelect({ optimistic: "Difficult", committed: "Difficult" }));
check("multi-select order does not matter when catching up", shouldClearOptimisticSelect({ optimistic: ["b", "a"], committed: ["a", "b"] }));
check("a second tap on a single-select is ignored while saving", shouldIgnorePendingSingleSelectActivation({ pending: true }) && !shouldIgnorePendingSingleSelectActivation({ pending: true, multiple: true }));
check("answer controls remount per question (no state leaks)", read("components/assistant/clarify/ClarifyAnswerControl.tsx").includes("key={candidate.id}"));

console.log("\n=== G. Latest intent wins ===");
check("a late reply from an older save is ignored", !shouldAcceptPersistedAnswer({ persistedSeq: 3, latestSeqForKey: 4 }) && shouldAcceptPersistedAnswer({ persistedSeq: 4, latestSeqForKey: 4 }));
const merged = mergeConstraintSnapshotWithLaterOverlay({
  incoming: [{ key: "access", v: "old" }, { key: "slope", v: "flat" }],
  previous: [{ key: "access", v: "new" }],
  overlaySeqByKey: new Map([["access", 7]]),
  requestSeq: 5,
});
check("a stale snapshot keeps the newer local answer", merged.find((r) => r.key === "access")?.v === "new" && merged.some((r) => r.key === "slope"));
check("no refresh over a newer local answer", !shouldRefreshAfterStaleMutation({ factSeqByKey: new Map([["deck.width", 9]]), constraintSeqByKey: new Map(), requestSeq: 5 }));
check("refresh allowed when nothing newer is pending", shouldRefreshAfterStaleMutation({ factSeqByKey: new Map([["deck.width", 3]]), constraintSeqByKey: new Map(), requestSeq: 5 }));

console.log("\n=== H. Multi-select ===");
check("toggling builds the complete array", JSON.stringify(nextMultiSelectValue(["a"], "b", false)) === JSON.stringify(["a", "b"]) && JSON.stringify(nextMultiSelectValue(["a", "b"], "a", true)) === JSON.stringify(["b"]));
check("merge toggle adds and removes", JSON.stringify(mergeMultiSelectToggle(["a"], "a")) === "[]" && JSON.stringify(mergeMultiSelectToggle([], "x")) === JSON.stringify(["x"]));

console.log("\n=== Current question ===");
const q = (id: string) => ({ id }) as never;
check("skips questions already answered on screen", (currentClarifyCandidate({ candidates: [q("q1"), q("q2")], locallyResolvedIds: new Set(["q1"]), rewind: null, heldMulti: null }) as { id: string } | null)?.id === "q2");
check("going back to edit wins over the queue", (currentClarifyCandidate({ candidates: [q("q2")], locallyResolvedIds: new Set(), rewind: q("q1"), heldMulti: null }) as { id: string } | null)?.id === "q1");
check("an open multi-select stays until Continue", (currentClarifyCandidate({ candidates: [q("q3")], locallyResolvedIds: new Set(), rewind: null, heldMulti: q("q2") }) as { id: string } | null)?.id === "q2");
check("nothing left: no current question", currentClarifyCandidate({ candidates: [q("q1")], locallyResolvedIds: new Set(["q1"]), rewind: null, heldMulti: null }) === null);

console.log("\n=== I. Not sure is an answer ===");
check("Not sure counts as an answered fact", hasFactValue("Not sure") && isNotSureValue("Not sure") && isNotSureValue("unsure"));
check("Not sure option is detected in any case", hasNotSureOption(["Yes", "No", "not sure"]) && !hasNotSureOption(["Yes", "No"]));
check("empty is not an answer", !hasFactValue("") && !hasFactValue(null));

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
