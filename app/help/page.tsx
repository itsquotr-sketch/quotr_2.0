import Link from "next/link";
import { HelpQuickAnswers, HelpTopicGrid } from "@/components/help/help-article";
import { helpLinkClass, HelpSupport } from "@/components/help/help-frame";
import { HelpSearch } from "@/components/help/help-search";
import { getHelpArticle, type HelpArticle } from "@/lib/help/content";
import { appStoreSurfaceRequestKind } from "@/lib/app-store/surface.server";
import {
  HELP_HOME_QUICK_ANSWER_IDS,
  HELP_POPULAR_SEARCHES,
  helpContextById,
} from "@/lib/help/context";

export default async function HelpPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string | string[]; q?: string | string[] }>;
}) {
  const params = await searchParams;
  const surface = await appStoreSurfaceRequestKind();
  const from = typeof params.from === "string" ? helpContextById(params.from) : null;
  const query = typeof params.q === "string" ? params.q.slice(0, 80) : "";
  const fromGuides = from
    ? from.slugs
        .map((slug) => getHelpArticle(slug))
        .filter((article): article is HelpArticle => article != null)
    : [];

  return (
    <div className="space-y-9 pb-10 sm:space-y-10">
      <section className="max-w-[720px]">
        <h1 className="text-[30px] font-semibold leading-tight tracking-tight sm:text-[40px]">
          How can we help?
        </h1>
        <div className="mt-5">
          <HelpSearch initialQuery={query} popular={HELP_POPULAR_SEARCHES} />
        </div>
      </section>

      {from && fromGuides.length > 0 ? (
        <section
          aria-labelledby="help-from-heading"
          className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl border border-black/10 bg-white px-5 py-4"
          data-help-from={from.id}
        >
          <h2
            id="help-from-heading"
            className="text-xs font-semibold tracking-[0.06em] text-foreground/70 uppercase"
          >
            You came from {from.label}
          </h2>
          {fromGuides.map((article) => (
            <Link
              key={article.slug}
              href={`/help/${article.slug}`}
              className={`inline-flex min-h-11 items-center text-[15px] font-medium ${helpLinkClass()}`}
            >
              {article.title}
            </Link>
          ))}
        </section>
      ) : null}

      <section aria-labelledby="help-topics-heading">
        <h2 id="help-topics-heading" className="mb-3.5 text-xl font-semibold tracking-tight">
          Browse by task
        </h2>
        <HelpTopicGrid />
      </section>

      <div className="flex flex-wrap items-start gap-6">
        <section aria-labelledby="help-quick-heading" className="min-w-0 flex-[999_1_560px]">
          <h2 id="help-quick-heading" className="mb-3.5 text-xl font-semibold tracking-tight">
            Quick answers
          </h2>
          <HelpQuickAnswers ids={HELP_HOME_QUICK_ANSWER_IDS} surface={surface} />
        </section>
        <HelpSupport className="min-w-0 flex-[1_1_300px] lg:mt-11" />
      </div>
    </div>
  );
}
