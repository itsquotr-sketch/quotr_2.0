import type { CapacitorConfig } from "@capacitor/cli";

/**
 * Quotr iPhone app.
 *
 * The app shows the live Quotr app at ios.get-quotr.com. That address runs
 * "iPhone app mode": sign-up and the trial work, buying plans and seats is
 * not offered inside the app (App Store 3.1.1 / 3.1.3(f)).
 *
 * www/ holds only the offline screen shown when the phone has no connection.
 */
const config: CapacitorConfig = {
  appId: "com.getquotr.app",
  appName: "Quotr",
  webDir: "www",
  server: {
    url: "https://ios.get-quotr.com",
    // Pages that may open inside the app. Anything else (customer quote
    // links, Stripe, help sites) opens in Safari.
    allowNavigation: ["ios.get-quotr.com"],
    errorPath: "offline.html",
  },
  ios: {
    contentInset: "never",
    backgroundColor: "#F4F1EA",
    limitsNavigationsToAppBoundDomains: true,
    appendUserAgent: "QuotrIOS/1.0",
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 600,
      launchAutoHide: true,
      backgroundColor: "#F4F1EA",
      showSpinner: false,
    },
    StatusBar: {
      style: "LIGHT",
      backgroundColor: "#F4F1EA",
      overlaysWebView: false,
    },
    Keyboard: {
      resize: "native",
    },
    PushNotifications: {
      presentationOptions: ["badge", "sound", "alert"],
    },
  },
};

export default config;
