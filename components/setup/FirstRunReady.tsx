"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { completeRequiredOnboarding } from "@/lib/setup/actions";
import {
  CARPENTER_LABOUR_RATE_KEY,
  LABOURER_LABOUR_RATE_KEY,
} from "@/lib/estimate/labour-trade-mapping";
import { formatOnboardingAddress } from "@/lib/setup/format-onboarding-address";
import { quotrLabourBenchmarkDollars } from "@/lib/setup/labour-benchmark-label";
import { normalizeCountryCode } from "@/lib/setup/locale-catalogue";
import {
  FIRST_RUN_ADDRESS_PATH,
  FIRST_RUN_BASICS_PATH,
  FIRST_RUN_LABOUR_PATH,
  FIRST_RUN_WORK_PATH,
} from "@/lib/setup/first-run-stage";
import { QuotrLoader } from "@/components/brand/QuotrLoader";
import { OnboardingSurface, QuoteHeaderPreview } from "./OnboardingSurface";
import type { SetupState } from "./types";

function labourDetail(
  state: SetupState,
  choice: string | null | undefined,
  trade: "carpenter" | "labourer"
): string {
  if (choice === "quotr_benchmark") {
    return `${quotrLabourBenchmarkDollars(trade)}/hr benchmark`;
  }
  if (choice === "company") {
    const key = trade === "carpenter" ? CARPENTER_LABOUR_RATE_KEY : LABOURER_LABOUR_RATE_KEY;
    const cost = state.rates.find(
      (rate) => rate.item_key === key && rate.active !== false && (rate.cost_rate ?? 0) > 0
    )?.cost_rate;
    return cost != null ? `$${cost}/hr your cost` : "Your cost";
  }
  return "Not answered";
}

function ReviewRow({
  title,
  detail,
  href,
}: {
  title: string;
  detail: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      aria-label={`${title}: ${detail}. Edit`}
      className="flex min-h-14 items-center justify-between gap-3 border-b border-border py-2 last:border-b-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="shrink-0 text-sm text-muted-foreground">{title}</span>
      <span className="min-w-0 break-words text-right text-sm font-semibold">
        {detail} <span aria-hidden="true">›</span>
      </span>
    </Link>
  );
}

export function FirstRunReady({ state }: { state: SetupState }) {
  const router = useRouter();
  const settings = state.settings;
  const [error, setError] = useState<string | null>(null);
  const [resumePath, setResumePath] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<"project" | "dashboard" | null>(null);
  const pendingRef = useRef(false);
  const work = state.workAreas.filter((area) => area.enabled).map((area) => area.label);
  const address = formatOnboardingAddress([
    settings?.address_line_1,
    settings?.address_line_2,
    settings?.city,
    settings?.region,
    settings?.postcode,
  ]);
  const australia = normalizeCountryCode(settings?.country) === "AU";
  const taxId = australia ? settings?.abn : settings?.gst_number;
  const gstRate = settings?.default_gst_rate;
  const gst =
    settings?.gst_registered === true
      ? gstRate != null
        ? `${gstRate}% added`
        : "Registered"
      : settings?.gst_registered === false
        ? "Not registered"
        : "Not answered";
  const margin =
    settings?.default_margin_percent != null
      ? `${settings.default_margin_percent}%`
      : "Not set";
  const tradingName = settings?.trading_name?.trim() || state.organisationName || "";

  async function finish(destination: "dashboard" | "project") {
    if (pendingRef.current) return;
    pendingRef.current = true;
    setPendingAction(destination);
    setError(null);
    setResumePath(null);
    const result = await completeRequiredOnboarding();
    if (result.error) {
      setError(result.error);
      setResumePath(result.resumePath ?? null);
      pendingRef.current = false;
      setPendingAction(null);
      return;
    }
    const params = new URLSearchParams();
    if (destination === "project") params.set("newProject", "1");
    const query = params.toString();
    router.replace(query ? `/app/dashboard?${query}` : "/app/dashboard");
  }

  return (
    <OnboardingSurface
      mode="ready"
      title="You're ready to price"
      description="Here's how your quotes will start. Tap any line to change it. You can refine materials, labour and productivity later under Rates."
    >
      <div className="space-y-4">
        <Link
          href={FIRST_RUN_BASICS_PATH}
          aria-label="Edit your business details"
          className="block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <QuoteHeaderPreview
            name={tradingName}
            taxLine={
              settings?.gst_registered === true && taxId?.trim()
                ? `${australia ? "ABN" : "GST"} ${taxId.trim()}`
                : null
            }
            detailLines={[
              address,
              [settings?.contact_email?.trim(), settings?.contact_phone?.trim()]
                .filter(Boolean)
                .join(" · "),
            ]}
          />
        </Link>
        <div className="rounded-2xl border border-border bg-white px-4">
          <ReviewRow title="Address and GST" detail={address ? gst : "Not entered"} href={FIRST_RUN_ADDRESS_PATH} />
          <ReviewRow
            title="Work you price"
            detail={work.length > 0 ? work.join(", ") : "Not selected"}
            href={FIRST_RUN_WORK_PATH}
          />
          <ReviewRow
            title="Carpenter"
            detail={labourDetail(state, settings?.carpenter_onboarding_choice, "carpenter")}
            href={FIRST_RUN_LABOUR_PATH}
          />
          <ReviewRow
            title="Labourer"
            detail={labourDetail(state, settings?.labourer_onboarding_choice, "labourer")}
            href={FIRST_RUN_LABOUR_PATH}
          />
          <ReviewRow title="Target margin" detail={margin} href={FIRST_RUN_LABOUR_PATH} />
        </div>
        {error ? (
          <div
            role="alert"
            className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            <p>{error}</p>
            {resumePath ? (
              <Link href={resumePath} className="mt-1 inline-flex min-h-11 items-center underline">
                Go to the first incomplete step
              </Link>
            ) : null}
          </div>
        ) : null}
        <div className="flex flex-col items-stretch gap-1 pt-2">
          <button
            type="button"
            className="inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand-orange)] px-4 text-[17px] font-bold text-[#1d1a16] hover:bg-[var(--brand-orange-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-100"
            disabled={pendingAction !== null}
            aria-busy={pendingAction === "project" || undefined}
            onClick={() => void finish("project")}
          >
            {pendingAction === "project" ? (
              <QuotrLoader variant="compact" status="Finishing setup…" />
            ) : (
              <>
                Price your first job
                <ArrowRight aria-hidden="true" className="size-5" strokeWidth={2.2} />
              </>
            )}
          </button>
          <button
            type="button"
            className="inline-flex min-h-12 items-center justify-center text-[15px] font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
            disabled={pendingAction !== null}
            onClick={() => void finish("dashboard")}
          >
            {pendingAction === "dashboard" ? "Finishing setup…" : "Go to Dashboard"}
          </button>
        </div>
      </div>
    </OnboardingSurface>
  );
}
