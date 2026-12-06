"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AddressSearch } from "@/components/addresses/AddressSearch";
import { Label } from "@/components/ui/label";
import {
  addressCountryCode,
  placesBrowserKeyConfigured,
} from "@/lib/addresses/map-place";
import { saveBusinessAddress, saveGstRegistration } from "@/lib/setup/actions";
import {
  FIRST_RUN_BASICS_PATH,
  FIRST_RUN_WORK_PATH,
} from "@/lib/setup/first-run-stage";
import { formatOnboardingAddress } from "@/lib/setup/format-onboarding-address";
import { getCountryOption, normalizeCountryCode } from "@/lib/setup/locale-catalogue";
import { taxRegistrationCopy } from "@/lib/setup/tax-identifier";
import {
  OnboardingFieldError,
  useFocusOnboardingError,
} from "./focus-onboarding-error";
import {
  OnboardingActions,
  OnboardingSurface,
  onboardingCardClass,
  onboardingChoiceClass,
  onboardingInputClass,
} from "./OnboardingSurface";
import { useContinueSubmit } from "./use-continue-submit";
import type { OnboardingShellMode } from "@/lib/setup/first-run-stage";
import type { ActionResult, SetupState } from "./types";

const ADDRESS_FIELDS = ["addressLine1", "addressLine2", "city", "region", "postcode"];

/**
 * Address and GST on one screen. Each answer still saves through its own
 * action, in order, with the same server checks as before. A resume at
 * "address" or "tax" opens this screen.
 */
export function AddressGstStep({
  state,
  mode,
}: {
  state: SetupState;
  mode: Extract<OnboardingShellMode, "address" | "tax">;
}) {
  const router = useRouter();
  const settings = state.settings;
  const countryCode = normalizeCountryCode(settings?.country) === "AU" ? "AU" : "NZ";
  const australia = countryCode === "AU";
  const countryLabel =
    settings?.address_country?.trim() || (australia ? "Australia" : "New Zealand");
  const copy = taxRegistrationCopy(countryCode);
  const rate =
    getCountryOption(countryCode)?.suggestedGstPercent ?? (australia ? 10 : 15);

  const [addressLine1, setAddressLine1] = useState(settings?.address_line_1 ?? "");
  const [addressLine2, setAddressLine2] = useState(settings?.address_line_2 ?? "");
  const [city, setCity] = useState(settings?.city ?? "");
  const [region, setRegion] = useState(settings?.region ?? "");
  const [postcode, setPostcode] = useState(settings?.postcode ?? "");
  const searchAvailable = placesBrowserKeyConfigured();
  const [manual, setManual] = useState(
    !searchAvailable || Boolean(settings?.address_line_1?.trim())
  );
  const [picked, setPicked] = useState(false);

  const storedChoice =
    settings?.gst_registered === true ? "yes" : settings?.gst_registered === false ? "no" : "";
  const [registered, setRegistered] = useState(storedChoice);
  const [taxIdentifier, setTaxIdentifier] = useState(
    australia ? (settings?.abn ?? "") : (settings?.gst_number ?? "")
  );

  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [error, setError] = useState<string | null>(null);
  const { saving, run } = useContinueSubmit();
  const errorSignature = [
    error ?? "",
    ...Object.entries(fieldErrors).map(([key, messages]) => `${key}:${messages[0] ?? ""}`),
  ].join("|");
  useFocusOnboardingError(errorSignature);

  const addressHasError = ADDRESS_FIELDS.some((key) => fieldErrors[key]);
  const showFields = manual || addressHasError;
  const summary = formatOnboardingAddress([
    addressLine1,
    addressLine2,
    city,
    region,
    postcode,
    countryLabel,
  ]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});
    const result = await run(async (): Promise<ActionResult> => {
      const address = await saveBusinessAddress({
        addressLine1,
        addressLine2,
        city,
        region,
        postcode,
      });
      if (address.error || address.fieldErrors) return address;
      return saveGstRegistration({ registered, taxIdentifier });
    }, true);
    if (!result) return;
    if (result.error) {
      setError(result.error);
      return;
    }
    if (result.fieldErrors) {
      setFieldErrors(result.fieldErrors);
      if (ADDRESS_FIELDS.some((key) => result.fieldErrors?.[key])) setManual(true);
      return;
    }
    router.push(FIRST_RUN_WORK_PATH);
  }

  return (
    <OnboardingSurface
      mode={mode}
      title="Where you're based"
      description="Your address and GST status go on quotes and set how tax is added."
    >
      <form data-onboarding-form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}

        <section className={onboardingCardClass} aria-labelledby="address-heading">
          <h2 id="address-heading" className="text-base font-semibold">
            Business address
          </h2>
          {searchAvailable ? (
            <AddressSearch
              countryCode={addressCountryCode(countryCode)}
              onAddress={(mapped) => {
                setAddressLine1(mapped.street);
                setAddressLine2(mapped.unit);
                setCity(mapped.suburbOrCity);
                setRegion(mapped.region);
                setPostcode(mapped.postcode.slice(0, 4));
                setPicked(true);
              }}
            />
          ) : null}

          {!showFields && picked && summary ? (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-emerald-600/25 bg-emerald-50 p-3"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="mt-0.5 size-4 shrink-0 text-emerald-700"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
              >
                <path d="M5 12l5 5 9-10" />
              </svg>
              <span className="min-w-0 flex-1 break-words text-sm leading-snug">{summary}</span>
              <button
                type="button"
                onClick={() => setManual(true)}
                className="shrink-0 text-sm font-medium underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Edit
              </button>
            </div>
          ) : null}

          {showFields ? (
            <div className="space-y-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="street-address">Street address</Label>
                <input
                  id="street-address"
                  name="addressLine1"
                  autoComplete="address-line1"
                  value={addressLine1}
                  onChange={(event) => setAddressLine1(event.target.value)}
                  className={onboardingInputClass}
                  aria-invalid={Boolean(fieldErrors.addressLine1)}
                />
                <OnboardingFieldError id="street-address" message={fieldErrors.addressLine1?.[0]} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="address-line-2">Unit or building (optional)</Label>
                <input
                  id="address-line-2"
                  name="addressLine2"
                  autoComplete="address-line2"
                  value={addressLine2}
                  onChange={(event) => setAddressLine2(event.target.value)}
                  className={onboardingInputClass}
                />
              </div>
              <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-2.5">
                <div className="space-y-1.5">
                  <Label htmlFor="city">{australia ? "Suburb or city" : "City or town"}</Label>
                  <input
                    id="city"
                    name="city"
                    autoComplete="address-level2"
                    value={city}
                    onChange={(event) => setCity(event.target.value)}
                    className={onboardingInputClass}
                    aria-invalid={Boolean(fieldErrors.city)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="postcode">Postcode</Label>
                  <input
                    id="postcode"
                    name="postcode"
                    inputMode="numeric"
                    autoComplete="postal-code"
                    maxLength={4}
                    value={postcode}
                    onChange={(event) => setPostcode(event.target.value)}
                    className={onboardingInputClass}
                    aria-invalid={Boolean(fieldErrors.postcode)}
                  />
                </div>
              </div>
              <OnboardingFieldError id="city" message={fieldErrors.city?.[0]} />
              <OnboardingFieldError id="postcode" message={fieldErrors.postcode?.[0]} />
              <div className="space-y-1.5">
                <Label htmlFor="region">{australia ? "State" : "Region"}</Label>
                <input
                  id="region"
                  name="region"
                  autoComplete="address-level1"
                  value={region}
                  onChange={(event) => setRegion(event.target.value)}
                  className={onboardingInputClass}
                  aria-invalid={Boolean(fieldErrors.region)}
                />
                <OnboardingFieldError id="region" message={fieldErrors.region?.[0]} />
              </div>
              <p className="text-xs text-muted-foreground">
                Country: {countryLabel}. Change it on the previous step.
              </p>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setManual(true)}
              className="inline-flex min-h-11 items-center text-sm font-medium underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {picked ? "Add a unit or fix a detail" : "Can't find it? Enter it by hand"}
            </button>
          )}
        </section>

        <section className={onboardingCardClass} aria-labelledby="gst-heading">
          <fieldset className="space-y-3">
            <legend id="gst-heading" className="mb-3 text-base font-semibold">
              Are you registered for GST?
            </legend>
            <div className="grid grid-cols-2 gap-2">
              <label className={onboardingChoiceClass(registered === "yes")}>
                <input
                  type="radio"
                  name="registered"
                  id="registered"
                  value="yes"
                  checked={registered === "yes"}
                  onChange={() => setRegistered("yes")}
                  className="size-4 shrink-0 accent-foreground"
                />
                Yes
              </label>
              <label className={onboardingChoiceClass(registered === "no")}>
                <input
                  type="radio"
                  name="registered"
                  value="no"
                  checked={registered === "no"}
                  onChange={() => setRegistered("no")}
                  className="size-4 shrink-0 accent-foreground"
                />
                No
              </label>
            </div>
            <OnboardingFieldError id="registered" message={fieldErrors.registered?.[0]} />
          </fieldset>
          {registered === "yes" ? (
            <div className="space-y-1.5">
              <Label htmlFor="tax-identifier">{copy.identifierLabel}</Label>
              <input
                id="tax-identifier"
                name="taxIdentifier"
                inputMode="numeric"
                value={taxIdentifier}
                onChange={(event) => setTaxIdentifier(event.target.value)}
                className={onboardingInputClass}
                aria-invalid={Boolean(fieldErrors.taxIdentifier)}
                aria-describedby="tax-identifier-hint"
              />
              <p id="tax-identifier-hint" className="text-xs text-muted-foreground">
                {copy.identifierHint} This identifier can appear on client documents. Quotes use the {rate}% GST rate.
              </p>
              <OnboardingFieldError id="tax-identifier" message={fieldErrors.taxIdentifier?.[0]} />
            </div>
          ) : null}
          {registered === "no" ? (
            <p className="text-sm text-muted-foreground">
              GST will not be added to client pricing.
            </p>
          ) : null}
        </section>

        <OnboardingActions backHref={FIRST_RUN_BASICS_PATH} pending={saving} />
      </form>
    </OnboardingSurface>
  );
}
