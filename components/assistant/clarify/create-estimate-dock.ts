import { mobileActionDockClass } from "@/components/layout/mobile-nav-metrics";

/**
 * Details "Create estimate" bar (UI v5, 2026-12-02).
 *
 * Phones: docked on top of the bottom menu so the button and how much is left
 * are always in view. Inside the Details card it only showed at the end of the
 * list: the cards around it clip, so "sticky" never stuck.
 * The bottom padding clears the raised New button (18px above the menu).
 * Tablet and desktop: sticky at the bottom of the Details card, as before.
 */
export const CLARIFY_DOCK_CLASS = [
  "z-30 border-t border-border/70 bg-card/95 px-4 py-3 backdrop-blur print:hidden",
  "max-md:fixed max-md:inset-x-0 max-md:flex max-md:items-center max-md:gap-3 max-md:py-2.5 max-md:shadow-[0_-6px_18px_-8px_rgba(0,0,0,0.18)]",
  mobileActionDockClass,
  "max-md:after:pointer-events-none max-md:after:absolute max-md:after:inset-x-0 max-md:after:top-full max-md:after:h-8 max-md:after:bg-card",
  "md:sticky md:bottom-0 md:-mx-5 md:rounded-b-2xl md:px-5",
].join(" ");

/**
 * Ref callback for the docked bar. The page, not the Details card, keeps room
 * for it on phones, sized to the bar itself (see app/globals.css). Padding
 * inside the card left a large empty band under the last question.
 * Module-level, so React sees the same callback every render.
 */
export function trackClarifyDock(node: HTMLDivElement | null) {
  if (!node) return;
  const root = document.documentElement;
  const sync = () => {
    root.style.setProperty("--clarify-dock-h", `${Math.ceil(node.getBoundingClientRect().height)}px`);
  };
  root.dataset.clarifyDock = "";
  sync();
  const observer = new ResizeObserver(sync);
  observer.observe(node);
  return () => {
    observer.disconnect();
    delete root.dataset.clarifyDock;
    root.style.removeProperty("--clarify-dock-h");
  };
}
