# Quotr: App Store listing (draft for review)

Paste these into App Store Connect. Check every claim against what Quotr does today before you submit.

## App information

| Field | Value |
|---|---|
| Name (30) | Quotr |
| Subtitle (30) | Estimates and quotes for trades |
| Primary category | Business |
| Secondary category | Productivity |
| Content rights | Does not contain third-party content |
| Age rating | 4+ (answer "None" to every question) |
| Privacy Policy URL | https://app.get-quotr.com/privacy |
| Support URL | https://app.get-quotr.com/help |
| Marketing URL | https://get-quotr.com |
| Copyright | © 2026 Quotr |

## Promotional text (170)

Turn job notes into a clear estimate and a professional quote, right from the site. Price your work, send quotes and track variations from your phone.

## Description

Quotr helps builders and tradespeople go from job notes to a priced, professional quote.

- Describe the job in your own words. Quotr finds the work areas, asks only what it still needs, and builds a working estimate from your rates.
- Set your price with your margin in view, then prepare a clean client quote.
- Send quotes your client can open, accept or decline online.
- Track subbie prices and record a price given by phone, email or text.
- Price and send variations after a quote is accepted.
- Add site photos and notes from your phone.

Quotr works with your existing Quotr account. You can start a free trial in the app.

## Keywords (100, comma-separated, no spaces after commas)

quote,estimate,builder,trades,construction,pricing,invoice,variation,deck,renovation,contractor,job

## App Review information

| Field | Value |
|---|---|
| Sign-in required | Yes |
| Demo account | Create a dedicated reviewer login with sample jobs (no real customer data). Enter the email and password **only in App Store Connect**, never in this file or the repo. |
| Contact | Your name, phone and email |

**Notes for the reviewer** (paste and adjust):

> Quotr is a business tool for builders and tradespeople to estimate jobs and send quotes to their own clients.
>
> Sign in with the demo account provided. It contains sample jobs.
>
> Subscriptions: Quotr is a multi-platform business service (guideline 3.1.3(f)). The app does not sell or offer subscriptions, and it does not link to purchases outside the app. People can create an account and use the free trial in the app; plans and seats can't be bought or changed in the app.
>
> Account deletion: Profile → Account → Request account deletion (in the app), or https://app.get-quotr.com/account-deletion (live once this branch is published).
>
> Camera and photos are used only when the user adds site photos to a job.

## App Privacy ("nutrition label")

Answer from what Quotr actually collects. Confirm with your privacy policy before submitting.

| Data type | Collected | Linked to user | Tracking | Purpose |
|---|---|---|---|---|
| Contact info: name, email, phone | Yes | Yes | No | App functionality, account |
| User content: photos, files, job notes, quotes | Yes | Yes | No | App functionality |
| Identifiers: user ID | Yes | Yes | No | App functionality |
| Purchases | No (not in the app) | — | — | — |
| Usage data / diagnostics | Only if you use analytics or crash tools; otherwise No | — | No | — |

Tracking across other companies' apps: **No**.

## Screenshots needed

- **iPhone 6.9" (1320 × 2868):** at least 3, up to 10. Suggested screens:
  - Today;
  - a job's Estimate;
  - Price;
  - Quote (client view);
  - Variations.
- Use sample jobs only, with no real customer names, addresses or prices.
- Take them on a large iPhone or in the Xcode Simulator with **File → Save Screen**.

## Export compliance

`ITSAppUsesNonExemptEncryption` is already set to **NO** in Info.plist, because the app only uses standard HTTPS.
