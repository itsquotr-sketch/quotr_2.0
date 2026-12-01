/**
 * Details question cards (2026-12-02).
 * Answered questions fold in place. The list never jumps or disappears.
 * Run: npx tsx scripts/verify-details-cards.ts
 */
import { readFileSync } from "node:fs";
import { mergeDetailsLayout } from "@/lib/assistant/clarify/details-layout";
import type { DetailsWorkAreaGroup } from "@/lib/assistant/clarify/details-groups";
import type { ClarifyCandidate } from "@/lib/assistant/clarify/types";

let failed = 0;
function check(name: string, ok: boolean) {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
  if (!ok) failed += 1;
}

const q = (id: string) => ({ id }) as unknown as ClarifyCandidate;
const section = (id: string, ids: string[]) => ({
  id,
  label: id,
  wallTypeId: null,
  wallTypeLabel: null,
  nestedItemId: null,
  nestedItemLabel: null,
  candidates: ids.map(q),
}) as unknown as DetailsWorkAreaGroup["sections"][number];
const group = (id: string | null, sections: DetailsWorkAreaGroup["sections"][number][]) =>
  ({ workAreaId: id, workAreaName: id ?? "Project", workAreaType: null, sections }) as DetailsWorkAreaGroup;
const ids = (layout: DetailsWorkAreaGroup[]) =>
  layout.map((g) => `${g.workAreaId ?? "p"}:${g.sections.map((s) => s.candidates.map((c) => c.id).join(",")).join("/")}`).join(" ");

const first = [group("deck", [section("dims", ["a", "b", "c"])]), group(null, [section("site", ["s"])])];

// 1. Answered question dropped by the server stays where it was.
const afterA = mergeDetailsLayout(first, [group("deck", [section("dims", ["b", "c"])]), group(null, [section("site", ["s"])])], new Set(["a"]));
check("answered question keeps its place", ids(afterA) === "deck:a,b,c p:s");

// 2. A question the server drops without an answer goes away.
const dropB = mergeDetailsLayout(afterA, [group("deck", [section("dims", ["c"])]), group(null, [section("site", ["s"])])], new Set(["a"]));
check("unanswered dropped question goes", ids(dropB) === "deck:a,c p:s");

// 3. A new follow-up question slots in where the server puts it.
const follow = mergeDetailsLayout(dropB, [group("deck", [section("dims", ["c", "c2"])]), group(null, [section("site", ["s"])])], new Set(["a"]));
check("follow-up question slots in", ids(follow) === "deck:a,c,c2 p:s");

// 4. Everything answered: the whole list is still there.
const allDone = mergeDetailsLayout(follow, [], new Set(["a", "c", "c2", "s"]));
check("list stays when every question is answered", ids(allDone) === "deck:a,c,c2 p:s");

// 5. First view is used as-is.
check("first view is used as-is", ids(mergeDetailsLayout(null, first, new Set())) === "deck:a,b,c p:s");

// 6. Panel wiring.
const panel = readFileSync("components/assistant/clarify/ClarifyPanel.tsx", "utf8");
check("answered rows fold with Change", panel.includes("data-clarify-answered-row") && panel.includes("data-clarify-change"));
check("ready card keeps the answered list", /answeredList\}\s*<PersistError/.test(panel));
check("fascia pair is one question", panel.includes("data-clarify-alternative-choice") && panel.includes("DECK_FASCIA_LENGTH_BASIS_KEY"));
check("Create estimate is orange only when nothing is left", panel.includes(`variant={detailsLeft > 0 && !createEstimateBusy ? "outline" : "default"}`));
check("progress bar", panel.includes("data-clarify-progress-bar") && panel.includes(`role="progressbar"`));

// 7. Post holes wording.
const holes = readFileSync("components/assistant/job-plan/DeckPostHolesSection.tsx", "utf8");
check("no 'Hole length' label", !holes.includes(`label="Hole length"`));
check("depth reads as how far down", holes.includes(`label="Depth (how far down)"`));
check("time question explains and totals", holes.includes(`label="How long to dig each hole?"`) && holes.includes("2 people for 30 minutes is 1 hour") && holes.includes("h of digging in total"));
check("post-hole choices are tap buttons", holes.includes(`role="radiogroup"`) && !holes.includes("<select"));

// 8. iPhone keyboard.
const shell = readFileSync("components/layout/app-shell.tsx", "utf8");
const css = readFileSync("app/globals.css", "utf8");
check("keyboard watcher mounted", shell.includes("<KeyboardInsetWatcher />") && shell.includes("h-[var(--app-vvh,100dvh)]"));
check("menu and action bar hide while typing on a phone", css.includes(`html[data-keyboard="open"] [data-mobile-nav]`) && css.includes(`html[data-keyboard="open"] [data-clarify-cta-bar]`));

console.log(`\n${failed === 0 ? "All passed" : `${failed} failed`}`);
process.exit(failed === 0 ? 0 : 1);
