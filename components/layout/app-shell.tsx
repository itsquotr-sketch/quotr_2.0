"use client";

import { Suspense } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { LogoutFailureNotice } from "@/components/auth/LogoutForm";
import { ProtectedHistoryGuard } from "@/components/layout/protected-history-guard";
import { AppSidebarNav } from "@/components/app-sidebar";
import { TrialNoticeBanner } from "@/components/billing/TrialNoticeBanner";
import { IncompleteSetupNotice } from "@/components/setup/IncompleteSetupNotice";
import { AccountMenu } from "@/components/layout/account-menu";
import { AppUserProvider } from "@/components/layout/app-user-context";
import { MobileNav } from "@/components/layout/mobile-nav";
import { KeyboardInsetWatcher } from "@/components/layout/keyboard-inset-watcher";
import { mobileNavPaddingClass } from "@/components/layout/mobile-nav-metrics";
import { NotificationBell } from "@/components/layout/notification-bell";
import { NotificationProvider } from "@/components/layout/notification-context";
import { HelpPanelProvider } from "@/components/help/help-panel";
import { QuotrLogo } from "@/components/layout/quotr-logo";
import {
  trialNoticeVisibleOnPath,
  type TrialBannerNotice,
} from "@/lib/billing/trial-countdown";

type AppShellProps = {
  children: React.ReactNode;
  userEmail?: string;
  fullName?: string | null;
  organisationName?: string | null;
  tradingName?: string | null;
  setupIncomplete?: boolean;
  incompleteSetupNotice?: boolean;
  incompleteSetupCategories?: string[];
  incompleteSetupReviewHref?: string | null;
  showTeamNav?: boolean;
  deploymentLabel?: "Local" | "Preview" | null;
  billingNotice?: TrialBannerNotice | null;
  displayTimezone?: string | null;
  canCreateProject?: boolean;
};

function isQuotePrintRoute(pathname: string | null): boolean {
  return Boolean(pathname?.match(/\/quotes\/[^/]+\/print$/));
}

export function AppShell({
  children,
  userEmail,
  fullName,
  organisationName,
  tradingName,
  setupIncomplete = false,
  incompleteSetupNotice = false,
  incompleteSetupCategories = [],
  incompleteSetupReviewHref = null,
  showTeamNav = false,
  deploymentLabel = null,
  billingNotice = null,
  displayTimezone = null,
  canCreateProject = false,
}: AppShellProps) {
  const pathname = usePathname();

  if (isQuotePrintRoute(pathname)) {
    return (
      <div className="min-h-svh w-full bg-neutral-100 print:bg-white">
        {children}
      </div>
    );
  }

  const showMobileNav = true;

  return (
    <AppUserProvider
      value={{
        userEmail,
        fullName,
        organisationName,
        tradingName,
        setupIncomplete,
        incompleteSetupNotice,
        showTeamNav,
        deploymentLabel,
        displayTimezone,
        canCreateProject,
      }}
    >
      <ProtectedHistoryGuard />
      <Suspense fallback={null}>
        <LogoutFailureNotice />
      </Suspense>
      <NotificationProvider>
      <HelpPanelProvider>
      <div className="hidden" aria-hidden="true">
        <Link href="/app/profile" prefetch tabIndex={-1} />
        <Link href="/app/settings/billing" prefetch tabIndex={-1} />
      </div>
      <KeyboardInsetWatcher />
      <div
        className="flex h-[var(--app-vvh,100dvh)] min-h-0 w-full overflow-hidden print:h-auto print:overflow-visible"
        data-app-frame
      >
        <AppSidebarNav
          setupIncomplete={setupIncomplete}
          showTeamNav={showTeamNav}
          deploymentLabel={deploymentLabel}
        />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background print:overflow-visible print:bg-white">
          <div className="flex h-12 shrink-0 items-center justify-between gap-3 border-b bg-background px-4 md:hidden print:hidden">
            <div className="flex min-w-0 items-center gap-2.5">
              <QuotrLogo
                variant="icon"
                height={28}
                className="size-8 object-contain p-0.5"
                href="/app/dashboard"
              />
              {deploymentLabel ? (
                <span className="rounded-full border border-border px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                  {deploymentLabel}
                </span>
              ) : null}
            </div>
            <div className="flex items-center gap-1">
              <NotificationBell variant="header" />
              <AccountMenu variant="header" />
            </div>
          </div>
          {billingNotice && trialNoticeVisibleOnPath(pathname, billingNotice) ? (
            <TrialNoticeBanner notice={billingNotice} />
          ) : null}
          {incompleteSetupNotice && !pathname?.startsWith("/app/setup") ? (
            <IncompleteSetupNotice
              categories={incompleteSetupCategories}
              reviewHref={incompleteSetupReviewHref}
            />
          ) : null}
          <div
            data-mobile-nav-pad={showMobileNav ? "" : undefined}
            className={
              showMobileNav
                ? `flex min-h-0 flex-1 flex-col overflow-hidden ${mobileNavPaddingClass}`
                : "flex min-h-0 flex-1 flex-col overflow-hidden"
            }
          >
            {children}
          </div>
          {showMobileNav ? <MobileNav /> : null}
        </div>
      </div>
      </HelpPanelProvider>
      </NotificationProvider>
    </AppUserProvider>
  );
}
