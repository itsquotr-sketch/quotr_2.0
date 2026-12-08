import { NextResponse } from "next/server";
import { appleAppSiteAssociation } from "@/lib/app-store/app-links";

/**
 * iPhone Universal Links: which email links open in the Quotr app.
 * The Team ID comes from APPLE_TEAM_ID (Apple Developer → Membership).
 */
export function GET() {
  const teamId = process.env.APPLE_TEAM_ID?.trim();
  if (!teamId || !/^[A-Z0-9]{10}$/.test(teamId)) {
    return new NextResponse("Not found", { status: 404 });
  }
  return NextResponse.json(appleAppSiteAssociation(teamId), {
    headers: { "cache-control": "public, max-age=3600" },
  });
}
