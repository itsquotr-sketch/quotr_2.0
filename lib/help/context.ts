/**
 * Which guides to show for the app page someone is on, quick answers, and
 * popular searches. Pure data: no session, project or company reads.
 */

export type HelpPageContext = {
  id: string;
  label: string;
  /** Matched against the app pathname. First match wins. */
  pattern: RegExp;
  slugs: readonly string[];
  /** Optional short answer shown in the help panel for this page. */
  answerId?: string;
};

export const HELP_PAGE_CONTEXTS: readonly HelpPageContext[] = [
  {
    id: "subbie-prices",
    label: "Subbie prices",
    pattern: /^\/app\/projects\/[^/]+\/requests(?:\/|$)/,
    slugs: ["subcontractor-price-requests", "contacts", "missing-prices"],
  },
  {
    id: "variations",
    label: "Variations",
    pattern: /^\/app\/projects\/[^/]+\/variations(?:\/|$)/,
    slugs: ["variations", "sending-a-quote", "what-your-client-sees"],
  },
  {
    id: "quote",
    label: "Quote",
    pattern: /^\/app\/projects\/[^/]+\/quotes(?:\/|$)/,
    slugs: ["sending-a-quote", "what-your-client-sees", "variations"],
    answerId: "change-sent-quote",
  },
  {
    id: "pricing",
    label: "Pricing",
    pattern: /^\/app\/projects\/[^/]+\/pricing(?:\/|$)/,
    slugs: ["missing-prices", "estimate-pricing-and-quote", "rates-and-productivity"],
    answerId: "pricing-required",
  },
  {
    id: "job-details",
    label: "Job details",
    pattern: /^\/app\/projects\/[^/]+\/information(?:\/|$)/,
    slugs: ["your-first-job", "estimate-pricing-and-quote", "fix-a-problem"],
  },
  {
    id: "job",
    label: "this job",
    pattern: /^\/app\/projects\/[^/]+\/?$/,
    slugs: ["estimate-pricing-and-quote", "your-first-job", "missing-prices"],
    answerId: "rate-didnt-change-job",
  },
  {
    id: "jobs",
    label: "Jobs",
    pattern: /^\/app\/projects\/?$/,
    slugs: ["jobs-and-today", "your-first-job", "estimate-pricing-and-quote"],
  },
  {
    id: "today",
    label: "Today",
    pattern: /^\/app\/dashboard\/?$/,
    slugs: ["jobs-and-today", "your-first-job", "fix-a-problem"],
  },
  {
    id: "rates",
    label: "Rates",
    pattern: /^\/app\/rates(?:\/|$)/,
    slugs: ["rates-and-productivity", "missing-prices", "estimate-pricing-and-quote"],
    answerId: "margin-vs-markup",
  },
  {
    id: "analytics",
    label: "Analytics",
    pattern: /^\/app\/analytics(?:\/|$)/,
    slugs: ["analytics", "jobs-and-today", "rates-and-productivity"],
  },
  {
    id: "contacts",
    label: "Contacts",
    pattern: /^\/app\/(?:contacts|customers)(?:\/|$)/,
    slugs: ["contacts", "subcontractor-price-requests", "your-first-job"],
  },
  {
    id: "company",
    label: "Company",
    pattern: /^\/app\/settings\/company(?:\/|$)/,
    slugs: ["company-details", "getting-started", "what-your-client-sees"],
  },
  {
    id: "team",
    label: "Team",
    pattern: /^\/app\/settings\/team(?:\/|$)/,
    slugs: ["team-and-roles", "plans-and-billing", "fix-a-problem"],
  },
  {
    id: "billing",
    label: "Plan & billing",
    pattern: /^\/app\/settings\/billing(?:\/|$)/,
    slugs: ["plans-and-billing", "team-and-roles", "email-and-your-data"],
    answerId: "trial-ends",
  },
  {
    id: "profile",
    label: "Profile",
    pattern: /^\/app\/profile(?:\/|$)/,
    slugs: ["sign-in-and-security", "email-and-your-data", "plans-and-billing"],
  },
  {
    id: "setup",
    label: "setup",
    pattern: /^\/app\/(?:setup|onboarding)(?:\/|$)/,
    slugs: ["getting-started", "company-details", "rates-and-productivity"],
  },
];

export const HELP_DEFAULT_SLUGS: readonly string[] = [
  "your-first-job",
  "estimate-pricing-and-quote",
  "fix-a-problem",
];

export function helpContextForPath(pathname: string | null | undefined): HelpPageContext | null {
  if (!pathname) return null;
  return HELP_PAGE_CONTEXTS.find((context) => context.pattern.test(pathname)) ?? null;
}

export function helpContextById(id: string | null | undefined): HelpPageContext | null {
  if (!id) return null;
  return HELP_PAGE_CONTEXTS.find((context) => context.id === id) ?? null;
}

export type HelpQuickAnswer = {
  id: string;
  question: string;
  /** Inline help text: **bold** and [guide](/help/slug) links. */
  answer: string;
};

export const HELP_QUICK_ANSWERS: readonly HelpQuickAnswer[] = [
  {
    id: "change-sent-quote",
    question: "Can I change a quote after I've sent it?",
    answer:
      "Not in place, so the client's copy never changes under them. Update the pricing, then open the quote and choose **Create revision**. That makes a new draft to check and send. After the client accepts, a change is a Variation. See [Sending a Quote](/help/sending-a-quote).",
  },
  {
    id: "pricing-required",
    question: "Why does a line say \"Pricing required\"?",
    answer:
      "Quotr has no cost it can use for that line, so it doesn't guess. Enter **Your price** on the line, or add a company rate under **Rates** and update the estimate. See [Missing prices](/help/missing-prices).",
  },
  {
    id: "margin-vs-markup",
    question: "What's the difference between margin and markup?",
    answer:
      "Quotr uses **gross margin**: the share of the selling price you keep. A $100 cost at 20% margin sells for $125. At 20% markup it would sell for $120. See [Rates and productivity](/help/rates-and-productivity).",
  },
  {
    id: "confirmation-email",
    question: "My confirmation email hasn't arrived",
    answer:
      "Check spam and promotions, and search for Quotr. On **Check your email**, check the address, then choose **Resend confirmation email**. See [Fix a problem](/help/fix-a-problem#confirmation-email).",
  },
  {
    id: "trial-ends",
    question: "What happens when my trial ends?",
    answer:
      "Choose **Quotr Builder** or **Business** to keep creating and sending new work. Your jobs, estimates and quotes stay available to view, and a quote you already sent can still be accepted. See [Plans and billing](/help/plans-and-billing).",
  },
  {
    id: "rate-didnt-change-job",
    question: "I changed a rate. Why didn't my job change?",
    answer:
      "A saved estimate keeps the rates it was made with. Open the job and select **Update estimate**, then bring pricing up to date. A quote you already sent never changes. See [Estimate, Pricing, and Quote](/help/estimate-pricing-and-quote).",
  },
];

export const HELP_HOME_QUICK_ANSWER_IDS = [
  "change-sent-quote",
  "pricing-required",
  "margin-vs-markup",
  "confirmation-email",
  "trial-ends",
] as const;

export function helpQuickAnswer(id: string | null | undefined): HelpQuickAnswer | null {
  if (!id) return null;
  return HELP_QUICK_ANSWERS.find((answer) => answer.id === id) ?? null;
}

export const HELP_POPULAR_SEARCHES = [
  "Change a sent quote",
  "Missing prices",
  "Margin",
  "Add my logo",
  "Invite",
] as const;
