import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { HelpArticleBody } from "@/components/help/help-article";
import { getHelpArticle, HELP_ARTICLES, HELP_LEGACY_SLUGS } from "@/lib/help/content";
import { helpArticleForSurface } from "@/lib/help/surface";
import { appStoreSurfaceRequestKind } from "@/lib/app-store/surface.server";

export function generateStaticParams() {
  return [
    ...HELP_ARTICLES.map((article) => ({ slug: article.slug })),
    ...Object.keys(HELP_LEGACY_SLUGS).map((slug) => ({ slug })),
  ];
}

export const dynamicParams = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = getHelpArticle(HELP_LEGACY_SLUGS[slug] ?? slug);
  if (!article) return { title: "Help | Quotr" };
  return {
    title: `${article.title} | Quotr Help`,
    description: article.summary,
  };
}

export default async function HelpArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const moved = HELP_LEGACY_SLUGS[slug];
  if (moved) permanentRedirect(`/help/${moved}`);
  const article = getHelpArticle(slug);
  if (!article) notFound();
  const surface = await appStoreSurfaceRequestKind();

  return <HelpArticleBody article={helpArticleForSurface(article, surface)} />;
}
