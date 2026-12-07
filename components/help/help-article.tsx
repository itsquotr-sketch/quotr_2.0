import {
  ArrowLeft,
  ArrowRight,
  CircleAlert,
  CircleCheck,
  CircleDollarSign,
  ClipboardList,
  FileText,
  Lightbulb,
  Plus,
  Repeat,
  Users,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { HelpFeedback } from "@/components/help/help-feedback";
import { helpFocusRing, helpLinkClass, HelpSupport } from "@/components/help/help-frame";
import { HelpInline } from "@/components/help/help-inline";
import { HelpHashScroll, HelpOnThisPage } from "@/components/help/help-on-this-page";
import {
  HELP_GROUPS,
  HELP_ON_THIS_PAGE_MIN_SECTIONS,
  getHelpArticle,
  getHelpGroup,
  helpArticleNeighbours,
  helpArticlesInGroup,
  helpReadingMinutes,
  helpSectionId,
  type HelpArticle,
  type HelpBlock,
  type HelpGroupId,
  type HelpMedia,
} from "@/lib/help/content";
import { helpQuickAnswer, type HelpQuickAnswer } from "@/lib/help/context";
import { helpQuickAnswerForSurface } from "@/lib/help/surface";
import type { AppStoreSurfaceKind } from "@/lib/app-store/surface";

const GROUP_ICONS: Record<HelpGroupId, LucideIcon> = {
  setup: CircleCheck,
  jobs: ClipboardList,
  pricing: CircleDollarSign,
  quotes: FileText,
  variations: Repeat,
  account: Users,
  fix: Wrench,
};

export function HelpGroupIcon({ group, className }: { group: HelpGroupId; className?: string }) {
  const Icon = GROUP_ICONS[group];
  return <Icon className={className} aria-hidden="true" />;
}

function Block({ block }: { block: HelpBlock }) {
  switch (block.type) {
    case "p":
      return (
        <p>
          <HelpInline text={block.text} />
        </p>
      );
    case "steps":
      return (
        <ol className="space-y-2" data-help-steps>
          {block.items.map((item, index) => (
            <li
              key={item}
              className="flex gap-3 rounded-[14px] border border-black/10 bg-white p-3.5"
            >
              <span
                className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#242723] text-sm font-semibold text-[#faf9f5]"
                aria-hidden="true"
              >
                {index + 1}
              </span>
              <span className="min-w-0 pt-0.5">
                <span className="sr-only">Step {index + 1}: </span>
                <HelpInline text={item} />
              </span>
            </li>
          ))}
        </ol>
      );
    case "list":
      return (
        <ul className="list-disc space-y-2 pl-5 marker:text-foreground/40">
          {block.items.map((item) => (
            <li key={item}>
              <HelpInline text={item} />
            </li>
          ))}
        </ul>
      );
    case "links":
      return (
        <ul className="flex flex-wrap gap-2">
          {block.items.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className={`inline-flex min-h-11 items-center rounded-lg border border-black/15 bg-white px-4 text-sm font-medium hover:border-black/30 ${helpFocusRing()}`}
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      );
    case "details":
      return (
        <details className="group rounded-[14px] border border-black/10 bg-white px-4">
          <summary
            className={`flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 font-medium [&::-webkit-details-marker]:hidden ${helpFocusRing()}`}
          >
            <HelpInline text={block.summary} />
            <Plus className="size-4 shrink-0 transition-transform group-open:rotate-45" aria-hidden="true" />
          </summary>
          <div className="space-y-3 pb-4">
            {block.paragraphs.map((paragraph) => (
              <p key={paragraph}>
                <HelpInline text={paragraph} />
              </p>
            ))}
          </div>
        </details>
      );
    case "note": {
      const important = block.tone === "important";
      const Icon = important ? CircleAlert : Lightbulb;
      return (
        <div
          role="note"
          className={`flex gap-3 rounded-[14px] px-4 py-3.5 ${important ? "bg-[#fff1e3]" : "bg-[#eef4ee]"}`}
          data-help-note={block.tone}
        >
          <Icon
            className={`mt-0.5 size-5 shrink-0 ${important ? "text-[#a14b00]" : "text-[#2f6b45]"}`}
            aria-hidden="true"
          />
          <p className="min-w-0">
            <span className="sr-only">{important ? "Important: " : "Tip: "}</span>
            <HelpInline text={block.text} />
          </p>
        </div>
      );
    }
  }
}

export function HelpBlocks({ blocks, idPrefix }: { blocks: readonly HelpBlock[]; idPrefix: string }) {
  return (
    <div className="space-y-3">
      {blocks.map((block, index) => (
        <Block key={`${idPrefix}-${index}`} block={block} />
      ))}
    </div>
  );
}

function SectionMedia({ media }: { media: HelpMedia }) {
  const caption = media.caption ? (
    <figcaption className="mt-2 text-sm leading-6 text-foreground/75">{media.caption}</figcaption>
  ) : null;

  if (media.kind === "video") {
    return (
      <figure className="mt-3 max-w-full">
        <video controls preload="metadata" src={media.src} className="h-auto max-w-full rounded-md">
          {media.alt}
        </video>
        {caption}
      </figure>
    );
  }

  return (
    <figure className="mt-3 max-w-full">
      {/* A real file is supplied with the section. There is no placeholder. */}
      <img src={media.src} alt={media.alt} className="h-auto max-w-full rounded-md" />
      {caption}
    </figure>
  );
}

/** The guide's sections. Accordion guides open one question at a time. */
export function HelpArticleSections({
  article,
  headingLevel = 2,
}: {
  article: HelpArticle;
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  if (article.layout === "accordion") {
    return (
      <div className="overflow-hidden rounded-2xl border border-black/10 bg-white" data-help-accordion>
        {article.sections.map((section, index) => {
          const id = helpSectionId(section);
          return (
            <details
              key={id}
              id={id}
              className={`group scroll-mt-6 px-4 ${index > 0 ? "border-t border-black/10" : ""}`}
            >
              <summary
                className={`flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden ${helpFocusRing()}`}
              >
                <Heading className="text-[15px] font-semibold">{section.heading}</Heading>
                <Plus
                  className="size-5 shrink-0 text-foreground/60 transition-transform group-open:rotate-45"
                  aria-hidden="true"
                />
              </summary>
              <div className="pb-4">
                <HelpBlocks blocks={section.blocks} idPrefix={id} />
              </div>
            </details>
          );
        })}
      </div>
    );
  }

  return (
    <>
      {article.sections.map((section) => {
        const id = helpSectionId(section);
        return (
          <section key={id} id={id} className="mt-9 scroll-mt-6 first:mt-0">
            <Heading className="mb-3 break-words text-xl font-semibold tracking-tight sm:text-[22px]">
              {section.heading}
            </Heading>
            <HelpBlocks blocks={section.blocks} idPrefix={id} />
            {section.media ? <SectionMedia media={section.media} /> : null}
          </section>
        );
      })}
    </>
  );
}

export function HelpArticleBody({ article }: { article: HelpArticle }) {
  const group = getHelpGroup(article.group);
  const { previous, next } = helpArticleNeighbours(article.slug);
  const related = article.related
    .map((slug) => getHelpArticle(slug))
    .filter((item): item is HelpArticle => item != null)
    .slice(0, 4);
  const pageNav =
    article.layout !== "accordion" && article.sections.length >= HELP_ON_THIS_PAGE_MIN_SECTIONS
      ? article.sections.map((section) => ({
          id: helpSectionId(section),
          heading: section.heading,
        }))
      : [];
  const minutes = helpReadingMinutes(article);

  return (
    <div className="flex flex-wrap items-start gap-x-10 gap-y-6">
      <HelpHashScroll />
      {pageNav.length > 0 ? (
        <aside className="hidden w-[240px] shrink-0 lg:sticky lg:top-6 lg:block lg:pt-24">
          <HelpOnThisPage items={pageNav} />
        </aside>
      ) : null}
      <article className="min-w-0 max-w-[720px] flex-[999_1_560px] text-base leading-[1.6]">
        <nav aria-label="Breadcrumb" className="text-[13px] text-foreground/70">
          <ol className="flex flex-wrap items-center gap-1.5">
            <li>
              <Link href="/help" className={helpLinkClass()}>
                Help
              </Link>
            </li>
            {group ? (
              <>
                <li aria-hidden="true">›</li>
                <li>
                  <Link href={`/help/topics/${group.id}`} className={helpLinkClass()}>
                    {group.label}
                  </Link>
                </li>
              </>
            ) : null}
          </ol>
        </nav>
        <h1 className="mt-3 break-words text-[28px] font-semibold leading-tight tracking-tight sm:text-4xl">
          {article.title}
        </h1>
        <p className="mt-3 break-words text-[17px] leading-relaxed text-foreground/80 sm:text-lg">
          {article.summary}
        </p>
        <p className="mt-2 text-[13px] text-foreground/70">
          {minutes} min read
          {article.appLink ? (
            <>
              {" · "}Open in the app:{" "}
              <Link href={article.appLink.href} className={helpLinkClass()}>
                {article.appLink.label}
              </Link>
            </>
          ) : null}
        </p>
        {pageNav.length > 0 ? (
          <div className="mt-6 lg:hidden">
            <HelpOnThisPage items={pageNav} />
          </div>
        ) : null}
        <div className="mt-8">
          <HelpArticleSections article={article} />
        </div>

        <HelpFeedback slug={article.slug} />

        {previous || next ? (
          <nav aria-label="More guides" className="mt-8 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {previous ? (
              <Link
                href={`/help/${previous.slug}`}
                className={`flex flex-col gap-1 rounded-[14px] border border-black/10 bg-white p-4 hover:border-black/25 ${helpFocusRing()}`}
              >
                <span className="inline-flex items-center gap-1 text-xs text-foreground/70">
                  <ArrowLeft className="size-3.5" aria-hidden="true" /> Previous
                </span>
                <span className="font-semibold">{previous.title}</span>
              </Link>
            ) : (
              <span className="hidden sm:block" />
            )}
            {next ? (
              <Link
                href={`/help/${next.slug}`}
                className={`flex flex-col gap-1 rounded-[14px] border border-black/10 bg-white p-4 hover:border-black/25 sm:items-end sm:text-right ${helpFocusRing()}`}
              >
                <span className="inline-flex items-center gap-1 text-xs text-foreground/70">
                  Next <ArrowRight className="size-3.5" aria-hidden="true" />
                </span>
                <span className="font-semibold">{next.title}</span>
              </Link>
            ) : null}
          </nav>
        ) : null}

        {related.length > 0 ? (
          <section className="mt-8" aria-labelledby="related-help-heading">
            <h2 id="related-help-heading" className="text-base font-semibold">
              Related guides
            </h2>
            <ul className="mt-2 space-y-1">
              {related.map((item) => (
                <li key={item.slug}>
                  <Link
                    href={`/help/${item.slug}`}
                    className={`inline-flex min-h-11 items-center ${helpLinkClass()}`}
                  >
                    {item.title}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <HelpSupport className="mt-8" />
      </article>
    </div>
  );
}

/** Task tiles on the help home. */
export function HelpTopicGrid() {
  return (
    <ul className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4" data-help-topics>
      {HELP_GROUPS.map((group) => {
        const count = group.slugs.length;
        const fix = group.id === "fix";
        const countLabel = fix
          ? `${helpArticlesInGroup(group.id)[0]?.sections.length ?? 0} fixes`
          : `${count} ${count === 1 ? "guide" : "guides"}`;
        const href = fix ? "/help/fix-a-problem" : `/help/topics/${group.id}`;
        return (
          <li key={group.id} className={fix ? "col-span-2 sm:col-span-1" : ""}>
            <Link
              href={href}
              className={`flex h-full min-h-[104px] flex-col gap-1.5 rounded-2xl p-4 sm:min-h-[148px] sm:p-[18px] ${helpFocusRing()} ${
                fix
                  ? "bg-[#242723] text-[#faf9f5] hover:bg-black"
                  : "border border-black/10 bg-white hover:border-black/25"
              }`}
            >
              <HelpGroupIcon
                group={group.id}
                className={`hidden size-6 sm:block ${fix ? "text-[#ff9a45]" : "text-[var(--brand-orange)]"}`}
              />
              <span className="text-[15px] font-semibold sm:text-base">{group.label}</span>
              <span
                className={`hidden text-sm leading-snug sm:block ${fix ? "text-[#d9d6cd]" : "text-foreground/70"}`}
              >
                {group.description}
              </span>
              <span className={`mt-auto text-xs ${fix ? "text-[#d9d6cd]" : "text-foreground/70"}`}>
                {countLabel}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Questions that open in place. */
export function HelpQuickAnswers({
  ids,
  openFirst = true,
  surface = null,
}: {
  ids: readonly string[];
  openFirst?: boolean;
  /** Inside the iPhone or Android app: no plan prices or purchase steps. */
  surface?: AppStoreSurfaceKind | null;
}) {
  const answers = ids
    .map((id) => helpQuickAnswer(id))
    .filter((answer): answer is HelpQuickAnswer => answer != null)
    .map((answer) => helpQuickAnswerForSurface(answer, surface));
  return (
    <div className="overflow-hidden rounded-2xl border border-black/10 bg-white" data-help-quick-answers>
      {answers.map((answer, index) => (
        <details
          key={answer.id}
          open={openFirst && index === 0}
          className={`group px-4 sm:px-5 ${index > 0 ? "border-t border-black/10" : ""}`}
        >
          <summary
            className={`flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 text-[15px] font-semibold [&::-webkit-details-marker]:hidden ${helpFocusRing()}`}
          >
            {answer.question}
            <Plus
              className="size-5 shrink-0 text-foreground/60 transition-transform group-open:rotate-45"
              aria-hidden="true"
            />
          </summary>
          <p className="pb-4 text-[15px] leading-relaxed text-foreground/85">
            <HelpInline text={answer.answer} />
          </p>
        </details>
      ))}
    </div>
  );
}

/** Guides in one topic, as rows. */
export function HelpGuideList({ articles }: { articles: readonly HelpArticle[] }) {
  return (
    <ul className="overflow-hidden rounded-2xl border border-black/10 bg-white">
      {articles.map((article, index) => (
        <li key={article.slug} className={index > 0 ? "border-t border-black/[0.08]" : ""}>
          <Link
            href={`/help/${article.slug}`}
            className={`flex min-h-16 items-center gap-3 px-4 py-3.5 hover:bg-black/[0.03] sm:px-5 ${helpFocusRing()}`}
          >
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{article.title}</span>
              <span className="mt-0.5 block break-words text-sm leading-snug text-foreground/70">
                {article.summary}
              </span>
            </span>
            <ArrowRight className="size-4 shrink-0 text-foreground/45" aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
