import { appStoreBillingNote, type AppStoreSurfaceKind } from "@/lib/app-store/surface";
import { HELP_ARTICLES, type HelpArticle } from "@/lib/help/content";
import type { HelpQuickAnswer } from "@/lib/help/context";

/**
 * Help inside the iPhone and Android apps.
 *
 * The apps don't sell or change plans or seats (Apple 3.1.1 / 3.1.3(f),
 * Google Play payments policy), so help shown there must not quote plan
 * prices or send people to checkout or the billing portal. On the website
 * (kind null) everything is returned unchanged.
 */

const APP_PLANS_SECTIONS = (kind: AppStoreSurfaceKind): HelpArticle["sections"] => [
  {
    heading: "Trial and plans",
    blocks: [
      {
        type: "p",
        text: "A new organisation starts a 14-day trial with Business features for one user. The trial does not ask for a card.",
      },
      { type: "note", tone: "important", text: appStoreBillingNote(kind) },
      {
        type: "p",
        text: "If a trial or subscription has ended, your jobs, estimates, pricing and quotes stay available to view. A quote that was already sent can still be accepted.",
      },
    ],
  },
  {
    heading: "Late payment",
    blocks: [
      {
        type: "p",
        text: "If a payment is past due, full access continues for seven days and a billing warning is shown. New work stops after that unless the payment is resolved.",
      },
    ],
  },
  {
    heading: "Your data",
    blocks: [
      {
        type: "p",
        text: "Ending a subscription does not delete jobs or close the account. See [Email and your data](/help/email-and-your-data).",
      },
    ],
  },
];

const APP_TEAM_NOTE =
  "Team members are on Quotr Business. Only the Owner can invite or remove people.";

const APP_SEAT_PRICE_NOTE = /Additional Business users cost[^.]*\.\s*Billing begins[^.]*\.\s*/;

export function helpArticleForSurface(
  article: HelpArticle,
  kind: AppStoreSurfaceKind | null
): HelpArticle {
  if (!kind) return article;
  if (article.slug === "plans-and-billing") {
    return {
      ...article,
      appLink: undefined,
      keywords: article.keywords.filter((word) => !["price", "card", "invoice", "gst"].includes(word)),
      sections: APP_PLANS_SECTIONS(kind),
    };
  }
  if (article.slug === "team-and-roles") {
    return {
      ...article,
      sections: article.sections.map((section) => ({
        ...section,
        blocks: section.blocks.map((block) =>
          block.type === "note" && APP_SEAT_PRICE_NOTE.test(block.text)
            ? { ...block, text: APP_TEAM_NOTE }
            : block
        ),
      })),
    };
  }
  return article;
}

export function helpArticlesForSurface(kind: AppStoreSurfaceKind | null): readonly HelpArticle[] {
  return kind ? HELP_ARTICLES.map((article) => helpArticleForSurface(article, kind)) : HELP_ARTICLES;
}

export function helpQuickAnswerForSurface(
  answer: HelpQuickAnswer,
  kind: AppStoreSurfaceKind | null
): HelpQuickAnswer {
  if (!kind || answer.id !== "trial-ends") return answer;
  return {
    ...answer,
    answer: `Your jobs, estimates and quotes stay available to view, and a quote you already sent can still be accepted. ${appStoreBillingNote(kind)} See [Plans and billing](/help/plans-and-billing).`,
  };
}
