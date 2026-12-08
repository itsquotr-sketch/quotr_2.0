import type { Metadata, Viewport } from "next";
import { DM_Sans } from "next/font/google";
import "./globals.css";
import {
  QUOTR_ICON_SRC,
  QUOTR_PRODUCT_LINE,
} from "@/lib/branding/assets";
import { AppStoreSurfaceProvider } from "@/components/app-store/AppStoreSurfaceProvider";
import { AppLinkHandler } from "@/components/app-store/AppLinkHandler";
import { appStoreSurfaceRequestKind } from "@/lib/app-store/surface.server";

// Brand typeface (matches get-quotr.com). UI v5 Phase 1.
const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-dm-sans",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export const metadata: Metadata = {
  title: "Quotr",
  description: QUOTR_PRODUCT_LINE,
  icons: {
    icon: [
      { url: "/favicon.ico", type: "image/x-icon" },
      { url: QUOTR_ICON_SRC, type: "image/png", sizes: "any" },
    ],
    apple: QUOTR_ICON_SRC,
    shortcut: QUOTR_ICON_SRC,
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // iPhone / Android app hosts hide plan and seat purchases.
  const appStoreSurface = await appStoreSurfaceRequestKind();
  return (
    <html lang="en" className={`${dmSans.variable} h-full antialiased`}>
      <body className="min-h-dvh font-sans md:h-dvh md:overflow-hidden print:h-auto print:overflow-visible">
        <script
          id="early-nav-feedback"
          dangerouslySetInnerHTML={{
            __html:
              'document.addEventListener("click",function(event){if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;var node=event.target;if(!node||!node.closest)return;var link=node.closest("a[href]");if(!link||link.getAttribute("aria-current")==="page")return;var path=(link.getAttribute("href")||"").split("?")[0];if(path==="/app/contacts/subcontractors"){document.documentElement.setAttribute("data-contacts-nav","list");}else if(path.indexOf("/app/contacts/subcontractors/")===0){document.documentElement.setAttribute("data-contacts-nav","record");}else if(path==="/app/contacts"){document.documentElement.setAttribute("data-contacts-nav","customers");}else if(/^\\/app\\/projects\\/[^/]+\\/requests\\/new$/.test(path)){document.documentElement.setAttribute("data-rfq-nav","new");}},true);',
          }}
        />
        {/* iPhone app: open email links (confirm, reset, invite) on the right page. */}
        {appStoreSurface === "ios" ? <AppLinkHandler /> : null}
        <AppStoreSurfaceProvider kind={appStoreSurface}>{children}</AppStoreSurfaceProvider>
      </body>
    </html>
  );
}
