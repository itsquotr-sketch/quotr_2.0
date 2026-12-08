"use client";

import { useEffect } from "react";

/**
 * iPhone keyboard fix.
 *
 * The app is fixed to the screen height. On iPhone the on-screen keyboard does
 * not shrink that height, so the keyboard, the sticky action bar and the bottom
 * menu together covered about half the screen while typing.
 *
 * While a text box has focus on a phone this:
 * - marks the page (`html[data-keyboard="open"]`) so CSS hides the bottom menu
 *   and the Details action bar, and drops the space kept for them;
 * - sizes the app to the space above the keyboard (`--app-vvh`);
 * - undoes the page shift iOS adds and keeps the box in view.
 *
 * Desktop and tablets are unchanged: nothing happens at 768px and wider.
 */
const TEXT_INPUT_TYPES = new Set([
  "text",
  "number",
  "email",
  "tel",
  "url",
  "search",
  "password",
  "date",
  "time",
  "datetime-local",
  "month",
  "week",
]);

function isTextEntry(node: EventTarget | null): node is HTMLElement {
  if (!(node instanceof HTMLElement)) return false;
  if (node instanceof HTMLTextAreaElement) return !node.readOnly;
  if (node instanceof HTMLInputElement) {
    return TEXT_INPUT_TYPES.has(node.type || "text") && !node.readOnly;
  }
  return node.isContentEditable;
}

/**
 * Bottom of the area above the keyboard, in page pixels. In the iPhone app the
 * keyboard covers the page without shrinking it, so this reads the height the
 * watcher worked out (--app-vvh) before falling back to the visual viewport.
 */
export function visibleAreaBottom(): number {
  const set = parseFloat(document.documentElement.style.getPropertyValue("--app-vvh"));
  if (Number.isFinite(set) && set > 0) return set;
  const vv = window.visualViewport;
  return vv ? vv.offsetTop + vv.height : window.innerHeight;
}

export function KeyboardInsetWatcher() {
  useEffect(() => {
    const phone = window.matchMedia("(max-width: 767.98px)");
    const root = document.documentElement;
    const viewport = window.visualViewport;
    let closeTimer: number | undefined;
    let settleTimer: number | undefined;
    // iPhone app: show the keyboard bar with Done (the plugin hides it by
    // default), so people can close the keyboard without tapping the page.
    try {
      const cap = (window as unknown as {
        Capacitor?: {
          isNativePlatform?: () => boolean;
          getPlatform?: () => string;
          Plugins?: { Keyboard?: { setAccessoryBarVisible?: (o: { isVisible: boolean }) => Promise<void> } };
        };
      }).Capacitor;
      if (cap?.isNativePlatform?.() && cap.getPlatform?.() === "ios") {
        void cap.Plugins?.Keyboard?.setAccessoryBarVisible?.({ isVisible: true })?.catch?.(() => {});
      }
    } catch {
      // Not in the app, or an older app build: nothing to do.
    }
    // iPhone app: the keyboard plugin reports its height (the web view does
    // not shrink with Keyboard resize "none", so the visual viewport may not).
    let nativeKeyboard = 0;

    const keepFocusedInView = () => {
      const active = document.activeElement;
      if (!isTextEntry(active)) return;
      if (window.scrollY !== 0) window.scrollTo(0, 0);
      // Address search lists suggestions under the box: put it near the top so
      // the list has room above the keyboard.
      const block = active.closest("[data-keyboard-scroll=\"start\"]") ? "start" : "center";
      active.scrollIntoView({ block, inline: "nearest" });
    };

    const syncHeight = () => {
      // The box being typed in can be removed (an answer folds) without a
      // focusout. When nothing is being typed in any more, reset fully so a
      // stale keyboard height never shrinks the page.
      if (!isTextEntry(document.activeElement)) {
        delete root.dataset.keyboard;
        root.style.removeProperty("--app-vvh");
        return;
      }
      if (root.dataset.keyboard !== "open") {
        root.style.removeProperty("--app-vvh");
        return;
      }
      const visible =
        nativeKeyboard > 0
          ? window.innerHeight - nativeKeyboard
          : viewport
            ? viewport.height
            : window.innerHeight;
      // Only shrink when the keyboard really takes space.
      if (visible < window.innerHeight - 80) {
        root.style.setProperty("--app-vvh", `${Math.round(visible)}px`);
      } else {
        root.style.removeProperty("--app-vvh");
      }
      window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(keepFocusedInView, 60);
    };

    const open = (event: FocusEvent) => {
      if (!phone.matches || !isTextEntry(event.target)) return;
      window.clearTimeout(closeTimer);
      root.dataset.keyboard = "open";
      syncHeight();
      window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(keepFocusedInView, 320);
    };

    const close = () => {
      window.clearTimeout(closeTimer);
      closeTimer = window.setTimeout(() => {
        if (isTextEntry(document.activeElement)) return;
        delete root.dataset.keyboard;
        root.style.removeProperty("--app-vvh");
      }, 120);
    };

    // After any tap, check again: the tap may have removed the focused box.
    const recheck = () => {
      if (root.dataset.keyboard !== "open") return;
      window.setTimeout(() => {
        if (!isTextEntry(document.activeElement)) syncHeight();
      }, 400);
    };

    const nativeShow = (event: Event) => {
      const height = Number((event as Event & { keyboardHeight?: number }).keyboardHeight);
      nativeKeyboard = Number.isFinite(height) && height > 0 ? height : 0;
      syncHeight();
    };
    const nativeHide = () => {
      nativeKeyboard = 0;
      syncHeight();
    };
    window.addEventListener("keyboardWillShow", nativeShow);
    window.addEventListener("keyboardDidShow", nativeShow);
    window.addEventListener("keyboardWillHide", nativeHide);
    window.addEventListener("keyboardDidHide", nativeHide);
    document.addEventListener("focusin", open);
    document.addEventListener("focusout", close);
    document.addEventListener("click", recheck, true);
    viewport?.addEventListener("resize", syncHeight);
    return () => {
      window.removeEventListener("keyboardWillShow", nativeShow);
      window.removeEventListener("keyboardDidShow", nativeShow);
      window.removeEventListener("keyboardWillHide", nativeHide);
      window.removeEventListener("keyboardDidHide", nativeHide);
      document.removeEventListener("focusin", open);
      document.removeEventListener("focusout", close);
      document.removeEventListener("click", recheck, true);
      viewport?.removeEventListener("resize", syncHeight);
      window.clearTimeout(closeTimer);
      window.clearTimeout(settleTimer);
      delete root.dataset.keyboard;
      root.style.removeProperty("--app-vvh");
    };
  }, []);

  return null;
}
