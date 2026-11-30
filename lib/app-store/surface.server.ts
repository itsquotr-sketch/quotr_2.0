import "server-only";

import { headers } from "next/headers";
import { appStoreSurfaceKind, type AppStoreSurfaceKind } from "@/lib/app-store/surface";

/**
 * The app-store surface this request arrived on, or null for the website.
 * Missing request headers mean the caller is not an app-store request.
 */
export async function appStoreSurfaceRequestKind(): Promise<AppStoreSurfaceKind | null> {
  try {
    const headerStore = await headers();
    const host = headerStore.get("x-forwarded-host") ?? headerStore.get("host");
    return appStoreSurfaceKind(host);
  } catch {
    return null;
  }
}

export async function isAppStoreSurfaceRequest(): Promise<boolean> {
  return (await appStoreSurfaceRequestKind()) != null;
}

/**
 * Purchase actions on an app-store host are refused.
 * The Stripe webhook on that same host is not a purchase screen: it applies
 * a subscription that was already confirmed. Middleware sets x-pathname from
 * the request path, so the caller cannot choose this exception.
 */
export async function isAppStorePurchaseRequest(): Promise<boolean> {
  if (!(await isAppStoreSurfaceRequest())) return false;
  try {
    const pathname = (await headers()).get("x-pathname") ?? "";
    if (pathname.startsWith("/api/webhooks/stripe")) return false;
    return true;
  } catch {
    return true;
  }
}
