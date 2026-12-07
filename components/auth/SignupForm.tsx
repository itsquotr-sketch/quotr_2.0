"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { signup, type AuthActionState } from "@/app/(auth)/actions";
import {
  resendSignupConfirmation,
  type RecoveryActionState,
} from "@/lib/auth/recovery-actions";
import {
  AuthCard,
  AuthCardContent,
  AuthCardFooter,
  AuthCardHeader,
  authTextLinkClass,
} from "@/components/auth/AuthCard";
import { AuthContinue } from "@/components/auth/AuthContinue";
import { AuthSubmitButton } from "@/components/auth/AuthSubmitButton";
import { PasswordField } from "@/components/auth/PasswordField";
import { AccountPhoneField } from "@/components/auth/AccountPhoneField";
import { Button } from "@/components/ui/button";
import { HelpPopover } from "@/components/ui/help-popover";
import { confirmationHelpMessage } from "@/lib/auth/confirmation-link";
import { PHONE_ALREADY_LINKED_MESSAGE } from "@/lib/auth/account-phone";
import {
  EXISTING_EMAIL_MESSAGE,
  EXISTING_EMAIL_UNKNOWN_MESSAGE,
  retainedAuthEmail,
} from "@/lib/auth/signup-existing-account";
import {
  MARKETING_CHOICE_REQUIRED,
  PRIVACY_POLICY_URL,
  TERMS_ACCEPTANCE_REQUIRED,
  TERMS_OF_USE_URL,
} from "@/lib/auth/signup-choices";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PASSWORD_MIN_LENGTH } from "@/lib/auth/password";

const initialState: AuthActionState = {};
const resendInitial: RecoveryActionState = {};

function FieldError({ messages }: { messages?: string[] }) {
  if (!messages?.length) return null;
  return <p className="text-sm text-destructive" role="alert">{messages[0]}</p>;
}

const RESEND_COOLDOWN_SECONDS = 60;

/** Account → Confirm email → Setup. Shown on the owner sign-up path. */
function SignupProgress({ step }: { step: 1 | 2 }) {
  const steps = ["Account", "Confirm email", "2-min setup"];
  return (
    <ol aria-label="Sign-up steps" className="grid grid-cols-3 gap-1.5">
      {steps.map((name, index) => {
        const number = index + 1;
        const active = number === step;
        const done = number < step;
        return (
          <li key={name} className="flex min-w-0 flex-col gap-1.5">
            <span
              aria-hidden="true"
              className={
                active
                  ? "h-1 rounded-full bg-[var(--brand-orange)]"
                  : done
                    ? "h-1 rounded-full bg-foreground"
                    : "h-1 rounded-full bg-neutral-200"
              }
            />
            <span
              className={
                active
                  ? "truncate text-xs font-semibold text-foreground"
                  : "truncate text-xs text-muted-foreground"
              }
              aria-current={active ? "step" : undefined}
            >
              {number} · {name}
              {done ? <span className="sr-only">, done</span> : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function SignupGroupHeading({ children }: { children: React.ReactNode }) {
  return (
    <p className="pt-1 text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground">
      {children}
    </p>
  );
}

/** Shows progress toward the one real rule (8 characters). No invented strength score. */
function PasswordLengthMeter({ id, length }: { id: string; length: number }) {
  const met = length >= PASSWORD_MIN_LENGTH;
  const filled = Math.min(4, Math.ceil((Math.min(length, PASSWORD_MIN_LENGTH) / PASSWORD_MIN_LENGTH) * 4));
  return (
    <div className="space-y-1">
      <div aria-hidden="true" className="grid grid-cols-4 gap-1">
        {[0, 1, 2, 3].map((index) => (
          <span
            key={index}
            className={
              index < filled
                ? met
                  ? "h-1 rounded-full bg-emerald-700"
                  : "h-1 rounded-full bg-[var(--brand-orange)]"
                : "h-1 rounded-full bg-neutral-200"
            }
          />
        ))}
      </div>
      <p id={id} className={met ? "text-xs text-emerald-800" : "text-xs text-muted-foreground"}>
        {length === 0
          ? `At least ${PASSWORD_MIN_LENGTH} characters.`
          : met
            ? "Long enough. Longer is stronger."
            : `${PASSWORD_MIN_LENGTH - length} more character${PASSWORD_MIN_LENGTH - length === 1 ? "" : "s"}.`}
      </p>
    </div>
  );
}

function signupChoiceTileClass(selected: boolean) {
  return [
    "flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl px-3 text-sm",
    "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[var(--brand-orange)] has-[:focus-visible]:ring-offset-2",
    selected
      ? "border-2 border-[var(--brand-orange)] bg-[var(--brand-orange-muted)] font-medium"
      : "border border-border bg-background",
  ].join(" ");
}

function emailHref(path: string, email: string | undefined): string {
  const retained = retainedAuthEmail(email);
  if (!retained) return path;
  return `${path}?email=${encodeURIComponent(retained)}`;
}

function ConfirmationEmail({
  mode,
  email,
  reason = "invalid",
}: {
  mode: "pending" | "link" | "resend" | "unknown";
  email?: string;
  reason?: "invalid" | "session";
}) {
  const [resendState, resendAction, resendPending] = useActionState(
    resendSignupConfirmation,
    resendInitial
  );
  const resendLock = useRef(false);
  const retained = email?.trim() ?? "";
  const [editing, setEditing] = useState(!retained);

  useEffect(() => {
    if (!resendPending) resendLock.current = false;
  }, [resendPending]);

  // A fresh email was just sent: hold resend for a minute so people open
  // the email they have instead of sending more.
  const [cooldown, setCooldown] = useState(
    mode === "pending" && retained ? RESEND_COOLDOWN_SECONDS : 0
  );
  const [seenResend, setSeenResend] = useState(resendState);
  if (seenResend !== resendState) {
    setSeenResend(resendState);
    if (resendState.success) setCooldown(RESEND_COOLDOWN_SECONDS);
  }
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const title =
    mode === "pending"
      ? "Check your email"
      : mode === "resend"
        ? "Confirm this signup"
        : mode === "unknown"
          ? "Account already exists"
          : "Confirm your email";
  const description =
    mode === "unknown" ? (
      EXISTING_EMAIL_UNKNOWN_MESSAGE
    ) : mode === "resend" ? (
      <>
        This email already has an unconfirmed Quotr signup. Resend the
        confirmation email to finish creating the account. A second company is
        not created.
      </>
    ) : mode === "pending" ? (
      <>
        We&apos;ve sent a confirmation link
        {retained ? (
          <>
            {" "}
            to
            <span className="mt-1 block break-all text-base font-semibold text-foreground">
              {retained}
            </span>
          </>
        ) : (
          " to your email address."
        )}
      </>
    ) : (
      confirmationHelpMessage(reason)
    );

  return (
    <AuthCard>
      {mode === "pending" ? (
        <div className="px-(--card-spacing)">
          <SignupProgress step={2} />
        </div>
      ) : null}
      <AuthCardHeader title={title} description={description} />
      <AuthCardContent>
        {mode === "pending" && retained ? (
          <Link
            href="/signup"
            className={`${authTextLinkClass} -mt-2 inline-flex min-h-11 items-center text-sm`}
          >
            Wrong email? Change it
          </Link>
        ) : null}
        {mode === "unknown" ? (
          <div className="flex flex-col gap-2">
            <Button
              render={<Link href={emailHref("/login", retained)} />}
              className="h-11 w-full"
            >
              Sign in
            </Button>
            <Button
              render={<Link href={emailHref("/forgot-password", retained)} />}
              variant="outline"
              className="h-11 w-full"
            >
              Reset password
            </Button>
          </div>
        ) : null}
        {mode === "resend" && retained ? (
          <p className="text-sm text-foreground">{retained}</p>
        ) : null}
        {mode === "pending" ? (
          <>
            <div className="grid grid-cols-2 gap-2">
              <a
                href="https://mail.google.com/mail/u/0/#inbox"
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border text-sm font-semibold hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-orange)]"
              >
                Open Gmail <span aria-hidden="true">↗</span>
              </a>
              <a
                href="https://outlook.live.com/mail/0/inbox"
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border text-sm font-semibold hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-orange)]"
              >
                Open Outlook <span aria-hidden="true">↗</span>
              </a>
            </div>
            <ol className="space-y-2.5 text-sm leading-snug">
              {[
                "Open our email and tap the confirmation link.",
                "The link signs you in. If you were invited to a company, it takes you back to the invitation.",
                "Setup takes about 2 minutes. Then you can price your first job.",
              ].map((line, index) => (
                <li key={line} className="flex gap-2.5">
                  <span
                    aria-hidden="true"
                    className="flex size-[22px] shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold"
                  >
                    {index + 1}
                  </span>
                  <span>{line}</span>
                </li>
              ))}
            </ol>
            <p className="border-t border-border pt-3 text-sm text-muted-foreground">
              Nothing after a few minutes? Check spam or promotions, then resend.
            </p>
          </>
        ) : null}
        {resendState.error ? (
          <p
            role="alert"
            className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {resendState.error}
          </p>
        ) : null}
        {resendState.fieldErrors?.email?.[0] ? (
          <p role="alert" className="text-sm text-destructive">
            {resendState.fieldErrors.email[0]}
          </p>
        ) : null}
        {resendState.success ? (
          <p
            role="status"
            className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-800 dark:text-emerald-200"
          >
            {resendState.success}
          </p>
        ) : null}
        <form
          action={(formData) => {
            if (resendPending || resendLock.current) return;
            resendLock.current = true;
            resendAction(formData);
          }}
          className="flex flex-col gap-3"
        >
          {retained && !editing ? (
            <input type="hidden" name="email" value={retained} />
          ) : (
            <div className="space-y-1.5">
              <Label htmlFor="resend-email">Email</Label>
              <Input
                id="resend-email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                required
                defaultValue={retained || undefined}
                className="h-11"
              />
            </div>
          )}
          {mode === "unknown" ? (
            <Button
              type="submit"
              variant="outline"
              className="h-11 w-full"
              disabled={resendPending}
            >
              {resendPending ? "Sending…" : "Resend confirmation email"}
            </Button>
          ) : (
            cooldown > 0 ? (
              <Button type="button" variant="outline" className="h-11 w-full" disabled>
                Resend email in {Math.floor(cooldown / 60)}:{String(cooldown % 60).padStart(2, "0")}
              </Button>
            ) : (
              <AuthSubmitButton
                pending={resendPending}
                idle="Resend confirmation email"
                pendingLabel="Sending…"
              />
            )
          )}
        </form>
        <div className="flex flex-col gap-2">
          {mode === "resend" && retained && !editing ? (
            <Button
              type="button"
              variant="outline"
              className="h-11 w-full"
              onClick={() => setEditing(true)}
            >
              Change email
            </Button>
          ) : null}
          {mode !== "unknown" ? (
            <Button
              render={<Link href={emailHref("/login", retained)} />}
              variant="outline"
              className="h-11 w-full"
            >
              Return to login
            </Button>
          ) : null}
        </div>
      </AuthCardContent>
    </AuthCard>
  );
}

export function SignupForm(props: {
  inviteToken: string;
  invitedEmail: string;
  confirmRequired?: boolean;
  confirmLink?: boolean;
  linkReason?: "invalid" | "session";
  pendingEmail?: string;
}) {
  const inviteToken = props.inviteToken;
  const invitedEmail = props.invitedEmail;
  const [state, formAction, pending] = useActionState(signup, initialState);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [productUpdates, setProductUpdates] = useState<boolean | null>(null);
  const [choiceErrors, setChoiceErrors] = useState<Record<string, string[]>>({});
  const [useDifferentEmail, setUseDifferentEmail] = useState(false);
  const [passwordLength, setPasswordLength] = useState(0);
  const preserved = useRef<Record<string, string>>({});
  const retainedEmail =
    state.confirmationEmail || invitedEmail || props.pendingEmail || undefined;

  if (props.confirmLink && !state.confirmationPending) {
    return (
      <ConfirmationEmail
        mode="link"
        email={retainedEmail}
        reason={props.linkReason}
      />
    );
  }

  if (state.existingEmail === "unknown") {
    return (
      <ConfirmationEmail
        mode="unknown"
        email={state.confirmationEmail || retainedEmail}
      />
    );
  }

  if (state.existingEmail === "confirmed" && !useDifferentEmail) {
    const retained = state.confirmationEmail || retainedEmail;
    return (
      <AuthCard>
        <AuthCardHeader
          title="Account already exists"
          description={EXISTING_EMAIL_MESSAGE}
        />
        <AuthCardContent>
          <div className="flex flex-col gap-2">
            <Button
              render={<Link href={emailHref("/login", retained)} />}
              className="h-11 w-full"
            >
              Sign in
            </Button>
            <Button
              render={<Link href={emailHref("/forgot-password", retained)} />}
              variant="outline"
              className="h-11 w-full"
            >
              Reset password
            </Button>
            <button
              type="button"
              className="inline-flex min-h-11 items-center justify-center text-sm text-muted-foreground underline-offset-4 hover:underline"
              onClick={() => setUseDifferentEmail(true)}
            >
              Use a different email
            </button>
          </div>
        </AuthCardContent>
      </AuthCard>
    );
  }

  if (state.existingEmail === "unconfirmed") {
    return <ConfirmationEmail mode="resend" email={state.confirmationEmail || retainedEmail} />;
  }

  if (state.confirmationPending || props.confirmRequired) {
    return <ConfirmationEmail mode="pending" email={retainedEmail} />;
  }

  if (state.continueTo) {
    return (
      <AuthContinue
        continueTo={state.continueTo}
        label="Preparing your account…"
      />
    );
  }

  if (inviteToken && !invitedEmail) {
    return (
      <AuthCard>
        <AuthCardHeader
          title="Invitation not found"
          description="This invitation link is invalid, expired, or has already been used."
        />
        <AuthCardFooter>
          <Button render={<Link href="/signup" />} className="h-11 w-full">
            Create your own company
          </Button>
        </AuthCardFooter>
      </AuthCard>
    );
  }

  return (
    <AuthCard>
      {inviteToken ? null : (
        <div className="px-(--card-spacing)">
          <SignupProgress step={1} />
        </div>
      )}
      <AuthCardHeader
        title={
          inviteToken ? "Join this Quotr company" : "Create your Quotr account"
        }
        description={
          inviteToken
            ? "Create your login. You will join the company that invited you — we will not create a second company."
            : "Set up your company and start your first job."
        }
      />
      <form
        key={useDifferentEmail ? "different-email" : "signup"}
        action={formAction}
        className="flex flex-col gap-(--card-spacing)"
        onSubmit={(event) => {
          const data = new FormData(event.currentTarget);
          preserved.current = {
            full_name: String(data.get("full_name") ?? ""),
            organisation_name: String(data.get("organisation_name") ?? ""),
            email: String(data.get("email") ?? ""),
            phone_country: String(data.get("phone_country") ?? ""),
            phone_number: String(data.get("phone_number") ?? ""),
          };
          const next: Record<string, string[]> = {};
          if (!termsAccepted) next.terms_accepted = [TERMS_ACCEPTANCE_REQUIRED];
          if (productUpdates === null) {
            next.marketing_consent = [MARKETING_CHOICE_REQUIRED];
          }
          setChoiceErrors(next);
          if (Object.keys(next).length > 0) event.preventDefault();
        }}
      >
        {inviteToken ? (
          <input type="hidden" name="invite_token" value={inviteToken} />
        ) : null}
        <AuthCardContent>
          {state.phoneAlreadyLinked ? null : state.error ? (
            <p
              role="alert"
              className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {state.error}
            </p>
          ) : null}

          {inviteToken ? null : <SignupGroupHeading>You</SignupGroupHeading>}
          <div className="space-y-1.5">
            <Label htmlFor="full_name">Full name</Label>
            <Input
              id="full_name"
              name="full_name"
              autoComplete="name"
              placeholder="Alex Smith"
              required
              defaultValue={preserved.current.full_name || undefined}
              className="h-11"
            />
            <FieldError messages={state.fieldErrors?.full_name} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="you@company.com"
              required
              className="h-11"
              defaultValue={preserved.current.email || invitedEmail || undefined}
              readOnly={Boolean(invitedEmail)}
              aria-readonly={Boolean(invitedEmail)}
            />
            {invitedEmail ? (
              <p className="text-sm text-muted-foreground">
                This invitation was sent to this email address.
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                We send a link here to confirm it&apos;s you.
              </p>
            )}
            <FieldError messages={state.fieldErrors?.email} />
          </div>

          <AccountPhoneField
            help
            defaultCountry={preserved.current.phone_country === "AU" ? "AU" : "NZ"}
            defaultNumber={preserved.current.phone_number || ""}
            error={
              state.phoneAlreadyLinked
                ? undefined
                : state.fieldErrors?.phone_number?.[0] ??
                  state.fieldErrors?.phone_country?.[0]
            }
          />
          {state.phoneAlreadyLinked ? (
            <p role="alert" className="text-sm text-destructive">
              {PHONE_ALREADY_LINKED_MESSAGE}{" "}
              <Link
                href={
                  inviteToken
                    ? `/login?next=${encodeURIComponent(`/invite/${inviteToken}`)}&email=${encodeURIComponent(preserved.current.email || retainedEmail || "")}`
                    : emailHref("/login", preserved.current.email || retainedEmail)
                }
                className={authTextLinkClass}
              >
                Sign in
              </Link>
            </p>
          ) : null}

          {inviteToken ? null : (
            <>
              <SignupGroupHeading>Your business</SignupGroupHeading>
              <div className="space-y-1.5">
                <Label htmlFor="organisation_name">Company name</Label>
                <Input
                  id="organisation_name"
                  name="organisation_name"
                  autoComplete="organization"
                  placeholder="Smith Building Co."
                  required
                  defaultValue={preserved.current.organisation_name || undefined}
                  className="h-11"
                  aria-describedby="organisation_name-hint"
                />
                <p id="organisation_name-hint" className="text-xs text-muted-foreground">
                  The name your clients see on quotes. You can change it in setup.
                </p>
                <FieldError messages={state.fieldErrors?.organisation_name} />
              </div>
            </>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <PasswordField
              key={state.phoneAlreadyLinked ? "password-after-phone" : "password"}
              id="password"
              name="password"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              minLength={8}
              required
              describedBy="password-length"
              onValueChange={setPasswordLength}
            />
            <PasswordLengthMeter id="password-length" length={passwordLength} />
            <FieldError messages={state.fieldErrors?.password} />
          </div>

          <input
            type="hidden"
            name="terms_accepted"
            value={termsAccepted ? "true" : "false"}
          />
          <input
            type="hidden"
            name="marketing_consent"
            value={
              productUpdates === true ? "yes" : productUpdates === false ? "no" : ""
            }
          />

          <div className="space-y-2">
            <label className="flex min-h-11 items-start gap-3 text-sm leading-snug">
              <input
                type="checkbox"
                name="terms_choice"
                checked={termsAccepted}
                onChange={(event) => {
                  setTermsAccepted(event.target.checked);
                  setChoiceErrors((current) => {
                    const next = { ...current };
                    delete next.terms_accepted;
                    return next;
                  });
                }}
                className="mt-0.5 size-4 shrink-0"
              />
              <span>
                I agree to the{" "}
                <a
                  href={TERMS_OF_USE_URL}
                  target="_blank"
                  rel="noreferrer"
                  className={authTextLinkClass}
                >
                  Application Terms
                </a>
                .
              </span>
            </label>
            <p className="text-sm text-muted-foreground">
              <a
                href={PRIVACY_POLICY_URL}
                target="_blank"
                rel="noreferrer"
                className={authTextLinkClass}
              >
                Privacy Notice
              </a>
            </p>
            <FieldError
              messages={
                choiceErrors.terms_accepted ?? state.fieldErrors?.terms_accepted
              }
            />
          </div>

          <fieldset className="space-y-2">
            <legend className="flex items-start gap-1.5 text-sm leading-snug">
              <span>Would you like occasional product updates and practical Quotr tips?</span>
              <HelpPopover label="Product updates help">
                <p>You can unsubscribe anytime.</p>
                <p>
                  Account, security, and service emails are separate. Quotr still
                  sends those, including confirmation and password reset.
                </p>
              </HelpPopover>
            </legend>
            <div className="grid grid-cols-2 gap-2">
            <label className={signupChoiceTileClass(productUpdates === true)}>
              <input
                type="radio"
                name="product_updates"
                checked={productUpdates === true}
                onChange={() => {
                  setProductUpdates(true);
                  setChoiceErrors((current) => {
                    const next = { ...current };
                    delete next.marketing_consent;
                    return next;
                  });
                }}
                className="size-4 shrink-0"
              />
              Yes, send me updates
            </label>
            <label className={signupChoiceTileClass(productUpdates === false)}>
              <input
                type="radio"
                name="product_updates"
                checked={productUpdates === false}
                onChange={() => {
                  setProductUpdates(false);
                  setChoiceErrors((current) => {
                    const next = { ...current };
                    delete next.marketing_consent;
                    return next;
                  });
                }}
                className="size-4 shrink-0"
              />
              No thanks
            </label>
            </div>
            <FieldError
              messages={
                choiceErrors.marketing_consent ??
                state.fieldErrors?.marketing_consent
              }
            />
          </fieldset>
        </AuthCardContent>
        <AuthCardFooter>
          <AuthSubmitButton
            pending={pending}
            idle={inviteToken ? "Create account and join" : "Create account"}
            pendingLabel="Creating account…"
          />
          <p className="text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link
              href={inviteToken ? `/login?next=/invite/${inviteToken}` : "/login"}
              className={authTextLinkClass}
            >
              Sign in
            </Link>
          </p>
        </AuthCardFooter>
      </form>
    </AuthCard>
  );
}
