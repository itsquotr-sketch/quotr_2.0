/**
 * Links in Quotr emails (confirm email, reset password, team invites, job
 * notices) point at the website host. On a phone with the Quotr app these
 * open in the app instead of the browser:
 *
 * - iPhone: Universal Links. The website serves
 *   /.well-known/apple-app-site-association for these paths, the app claims
 *   applinks:app.get-quotr.com, and AppLinkHandler moves the app's web view to
 *   the same path on ios.get-quotr.com.
 * - Android: App Links. The app claims the same paths on app.get-quotr.com
 *   (assetlinks.json is already served) and rewrites them to play.get-quotr.com.
 *
 * Customer and subbie pages (quotes, variations, price requests) are not
 * listed: those links are for other people and stay in the browser.
 */

export const APP_LINK_SOURCE_HOSTS = ["app.get-quotr.com", "ios.get-quotr.com"] as const;

/** Paths that open in the app. Each entry matches the path and anything under it. */
export const APP_LINK_PATH_PREFIXES = [
  "/auth",
  "/invite",
  "/app",
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
] as const;

export function isAppLinkPath(pathname: string): boolean {
  return APP_LINK_PATH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

/**
 * The in-app path for a link the app was opened with, or null when the link
 * is not one the app should handle.
 */
export function appLinkTarget(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null;
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  if (!(APP_LINK_SOURCE_HOSTS as readonly string[]).includes(url.hostname)) return null;
  if (!isAppLinkPath(url.pathname)) return null;
  return `${url.pathname}${url.search}${url.hash}`;
}

/** apple-app-site-association body for the given Apple Team ID. */
export function appleAppSiteAssociation(teamId: string, bundleId = "com.getquotr.app") {
  return {
    applinks: {
      details: [
        {
          appIDs: [`${teamId}.${bundleId}`],
          components: APP_LINK_PATH_PREFIXES.flatMap((prefix) => [
            { "/": prefix },
            { "/": `${prefix}/*` },
          ]),
        },
      ],
    },
  };
}
