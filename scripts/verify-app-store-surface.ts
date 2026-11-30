/**
 * Store app mode (iPhone and Android): sign-up allowed, no buying in the app.
 * Run: npx tsx scripts/verify-app-store-surface.ts
 */
import { readFileSync } from "node:fs";
import {
  APP_STORE_BILLING_NOTE,
  appStoreSurfaceKind,
  isAppStoreSurfaceHost,
} from "../lib/app-store/surface";

let passed = 0;
let failed = 0;
function check(name: string, ok: boolean) {
  if (ok) { passed += 1; console.log(`PASS  ${name}`); } else { failed += 1; console.log(`FAIL  ${name}`); }
}
const read = (p: string) => readFileSync(p, "utf8");

check("S1 ios.get-quotr.com is the iPhone surface", appStoreSurfaceKind("ios.get-quotr.com") === "ios" && appStoreSurfaceKind("ios.get-quotr.com:443") === "ios");
check("S2 play.get-quotr.com and the quotr-play addresses are the Android surface", ["play.get-quotr.com", "play.get-quotr.com:443", "quotr-play.vercel.app", "quotr-play-abc123-quotr1.vercel.app", "quotr-2-0-git-android-play-twa-quotr1.vercel.app"].every((h) => appStoreSurfaceKind(h) === "android"));
check("S3 the website is never an app surface", ["app.get-quotr.com", "get-quotr.com", "www.get-quotr.com", "localhost:3000", ""].every((h) => !isAppStoreSurfaceHost(h)));
process.env.QUOTR_IOS_SURFACE_HOSTS = "app.get-quotr.com,ios-preview.example.test";
check("S4 env list adds hosts but can never include the website", appStoreSurfaceKind("ios-preview.example.test") === "ios" && !isAppStoreSurfaceHost("app.get-quotr.com"));
check("S5 malformed hosts are ignored", !isAppStoreSurfaceHost("evil.com/ios.get-quotr.com") && !isAppStoreSurfaceHost("a@ios.get-quotr.com"));
check("S6 iPhone wording does not send people to buy elsewhere (Apple 3.1.1)", !/website|web site|get-quotr|subscribe|buy online/i.test(APP_STORE_BILLING_NOTE.ios));
process.env.QUOTR_PLAY_SURFACE_HOSTS = "get-quotr.com,android-preview.example.test";
check("S7 Android env list adds hosts but can never include the website", appStoreSurfaceKind("android-preview.example.test") === "android" && !isAppStoreSurfaceHost("get-quotr.com"));
check("S8 Android keeps the wording already live in the Play app", APP_STORE_BILLING_NOTE.android === "This app does not sell plans or seats. An existing Quotr subscription is managed on the Quotr website.");
const links = JSON.parse(read("public/.well-known/assetlinks.json"));
check("S9 the Android app-link file names com.getquotr.app with both signing keys", links[0]?.target?.package_name === "com.getquotr.app" && links[0]?.target?.sha256_cert_fingerprints?.length === 2);

const billing = read("lib/billing/billing-actions.ts");
check("A1 Checkout, billing portal and upgrade are refused in the app", (billing.match(/await appStorePurchaseBlock\(\)/g) ?? []).length === 3 && billing.includes("isAppStorePurchaseRequest()"));
check("A2 seat purchase is refused in the app", read("lib/billing/seat-apply.ts").includes("if (await isAppStorePurchaseRequest())"));
check("A3 team invites (paid seats) are refused in the app", read("lib/team/actions.ts").includes("if (await isAppStorePurchaseRequest())"));
check("A4 sign-up stays open in the iPhone app", !read("app/(auth)/actions.ts").includes("app-store") && !read("app/(auth)/signup/page.tsx").includes("app-store"));
check("A5 the Stripe webhook is not treated as a purchase", read("lib/app-store/surface.server.ts").includes('pathname.startsWith("/api/webhooks/stripe")'));

const page = read("components/billing/BillingPageContent.tsx");
check("U1 Plan & billing hides plans, prices, Manage billing and Upgrade in the app", page.includes("const showPlans = view.canCheckout && !inApp;") && page.includes("view.canManagePortal && !inApp") && page.includes("view.canUpgradeToBusiness && !inApp") && page.includes("inApp ? null : view.monthlyPriceLabel"));
check("U2 trial banner and access-denied box have no buy links in the app", read("components/billing/TrialNoticeBanner.tsx").includes("appStoreNote ? null") && read("components/billing/BillingAccessDenied.tsx").includes("data-app-store-billing-denied"));
check("U3 Team hides prices and Invite someone in the app", read("components/team/TeamPageContent.tsx").includes("view.canInvite && appStoreNote") && read("components/team/TeamPageContent.tsx").includes("appStoreNote ? null : view.extraUserPriceLabel"));
check("U5 the root layout provides the surface to every screen", read("app/layout.tsx").includes("<AppStoreSurfaceProvider kind={appStoreSurface}>"));

// App Store 5.1.1(v): account deletion can be started inside the app.
const deletion = read("lib/account-deletion/actions.ts");
check("D1 Profile links to account deletion", read("components/profile/ProfilePageContent.tsx").includes('href="/app/profile/deletion"'));
check("D2 signed-in requests re-check the password before recording", deletion.includes("signInWithPassword") && deletion.includes("submitSignedInDeletionRequest"));
check("D3 a request records only; it never deletes", !/\.delete\(\)|auth\.admin\.deleteUser/.test(deletion) && read("lib/account-deletion/request.ts").includes("They do not delete a"));
check("D4 a public request page exists for people who cannot sign in", read("app/account-deletion/page.tsx").includes("<PublicDeletionForm"));

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
