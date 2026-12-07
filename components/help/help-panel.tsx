"use client";

import { ArrowLeft, ChevronRight, ExternalLink, MessageSquare } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { ContactSupportForm } from "@/components/help/contact-support-form";
import { HelpArticleSections } from "@/components/help/help-article";
import { HelpFeedback } from "@/components/help/help-feedback";
import { helpFocusRing, helpLinkClass } from "@/components/help/help-frame";
import { HelpInline } from "@/components/help/help-inline";
import { HelpSearch } from "@/components/help/help-search";
import { useAppUser } from "@/components/layout/app-user-context";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { getHelpArticle, type HelpArticle } from "@/lib/help/content";
import { helpArticleForSurface, helpQuickAnswerForSurface } from "@/lib/help/surface";
import { useAppStoreSurface } from "@/components/app-store/AppStoreSurfaceProvider";
import {
  HELP_DEFAULT_SLUGS,
  helpContextForPath,
  helpQuickAnswer,
} from "@/lib/help/context";
import type { SupportSendResult } from "@/lib/help/support-actions";
import { projectIdFromPath, type SupportMessageInput } from "@/lib/help/support-message";

type HelpView = { kind: "home" } | { kind: "article"; slug: string } | { kind: "contact" };

type HelpPanelApi = {
  openHelp: (view?: "home" | "contact") => void;
};

const HelpPanelContext = createContext<HelpPanelApi | null>(null);

/** Null outside the app, where Help is a plain link to the help centre. */
export function useHelpPanel(): HelpPanelApi | null {
  return useContext(HelpPanelContext);
}

const rowClass = `flex min-h-16 w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-black/[0.03] ${helpFocusRing()}`;
const chipClass = `inline-flex min-h-10 items-center rounded-full border border-black/15 px-3 text-[13px] hover:border-black/30 ${helpFocusRing()}`;

export function HelpPanelProvider({
  children,
  pathnameOverride,
  send,
}: {
  children: React.ReactNode;
  /** Test seams for the local preview. */
  pathnameOverride?: string;
  send?: (input: SupportMessageInput) => Promise<SupportSendResult>;
}) {
  const routePathname = usePathname();
  const pathname = pathnameOverride ?? routePathname;
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<HelpView>({ kind: "home" });
  const [seenPath, setSeenPath] = useState(pathname);
  if (seenPath !== pathname) {
    // Navigating away closes help, so it never covers the next page.
    setSeenPath(pathname);
    if (open) setOpen(false);
  }

  const openHelp = useCallback((next: "home" | "contact" = "home") => {
    setView(next === "contact" ? { kind: "contact" } : { kind: "home" });
    setOpen(true);
  }, []);
  const api = useMemo(() => ({ openHelp }), [openHelp]);

  return (
    <HelpPanelContext.Provider value={api}>
      {children}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="right"
          showCloseButton
          className="w-full gap-0 bg-white p-0 data-[side=right]:w-full sm:data-[side=right]:max-w-[440px]"
          data-help-panel
        >
          <HelpPanelBody
            pathname={pathname}
            view={view}
            setView={setView}
            close={() => setOpen(false)}
            send={send}
          />
        </SheetContent>
      </Sheet>
    </HelpPanelContext.Provider>
  );
}

function HelpPanelBody({
  pathname,
  view,
  setView,
  close,
  send,
}: {
  pathname: string | null;
  view: HelpView;
  setView: (view: HelpView) => void;
  close: () => void;
  send?: (input: SupportMessageInput) => Promise<SupportSendResult>;
}) {
  const { userEmail } = useAppUser();
  const scrollRef = useRef<HTMLDivElement>(null);
  const context = helpContextForPath(pathname);
  const guides = (context?.slugs ?? HELP_DEFAULT_SLUGS)
    .map((slug) => getHelpArticle(slug))
    .filter((article): article is HelpArticle => article != null);
  const surface = useAppStoreSurface();
  const rawAnswer = helpQuickAnswer(context?.answerId);
  const answer = rawAnswer ? helpQuickAnswerForSurface(rawAnswer, surface) : rawAnswer;
  const centreHref = context ? `/help?from=${context.id}` : "/help";

  const go = (next: HelpView) => {
    setView(next);
    scrollRef.current?.scrollTo({ top: 0 });
  };
  const openArticle = (slug: string) => go({ kind: "article", slug });

  /** Guide links inside the panel open in the panel. */
  const keepGuideLinksInPanel = (event: React.MouseEvent<HTMLDivElement>) => {
    const anchor = (event.target as HTMLElement).closest("a");
    const href = anchor?.getAttribute("href") ?? "";
    const match = href.match(/^\/help\/([a-z0-9-]+)(?:#[a-z0-9-]+)?$/);
    if (!match || !getHelpArticle(match[1]!)) return;
    event.preventDefault();
    openArticle(match[1]!);
  };

  const title =
    view.kind === "contact" ? "Contact support" : view.kind === "article" ? "Help" : "Help";

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex min-h-[68px] items-center gap-1 border-b border-black/10 py-3 pr-16 pl-3">
        {view.kind !== "home" ? (
          <button
            type="button"
            onClick={() => go({ kind: "home" })}
            aria-label="Back to help"
            className={`flex size-11 shrink-0 items-center justify-center rounded-lg hover:bg-black/5 ${helpFocusRing()}`}
          >
            <ArrowLeft className="size-5" aria-hidden="true" />
          </button>
        ) : (
          <span className="w-2" aria-hidden="true" />
        )}
        <SheetTitle className="flex-1 text-lg font-semibold">{title}</SheetTitle>
        <SheetDescription className="sr-only">
          Guides for this page, search, and a way to contact the Quotr team.
        </SheetDescription>
        <Link
          href={centreHref}
          target="_blank"
          className={`hidden min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium hover:bg-black/5 sm:inline-flex ${helpFocusRing()}`}
        >
          Help centre
          <ExternalLink className="size-3.5" aria-hidden="true" />
          <span className="sr-only">(opens in a new tab)</span>
        </Link>
      </div>

      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-y-auto px-5 py-4 text-[15px] leading-relaxed"
        onClickCapture={keepGuideLinksInPanel}
      >
        {view.kind === "home" ? (
          <div className="flex flex-col gap-6">
            <HelpSearch size="compact" onOpenArticle={openArticle} onContact={() => go({ kind: "contact" })} />

            <section aria-labelledby="help-panel-page">
              <h3
                id="help-panel-page"
                className="mb-2 text-xs font-semibold tracking-[0.06em] text-foreground/70 uppercase"
              >
                {context ? `Help for ${context.label}` : "Popular guides"}
              </h3>
              <ul className="overflow-hidden rounded-[14px] border border-black/10">
                {guides.map((article, index) => (
                  <li key={article.slug} className={index > 0 ? "border-t border-black/[0.08]" : ""}>
                    <button type="button" className={rowClass} onClick={() => openArticle(article.slug)}>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px] font-semibold leading-snug">{article.title}</span>
                        <span className="mt-0.5 line-clamp-2 block text-[13px] leading-snug text-foreground/70">
                          {article.summary}
                        </span>
                      </span>
                      <ChevronRight className="size-4 shrink-0 text-foreground/45" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>

            {answer ? (
              <section aria-labelledby="help-panel-answer" className="rounded-[14px] bg-[#f6f5f2] px-4 py-3.5">
                <h3 id="help-panel-answer" className="mb-1.5 text-[15px] font-semibold">
                  {answer.question}
                </h3>
                <p className="text-sm leading-relaxed text-foreground/85">
                  <HelpInline text={answer.answer} />
                </p>
              </section>
            ) : null}

            <section aria-labelledby="help-panel-more">
              <h3
                id="help-panel-more"
                className="mb-2 text-xs font-semibold tracking-[0.06em] text-foreground/70 uppercase"
              >
                More help
              </h3>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={chipClass} onClick={() => openArticle("fix-a-problem")}>
                  Fix a problem
                </button>
                <button type="button" className={chipClass} onClick={() => openArticle("getting-started")}>
                  Getting started
                </button>
                <Link href={centreHref} target="_blank" className={chipClass}>
                  All guides
                </Link>
              </div>
            </section>
          </div>
        ) : null}

        {view.kind === "article" ? <PanelArticle slug={view.slug} onContact={() => go({ kind: "contact" })} /> : null}

        {view.kind === "contact" ? (
          userEmail ? (
            <ContactSupportForm
              userEmail={userEmail}
              context={{ path: pathname, projectId: projectIdFromPath(pathname), guide: null }}
              onDone={close}
              doneLabel="Back to Quotr"
              onOpenArticle={openArticle}
              send={send}
            />
          ) : (
            <p>
              Email{" "}
              <a className={helpLinkClass()} href="mailto:hello@get-quotr.com">
                hello@get-quotr.com
              </a>
              .
            </p>
          )
        ) : null}
      </div>

      {view.kind !== "contact" ? (
        <div className="border-t border-black/10 px-5 py-3.5" style={{ paddingBottom: "max(0.875rem, env(safe-area-inset-bottom))" }}>
          <button
            type="button"
            onClick={() => go({ kind: "contact" })}
            className={`flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#242723] text-[15px] font-semibold text-[#faf9f5] hover:bg-black ${helpFocusRing()}`}
            data-help-contact
          >
            <MessageSquare className="size-4" aria-hidden="true" />
            Contact support
          </button>
          <p className="mt-1.5 text-center text-xs text-foreground/70">
            Message us about anything, including something that&rsquo;s broken.
          </p>
        </div>
      ) : null}
    </div>
  );
}

function PanelArticle({ slug, onContact }: { slug: string; onContact: () => void }) {
  const surface = useAppStoreSurface();
  const found = getHelpArticle(slug);
  if (!found) return null;
  const article = helpArticleForSurface(found, surface);
  return (
    <article data-help-panel-article={article.slug}>
      <h2 className="text-[22px] font-semibold leading-tight tracking-tight">{article.title}</h2>
      <p className="mt-2 text-foreground/80">{article.summary}</p>
      <div className="mt-6">
        <HelpArticleSections article={article} headingLevel={3} />
      </div>
      <HelpFeedback slug={article.slug} onContact={onContact} />
      <p className="mt-5 text-sm">
        <Link href={`/help/${article.slug}`} target="_blank" className={`inline-flex min-h-11 items-center gap-1.5 ${helpLinkClass()}`}>
          Open the full guide
          <ExternalLink className="size-3.5" aria-hidden="true" />
          <span className="sr-only">(opens in a new tab)</span>
        </Link>
      </p>
    </article>
  );
}
