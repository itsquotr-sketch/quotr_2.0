"use client";

import { useEffect } from "react";
import { appLinkTarget } from "@/lib/app-store/app-links";

type AppUrl = { url?: string } | undefined;
type AppPlugin = {
  getLaunchUrl?: () => Promise<AppUrl>;
  addListener?: (
    event: "appUrlOpen",
    listener: (event: AppUrl) => void
  ) => Promise<{ remove: () => void }> | { remove: () => void };
};
type CapacitorGlobal = {
  isNativePlatform?: () => boolean;
  Plugins?: { App?: AppPlugin };
  registerPlugin?: (name: string) => AppPlugin;
};

const HANDLED_KEY = "quotr-app-link-handled";

/**
 * iPhone app: when an email link (confirm email, reset password, invite)
 * opens the app, show that page here instead of the home screen.
 * Only runs inside the Quotr iPhone app.
 */
export function AppLinkHandler() {
  useEffect(() => {
    const cap = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
    if (!cap?.isNativePlatform?.()) return;
    const app = cap.Plugins?.App ?? cap.registerPlugin?.("App");
    if (!app) return;

    const open = (raw: string | undefined, fromLaunch: boolean) => {
      const target = appLinkTarget(raw);
      if (!target) return;
      // The launch link stays set for the whole session: follow it once.
      if (fromLaunch) {
        if (sessionStorage.getItem(HANDLED_KEY) === raw) return;
        sessionStorage.setItem(HANDLED_KEY, raw ?? "");
      }
      const here = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (here === target) return;
      window.location.assign(target);
    };

    let remove: (() => void) | undefined;
    let cancelled = false;
    void app.getLaunchUrl?.().then((result) => {
      if (!cancelled) open(result?.url, true);
    }).catch(() => {});
    const listener = app.addListener?.("appUrlOpen", (event) => {
      if (event?.url) sessionStorage.setItem(HANDLED_KEY, event.url);
      open(event?.url, false);
    });
    void Promise.resolve(listener).then((handle) => {
      if (cancelled) handle?.remove();
      else remove = handle?.remove;
    }).catch(() => {});

    return () => {
      cancelled = true;
      remove?.();
    };
  }, []);

  return null;
}
