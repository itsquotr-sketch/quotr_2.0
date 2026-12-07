import { Suspense } from "react";
import { LogoutFailureNotice } from "@/components/auth/LogoutForm";
import { AppUserProvider } from "@/components/layout/app-user-context";
import { HelpPanelProvider } from "@/components/help/help-panel";
import { HelpLink } from "@/components/layout/help-link";
import { QuotrLogo } from "@/components/layout/quotr-logo";

type OnboardingFrameProps = {
  children: React.ReactNode;
  userEmail?: string;
  fullName?: string | null;
  organisationName?: string | null;
  tradingName?: string | null;
  deploymentLabel?: "Local" | "Preview" | null;
};

/**
 * Focused setup shell. No primary nav. The page scrolls with the keyboard.
 * Back and Continue stay in the form, so they do not cover fields.
 * Help stays available while setup is unfinished.
 */
export function OnboardingFrame({
  children,
  userEmail,
  fullName,
  organisationName,
  tradingName,
  deploymentLabel = null,
}: OnboardingFrameProps) {
  return (
    <AppUserProvider
      value={{
        userEmail,
        fullName,
        organisationName,
        tradingName,
        onboardingLocked: true,
        deploymentLabel,
      }}
    >
      <HelpPanelProvider>
      <div
        className="flex h-dvh flex-col overflow-y-auto bg-[#f6f5f2]"
        style={{
          paddingTop: "max(1rem, env(safe-area-inset-top))",
          paddingBottom: "max(1.5rem, env(safe-area-inset-bottom))",
          paddingLeft: "max(1rem, env(safe-area-inset-left))",
          paddingRight: "max(1rem, env(safe-area-inset-right))",
        }}
      >
        <div className="m-auto w-full min-w-0 max-w-xl py-4">
          <div className="mb-5 flex items-center justify-between gap-3">
            <QuotrLogo variant="wordmark" href={null} height={22} />
            <HelpLink variant="text" />
          </div>
          <Suspense fallback={null}>
            <LogoutFailureNotice />
          </Suspense>
          {children}
        </div>
      </div>
      </HelpPanelProvider>
    </AppUserProvider>
  );
}
