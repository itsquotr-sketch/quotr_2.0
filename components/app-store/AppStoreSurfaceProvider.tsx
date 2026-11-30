"use client";

import { createContext, useContext } from "react";
import { appStoreBillingNote, type AppStoreSurfaceKind } from "@/lib/app-store/surface";

const AppStoreSurfaceContext = createContext<AppStoreSurfaceKind | null>(null);

/** Tells screens whether they are inside the iPhone app. */
export function AppStoreSurfaceProvider({
  kind,
  children,
}: {
  kind: AppStoreSurfaceKind | null;
  children: React.ReactNode;
}) {
  return <AppStoreSurfaceContext.Provider value={kind}>{children}</AppStoreSurfaceContext.Provider>;
}

/** "ios" inside the iPhone app; null on the website (and in Android). */
export function useAppStoreSurface(): AppStoreSurfaceKind | null {
  return useContext(AppStoreSurfaceContext);
}

/** The billing note for this surface, or null on the website. */
export function useAppStoreBillingNote(): string | null {
  const kind = useAppStoreSurface();
  return kind ? appStoreBillingNote(kind) : null;
}
