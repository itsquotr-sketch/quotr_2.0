"use client";

import { useState } from "react";
import { useContinueSubmit } from "./use-continue-submit";
import { useRouter } from "next/navigation";
import { Label } from "@/components/ui/label";
import { saveBusinessIdentity } from "@/lib/setup/actions";
import { FIRST_RUN_ADDRESS_PATH } from "@/lib/setup/first-run-stage";
import { normalizeCountryCode } from "@/lib/setup/locale-catalogue";
import {
  OnboardingFieldError,
  useFocusOnboardingError,
} from "./focus-onboarding-error";
import {
  OnboardingActions,
  OnboardingSurface,
  QuoteHeaderPreview,
  onboardingCardClass,
  onboardingChoiceClass,
  onboardingInputClass,
} from "./OnboardingSurface";
import type { SetupState } from "./types";

const COUNTRIES = [
  { code: "NZ", label: "New Zealand", hint: "GST 15%, NZ addresses, NZD." },
  { code: "AU", label: "Australia", hint: "GST 10%, ABN, AU addresses, AUD." },
] as const;

function firstName(fullName: string | null | undefined): string {
  const first = fullName?.trim().split(/\s+/)[0] ?? "";
  return first.length > 0 && first.length <= 30 ? first : "";
}

export function BusinessIdentityStep({ state }: { state: SetupState }) {
  const router = useRouter();
  const settings = state.settings;
  const account = state.account ?? null;
  // Business contact details not saved yet: start from the sign-up details.
  const savedBefore = Boolean(
    settings?.contact_email?.trim() || settings?.contact_phone?.trim()
  );
  const [tradingName, setTradingName] = useState(
    settings?.trading_name?.trim() || state.organisationName || ""
  );
  const [legalName, setLegalName] = useState(settings?.legal_name ?? "");
  const [contactEmail, setContactEmail] = useState(
    settings?.contact_email?.trim() || account?.email || ""
  );
  const [contactPhone, setContactPhone] = useState(
    settings?.contact_phone?.trim() || account?.phoneDisplay || ""
  );
  const [website, setWebsite] = useState(settings?.website ?? "");
  const [country, setCountry] = useState(
    (savedBefore ? null : account?.phoneCountry) ??
      normalizeCountryCode(settings?.country) ??
      account?.phoneCountry ??
      ""
  );
  const [moreOpen, setMoreOpen] = useState(
    Boolean(settings?.legal_name?.trim() || settings?.website?.trim())
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [error, setError] = useState<string | null>(null);
  const { saving, run } = useContinueSubmit();
  const errorSignature = [
    error ?? "",
    ...Object.entries(fieldErrors).map(([key, messages]) => `${key}:${messages[0] ?? ""}`),
  ].join("|");
  useFocusOnboardingError(errorSignature);
  const prefilled = !savedBefore && Boolean(account?.email || account?.phoneDisplay);
  const name = firstName(account?.fullName);
  const showMore = moreOpen || Boolean(fieldErrors.legalName || fieldErrors.website);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});
    const result = await run(
      () =>
        saveBusinessIdentity({
          tradingName,
          legalName,
          contactEmail,
          contactPhone,
          website,
          country,
        }),
      true
    );
    if (!result) return;
    if (result.error) {
      setError(result.error);
      return;
    }
    if (result.fieldErrors) {
      setFieldErrors(result.fieldErrors);
      return;
    }
    router.push(FIRST_RUN_ADDRESS_PATH);
  }

  return (
    <OnboardingSurface
      mode="basics"
      title={
        prefilled
          ? name
            ? `Welcome, ${name}. Is this right?`
            : "Welcome. Is this right?"
          : "Your business"
      }
      description={
        prefilled
          ? "We filled this in from your sign-up. Clients see these details on every quote."
          : "Clients see these details on every quote."
      }
    >
      <form data-onboarding-form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <QuoteHeaderPreview
          name={tradingName}
          detailLines={[[contactEmail.trim(), contactPhone.trim()].filter(Boolean).join(" · ")]}
          pendingLine="Address and GST number next"
        />
        <div className={onboardingCardClass}>
          <div className="space-y-1.5">
            <Label htmlFor="trading-name">Trading name</Label>
            <input
              id="trading-name"
              name="tradingName"
              autoComplete="organization"
              value={tradingName}
              onChange={(event) => setTradingName(event.target.value)}
              className={onboardingInputClass}
              aria-invalid={Boolean(fieldErrors.tradingName)}
            />
            <OnboardingFieldError id="trading-name" message={fieldErrors.tradingName?.[0]} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="business-email">Business email</Label>
            <input
              id="business-email"
              name="contactEmail"
              type="email"
              autoComplete="email"
              inputMode="email"
              value={contactEmail}
              onChange={(event) => setContactEmail(event.target.value)}
              className={onboardingInputClass}
              aria-invalid={Boolean(fieldErrors.contactEmail)}
              aria-describedby="business-email-hint"
            />
            <p id="business-email-hint" className="text-xs text-muted-foreground">
              Where clients reply. It can differ from your login.
            </p>
            <OnboardingFieldError id="business-email" message={fieldErrors.contactEmail?.[0]} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="business-phone">Business phone</Label>
            <input
              id="business-phone"
              name="contactPhone"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              value={contactPhone}
              onChange={(event) => setContactPhone(event.target.value)}
              className={onboardingInputClass}
              aria-invalid={Boolean(fieldErrors.contactPhone)}
            />
            <OnboardingFieldError id="business-phone" message={fieldErrors.contactPhone?.[0]} />
          </div>
          <fieldset className="space-y-1.5">
            <legend className="mb-1.5 text-sm font-medium">Country</legend>
            <div className="grid grid-cols-2 gap-2">
              {COUNTRIES.map((option) => (
                <label key={option.code} className={onboardingChoiceClass(country === option.code)}>
                  <input
                    type="radio"
                    name="country"
                    id={option.code === "NZ" ? "country" : undefined}
                    value={option.code}
                    checked={country === option.code}
                    onChange={() => setCountry(option.code)}
                    className="size-4 shrink-0 accent-foreground"
                  />
                  {option.label}
                </label>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              {COUNTRIES.find((option) => option.code === country)?.hint ??
                "Sets GST, address format and currency."}
            </p>
            <OnboardingFieldError id="country" message={fieldErrors.country?.[0]} />
          </fieldset>
          {showMore ? (
            <div className="space-y-3.5 border-t border-border pt-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="legal-name">Legal name (optional)</Label>
                <input
                  id="legal-name"
                  name="legalName"
                  value={legalName}
                  onChange={(event) => setLegalName(event.target.value)}
                  className={onboardingInputClass}
                  aria-invalid={Boolean(fieldErrors.legalName)}
                />
                <OnboardingFieldError id="legal-name" message={fieldErrors.legalName?.[0]} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="website">Website (optional)</Label>
                <input
                  id="website"
                  name="website"
                  type="text"
                  inputMode="url"
                  autoComplete="url"
                  value={website}
                  onChange={(event) => setWebsite(event.target.value)}
                  className={onboardingInputClass}
                  aria-invalid={Boolean(fieldErrors.website)}
                />
                <OnboardingFieldError id="website" message={fieldErrors.website?.[0]} />
              </div>
            </div>
          ) : (
            <button
              type="button"
              aria-expanded={false}
              onClick={() => setMoreOpen(true)}
              className="flex min-h-11 w-full items-center justify-between border-t border-border pt-3 text-left text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Add legal name or website (optional)
              <span aria-hidden="true" className="text-lg leading-none text-muted-foreground">
                +
              </span>
            </button>
          )}
        </div>
        <OnboardingActions
          pending={saving}
          continueLabel={prefilled ? "Looks right" : "Continue"}
          note="You can change any of this later."
        />
      </form>
    </OnboardingSurface>
  );
}
