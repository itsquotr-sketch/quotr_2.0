import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HelpGroupIcon, HelpGuideList } from "@/components/help/help-article";
import { helpLinkClass, HelpSupport } from "@/components/help/help-frame";
import { HELP_GROUPS, getHelpGroup, helpArticlesInGroup } from "@/lib/help/content";

export function generateStaticParams() {
  return HELP_GROUPS.map((group) => ({ topic: group.id }));
}

export const dynamicParams = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ topic: string }>;
}): Promise<Metadata> {
  const { topic } = await params;
  const group = getHelpGroup(topic);
  if (!group) return { title: "Help | Quotr" };
  return { title: `${group.label} | Quotr Help`, description: group.description };
}

export default async function HelpTopicPage({
  params,
}: {
  params: Promise<{ topic: string }>;
}) {
  const { topic } = await params;
  const group = getHelpGroup(topic);
  if (!group) notFound();
  const articles = helpArticlesInGroup(group.id);

  return (
    <div className="max-w-[760px] pb-10">
      <nav aria-label="Breadcrumb" className="text-[13px] text-foreground/70">
        <Link href="/help" className={helpLinkClass()}>
          Help
        </Link>
      </nav>
      <div className="mt-3 flex items-center gap-3">
        <HelpGroupIcon group={group.id} className="size-7 text-[var(--brand-orange)]" />
        <h1 className="text-[28px] font-semibold leading-tight tracking-tight sm:text-4xl">
          {group.label}
        </h1>
      </div>
      <p className="mt-2 text-[17px] leading-relaxed text-foreground/80">{group.description}.</p>
      <div className="mt-7">
        <HelpGuideList articles={articles} />
      </div>
      <HelpSupport className="mt-8" />
    </div>
  );
}
