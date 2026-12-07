/**
 * Public help articles.
 *
 * One source for the help pages, the in-app help panel, and local search.
 * This module does not load project, company, or billing data, and it does
 * not call a model or a search service.
 */

import { helpVisibleText } from "@/lib/help/inline";

export const HELP_SUPPORT_EMAIL = "hello@get-quotr.com";

/** Longer guides get a compact list of section links. Shorter ones do not. */
export const HELP_ON_THIS_PAGE_MIN_SECTIONS = 4;

export const HELP_GROUPS = [
  {
    id: "setup",
    label: "Get set up",
    description: "Account, email confirmation, business details, GST and labour costs",
    slugs: ["getting-started", "company-details"],
  },
  {
    id: "jobs",
    label: "Jobs and estimates",
    description: "Start a job, describe the work, answer Details and review the estimate",
    slugs: ["your-first-job", "jobs-and-today", "estimate-pricing-and-quote"],
  },
  {
    id: "pricing",
    label: "Pricing and rates",
    description: "Company rates, benchmarks, margin, missing prices and Analytics",
    slugs: ["rates-and-productivity", "missing-prices", "analytics"],
  },
  {
    id: "quotes",
    label: "Quotes and clients",
    description: "Client preview, sending, acceptance, revisions, print or PDF",
    slugs: ["sending-a-quote", "what-your-client-sees"],
  },
  {
    id: "variations",
    label: "Variations and subcontractors",
    description: "Variations, subbie price requests, clients and subbies in Contacts",
    slugs: ["variations", "subcontractor-price-requests", "contacts"],
  },
  {
    id: "account",
    label: "Team, account and billing",
    description: "Team members, sign-in, plans, billing, email preferences and your data",
    slugs: ["team-and-roles", "sign-in-and-security", "plans-and-billing", "email-and-your-data"],
  },
  {
    id: "fix",
    label: "Fix a problem",
    description: "Email not arriving, link not working, client didn't get the quote",
    slugs: ["fix-a-problem"],
  },
] as const;

export type HelpGroupId = (typeof HELP_GROUPS)[number]["id"];

/** Old guide addresses that still arrive from emails and bookmarks. */
export const HELP_LEGACY_SLUGS: Readonly<Record<string, string>> = {
  "account-and-billing": "plans-and-billing",
  "variations-and-subcontractor-prices": "variations",
};

export type HelpBlock =
  | { type: "p"; text: string }
  | { type: "steps"; items: string[] }
  | { type: "list"; items: string[] }
  | { type: "links"; items: { href: string; label: string }[] }
  | { type: "details"; summary: string; paragraphs: string[] }
  | { type: "note"; tone: "tip" | "important"; text: string };

/** Optional screenshot or video for a section. Leave unset until a real file exists. */
export type HelpMedia = {
  kind: "image" | "video";
  src: string;
  alt: string;
  caption?: string;
};

export type HelpSection = {
  heading: string;
  /** Stable fragment. When omitted, the heading is slugified. */
  id?: string;
  blocks: HelpBlock[];
  media?: HelpMedia;
};

export function helpSectionId(section: Pick<HelpSection, "heading" | "id">): string {
  const source = section.id ?? section.heading;
  return source
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export type HelpArticle = {
  slug: string;
  title: string;
  summary: string;
  group: HelpGroupId;
  keywords: string[];
  related: string[];
  /** "accordion" shows each section as a question that opens in place. */
  layout?: "accordion";
  /** App page this guide is about, shown as "Open in the app". */
  appLink?: { href: string; label: string };
  sections: HelpSection[];
};

export const HELP_ARTICLES: readonly HelpArticle[] = [
  {
    slug: "getting-started",
    title: "Getting started",
    summary:
      "Create the account, confirm your email, then four short setup steps: business, address and GST, work, labour and margin.",
    group: "setup",
    keywords: [
      "signup",
      "sign up",
      "confirmation",
      "confirm email",
      "resend",
      "company setup",
      "onboarding",
      "setup",
      "trading name",
      "address",
      "gst",
      "registered",
      "carpenter",
      "labourer",
      "benchmark",
      "margin",
    ],
    related: ["your-first-job", "company-details", "rates-and-productivity"],
    sections: [
      {
        heading: "Confirm your email",
        blocks: [
          {
            type: "steps",
            items: [
              "Create the account. The next screen is **Check your email** and shows the address the link went to.",
              "Open the confirmation link on the same phone or computer, in the same browser. That finishes the account and signs you in.",
              "If you were invited to a company, the link returns you to the invitation. Otherwise setup starts.",
            ],
          },
          {
            type: "p",
            text: "Wrong address? Choose **Change it**. Nothing yet? Check spam and promotions, then choose **Resend confirmation email**. You can resend once a minute. More fixes are in [Fix a problem](/help/fix-a-problem).",
          },
        ],
      },
      {
        heading: "The four setup steps",
        blocks: [
          {
            type: "p",
            text: "Setup takes about two minutes. Each step saves when you select the button at the bottom, and **Back** keeps your answers.",
          },
          {
            type: "list",
            items: [
              "**Your business**: the name, email and phone clients see on every quote. Quotr fills these in from your sign-up, so check them and select **Looks right**. A legal name and website are optional.",
              "**Address and GST**: search for the business address or type it, then say whether the business is registered for GST.",
              "**Work you price**: choose the work you price most. You can still price every supported type of work later.",
              "**Labour and margin**: what an hour of a carpenter and a labourer costs the business, and your target margin. Then select **Finish setup**.",
            ],
          },
          {
            type: "p",
            text: "**You're ready to price** shows how your quote header will look and a summary of your answers. Select **Price your first job** to start one. See [Your first job](/help/your-first-job).",
          },
        ],
      },
      {
        heading: "GST on your quotes",
        blocks: [
          {
            type: "list",
            items: [
              "**No**: GST is not added to client pricing.",
              "**Yes**: enter the GST number. This identifier can appear on client documents. A New Zealand company's quotes use the 15% GST rate. An Australian company is shown its own rate.",
              "An NZBN stored on the company does not decide GST registration.",
            ],
          },
          {
            type: "p",
            text: "GST on a quote is your GST treatment. It is separate from GST on a Quotr subscription, which is in [Plans and billing](/help/plans-and-billing).",
          },
        ],
      },
      {
        heading: "Carpenter and labourer costs",
        blocks: [
          {
            type: "p",
            text: "For each role choose **Quotr benchmark** or **My own cost**. The benchmarks are $60 per person-hour for a carpenter and $35 per person-hour for a labourer. Each figure is an estimating labour cost. It is not the client charge-out rate.",
          },
          {
            type: "p",
            text: "The target margin is separate: pick 10, 15 or 20%, or choose **Other**. It is gross margin, not markup. See [Rates and productivity](/help/rates-and-productivity).",
          },
        ],
      },
      {
        heading: "Where to change this later",
        blocks: [
          {
            type: "list",
            items: [
              "Business details, address, GST and work types: **Company**. See [Company details and branding](/help/company-details).",
              "Carpenter and labourer costs, and **Company gross margin %**: **Rates**. A change affects future estimates and estimates you update. An existing estimate does not change until it is updated.",
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "company-details",
    title: "Company details and branding",
    summary:
      "The business name, contact details, address, GST, logo, colours and the wording copied into new quotes.",
    group: "setup",
    appLink: { href: "/app/settings/company", label: "Company" },
    keywords: [
      "company",
      "company settings",
      "logo",
      "branding",
      "colour",
      "color",
      "trading name",
      "legal name",
      "address",
      "gst number",
      "abn",
      "nzbn",
      "payment terms",
      "quote terms",
      "exclusions",
      "assumptions",
      "validity",
      "work types",
    ],
    related: ["getting-started", "sending-a-quote", "team-and-roles"],
    sections: [
      {
        heading: "What clients see",
        blocks: [
          {
            type: "p",
            text: "Open **Company** in the menu. **Business details** holds the **Trading name**, **Legal name**, email, phone and website. The trading name is the name on Quotes and Variations when it is set.",
          },
          {
            type: "p",
            text: "**Address and region** can be filled by search, and you can edit every field before saving. This address can appear on Quotes and Variations.",
          },
          {
            type: "note",
            tone: "important",
            text: "Only owners and admins can change company settings. Your own name and email are under **Profile**, not Company.",
          },
        ],
      },
      {
        heading: "GST and identifiers",
        blocks: [
          {
            type: "p",
            text: "**Tax and identifiers** has the **Default GST rate %**, the **GST number**, and an **ABN** or **NZBN**. The GST rate is what Quotes and Variations calculate. The GST number is printed on documents and does not change that calculation. 0% is valid.",
          },
        ],
      },
      {
        heading: "Logo and colours",
        blocks: [
          {
            type: "steps",
            items: [
              "Under **Branding**, choose **Upload company logo**. PNG, JPG or WebP, up to 2 MB.",
              "Pick a **Primary colour** and **Accent colour** if you want them.",
              "Save. New Quotes and Variations use the logo and colours.",
            ],
          },
          {
            type: "note",
            tone: "tip",
            text: "Issued documents keep the branding saved with them, so a new logo does not change a quote you already sent.",
          },
        ],
      },
      {
        heading: "Wording copied into new quotes",
        blocks: [
          {
            type: "p",
            text: "**Document defaults** holds **Default quote validity (days)**, **Payment terms**, **Quote terms**, **Default exclusions** and **Default assumptions**. Put one exclusion or assumption per line. They are copied into new documents. Existing documents are not changed.",
          },
        ],
      },
      {
        heading: "Work types",
        blocks: [
          {
            type: "p",
            text: "**Work types** records the work you price most. Saving preferences does not change which work an estimate can include.",
          },
        ],
      },
    ],
  },
  {
    slug: "your-first-job",
    title: "Your first job",
    summary:
      "Name the job, describe the work, check the work and Details, then create the estimate.",
    group: "jobs",
    keywords: [
      "new project",
      "new job",
      "first job",
      "job name",
      "description",
      "brief",
      "analyse job",
      "work areas",
      "details",
      "create estimate",
      "saving",
      "loading",
      "generating",
    ],
    related: ["getting-started", "estimate-pricing-and-quote", "missing-prices"],
    sections: [
      {
        heading: "Start the job",
        blocks: [
          {
            type: "steps",
            items: [
              "Select **Price your first job** at the end of setup, or **New job** on **Jobs**.",
              "The dialog is **Start a job**. Enter a **Job name**. Add a customer only if you already know who it is for.",
              "Details come next. The name alone is not the description Quotr uses to find the work.",
            ],
          },
        ],
      },
      {
        heading: "Write a useful description",
        blocks: [
          {
            type: "p",
            text: "On **Job details**, describe the work in ordinary language: what is being built or replaced, the size, the main materials, and anything that changes the job, such as access or height. The field’s example is “Replace existing 6 × 3m deck. About 1m high. Kwila decking. Access down side of house.”",
          },
          {
            type: "p",
            text: "Select **Analyse job**. The button shows **Analysing job…** while that runs. Quotr does not visit the site. You still review what it understood.",
          },
        ],
      },
      {
        heading: "Check the work",
        blocks: [
          {
            type: "steps",
            items: [
              "Open **Check the work**. Each work area lists the work Quotr found. Use the menu on a work area to **Remove** it if it is not part of this job, or select **Add another Work Area**.",
              "Answer **Yes** or **No** on each row. Quotr prices only what is marked Yes. Rows still to answer show **Choose one**.",
              "Select **Confirm work** when every row is answered. Until then the button shows how many are left.",
            ],
          },
        ],
      },
      {
        heading: "Answer Details",
        blocks: [
          {
            type: "p",
            text: "**Details** asks for the measurements and choices the estimate needs. Select **Save** for each answer. **Could not save** means that answer was not stored. Select **Try again**.",
          },
          {
            type: "p",
            text: "Where you do not know an answer, **Not sure — use Quotr assumption** is offered on some questions. That records an assumption for you to review. It does not mean the assumption matches the site.",
          },
        ],
      },
      {
        heading: "Create the estimate",
        blocks: [
          {
            type: "p",
            text: "When the visible answers are complete, select **Create estimate**. Messages such as **Building your estimate…** mean the job is being saved or calculated. This can take up to a minute. They are not a finished client price.",
          },
          {
            type: "p",
            text: "Then review quantities and assumptions before you rely on the figures. What **Estimate**, **Pricing**, and **Quote** are for is in [Estimate, Pricing, and Quote](/help/estimate-pricing-and-quote).",
          },
        ],
      },
    ],
  },
  {
    slug: "jobs-and-today",
    title: "Jobs and Today",
    summary:
      "What Today shows, how to find a job, change its status, duplicate, archive or delete it.",
    group: "jobs",
    appLink: { href: "/app/projects", label: "Jobs" },
    keywords: [
      "today",
      "dashboard",
      "jobs",
      "job list",
      "search jobs",
      "status",
      "won",
      "lost",
      "archive",
      "restore",
      "delete",
      "duplicate",
      "copy job",
    ],
    related: ["your-first-job", "estimate-pricing-and-quote", "analytics"],
    sections: [
      {
        heading: "Today",
        blocks: [
          {
            type: "p",
            text: "**Today** shows what needs you next under **Up next**, then **Also waiting**, **Active jobs** and **Recent activity**. When nothing needs attention it says **You’re all caught up**. Won, lost, and archived work stays in Jobs.",
          },
        ],
      },
      {
        heading: "Find a job",
        blocks: [
          {
            type: "p",
            text: "**Jobs** lists every job with its stage, value incl GST and next step. Search by job, client or Q-number, or filter by stage. Select **New job** to start one.",
          },
        ],
      },
      {
        heading: "Job actions",
        blocks: [
          {
            type: "p",
            text: "Open a job's **Job actions** menu:",
          },
          {
            type: "list",
            items: [
              "**Change status…** marks a job won or lost. For a lost job you can say why, or choose **Skip for now**.",
              "**Edit job details** changes the name, customer or site.",
              "**Duplicate job** starts a new job from this one.",
              "**Archive job** hides it from active jobs. It can be restored later with **Restore**.",
              "**Delete job** hides it from Today and Jobs. It can be reversed later by an administrator, but not from the app yet.",
            ],
          },
          {
            type: "note",
            tone: "tip",
            text: "Prefer **Archive job** for work you might come back to. It is easy to undo.",
          },
        ],
      },
    ],
  },
  {
    slug: "estimate-pricing-and-quote",
    title: "Estimate, Pricing, and Quote",
    summary:
      "What each stage is for, and which changes need an updated estimate or pricing document.",
    group: "jobs",
    keywords: [
      "estimate",
      "pricing",
      "quote",
      "quantities",
      "assumptions",
      "stale",
      "update estimate",
      "recalculate",
      "continue to pricing",
      "reviewed",
    ],
    related: ["your-first-job", "missing-prices", "sending-a-quote", "rates-and-productivity"],
    sections: [
      {
        heading: "What each stage is for",
        blocks: [
          {
            type: "list",
            items: [
              "**Estimate**: quantities, hours, and costs from the job, your rates, and the assumptions still open. Review it before you rely on it.",
              "**Pricing**: the prices you intend to charge. Resolve anything still marked **Pricing required**, then mark the document reviewed. See [Missing prices and pricing review](/help/missing-prices).",
              "**Quote**: the client document, created from reviewed pricing. Sending it is a separate step. See [Sending a Quote](/help/sending-a-quote).",
            ],
          },
          {
            type: "p",
            text: "Quotr does not visit the site, check the plans, or decide what you should charge. An estimate or quote is your document. The figures are not guaranteed to be accurate or complete for a particular job.",
          },
        ],
      },
      {
        heading: "Review quantities and assumptions",
        blocks: [
          {
            type: "p",
            text: "On the estimate, read **Scope**, **Assumptions**, and the quantities before **Continue to Pricing**. If a stated count and the measured quantities disagree, the stage shows **Needs updating**. Productivity that still needs a choice shows **Review productivity**. See [Rates and productivity](/help/rates-and-productivity).",
          },
          {
            type: "p",
            text: "Assumptions you accepted, including **Not sure — use Quotr assumption**, stay visible so you can change them. Changing them does not rewrite a Pricing document or a Quote you have already created.",
          },
        ],
      },
      {
        heading: "When the estimate must be updated",
        blocks: [
          {
            type: "p",
            text: "If job details or company settings have changed since the estimate was built, the heading is **Estimate needs updating**. Select **Update estimate**. While it runs, the label is **Updating estimate…**.",
          },
          {
            type: "note",
            tone: "important",
            text: "A rate or **Company gross margin %** change applies to future estimates and to estimates you update. It does not rewrite an estimate, Pricing document, or Quote that is already saved. There is no automatic price update.",
          },
          {
            type: "p",
            text: "Pricing cannot be prepared from a stale estimate. The message is **Regenerate the estimate before preparing final pricing**. A quantity conflict blocks it as well.",
          },
        ],
      },
      {
        heading: "When pricing must be updated",
        blocks: [
          {
            type: "p",
            text: "After the estimate changes, an existing Pricing document can need to be brought up to date with the estimate. Until that is done, do not use it as the source for a new Quote. The project can show **Pricing needs to be brought up to date with the estimate**.",
          },
          {
            type: "p",
            text: "Editing a line on pricing that was already reviewed returns that document to draft. The quote is not rewritten. A Quote that has been sent is a snapshot. How to correct one is in [Sending a Quote](/help/sending-a-quote).",
          },
          {
            type: "p",
            text: "Before a Quote exists, pricing has to be reviewed. The quote action says **Mark pricing as reviewed before creating a quote**. Lines that still need a price are covered in [Missing prices and pricing review](/help/missing-prices).",
          },
        ],
      },
    ],
  },
  {
    slug: "rates-and-productivity",
    title: "Rates and productivity",
    summary:
      "Company rates, Quotr benchmarks, labour cost versus client sell, margin, and productivity.",
    group: "pricing",
    appLink: { href: "/app/rates", label: "Rates" },
    keywords: [
      "rates",
      "rate book",
      "benchmark",
      "carpenter",
      "labourer",
      "60",
      "35",
      "person-hour",
      "margin",
      "markup",
      "productivity",
      "deck",
      "calibration",
      "charge-out",
      "sell",
    ],
    related: ["missing-prices", "estimate-pricing-and-quote", "getting-started"],
    sections: [
      {
        heading: "Company rates and Quotr benchmarks",
        blocks: [
          {
            type: "p",
            text: "For each item, Quotr uses your company rate if you have set one. If not, it can use the Quotr benchmark. If neither exists, the line shows **Pricing required** rather than guessing.",
          },
          {
            type: "steps",
            items: [
              "Open **Rates**. It starts on **Your rate book**: company rates you have set, Quotr benchmarks still in use, and rates that still need a price.",
              "Find the item. Its label says whether it uses your rate, a benchmark, or still needs a price.",
              "Enter your price and save. New estimates use it.",
            ],
          },
          {
            type: "note",
            tone: "important",
            text: "Existing jobs don't change on their own. A saved estimate keeps the rates it was made with until you select **Update estimate** on that job.",
          },
          {
            type: "p",
            text: "Under **Company defaults**, **Use my rates where available** means your saved rates take priority over benchmark allowances. **Allow benchmark fallback rates** means that when a rate is missing, Quotr can still estimate using a benchmark. If that fallback is off, a missing rate stays unpriced and shows **Pricing required**.",
          },
        ],
      },
      {
        heading: "Labour cost and client sell",
        blocks: [
          {
            type: "p",
            text: "The carpenter benchmark is $60 per person-hour. The labourer benchmark is $35 per person-hour. Both are estimating labour costs: what one person-hour costs the business. They are not client charge-out rates.",
          },
          {
            type: "p",
            text: "A company carpenter or labourer cost replaces that benchmark. The client charge is then worked out from the cost and **Company gross margin %**. On a labour line in Pricing, the cost field is **Hourly cost** and the client field is **Hourly charge**.",
          },
        ],
      },
      {
        heading: "Margin and markup",
        blocks: [
          {
            type: "p",
            text: "Gross margin is the share of the selling price that is not direct cost. Markup is the amount added on top of the cost, measured against the cost. Quotr’s **Default target gross margin %** and **Company gross margin %** are margin, not markup.",
          },
          {
            type: "details",
            summary: "See a worked example",
            paragraphs: [
              "A $100 cost with a 20% gross margin becomes a $125 charge. The $25 difference is 20% of the $125 selling price.",
              "A 20% markup on that same $100 cost would be a $120 charge, because the $20 is added on top of the cost. Twenty percent margin is not twenty percent markup.",
              "If the cost is unknown, Quotr does not invent a margin. Pricing then shows **Margin unavailable**. That case is in [Missing prices and pricing review](/help/missing-prices).",
            ],
          },
        ],
      },
      {
        heading: "Productivity units",
        blocks: [
          {
            type: "p",
            text: "**Labour productivity** on **Rates** is hours required per unit. Lower values mean less labour time. The unit is on the row, for example hours per square metre or person-hours per hole. A productivity figure is time, not a dollar rate. Changing it affects future estimates only.",
          },
        ],
      },
      {
        heading: "Deck productivity review",
        blocks: [
          {
            type: "p",
            text: "Some deck estimates stop on **Review Deck productivity** before the figures are settled. A choice here applies to this job only.",
          },
          {
            type: "list",
            items: [
              "**Company calibration** uses the hours already stored for the company.",
              "**Quotr alternative** uses the benchmark hours shown for that line.",
              "**Use a different rate for this job** takes the hours you type. It does not change the organisation rate.",
            ],
          },
          {
            type: "p",
            text: "Select **Use selections** when every line has a choice. If the estimate or the company calibration changed while the review was open, review the lines again.",
          },
        ],
      },
    ],
  },
  {
    slug: "missing-prices",
    title: "Missing prices and pricing review",
    summary:
      "What Pricing required means, where to enter a client price, and what blocks review.",
    group: "pricing",
    keywords: [
      "pricing required",
      "unknown cost",
      "cost unknown",
      "client price",
      "your price",
      "margin unavailable",
      "profitability",
      "mark as reviewed",
      "quote block",
    ],
    related: ["estimate-pricing-and-quote", "rates-and-productivity", "sending-a-quote"],
    sections: [
      {
        heading: "Pricing required",
        blocks: [
          {
            type: "p",
            text: "**Pricing required** means Quotr does not have a cost it can use for that line. A missing material, a specialist item, or a rate with no company figure and no benchmark can all land here.",
          },
          {
            type: "p",
            text: "Adding a company rate does not fill in a Pricing document that already exists. Select **Update estimate**, then bring pricing up to date, or enter the price on the line. See [Rates and productivity](/help/rates-and-productivity).",
          },
        ],
      },
      {
        heading: "Enter a client price",
        blocks: [
          {
            type: "p",
            text: "Where Quotr has not calculated a cost, the line says **Enter your price for this work. Quotr has not calculated a cost or margin.** The field is **Your price**.",
          },
          {
            type: "p",
            text: "Where a cost is known, the client fields are **Unit charge** or **Hourly charge**, and **Total charge**. A client price records what you intend to charge. It does not look up a supplier, and it does not change other lines.",
          },
        ],
      },
      {
        heading: "Why margin may be unavailable",
        blocks: [
          {
            type: "p",
            text: "Margin is calculated from a known cost and the charge. If the cost is unknown, the line shows **Cost unknown** and **Margin unavailable**. Entering **Your price** does not invent that cost, so the margin stays unavailable.",
          },
        ],
      },
      {
        heading: "Before pricing review or a Quote",
        blocks: [
          {
            type: "p",
            text: "These have to be cleared before **Mark as reviewed**, and before a Quote can be created:",
          },
          {
            type: "list",
            items: [
              "An estimate that still needs updating. See [Estimate, Pricing, and Quote](/help/estimate-pricing-and-quote).",
              "Lines with no cost and no client price: **Enter a client price for lines that still have no cost before creating a Quote.**",
              "Work Quotr cannot calculate: **Enter your price for work Quotr cannot calculate before creating a Quote.**",
              "The **Pricing reviewed** checkbox: **I have reviewed this pricing before creating a client quote.** Then select **Mark as reviewed**.",
            ],
          },
          {
            type: "p",
            text: "Further edits return reviewed pricing to draft. The existing quote is not rewritten. Sending is in [Sending a Quote](/help/sending-a-quote).",
          },
        ],
      },
    ],
  },
  {
    slug: "analytics",
    title: "Analytics",
    summary:
      "Quotes sent, win rate, accepted value, where your prices came from, and what still needs a price.",
    group: "pricing",
    appLink: { href: "/app/analytics", label: "Analytics" },
    keywords: [
      "analytics",
      "reports",
      "win rate",
      "pipeline",
      "accepted value",
      "quotes sent",
      "average quote",
      "time to yes",
      "rate sources",
      "date range",
    ],
    related: ["jobs-and-today", "rates-and-productivity", "plans-and-billing"],
    sections: [
      {
        heading: "Choose the dates",
        blocks: [
          {
            type: "p",
            text: "Pick a quick date range, or **Custom range** with a **Start** and **End**. Most figures follow the range. **Current pipeline** and **Needs a price** show things as they are now.",
          },
        ],
      },
      {
        heading: "What the figures mean",
        blocks: [
          {
            type: "list",
            items: [
              "**Quotes sent**: quotes first sent in the range, at the ex GST subtotal when they left draft. A revision is a different quote. This is not cash received.",
              "**Win rate**: of the jobs first sent in the range, how many have been accepted since.",
              "**Accepted value**: quotes accepted in the range, ex GST. Variations are not included. This is contracted work, not cash received.",
              "**Accepted variations**: separate from accepted quote value. Declined variations are not included.",
              "**Rate sources**: where the estimate lines got their price. A Quotr benchmark is a starting point, not a check that the price is right.",
              "**Needs a price**: jobs with lines that still need a price. Unknown cost is not treated as zero.",
            ],
          },
          {
            type: "p",
            text: "Some detail is on the Business plan. See [Plans and billing](/help/plans-and-billing).",
          },
        ],
      },
    ],
  },
  {
    slug: "sending-a-quote",
    title: "Sending a Quote",
    summary:
      "Choose what the client sees, check Client preview, send, and revise without editing the copy you sent.",
    group: "quotes",
    keywords: [
      "send quote",
      "client preview",
      "presentation",
      "detailed",
      "grouped",
      "lump sum",
      "display",
      "accept",
      "revision",
      "resend",
      "change quote",
      "edit quote",
    ],
    related: ["what-your-client-sees", "missing-prices", "variations"],
    sections: [
      {
        heading: "Client presentation",
        blocks: [
          {
            type: "p",
            text: "On the Quote, **Client presentation** has three choices. Hidden lines stay on the quote. The choice does not change the quote total.",
          },
          {
            type: "list",
            items: [
              "**Detailed**: the client sees each visible line.",
              "**Grouped**: the client sees each Work Area with its stored total.",
              "**Lump sum**: the client sees the scope and the quote total.",
            ],
          },
          {
            type: "p",
            text: "**Client quote display** chooses which columns show: **Quantity**, **Unit**, **Unit price** and **Line total** can be shown or hidden. **Description** is always shown. A title, scope summary and valid-until date are optional.",
          },
        ],
      },
      {
        heading: "Check Client preview",
        blocks: [
          {
            type: "steps",
            items: [
              "Select **Client preview** and read the document the way the client will.",
              "Confirm the client name, site, scope, totals, and GST.",
              "Return to the quote if something on a draft still needs a change.",
            ],
          },
        ],
      },
      {
        heading: "Send",
        blocks: [
          {
            type: "steps",
            items: [
              "Select **Send quote**. Choose the client and check the email. Nothing is emailed until you confirm.",
              "Add a message if you like, then confirm. The client gets a secure link to that exact revision.",
              "Prefer to send it yourself? **Copy client link** and paste it into your own email or text.",
            ],
          },
          {
            type: "p",
            text: "The client can **Accept quote** or **Decline** from the link. You can also **Mark accepted manually** when you received acceptance another way. What the client sees is in [What your client sees](/help/what-your-client-sees).",
          },
        ],
      },
      {
        heading: "Corrections and revisions",
        blocks: [
          {
            type: "p",
            text: "A sent quote is not edited in place, so the client's copy never changes under them. To change the commercial content, update the pricing, then:",
          },
          {
            type: "list",
            items: [
              "On a draft, **Update from Pricing** replaces that draft with a new snapshot from reviewed pricing.",
              "On a quote you have already sent, **Create revision** makes a new draft and does not change the quote the client has.",
              "**Resend quote** emails the same revision again. It does not change the snapshot.",
            ],
          },
          {
            type: "p",
            text: "There is no automatic update of a quote when rates or the estimate change. After the client has accepted, a change of scope or price is a Variation. See [Variations](/help/variations).",
          },
        ],
      },
    ],
  },
  {
    slug: "what-your-client-sees",
    title: "What your client sees",
    summary:
      "The quote link, accepting with a signature, declining, and printing or saving a PDF.",
    group: "quotes",
    keywords: [
      "client",
      "customer",
      "accept",
      "acceptance",
      "signature",
      "sign",
      "decline",
      "print",
      "pdf",
      "save as pdf",
      "download",
    ],
    related: ["sending-a-quote", "variations", "company-details"],
    sections: [
      {
        heading: "The quote link",
        blocks: [
          {
            type: "p",
            text: "The client opens the link from the email. They do not need a Quotr account. They see your logo, business details and the quote the way you set it in **Client presentation**.",
          },
        ],
      },
      {
        heading: "Accept or decline",
        blocks: [
          {
            type: "list",
            items: [
              "**Accept quote** asks for their name and email and a signature. They can type or draw it.",
              "**Decline** asks **Decline this quote?** and lets them say why. That is optional.",
            ],
          },
          {
            type: "p",
            text: "You see the response on the quote. A quote that was already sent can still be accepted after a trial or subscription ends.",
          },
        ],
      },
      {
        heading: "Print or save as PDF",
        blocks: [
          {
            type: "p",
            text: "**Print / Save as PDF** opens a clean print view. Use your browser's print dialog and choose **Save as PDF** to keep a copy or attach it to your own email.",
          },
        ],
      },
    ],
  },
  {
    slug: "variations",
    title: "Variations",
    summary:
      "Change the agreed scope or price after the client accepts, send it, and record their answer.",
    group: "variations",
    keywords: [
      "variation",
      "variations",
      "change order",
      "extra work",
      "omission",
      "issue revision",
      "withdraw",
      "record client response",
    ],
    related: ["sending-a-quote", "missing-prices", "subcontractor-price-requests"],
    sections: [
      {
        heading: "When you can create one",
        blocks: [
          {
            type: "p",
            text: "Variations open after the quote is accepted. The accepted Quote remains the contract baseline. Each accepted Variation changes the revised accepted contract.",
          },
        ],
      },
      {
        heading: "Create and send",
        blocks: [
          {
            type: "steps",
            items: [
              "On the job, open **Variations** and select **Create Variation**. Add a **Title** and **Summary of change**.",
              "Add the items and a price for every item. An omission reduces the contract value.",
              "When it is ready, select **Issue revision**. Once issued, its scope, pricing, and client attachments cannot be changed.",
              "**Send to client** emails that issued revision. It changes the agreed scope and contract value only if accepted.",
            ],
          },
        ],
      },
      {
        heading: "The client's answer",
        blocks: [
          {
            type: "p",
            text: "The client accepts or declines from the link. If they told you another way, select **Record client response**, choose **Accepted** or **Declined**, and note how you know.",
          },
          {
            type: "p",
            text: "An unissued draft can be deleted with **Delete draft**. That cannot be undone, and Variation numbers are not reused. A sent Variation can be withdrawn with **Withdraw Variation**.",
          },
        ],
      },
    ],
  },
  {
    slug: "subcontractor-price-requests",
    title: "Subbie price requests",
    summary:
      "Ask subcontractors to price part of a job, track their replies, and use a price in Pricing.",
    group: "variations",
    keywords: [
      "subcontractor",
      "subbie",
      "subbies",
      "requests",
      "request a price",
      "price request",
      "rfq",
      "tender",
      "supplier",
      "electrical",
      "tiling",
    ],
    related: ["contacts", "missing-prices", "variations"],
    sections: [
      {
        heading: "Send a request",
        blocks: [
          {
            type: "p",
            text: "On a job, open **Subbie prices** and select **Request a price**. Sending a request does not change the Quote or choose a supplier.",
          },
          {
            type: "steps",
            items: [
              "**What do you need priced?** Pick a work area or write your own scope, and give the quantities.",
              "**How should they price it?** Choose how you want the price, and add items from the job if they help.",
              "**Who should price it?** Choose one or more subbies. Each gets their own link and email.",
              "**Site and files**: share only what they need. Nothing is shared until you select it.",
              "**Review and send**. Sending does not award the work.",
            ],
          },
          {
            type: "note",
            tone: "tip",
            text: "A subbie needs an email contact on their business profile first. Add them under **Contacts**. See [Contacts](/help/contacts).",
          },
        ],
      },
      {
        heading: "Track replies",
        blocks: [
          {
            type: "p",
            text: "Each subbie shows a status such as **Awaiting price**, **Price received**, **Question asked**, **Declined to quote**, **Not delivered** or **Expired**. Answer a question to just that subbie or to everyone.",
          },
          {
            type: "p",
            text: "Got a price by phone or text? Select **Record a price they gave you**. It is saved as their reply and marked as recorded by you.",
          },
        ],
      },
      {
        heading: "Use a price",
        blocks: [
          {
            type: "p",
            text: "Choose a response and a pricing decision. Nothing is applied until you confirm. It changes draft Pricing and does not award the work or tell the subbie. You can also **Save as reusable rate** on their profile.",
          },
          {
            type: "p",
            text: "Sending a request uses the same access as other new job work. When a trial or subscription has stopped new quotes, a new request stops as well.",
          },
        ],
      },
    ],
  },
  {
    slug: "contacts",
    title: "Contacts: clients and subbies",
    summary:
      "Save clients so new jobs fill in faster, and keep subcontractors with their trades, regions and rates.",
    group: "variations",
    appLink: { href: "/app/contacts", label: "Contacts" },
    keywords: [
      "contacts",
      "clients",
      "customers",
      "customer",
      "subbies",
      "subcontractors",
      "trades",
      "service regions",
      "archive contact",
      "rates",
    ],
    related: ["subcontractor-price-requests", "your-first-job", "jobs-and-today"],
    sections: [
      {
        heading: "Clients",
        blocks: [
          {
            type: "p",
            text: "**Contacts** › **Clients** lists your customers. Customer details help fill new jobs. Existing jobs and issued documents keep their saved details.",
          },
          {
            type: "p",
            text: "Search by name, email or phone. **Archive** hides a client. Turn on **Show archived** to see them again.",
          },
        ],
      },
      {
        heading: "Subbies",
        blocks: [
          {
            type: "p",
            text: "**Contacts** › **Subbies** holds the subcontractors you work with. Filter by work area or search by trading name, contact, email or phone.",
          },
          {
            type: "list",
            items: [
              "**Overview**: business and address, people, work areas, service regions and commercial preferences. Mark one person as the **Primary contact**.",
              "**Rates**: reusable rates by work area, with dates, inclusions and exclusions. Rates are stored ex GST in NZD.",
              "**Requests**: the price requests you've sent them.",
            ],
          },
          {
            type: "p",
            text: "Archive only hides a subbie from the active directory. Nothing is deleted.",
          },
        ],
      },
    ],
  },
  {
    slug: "team-and-roles",
    title: "Team members and roles",
    summary:
      "Invite people, choose what each role can do, and remove someone.",
    group: "account",
    appLink: { href: "/app/settings/team", label: "Team" },
    keywords: [
      "team",
      "invite",
      "invitation",
      "users",
      "staff",
      "employee",
      "seat",
      "role",
      "owner",
      "admin",
      "estimator",
      "viewer",
      "remove user",
    ],
    related: ["plans-and-billing", "sign-in-and-security", "fix-a-problem"],
    sections: [
      {
        heading: "Invite someone",
        blocks: [
          {
            type: "steps",
            items: [
              "Open **Team** and select **Invite someone**.",
              "Enter their email and choose a role, then select **Invite member**.",
              "They get an email. They sign up or sign in with that same address to join. Until then they show as **Invited**, with no access until accepted.",
            ],
          },
          {
            type: "note",
            tone: "important",
            text: "Team members are on Quotr Business. Additional Business users cost $35 + GST/month each. Billing begins when they accept the invitation. Only the Owner can invite or remove people.",
          },
        ],
      },
      {
        heading: "What each role can do",
        blocks: [
          {
            type: "list",
            items: [
              "**Owner**: full control: team, billing, company settings, rates, projects, estimates, pricing, and quotes.",
              "**Admin**: runs the company day to day, and can change roles for Estimators and Viewers. Cannot invite paid users, remove users, or manage payment.",
              "**Estimator**: creates and sends commercial work: projects, estimates, pricing, and quotes. No team or billing changes.",
              "**Viewer**: views projects, estimates, pricing, and quotes. Cannot create, edit, or send.",
            ],
          },
        ],
      },
      {
        heading: "Remove someone",
        blocks: [
          {
            type: "p",
            text: "Select **Remove** next to the person. Their access ends immediately and the subscription moves to the lower user count. Unused time is credited to your next invoice, not refunded as cash.",
          },
        ],
      },
    ],
  },
  {
    slug: "sign-in-and-security",
    title: "Sign in and password",
    summary: "Sign in, reset a forgotten password, change it, and sign out.",
    group: "account",
    appLink: { href: "/app/profile", label: "Profile" },
    keywords: [
      "login",
      "log in",
      "sign in",
      "password",
      "forgot password",
      "reset",
      "change password",
      "logout",
      "log out",
      "sign out",
    ],
    related: ["fix-a-problem", "email-and-your-data", "team-and-roles"],
    sections: [
      {
        heading: "Forgot your password",
        blocks: [
          {
            type: "steps",
            items: [
              "On the sign-in page, select **Forgot password** and enter your email.",
              "If an account exists for that email, Quotr sends reset instructions.",
              "On **Set a new password**, choose a new one. You do not need the old password.",
            ],
          },
          {
            type: "links",
            items: [
              { href: "/login", label: "Sign in" },
              { href: "/forgot-password", label: "Forgot password" },
            ],
          },
        ],
      },
      {
        heading: "Change your password",
        blocks: [
          {
            type: "p",
            text: "Signed in, open **Profile** › **Security**. Enter your **Current password**, a **New password** of at least 8 characters, and confirm it.",
          },
        ],
      },
      {
        heading: "Sign out",
        blocks: [
          {
            type: "p",
            text: "Use **Log out** in the account menu, or **Profile** › **Account**, which signs you out of Quotr on this device.",
          },
        ],
      },
    ],
  },
  {
    slug: "plans-and-billing",
    title: "Plans and billing",
    summary:
      "The trial, Builder and Business plans, the billing portal, late payments and cancelling.",
    group: "account",
    appLink: { href: "/app/settings/billing", label: "Plan & billing" },
    keywords: [
      "trial",
      "plan",
      "plans",
      "builder",
      "business",
      "billing",
      "invoice",
      "payment",
      "card",
      "cancel",
      "subscription",
      "gst",
      "price",
    ],
    related: ["team-and-roles", "email-and-your-data", "getting-started"],
    sections: [
      {
        heading: "Trial and plans",
        blocks: [
          {
            type: "p",
            text: "A new organisation starts a 14-day trial with Business features for one user. The trial does not ask for a card.",
          },
          {
            type: "list",
            items: [
              "**Quotr Builder** is $65 a month, for one user, with estimating, quoting, company rates, and client quote send and acceptance.",
              "**Quotr Business** is $79 a month. The first user is included. Add further users from **Team**, up to five in total. An extra Business user is $35 a month.",
              "Those prices are excluding GST. Where New Zealand GST applies to the subscription, 15% is added on top. The amount you confirm at checkout is what you pay.",
            ],
          },
          {
            type: "p",
            text: "When the trial ends, choose **Quotr Builder** or **Business** to keep creating and sending new work. Existing jobs, estimates, pricing and quotes stay available to view. A quote that was already sent can still be accepted.",
          },
        ],
      },
      {
        heading: "Change plan or payment details",
        blocks: [
          {
            type: "p",
            text: "Open **Plan & billing**. You can choose Builder or Business, and upgrade from Builder to Business. A change takes effect when billing confirms it. **Manage billing** opens the billing portal for cards and invoices.",
          },
        ],
      },
      {
        heading: "Late payment and cancelling",
        blocks: [
          {
            type: "p",
            text: "If a payment is past due, full access continues for seven days and a billing warning is shown. New work stops after that unless the payment is resolved.",
          },
          {
            type: "p",
            text: "Cancel in the billing portal. Cancelling stops the next renewal. It does not, by itself, refund the period already paid. A remedy the law requires is still available. Cancelling does not delete jobs or close the account. See [Email and your data](/help/email-and-your-data).",
          },
        ],
      },
    ],
  },
  {
    slug: "email-and-your-data",
    title: "Email preferences and your data",
    summary:
      "Product update emails, and how to ask for your account to be closed.",
    group: "account",
    appLink: { href: "/app/profile", label: "Profile" },
    keywords: [
      "email preferences",
      "product updates",
      "unsubscribe",
      "newsletter",
      "marketing",
      "delete account",
      "close account",
      "deletion",
      "privacy",
      "personal information",
    ],
    related: ["plans-and-billing", "sign-in-and-security"],
    sections: [
      {
        heading: "Product update emails",
        blocks: [
          {
            type: "p",
            text: "Signed in, open **Profile** → **Email preferences**. Choose occasional product updates and practical Quotr tips, or **No thanks**, then **Save preference**. Account, security and service emails are separate and always sent.",
          },
          {
            type: "p",
            text: "Loops processes the contact, consent, and account-usage information needed for those optional updates. The same choice covers the First job and rates sequence, which is sending, and optional reminders about unfinished setup, a first estimate, a first Quote, and a trial that is ending. Those reminders are not sending yet. You can unsubscribe from them separately from account, security, and service emails. If you cannot sign in, email [hello@get-quotr.com](mailto:hello@get-quotr.com).",
          },
        ],
      },
      {
        heading: "Close your account",
        blocks: [
          {
            type: "p",
            text: "Open **Profile** › **Account** › **Request account deletion**. That records a request to close your account. It does not delete it straight away, and it is separate from cancelling a plan.",
          },
          {
            type: "p",
            text: "There is no download of the whole account. For questions about personal information, email [hello@get-quotr.com](mailto:hello@get-quotr.com).",
          },
        ],
      },
    ],
  },
  {
    slug: "fix-a-problem",
    title: "Fix a problem",
    summary: "Pick what's happening. Each fix takes a minute or two.",
    group: "fix",
    layout: "accordion",
    keywords: [
      "problem",
      "issue",
      "broken",
      "not working",
      "error",
      "help",
      "stuck",
      "troubleshoot",
      "email not arriving",
      "spam",
      "expired",
    ],
    related: ["getting-started", "sign-in-and-security", "sending-a-quote"],
    sections: [
      {
        heading: "My confirmation email hasn't arrived",
        id: "confirmation-email",
        blocks: [
          {
            type: "steps",
            items: [
              "Wait two minutes, then check **Spam**, **Promotions** and **Updates**.",
              "Search your inbox for **Quotr**.",
              "On the **Check your email** screen, check the address. If it is wrong, choose **Change it**.",
              "Choose **Resend confirmation email**. You can resend once a minute.",
            ],
          },
          {
            type: "note",
            tone: "tip",
            text: "Work email? Some company filters hold new senders. Ask whoever runs your email to allow emails from get-quotr.com.",
          },
        ],
      },
      {
        heading: "The confirmation link says it has expired",
        id: "confirmation-link",
        blocks: [
          {
            type: "steps",
            items: [
              "Use the newest confirmation email. Resending makes older links stop working.",
              "Open it on the same phone or computer, in the same browser you signed up with.",
              "Still failing? Go back to **Check your email** in that browser and choose **Resend confirmation email**.",
            ],
          },
        ],
      },
      {
        heading: "I can't sign in",
        id: "cant-sign-in",
        blocks: [
          {
            type: "steps",
            items: [
              "Check you are using the email you signed up with.",
              "If you have not confirmed your email yet, open the confirmation link first.",
              "Select **Forgot password** to set a new one. See [Sign in and password](/help/sign-in-and-security).",
            ],
          },
        ],
      },
      {
        heading: "My client didn't get the quote",
        id: "client-didnt-get-quote",
        blocks: [
          {
            type: "steps",
            items: [
              "Open the quote and check the email address it was sent to.",
              "Ask the client to check spam and junk.",
              "Select **Resend quote**, or **Copy client link** and send it yourself by email or text.",
            ],
          },
        ],
      },
      {
        heading: "Lines say \"Pricing required\"",
        id: "pricing-required",
        blocks: [
          {
            type: "p",
            text: "Quotr has no cost for those lines. Enter **Your price** on each line, or add a company rate and update the estimate. See [Missing prices and pricing review](/help/missing-prices).",
          },
        ],
      },
      {
        heading: "I changed a rate but the job didn't change",
        id: "rate-didnt-change-job",
        blocks: [
          {
            type: "p",
            text: "That is on purpose. A saved estimate keeps the rates it was made with. Open the job and select **Update estimate**, then bring pricing up to date. A quote you already sent never changes. See [Estimate, Pricing, and Quote](/help/estimate-pricing-and-quote).",
          },
        ],
      },
      {
        heading: "A page is stuck on \"Updating…\"",
        id: "stuck-updating",
        blocks: [
          {
            type: "steps",
            items: [
              "Building or updating an estimate can take up to a minute. Give it that long.",
              "Check your internet connection, then refresh the page. Saved answers stay saved.",
              "Still stuck? Contact support and say which job and what you pressed.",
            ],
          },
        ],
      },
      {
        heading: "A team member's invite isn't working",
        id: "invite-not-working",
        blocks: [
          {
            type: "steps",
            items: [
              "They must sign up or sign in with the exact email the invite went to. Otherwise Quotr says the invitation was sent to a different email address.",
              "If it says the invitation is no longer valid, ask the Owner to invite them again from **Team**.",
              "Team members need Quotr Business. See [Team members and roles](/help/team-and-roles).",
            ],
          },
        ],
      },
    ],
  },
];

const articlesBySlug = new Map(HELP_ARTICLES.map((article) => [article.slug, article]));

export function getHelpArticle(slug: string): HelpArticle | null {
  return articlesBySlug.get(slug) ?? null;
}

export function getHelpGroup(groupId: string) {
  return HELP_GROUPS.find((group) => group.id === groupId) ?? null;
}

export function helpArticlesInGroup(groupId: HelpGroupId): HelpArticle[] {
  const group = HELP_GROUPS.find((item) => item.id === groupId);
  if (!group) return [];
  return group.slugs.map((slug) => {
    const article = articlesBySlug.get(slug);
    if (!article) {
      throw new Error(`Help group ${groupId} is missing ${slug}.`);
    }
    return article;
  });
}

/** Guides in reading order, for previous and next links. */
export function helpArticleNeighbours(slug: string): {
  previous: HelpArticle | null;
  next: HelpArticle | null;
} {
  const ordered: string[] = HELP_GROUPS.flatMap((group) => [...group.slugs]);
  const index = ordered.indexOf(slug);
  if (index < 0) return { previous: null, next: null };
  const previous = index > 0 ? getHelpArticle(ordered[index - 1]!) : null;
  const next = index < ordered.length - 1 ? getHelpArticle(ordered[index + 1]!) : null;
  return { previous, next };
}

/** Rough reading time from the visible words, at least one minute. */
export function helpReadingMinutes(article: HelpArticle): number {
  const words = helpArticlePlainText(article).split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

function blockText(block: HelpBlock): string {
  switch (block.type) {
    case "p":
    case "note":
      return helpVisibleText(block.text);
    case "steps":
    case "list":
      return block.items.map(helpVisibleText).join(" ");
    case "links":
      return block.items.map((item) => item.label).join(" ");
    case "details":
      return helpVisibleText(`${block.summary} ${block.paragraphs.join(" ")}`);
  }
}

/** Visible words for a future helper. Keywords are for search, not this text. */
export function helpArticlePlainText(article: HelpArticle): string {
  const parts = [article.title, article.summary];
  for (const section of article.sections) {
    parts.push(section.heading);
    for (const block of section.blocks) parts.push(blockText(block));
  }
  return parts.join("\n");
}
