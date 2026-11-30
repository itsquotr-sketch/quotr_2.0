# Quotr iPhone app

A Capacitor shell around the live Quotr app at **https://ios.get-quotr.com**.

On that address Quotr runs in *iPhone app mode*: sign-up, the trial and existing
subscriptions work; plans and seats can't be bought in the app (App Store 3.1.1 /
3.1.3(f)); account deletion can be started from Profile (5.1.1(v)). The website
and the Android app are not affected.

| Setting | Value |
|---|---|
| App name | Quotr |
| Bundle ID | `com.getquotr.app` |
| Loads | `https://ios.get-quotr.com` |
| Offline screen | `www/offline.html` |
| Icon / splash sources | `assets/` (made by `node make-sources.mjs`) |
| Native plugins | App, Keyboard, Push Notifications, Share, Splash Screen, Status Bar |
| Packages | Swift Package Manager (no CocoaPods) |

---

## 1. Before the first build (once)

1. **Add the address to Vercel**
   - Open the Vercel project `quotr1/quotr-2-0` → Settings → Domains.
   - Add `ios.get-quotr.com` to Production.
2. **Add the DNS record.** At your DNS provider, add the CNAME Vercel shows for `ios.get-quotr.com` (normally `cname.vercel-dns.com`).
3. **Check it in Safari.** Open `https://ios.get-quotr.com`:
   - the Quotr login should appear;
   - Settings → Plan & billing should show no prices and no buy buttons.
4. **Allow sign-in from the new address in Supabase.** In the Production project, under Authentication → URL Configuration, add to *Redirect URLs*:
   - `https://ios.get-quotr.com/**`
5. **Register the app ID with Apple.** In the Apple Developer portal, go to Certificates, IDs & Profiles → Identifiers → **+** → App IDs → App:
   - Bundle ID: `com.getquotr.app` (Explicit);
   - Capabilities: tick **Push Notifications**.
6. **Create the app in App Store Connect.** Go to My Apps → **+** → New App:
   - Platform iOS, name **Quotr**, primary language English (New Zealand or Australia);
   - Bundle ID `com.getquotr.app`, SKU `quotr-ios`.

## 2. Build on your Mac

You need:
- the current Xcode from the Mac App Store, opened once to install its components;
- Node.js 20 or newer (from nodejs.org).

```bash
git clone https://github.com/itsquotr-sketch/quotr_2.0.git
cd quotr_2.0
git checkout ui/v5-ios-phase-1        # or the branch this was merged into
cd mobile/ios
npm install
npx cap sync ios
npx cap open ios                      # opens Xcode
```

### In Xcode

1. Select the **App** target → **Signing & Capabilities**:
   - Team: your Apple Developer team;
   - leave **Automatically manage signing** on;
   - Bundle Identifier: `com.getquotr.app`.
2. **+ Capability** → **Push Notifications**.
3. **+ Capability** → **Background Modes** → tick **Remote notifications**.
4. On the **General** tab, check:
   - Display Name **Quotr**, Version **1.0.0**, Build **1**;
   - Minimum Deployments **iOS 15** or higher;
   - iPhone only (untick iPad for the first release unless you want it).
5. **Try it on your iPhone.** Plug it in, choose it at the top of Xcode, and press ▶. Check that:
   - you can log in;
   - you can take a site photo (allow the camera);
   - the Price and Quote pages work;
   - in flight mode you see the offline screen;
   - Plan & billing shows no buy buttons.

### Upload to TestFlight

1. At the top of Xcode, choose **Any iOS Device (arm64)**.
2. Choose **Product → Archive**.
3. When the Organizer opens, choose **Distribute App → App Store Connect → Upload**.
4. After about 10–30 minutes the build appears in App Store Connect under **TestFlight**. Add yourself as an internal tester and install it with the TestFlight app.

For each new build, raise **Build** (2, 3, …) in Xcode before archiving. The app loads the live site, so most Quotr changes **don't need a new app build**. Rebuild only after changing this folder (`mobile/ios`), the icon, or native plugins.

## 3. App Store listing (App Store Connect → the app → 1.0 Prepare for Submission)

Prepared text and settings are in `APP_STORE_LISTING.md` in this folder.

## Notes

- **Links outside the app.** Customer quote links, Stripe and help sites open in Safari, not inside the app (`allowNavigation` / `WKAppBoundDomains`).
- **Password-reset and confirmation emails** link to the website (`app.get-quotr.com`) and open in Safari. Universal Links (opening them in the app) can come later.
- **Push notifications.** The plugin is included and the capability is set. Sending (quote viewed or accepted, subbie price in) needs an APNs key from Apple and server work; that's the next phase.
- **To change the icon or splash**, edit `make-sources.mjs`, then run:
  ```bash
  node make-sources.mjs && npm run assets
  ```
