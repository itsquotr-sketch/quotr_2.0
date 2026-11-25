/**
 * UI v5 Details page: the one "Next" card. Presentation only — derived from
 * what the page already loads (latest quote, pricing sheet, estimate).
 */
export type JobNextStep = {
  title: string;
  body: string;
  cta: string;
  href: string;
};

export function jobNextStep(input: {
  projectId: string;
  quote: { id: string; status: string } | null;
  pricingId: string | null;
  hasEstimate: boolean;
  estimateIsStale: boolean;
  hasWorkAreas: boolean;
}): JobNextStep {
  const base = `/app/projects/${input.projectId}`;
  if (input.quote) {
    const sent = input.quote.status !== "draft";
    return {
      title: sent ? "Quote is with the client" : "Quote is drafted",
      body: sent
        ? "Follow it up, or record the client's answer when it comes in."
        : "Check the wording and layout, then send it when you're ready.",
      cta: "Open quote",
      href: `${base}/quotes/${input.quote.id}`,
    };
  }
  if (input.pricingId) {
    return {
      title: "Pricing in progress",
      body: "Set your margin or total price, then prepare the quote.",
      cta: "Open pricing",
      href: `${base}/pricing/${input.pricingId}`,
    };
  }
  if (input.hasEstimate) {
    return input.estimateIsStale
      ? {
          title: "Estimate needs updating",
          body: "Job details changed since the estimate was built.",
          cta: "Update estimate",
          href: base,
        }
      : {
          title: "Estimate is ready",
          body: "Review quantities, labour and anything without a price.",
          cta: "Review estimate",
          href: base,
        };
  }
  return input.hasWorkAreas
    ? {
        title: "Answer the open questions",
        body: "Quotr needs a few details before it can build the estimate.",
        cta: "Go to estimate",
        href: base,
      }
    : {
        title: "Tell Quotr about the job",
        body: "Describe the work and Quotr finds the work areas for you.",
        cta: "Start the estimate",
        href: base,
      };
}
