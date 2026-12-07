"use client";

import { AddressGstStep } from "./AddressGstStep";
import { BusinessIdentityStep } from "./BusinessIdentityStep";
import { FirstRunReady } from "./FirstRunReady";
import { LabourCostsStep } from "./LabourCostsStep";
import type { SetupState } from "./types";
import { WorkAreasStep } from "./WorkAreasStep";
import type { OnboardingShellMode } from "@/lib/setup/first-run-stage";

type SetupShellProps = {
  initialState: SetupState;
  mode: OnboardingShellMode;
};

export function SetupShell({ initialState, mode }: SetupShellProps) {
  if (mode === "basics") return <BusinessIdentityStep state={initialState} />;
  if (mode === "address" || mode === "tax") {
    return <AddressGstStep state={initialState} mode={mode} />;
  }
  if (mode === "work") return <WorkAreasStep state={initialState} mode="first-run" />;
  if (mode === "labour") return <LabourCostsStep state={initialState} />;
  return <FirstRunReady state={initialState} />;
}
