/**
 * Help centre and support: guides, search, page help, the in-app panel,
 * and the contact form's message rules.
 *
 * Run: npx --yes tsx scripts/verify-help-centre.ts
 */
import { readFileSync } from "node:fs";
import {
  HELP_ARTICLES,
  HELP_GROUPS,
  HELP_LEGACY_SLUGS,
  HELP_ON_THIS_PAGE_MIN_SECTIONS,
  HELP_SUPPORT_EMAIL,
  getHelpArticle,
  helpArticleNeighbours,
  helpArticlePlainText,
  helpSectionId,
} from "../lib/help/content";
import {
  HELP_HOME_QUICK_ANSWER_IDS,
  HELP_PAGE_CONTEXTS,
  HELP_POPULAR_SEARCHES,
  HELP_QUICK_ANSWERS,
  helpContextForPath,
  helpQuickAnswer,
} from "../lib/help/context";
import { helpInlineParts } from "../lib/help/inline";
import { searchHelp } from "../lib/help/search";
import {
  helpArticleForSurface,
  helpArticlesForSurface,
  helpQuickAnswerForSurface,
} from "../lib/help/surface";
import {
  buildSupportEmail,
  describeBrowser,
  parseSupportMessage,
  projectIdFromPath,
  supportReference,
} from "../lib/help/support-message";

let failed = 0;

function assert(name: string, ok: boolean): void {
  if (ok) {
    console.log(`PASS  ${name}`);
    return;
  }
  failed += 1;
  console.log(`FAIL  ${name}`);
}

const read = (path: string) => readFileSync(path, "utf8");
const slugs = HELP_ARTICLES.map((article) => article.slug);
const grouped = HELP_GROUPS.flatMap((group) => [...group.slugs]);

// Guides and topics
assert("eighteen guides with unique slugs", HELP_ARTICLES.length === 18 && new Set(slugs).size === 18);
assert("seven task topics", HELP_GROUPS.length === 7 && HELP_GROUPS[0]?.label === "Get set up");
assert("topics list every guide once, in guide order", grouped.join() === slugs.join());
assert(
  "every guide's group lists it",
  HELP_ARTICLES.every((article) =>
    (HELP_GROUPS.find((group) => group.id === article.group)?.slugs as readonly string[] | undefined)?.includes(article.slug)
  )
);
assert(
  "related guides exist and are not the guide itself",
  HELP_ARTICLES.every((article) =>
    article.related.every((slug) => getHelpArticle(slug) != null && slug !== article.slug)
  )
);
assert(
  "old guide addresses move to a guide that exists",
  Object.entries(HELP_LEGACY_SLUGS).every(
    ([from, to]) => getHelpArticle(from) == null && getHelpArticle(to) != null
  )
);
assert(
  "welcome email guide links still exist",
  getHelpArticle("getting-started") != null && getHelpArticle("your-first-job") != null
);
assert("support email is the public address", HELP_SUPPORT_EMAIL === "hello@get-quotr.com");
assert(
  "previous and next follow topic order",
  helpArticleNeighbours("getting-started").previous == null &&
    helpArticleNeighbours("getting-started").next?.slug === "company-details" &&
    helpArticleNeighbours("fix-a-problem").next == null
);

// Every app area has a guide
const areas = [
  "company-details",
  "jobs-and-today",
  "analytics",
  "what-your-client-sees",
  "variations",
  "subcontractor-price-requests",
  "contacts",
  "team-and-roles",
  "sign-in-and-security",
  "plans-and-billing",
  "email-and-your-data",
  "fix-a-problem",
];
assert("new areas each have a guide", areas.every((slug) => getHelpArticle(slug) != null));

// Content stays honest
const plain = HELP_ARTICLES.map(helpArticlePlainText).join("\n").toLowerCase();
assert(
  "guides do not promise guaranteed prices or automatic updates",
  plain.includes("not guaranteed") && plain.includes("no automatic price update")
);
assert(
  "guides do not mention internals",
  !plain.includes("supabase") && !plain.includes("embedding") && !plain.includes("stripe secret") && !plain.includes("resend api")
);
assert(
  "getting started describes the four-step setup",
  plain.includes("the four setup steps") &&
    plain.includes("looks right") &&
    plain.includes("price your first job") &&
    !plain.includes("setup has six steps")
);
assert(
  "benchmarks match the labour resolver",
  plain.includes("$60 per person-hour for a carpenter") && plain.includes("$35 per person-hour for a labourer")
);
assert(
  "margin example stays gross margin",
  plain.includes("a $100 cost with a 20% gross margin becomes a $125 charge")
);

// Search
assert("gst search finds getting started first", searchHelp("gst")[0]?.slug === "getting-started");
assert("client preview search finds sending", searchHelp("client preview").some((hit) => hit.slug === "sending-a-quote"));
assert(
  "rfq finds subbie price requests without showing keywords",
  searchHelp("rfq").some((hit) => hit.slug === "subcontractor-price-requests" && !hit.excerpt.includes("rfq"))
);
assert("everyday words do not stop a match", searchHelp("add my logo")[0]?.slug === "company-details");
assert("title matches rank first", searchHelp("change a sent quote")[0]?.slug === "sending-a-quote");
assert("every popular search finds a guide", HELP_POPULAR_SEARCHES.every((term) => searchHelp(term).length > 0));
assert("empty search has no hits", searchHelp("  ").length === 0);
assert("unknown search has no hits", searchHelp("zzzznotaterm").length === 0);
assert(
  "excerpts show visible words only",
  searchHelp("continue").every((hit) => !hit.excerpt.includes("**") && !hit.excerpt.includes("]("))
);

// Sections and links
assert(
  "sections have stable unique anchors and no empty media",
  HELP_ARTICLES.every((article) => {
    const ids = article.sections.map(helpSectionId);
    return (
      new Set(ids).size === ids.length &&
      ids.every((id) => id.length > 0) &&
      article.sections.every((section) => section.media == null)
    );
  }) && HELP_ARTICLES.some((article) => article.sections.length >= HELP_ON_THIS_PAGE_MIN_SECTIONS)
);
const allInline = HELP_ARTICLES.flatMap((article) =>
  article.sections.flatMap((section) =>
    section.blocks.flatMap((block) => {
      if (block.type === "p" || block.type === "note") return [block.text];
      if (block.type === "steps" || block.type === "list") return block.items;
      if (block.type === "details") return block.paragraphs;
      return [];
    })
  )
).concat(HELP_QUICK_ANSWERS.map((answer) => answer.answer));
const linkTargets = allInline.flatMap((text) =>
  [...text.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)].map((match) => match[1]!)
);
assert(
  "every link in the copy is allowed and points at a guide or section that exists",
  linkTargets.length > 20 &&
    linkTargets.every((href) => {
      if (helpInlineParts(`[x](${href})`)[0]?.kind !== "link") return false;
      const match = href.match(/^\/help\/([a-z0-9-]+)(?:#([a-z0-9-]+))?$/);
      if (!match) return href.startsWith("mailto:") || href === "/login" || href === "/forgot-password";
      const article = getHelpArticle(match[1]!);
      if (!article) return false;
      return !match[2] || article.sections.some((section) => helpSectionId(section) === match[2]);
    })
);
assert("links outside help are shown as text", helpInlineParts("[x](https://evil.example)")[0]?.kind === "text");

// Page help
assert(
  "every page context lists existing guides",
  HELP_PAGE_CONTEXTS.every((context) => context.slugs.length >= 2 && context.slugs.every((slug) => getHelpArticle(slug)))
);
assert(
  "page help matches the most specific page",
  helpContextForPath("/app/projects/8f3c0000-0000-4000-8000-0000000021ab/quotes/abc")?.id === "quote" &&
    helpContextForPath("/app/projects/8f3c0000-0000-4000-8000-0000000021ab")?.id === "job" &&
    helpContextForPath("/app/projects")?.id === "jobs" &&
    helpContextForPath("/app/rates")?.id === "rates" &&
    helpContextForPath("/app/settings/team")?.id === "team" &&
    helpContextForPath("/somewhere-else") == null
);
assert(
  "quick answers on the home page exist",
  HELP_HOME_QUICK_ANSWER_IDS.every((id) => HELP_QUICK_ANSWERS.some((answer) => answer.id === id))
);

// Contact form rules
const goodId = "0f1e2d3c-4b5a-4968-8776-655443322110";
const parsed = parseSupportMessage({
  topic: "broken",
  message: "The estimate page stays on Updating for minutes.",
  includeContext: true,
  context: {
    path: "/app/projects/8f3c0000-0000-4000-8000-0000000021ab?secret=1",
    projectId: "not-a-uuid",
    guide: "<script>",
  },
  requestId: goodId,
});
assert(
  "context keeps only safe values: no query strings, no bad ids",
  parsed.ok &&
    parsed.value.context?.path === null &&
    parsed.value.context?.projectId === null &&
    parsed.value.context?.guide === null
);
const unticked = parseSupportMessage({
  topic: "question",
  message: "How do I add my logo to quotes?",
  includeContext: false,
  context: { path: "/app/rates", projectId: null, guide: null },
  requestId: goodId,
});
assert("unticked context is not attached", unticked.ok && unticked.value.context === null);
assert(
  "topic and length are required",
  !parseSupportMessage({ topic: "spam", message: "hi", includeContext: false, requestId: goodId }).ok
);
assert(
  "a bad request id is refused",
  !parseSupportMessage({ topic: "idea", message: "A longer idea message", includeContext: false, requestId: "x" }).ok
);
assert(
  "reference is stable and short",
  supportReference(goodId) === supportReference(goodId) && /^QS-\d{6}$/.test(supportReference(goodId))
);
assert(
  "job id comes from the app path",
  projectIdFromPath("/app/projects/8F3C0000-0000-4000-8000-0000000021AB/pricing/x") ===
    "8f3c0000-0000-4000-8000-0000000021ab"
);
assert(
  "browser summary is short",
  describeBrowser(
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1"
  ) === "Safari on iPhone"
);
if (unticked.ok) {
  const email = buildSupportEmail({
    reference: "QS-000123",
    message: { ...unticked.value, message: "<b>hi</b>\r\nBcc: someone" },
    sender: {
      userId: "u1",
      email: "alex@example.com",
      fullName: "Alex\nInjected: header",
      organisationId: "o1",
      organisationName: "Sample Building Co",
      browser: "Chrome on Windows",
    },
    sentAt: new Date("2026-12-07T00:00:00Z"),
  });
  assert(
    "support email escapes the message and keeps the subject on one line",
    email.html.includes("&lt;b&gt;hi&lt;/b&gt;") &&
      !email.html.includes("<b>hi</b>") &&
      !/[\r\n]/.test(email.subject) &&
      email.subject.startsWith("[Support QS-000123]") &&
      email.text.includes("Not attached (the sender unticked it)")
  );
}

// Wiring
const sidebar = read("components/app-sidebar.tsx");
const menu = read("components/layout/mobile-menu-sheet.tsx");
const onboarding = read("components/setup/OnboardingFrame.tsx");
const shell = read("components/layout/app-shell.tsx");
const helpLink = read("components/layout/help-link.tsx");
const panel = read("components/help/help-panel.tsx");
const middleware = read("middleware.ts");
const helpPage = read("app/help/page.tsx");
const helpLayout = read("app/help/layout.tsx");
const articlePage = read("app/help/[slug]/page.tsx");
const helpFrame = read("components/help/help-frame.tsx");
const action = read("lib/help/support-actions.ts");
const form = read("components/help/contact-support-form.tsx");

assert(
  "Help opens the panel in the app and links to the help centre elsewhere",
  helpLink.includes("useHelpPanel") &&
    helpLink.includes("panel.openHelp()") &&
    helpLink.includes('href="/help"') &&
    shell.includes("<HelpPanelProvider>") &&
    onboarding.includes("<HelpPanelProvider>")
);
assert(
  "sidebar and menu keep Help, without the old mailto link",
  sidebar.includes("<HelpLink") &&
    !sidebar.includes("FeedbackLink") &&
    menu.includes("<HelpLink") &&
    !menu.includes("FeedbackLink") &&
    menu.indexOf("<HelpLink") > menu.indexOf("setupIncomplete ? null")
);
assert(
  "setup keeps help and has no primary nav",
  onboarding.includes("No primary nav") &&
    onboarding.includes("<HelpLink") &&
    !onboarding.includes("MobileNav") &&
    read("components/auth/SetupRequiredForm.tsx").includes('href="/help"')
);
assert(
  "panel shows page help, search and contact, and keeps guide links inside",
  panel.includes("helpContextForPath") &&
    panel.includes("<HelpSearch") &&
    panel.includes("<ContactSupportForm") &&
    panel.includes("keepGuideLinksInPanel") &&
    panel.includes("projectIdFromPath")
);
assert(
  "public help is not an authenticated app route",
  middleware.includes('pathname.startsWith("/app")') &&
    !middleware.includes('pathname.startsWith("/help")') &&
    helpPage.includes("How can we help?") &&
    articlePage.includes("generateStaticParams") &&
    !helpPage.includes("supabase") &&
    !articlePage.includes("supabase") &&
    !helpLayout.includes("supabase") &&
    !helpLayout.includes("getOrgBillingState")
);
assert(
  "signed-in return uses the existing session flag only",
  middleware.includes('requestHeaders.set("x-quotr-help-return", authenticated ? "1" : "0")') &&
    helpLayout.includes('headerStore.get("x-quotr-help-return") === "1"') &&
    helpFrame.includes("Back to Quotr") &&
    helpFrame.includes('href="/app/dashboard"') &&
    helpFrame.includes('href="/login"')
);
assert(
  "send action takes the sender from the session and mails only the support inbox",
  action.includes('"use server"') &&
    action.includes("getAuthOrgContext()") &&
    action.includes("to: HELP_SUPPORT_EMAIL") &&
    action.includes("replyTo: email") &&
    action.includes("idempotencyKey") &&
    action.includes("overLimit(") &&
    !action.includes('from("projects")') &&
    !action.includes('from("quotes")')
);
assert(
  "form says what is attached and lets people untick it",
  form.includes("Include where I was") &&
    form.includes("We never attach prices, client details or quote contents.") &&
    form.includes("We&rsquo;ll reply to")
);

// Inside the iPhone and Android apps help never quotes plan prices or purchase steps.
const PURCHASE_WORDS = /\$65|\$79|\$35 \+ GST|billing portal|Manage billing|checkout|choose \*\*Quotr Builder\*\* or|upgrade/i;
for (const kind of ["ios", "android"] as const) {
  const appText = helpArticlesForSurface(kind)
    .filter((a) => a.slug === "plans-and-billing" || a.slug === "team-and-roles")
    .map((a) => [a.summary, ...a.sections.flatMap((sec) => [sec.heading, ...sec.blocks.map((b) => JSON.stringify(b))])].join(" "))
    .join(" ");
  assert(`${kind} app help has no plan prices or purchase steps`, !PURCHASE_WORDS.test(appText));
  const trial = helpQuickAnswer("trial-ends");
  assert(
    `${kind} app trial quick answer has no purchase step`,
    trial != null && !PURCHASE_WORDS.test(helpQuickAnswerForSurface(trial, kind).answer)
  );
  assert(
    `${kind} app search finds no plan price`,
    searchHelp("65 a month", helpArticlesForSurface(kind)).every((hit) => !/\$65/.test(hit.excerpt))
  );
}
const billing = getHelpArticle("plans-and-billing")!;
assert(
  "website keeps full plans and billing guide",
  helpArticleForSurface(billing, null) === billing && /\$65/.test(JSON.stringify(billing.sections))
);
assert(
  "help pages and panel apply the app version",
  read("app/help/[slug]/page.tsx").includes("helpArticleForSurface(article, surface)") &&
    read("app/help/page.tsx").includes("surface={surface}") &&
    read("components/help/help-panel.tsx").includes("helpArticleForSurface(found, surface)") &&
    read("components/help/help-search.tsx").includes("helpArticlesForSurface(surface)")
);

if (failed > 0) {
  console.log(`\n${failed} failed`);
  process.exit(1);
}
console.log("\nHelp centre checks passed.");
