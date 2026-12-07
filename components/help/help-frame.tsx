import Link from "next/link";
import type { ReactNode } from "react";
import { QuotrLogo } from "@/components/layout/quotr-logo";
import { HELP_SUPPORT_EMAIL } from "@/lib/help/content";

const linkClass =
  "underline decoration-foreground/30 underline-offset-4 outline-none hover:decoration-foreground focus-visible:ring-2 focus-visible:ring-[var(--brand-orange)] focus-visible:ring-offset-2";

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-orange)] focus-visible:ring-offset-2";

export function HelpFrame({
  children,
  signedIn,
}: {
  children: ReactNode;
  signedIn: boolean;
}) {
  return (
    <div
      className="fixed inset-0 overflow-x-hidden overflow-y-auto bg-[#f6f5f2] text-foreground"
      data-help-scroll
    >
      <div className="mx-auto w-full min-w-0 max-w-[1120px] px-4 py-5 sm:px-6 sm:py-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/help"
            className={`inline-flex min-h-11 items-center gap-2 rounded-md ${focusRing}`}
            aria-label="Quotr help home"
          >
            <QuotrLogo variant="wordmark" href={null} height={26} className="h-[26px] w-auto" />
            <span className="text-[15px] font-medium text-foreground/70">Help</span>
          </Link>
          <nav aria-label="Help" className="flex flex-wrap items-center gap-1 sm:gap-2">
            <Link
              href="/help/contact"
              className={`hidden min-h-11 items-center rounded-lg px-3 text-sm font-medium hover:bg-black/5 sm:inline-flex ${focusRing}`}
            >
              Contact support
            </Link>
            {signedIn ? (
              <Link
                href="/app/dashboard"
                data-help-return="signed-in"
                className={`inline-flex min-h-11 items-center rounded-lg bg-[#242723] px-4 text-sm font-semibold text-[#faf9f5] hover:bg-black ${focusRing}`}
              >
                Back to Quotr
              </Link>
            ) : (
              <Link
                href="/login"
                data-help-return="signed-out"
                className={`inline-flex min-h-11 items-center rounded-lg bg-[#242723] px-4 text-sm font-semibold text-[#faf9f5] hover:bg-black ${focusRing}`}
              >
                Sign in
              </Link>
            )}
          </nav>
        </header>
        <main className="mt-6 min-w-0 sm:mt-8">{children}</main>
      </div>
    </div>
  );
}

/** "Still stuck?" card that ends every help page. */
export function HelpSupport({ className = "" }: { className?: string }) {
  return (
    <section
      className={`rounded-2xl border border-black/10 bg-white p-5 ${className}`}
      aria-labelledby="help-support-heading"
      data-help-support
    >
      <h2 id="help-support-heading" className="text-lg font-semibold tracking-tight">
        Still stuck?
      </h2>
      <p className="mt-2 text-[15px] leading-relaxed text-foreground/80">
        Send us a message. A real person on the Quotr team reads every one and replies to your
        email.
      </p>
      <Link
        href="/help/contact"
        className={`mt-4 flex min-h-12 items-center justify-center rounded-xl bg-[var(--brand-orange)] px-4 text-[15px] font-semibold text-[#1d1f1b] hover:brightness-95 ${focusRing}`}
      >
        Contact support
      </Link>
      <p className="mt-3 text-sm text-foreground/70">
        Or email{" "}
        <a className={linkClass} href={`mailto:${HELP_SUPPORT_EMAIL}`}>
          {HELP_SUPPORT_EMAIL}
        </a>
      </p>
    </section>
  );
}

export function helpLinkClass(): string {
  return linkClass;
}

export function helpFocusRing(): string {
  return focusRing;
}
