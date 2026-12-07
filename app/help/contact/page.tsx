import type { Metadata } from "next";
import Link from "next/link";
import { ContactSupportForm } from "@/components/help/contact-support-form";
import { helpLinkClass } from "@/components/help/help-frame";
import { getHelpArticle, HELP_SUPPORT_EMAIL } from "@/lib/help/content";
import { getAuthOrgContext } from "@/lib/security/auth-org-context";

export const metadata: Metadata = {
  title: "Contact support | Quotr Help",
  description: "Send the Quotr team a message.",
};

export default async function HelpContactPage({
  searchParams,
}: {
  searchParams: Promise<{ guide?: string | string[] }>;
}) {
  const params = await searchParams;
  const guide =
    typeof params.guide === "string" && getHelpArticle(params.guide) ? params.guide : null;
  const auth = await getAuthOrgContext();
  const email = auth?.user.email?.trim() ?? "";

  return (
    <div className="mx-auto max-w-[560px] pb-10">
      <nav aria-label="Breadcrumb" className="text-[13px] text-foreground/70">
        <Link href="/help" className={helpLinkClass()}>
          Help
        </Link>
      </nav>
      <h1 className="mt-3 text-[28px] font-semibold leading-tight tracking-tight sm:text-4xl">
        Contact support
      </h1>
      <p className="mt-2 text-[17px] leading-relaxed text-foreground/80">
        A real person on the Quotr team reads every message.
      </p>

      <div className="mt-7 rounded-2xl border border-black/10 bg-white p-5">
        {auth && email ? (
          <ContactSupportForm
            userEmail={email}
            context={{
              path: guide ? `/help/${guide}` : null,
              projectId: null,
              guide,
            }}
          />
        ) : (
          <div className="space-y-4 text-[15px] leading-relaxed">
            <p>
              Email us at{" "}
              <a className={`font-semibold ${helpLinkClass()}`} href={`mailto:${HELP_SUPPORT_EMAIL}`}>
                {HELP_SUPPORT_EMAIL}
              </a>
              . Say what you were doing and what you saw, and use the email address on your Quotr
              account if you have one.
            </p>
            <p className="text-foreground/80">
              Have an account?{" "}
              <Link href="/login" className={helpLinkClass()}>
                Sign in
              </Link>{" "}
              to send a message from here instead.
            </p>
            <p className="text-foreground/80">
              Can&rsquo;t sign in? Try{" "}
              <Link href="/help/fix-a-problem#cant-sign-in" className={helpLinkClass()}>
                the sign-in fixes
              </Link>{" "}
              first.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
