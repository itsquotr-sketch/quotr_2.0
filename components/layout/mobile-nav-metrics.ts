/**
 * Mobile workflow geometry.
 *
 * The opaque navigation bar is --mnav-h tall (app/globals.css): a 3.75rem row
 * plus most of the home-indicator inset. New job sits inside the bar, so
 * nothing rises above it and the page needs no extra clearance.
 *
 * Page content ends exactly at the top of the bar. A fixed workflow surface
 * uses mobileActionDockClass so its bottom edge meets the navigation.
 * Sticky actions inside an overflow-hidden stage card use mobileActionFlowClass.
 *
 * Stacking, low to high:
 * 1. page content
 * 2. workflow action surface (z-30)
 * 3. bottom navigation (z-40)
 * 4. dialogs, sheets, and menus
 */
export const MOBILE_NAV_CLEARANCE = "var(--mnav-h)";

export const mobileNavPaddingClass =
  "pb-[var(--mnav-h)] md:pb-0";

export const mobileNavBottomClass =
  "max-md:bottom-[var(--mnav-h)]";

/** Fixed workflow surfaces sit on the visual top of the mobile navigation. */
export const mobileActionDockClass =
  "max-md:bottom-[var(--mnav-h)]";

/** Inner padding of a docked action bar. The nav below already holds the safe area. */
export const mobileActionInnerClass = "py-2.5";

/** Keeps a sticky action after its card instead of covering that card. */
export const mobileActionFlowClass = "max-md:bottom-0";

/**
 * A docked bar's background continues behind the navigation, so page content
 * can never show in a sliver between the bar and the menu.
 */
export const mobileDockFillClass =
  "max-md:after:pointer-events-none max-md:after:absolute max-md:after:inset-x-0 max-md:after:top-full max-md:after:h-8 max-md:after:bg-background";

export const mobileActionSurfaceClass =
  "fixed inset-x-0 z-30 border-t border-border bg-background print:hidden " + mobileDockFillClass;

/**
 * Extra padding for the tallest fixed pricing bar (total plus two actions),
 * above the shell's nav clearance. The shell already includes the safe area.
 */
export const mobileWorkflowContentPadClass = "pb-[11rem] md:pb-0";

/**
 * Quote and Variation keep a one-row bar until xl.
 * Below md the shell already clears the navigation and its safe area, so the
 * page only adds the rest of the 77px bar. From md the shell padding is gone
 * and the bar sits on the viewport bottom, including the safe area once.
 */
export const mobileQuoteContentPadClass =
  "pb-16 md:pb-[calc(4.75rem+env(safe-area-inset-bottom))] xl:pb-4";

export function isDashboardRoute(pathname: string | null): boolean {
  return pathname === "/app/dashboard";
}

/** Reserved for a dedicated New project screen. No such page exists today. */
export function isNewProjectRoute(pathname: string | null): boolean {
  if (!pathname) return false;
  const path = pathname.split("?")[0] ?? pathname;
  return path === "/app/projects/new" || path.startsWith("/app/projects/new/");
}

export function isProjectsRoute(pathname: string | null): boolean {
  if (!pathname) return false;
  const path = pathname.split("?")[0] ?? pathname;
  if (isNewProjectRoute(path)) return false;
  return path === "/app/projects" || path.startsWith("/app/projects/");
}

export function isRatesRoute(pathname: string | null): boolean {
  if (!pathname) return false;
  const path = pathname.split("?")[0] ?? pathname;
  return path === "/app/rates" || path.startsWith("/app/rates/");
}
