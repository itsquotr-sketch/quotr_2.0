/**
 * Support message rules and the email the Quotr team receives.
 * Pure: no session, network or database. The send action supplies who sent it.
 */

export const SUPPORT_TOPICS = [
  { id: "broken", label: "Something's broken" },
  { id: "question", label: "A question" },
  { id: "billing", label: "Billing" },
  { id: "idea", label: "An idea" },
] as const;

export type SupportTopicId = (typeof SUPPORT_TOPICS)[number]["id"];

export const SUPPORT_MESSAGE_MIN = 10;
export const SUPPORT_MESSAGE_MAX = 4000;

/** What the sender's screen attaches, only when they leave it ticked. */
export type SupportContextInput = {
  path?: string | null;
  projectId?: string | null;
  guide?: string | null;
};

export type SupportMessageInput = {
  topic: string;
  message: string;
  includeContext: boolean;
  context?: SupportContextInput | null;
  requestId: string;
};

export type ParsedSupportMessage = {
  topic: SupportTopicId;
  message: string;
  context: { path: string | null; projectId: string | null; guide: string | null } | null;
  requestId: string;
};

export type SupportParseResult =
  | { ok: true; value: ParsedSupportMessage }
  | { ok: false; fieldErrors: { topic?: string; message?: string }; error?: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** App and help paths only, no query string, so nothing private rides along. */
const SAFE_PATH = /^\/(?:app|help)(?:\/[A-Za-z0-9_-]{1,80}){0,8}\/?$/;
const SAFE_SLUG = /^[a-z0-9-]{1,80}$/;

export function supportTopicLabel(id: string): string {
  return SUPPORT_TOPICS.find((topic) => topic.id === id)?.label ?? "Message";
}

export function parseSupportMessage(input: SupportMessageInput): SupportParseResult {
  const fieldErrors: { topic?: string; message?: string } = {};
  const topic = SUPPORT_TOPICS.find((item) => item.id === input.topic)?.id;
  if (!topic) fieldErrors.topic = "Choose what it's about.";

  const message = typeof input.message === "string" ? input.message.replace(/\r\n/g, "\n").trim() : "";
  if (message.length < SUPPORT_MESSAGE_MIN) {
    fieldErrors.message = "Tell us a little more, so we can help.";
  } else if (message.length > SUPPORT_MESSAGE_MAX) {
    fieldErrors.message = `Keep it under ${SUPPORT_MESSAGE_MAX.toLocaleString("en-NZ")} characters.`;
  }

  if (typeof input.requestId !== "string" || !UUID.test(input.requestId)) {
    return { ok: false, fieldErrors, error: "Refresh the page and try again." };
  }
  if (!topic || fieldErrors.message) return { ok: false, fieldErrors };

  let context: ParsedSupportMessage["context"] = null;
  if (input.includeContext && input.context) {
    const path = input.context.path?.trim() ?? "";
    const projectId = input.context.projectId?.trim() ?? "";
    const guide = input.context.guide?.trim() ?? "";
    context = {
      path: SAFE_PATH.test(path) ? path : null,
      projectId: UUID.test(projectId) ? projectId.toLowerCase() : null,
      guide: SAFE_SLUG.test(guide) ? guide : null,
    };
  }

  return { ok: true, value: { topic, message, context, requestId: input.requestId.toLowerCase() } };
}

/** Short reference the sender can quote. Derived from the request id. */
export function supportReference(requestId: string): string {
  const digits = requestId.replace(/[^0-9a-f]/gi, "").slice(0, 8);
  const number = Number.parseInt(digits || "0", 16) % 1_000_000;
  return `QS-${String(number).padStart(6, "0")}`;
}

/** Device and browser in a few words, from the User-Agent header. */
export function describeBrowser(userAgent: string | null | undefined): string {
  const ua = userAgent ?? "";
  if (!ua) return "Unknown";
  const device = /iPhone/.test(ua)
    ? "iPhone"
    : /iPad/.test(ua)
      ? "iPad"
      : /Android/.test(ua)
        ? "Android"
        : /Windows/.test(ua)
          ? "Windows"
          : /Mac OS X|Macintosh/.test(ua)
            ? "Mac"
            : /Linux/.test(ua)
              ? "Linux"
              : "Unknown device";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\//.test(ua)
      ? "Opera"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /CriOS|Chrome\//.test(ua)
          ? "Chrome"
          : /Safari\//.test(ua)
            ? "Safari"
            : "browser";
  return `${browser} on ${device}`;
}

/** Friendly name for a page path, e.g. "Jobs › Quote". */
export function describeAppPath(path: string | null): string | null {
  if (!path) return null;
  const rules: [RegExp, string][] = [
    [/^\/app\/projects\/[^/]+\/requests/, "Jobs › Subbie prices"],
    [/^\/app\/projects\/[^/]+\/variations/, "Jobs › Variations"],
    [/^\/app\/projects\/[^/]+\/quotes/, "Jobs › Quote"],
    [/^\/app\/projects\/[^/]+\/pricing/, "Jobs › Pricing"],
    [/^\/app\/projects\/[^/]+\/information/, "Jobs › Job details"],
    [/^\/app\/projects\/[^/]+/, "Jobs › Estimate"],
    [/^\/app\/projects/, "Jobs"],
    [/^\/app\/dashboard/, "Today"],
    [/^\/app\/rates/, "Rates"],
    [/^\/app\/analytics/, "Analytics"],
    [/^\/app\/(?:contacts|customers)/, "Contacts"],
    [/^\/app\/settings\/company/, "Company"],
    [/^\/app\/settings\/team/, "Team"],
    [/^\/app\/settings\/billing/, "Plan & billing"],
    [/^\/app\/profile/, "Profile"],
    [/^\/app\/(?:setup|onboarding)/, "Setup"],
    [/^\/help/, "Help"],
  ];
  return rules.find(([pattern]) => pattern.test(path))?.[1] ?? path;
}

/** Pulls a job id out of an app path, if there is one. */
export function projectIdFromPath(path: string | null | undefined): string | null {
  const match = path?.match(/^\/app\/projects\/([0-9a-f-]{36})(?:\/|$)/i);
  return match && UUID.test(match[1]!) ? match[1]!.toLowerCase() : null;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Strips characters that could break a mail header. */
function headerSafe(value: string): string {
  return value.replace(/[\r\n]+/g, " ").slice(0, 120);
}

export type SupportSender = {
  userId: string;
  email: string;
  fullName: string | null;
  organisationId: string;
  organisationName: string | null;
  browser: string;
};

export function buildSupportEmail(input: {
  reference: string;
  message: ParsedSupportMessage;
  sender: SupportSender;
  sentAt: Date;
}): { subject: string; text: string; html: string } {
  const { reference, message, sender, sentAt } = input;
  const topic = supportTopicLabel(message.topic);
  const who = sender.fullName?.trim() || sender.email;
  const subject = headerSafe(`[Support ${reference}] ${topic} · ${who}`);
  const when = sentAt.toISOString();

  const rows: [string, string][] = [
    ["Reference", reference],
    ["Topic", topic],
    ["From", `${who} <${sender.email}>`],
    ["Company", sender.organisationName?.trim() || "(not set)"],
    ["User ID", sender.userId],
    ["Organisation ID", sender.organisationId],
    ["Sent", when],
  ];
  if (message.context) {
    rows.push(["Page", describeAppPath(message.context.path) ?? "(not attached)"]);
    if (message.context.path) rows.push(["Path", message.context.path]);
    if (message.context.projectId) rows.push(["Job ID", message.context.projectId]);
    if (message.context.guide) rows.push(["Guide", `/help/${message.context.guide}`]);
    rows.push(["Browser", sender.browser]);
  } else {
    rows.push(["Page", "Not attached (the sender unticked it)"]);
  }

  const text = [
    `${topic} from ${who}`,
    "",
    message.message,
    "",
    "----",
    ...rows.map(([label, value]) => `${label}: ${value}`),
    "",
    "Reply to this email to answer the sender.",
  ].join("\n");

  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#242723">
<p style="margin:0 0 12px;font-size:13px;color:#5f6858">${escapeHtml(topic)} · ${escapeHtml(reference)}</p>
<div style="white-space:pre-wrap;margin:0 0 20px">${escapeHtml(message.message)}</div>
<table style="border-collapse:collapse;font-size:13px">${rows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:2px 12px 2px 0;color:#5f6858;vertical-align:top">${escapeHtml(label)}</td><td style="padding:2px 0">${escapeHtml(value)}</td></tr>`
    )
    .join("")}</table>
<p style="margin:16px 0 0;font-size:13px;color:#5f6858">Reply to this email to answer the sender.</p>
</div>`;

  return { subject, text, html };
}
