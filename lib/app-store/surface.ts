/**
 * Store app presentation (App Store and Google Play).
 *
 * The request host is the boundary. On an app host Quotr does not sell or
 * change plans or seats inside the app (Apple 3.1.1 / 3.1.3(f), Google Play
 * payments policy): Checkout, upgrades, the billing portal, seat purchase and
 * team invites are refused, and screens hide prices and buy buttons. People
 * can still sign up, use the trial, and keep using an existing subscription.
 *
 * iPhone: ios.get-quotr.com. Android: play.get-quotr.com (the Trusted Web
 * Activity launch host) and the quotr-play project's public addresses, so an
 * installed Android app can never start a purchase. The Production website
 * hosts are always refused, even if an environment variable lists them, so
 * the website can never lose its purchase screens.
 *
 * A matching host only changes what that host shows and which purchase
 * actions it will start. It does not grant or remove an entitlement.
 */

export type AppStoreSurfaceKind = "ios" | "android";

export const IOS_SURFACE_HOST = "ios.get-quotr.com";

export const ANDROID_SURFACE_HOST = "play.get-quotr.com";

/** The Android Preview alias used before play.get-quotr.com. */
export const ANDROID_SURFACE_PREVIEW_HOST = "quotr-2-0-git-android-play-twa-quotr1.vercel.app";

/** Customer and application links stay on the website, not the app host. */
export const WEBSITE_APP_ORIGIN = "https://app.get-quotr.com";

/**
 * Apple does not allow pointing people to buy outside the app (outside the
 * US storefront), so the wording does not mention the website.
 */
export const APP_STORE_BILLING_NOTE: Record<AppStoreSurfaceKind, string> = {
  ios: "Plans and seats can’t be bought or changed in this app. Your existing Quotr subscription works here as normal.",
  android: "This app does not sell plans or seats. An existing Quotr subscription is managed on the Quotr website.",
};

export function appStoreBillingNote(kind: AppStoreSurfaceKind | null): string {
  return APP_STORE_BILLING_NOTE[kind ?? "ios"];
}

const WEBSITE_HOSTS = new Set([
  "app.get-quotr.com",
  "get-quotr.com",
  "www.get-quotr.com",
]);

/** "ios" or "android" for an app host, or null for everything else. */
export function appStoreSurfaceKind(hostHeader: string | null | undefined): AppStoreSurfaceKind | null {
  const hostname = hostnameFromHeader(hostHeader);
  if (!hostname) return null;
  if (hostname === IOS_SURFACE_HOST || listedHosts("QUOTR_IOS_SURFACE_HOSTS").has(hostname)) return "ios";
  if (
    hostname === ANDROID_SURFACE_HOST ||
    hostname === ANDROID_SURFACE_PREVIEW_HOST ||
    isQuotrPlayProjectHost(hostname) ||
    listedHosts("QUOTR_PLAY_SURFACE_HOSTS").has(hostname)
  ) {
    return "android";
  }
  return null;
}

/** Public addresses of the quotr-play Vercel project (the earlier Android host). */
function isQuotrPlayProjectHost(hostname: string): boolean {
  return (
    hostname === "quotr-play.vercel.app" ||
    (hostname.startsWith("quotr-play-") && hostname.endsWith(".vercel.app"))
  );
}

export function isAppStoreSurfaceHost(hostHeader: string | null | undefined): boolean {
  return appStoreSurfaceKind(hostHeader) != null;
}

function listedHosts(variable: string): Set<string> {
  const hosts = new Set<string>();
  for (const part of (process.env[variable] ?? "").split(",")) {
    const hostname = hostnameFromHeader(part);
    if (hostname) hosts.add(hostname);
  }
  return hosts;
}

function hostnameFromHeader(value: string | null | undefined): string | null {
  if (!value) return null;
  const first = value.split(",")[0]?.trim().toLowerCase() ?? "";
  if (!first || first.includes("/") || first.includes("@") || first.includes(" ")) {
    return null;
  }
  const hostname = first.replace(/:\d+$/, "");
  if (!hostname || WEBSITE_HOSTS.has(hostname)) return null;
  return hostname;
}
