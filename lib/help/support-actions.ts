"use server";

import { headers } from "next/headers";
import { isSafeMailboxAddress, teamInviteFromHeader } from "@/lib/email/application-email";
import { sendResendEmail } from "@/lib/email/resend-send";
import { HELP_SUPPORT_EMAIL } from "@/lib/help/content";
import {
  buildSupportEmail,
  describeBrowser,
  parseSupportMessage,
  supportReference,
  type SupportMessageInput,
} from "@/lib/help/support-message";
import { getAuthOrgContext } from "@/lib/security/auth-org-context";

export type SupportSendResult =
  | { ok: true; reference: string; replyTo: string }
  | {
      ok: false;
      error?: string;
      fieldErrors?: { topic?: string; message?: string };
    };

/** Per-server-instance limit. Resend's idempotency key stops double sends. */
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const recentSends = new Map<string, number[]>();

function overLimit(userId: string, now: number): boolean {
  const recent = (recentSends.get(userId) ?? []).filter((at) => now - at < WINDOW_MS);
  recentSends.set(userId, recent);
  return recent.length >= MAX_PER_WINDOW;
}

function noteSend(userId: string, now: number): void {
  recentSends.set(userId, [...(recentSends.get(userId) ?? []), now]);
}

const UNAVAILABLE = `We couldn't send that just now. Email ${HELP_SUPPORT_EMAIL} instead, and copy your message in.`;

/**
 * Sends a signed-in person's support message to the Quotr support inbox.
 * The sender comes from the session, never from the form. Nothing is sent
 * to customers, and no prices, client details or quote contents are read.
 */
export async function sendSupportMessage(input: SupportMessageInput): Promise<SupportSendResult> {
  const auth = await getAuthOrgContext();
  if (!auth) {
    return { ok: false, error: `Sign in to send a message, or email ${HELP_SUPPORT_EMAIL}.` };
  }

  const parsed = parseSupportMessage(input);
  if (!parsed.ok) {
    return { ok: false, fieldErrors: parsed.fieldErrors, error: parsed.error };
  }

  const email = auth.user.email?.trim() ?? "";
  if (!isSafeMailboxAddress(email)) {
    return { ok: false, error: UNAVAILABLE };
  }

  const now = Date.now();
  if (overLimit(auth.user.id, now)) {
    return {
      ok: false,
      error: `You've sent a few messages in a short time. Wait a few minutes, or email ${HELP_SUPPORT_EMAIL}.`,
    };
  }

  const from = teamInviteFromHeader();
  if (!from) {
    return { ok: false, error: UNAVAILABLE };
  }

  const [{ data: profile }, { data: organisation }, headerStore] = await Promise.all([
    auth.supabase.from("profiles").select("full_name").eq("id", auth.user.id).maybeSingle(),
    auth.supabase.from("organisations").select("name").eq("id", auth.orgId).maybeSingle(),
    headers(),
  ]);

  const reference = supportReference(parsed.value.requestId);
  const built = buildSupportEmail({
    reference,
    message: parsed.value,
    sender: {
      userId: auth.user.id,
      email,
      fullName: (profile?.full_name as string | null | undefined) ?? null,
      organisationId: auth.orgId,
      organisationName: (organisation?.name as string | null | undefined) ?? null,
      browser: describeBrowser(headerStore.get("user-agent")),
    },
    sentAt: new Date(now),
  });

  const result = await sendResendEmail({
    to: HELP_SUPPORT_EMAIL,
    from,
    replyTo: email,
    subject: built.subject,
    html: built.html,
    text: built.text,
    idempotencyKey: `support-${auth.user.id}-${parsed.value.requestId}`,
  });

  if (!result.ok) {
    return { ok: false, error: UNAVAILABLE };
  }

  noteSend(auth.user.id, now);
  return { ok: true, reference, replyTo: email };
}
