/**
 * iPhone app presentation (App Store).
 *
 * The request host is the boundary. On the iPhone app host Quotr does not sell
 * or change plans or seats inside the app (Apple guideline 3.1.1 / 3.1.3(f)):
 * Checkout, upgrades, the billing portal, seat purchase and team invites are
 * refused, and screens hide prices and buy buttons. People can still sign up,
 * use the trial, and keep using an existing subscription.
 *
 * Android is not affected: the Android app keeps its own behaviour (sign-up
 * and paying on the website). The Production website hosts are always
 * refused, even if the environment variable lists them, so the website can
 * never lose its purchase screens.
 *
 * A matching host only changes what that host shows and which purchase
 * actions it will start. It does not grant or remove an entitlement.
 */

export type AppStoreSurfaceKind = "ios";

export const IOS_SURFACE_HOST = "ios.get-quotr.com";

/** Customer and application links stay on the website, not the app host. */
export const WEBSITE_APP_ORIGIN = "https://app.get-quotr.com";

/**
 * Apple does not allow pointing people to buy outside the app (outside the
 * US storefront), so the wording does not mention the website.
 */
export const APP_STORE_BILLING_NOTE: Record<AppStoreSurfaceKind, string> = {
  ios: "Plans and seats can’t be bought or changed in this app. Your existing Quotr subscription works here as normal.",
};

export function appStoreBillingNote(kind: AppStoreSurfaceKind | null): string {
  return APP_STORE_BILLING_NOTE[kind ?? "ios"];
}

const WEBSITE_HOSTS = new Set([
  "app.get-quotr.com",
  "get-quotr.com",
  "www.get-quotr.com",
]);

/** "ios" for the iPhone app host, or null for everything else. */
export function appStoreSurfaceKind(hostHeader: string | null | undefined): AppStoreSurfaceKind | null {
  const hostname = hostnameFromHeader(hostHeader);
  if (!hostname) return null;
  if (hostname === IOS_SURFACE_HOST || listedHosts("QUOTR_IOS_SURFACE_HOSTS").has(hostname)) return "ios";
  return null;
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
