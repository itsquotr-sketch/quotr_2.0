"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useId, useMemo, useState, useSyncExternalStore, useTransition } from "react";
import { helpFocusRing, helpLinkClass } from "@/components/help/help-frame";
import { HELP_SUPPORT_EMAIL } from "@/lib/help/content";
import { sendSupportMessage, type SupportSendResult } from "@/lib/help/support-actions";
import {
  SUPPORT_MESSAGE_MAX,
  SUPPORT_TOPICS,
  describeAppPath,
  describeBrowser,
  type SupportMessageInput,
  type SupportTopicId,
} from "@/lib/help/support-message";

export type ContactSupportContext = {
  path: string | null;
  projectId: string | null;
  guide: string | null;
};

type ContactSupportFormProps = {
  userEmail: string;
  context: ContactSupportContext;
  /** Close the panel or go back after sending. */
  onDone?: () => void;
  doneLabel?: string;
  /** Opens a guide in place (help panel) instead of navigating. */
  onOpenArticle?: (slug: string) => void;
  /** Test seam for the local preview. Defaults to the real send. */
  send?: (input: SupportMessageInput) => Promise<SupportSendResult>;
};

function newRequestId(): string {
  return crypto.randomUUID();
}

const subscribeNever = () => () => {};

export function ContactSupportForm({
  userEmail,
  context,
  onDone,
  doneLabel = "Done",
  onOpenArticle,
  send = sendSupportMessage,
}: ContactSupportFormProps) {
  const ids = useId();
  const [topic, setTopic] = useState<SupportTopicId | "">("");
  const [message, setMessage] = useState("");
  const [includeContext, setIncludeContext] = useState(true);
  const [requestId, setRequestId] = useState(newRequestId);
  const [result, setResult] = useState<SupportSendResult | null>(null);
  const [pending, startTransition] = useTransition();
  const browser = useSyncExternalStore(
    subscribeNever,
    () => describeBrowser(navigator.userAgent),
    () => ""
  );
  const [startedAt, setStartedAt] = useState(() => new Date());
  const sentAtLabel = useMemo(
    () =>
      startedAt.toLocaleString("en-NZ", {
        day: "numeric",
        month: "short",
        hour: "numeric",
        minute: "2-digit",
      }),
    [startedAt]
  );

  const page = describeAppPath(context.path);
  const fieldErrors = result && !result.ok ? (result.fieldErrors ?? {}) : {};

  if (result?.ok) {
    return (
      <div className="flex flex-col gap-5" data-support-sent>
        <div role="status" className="flex flex-col items-center gap-3 pt-4 text-center">
          <span className="flex size-16 items-center justify-center rounded-full bg-[#e4f1e8]">
            <Check className="size-8 text-[#2f7d4f]" strokeWidth={2.4} aria-hidden="true" />
          </span>
          <h2 className="text-2xl font-semibold tracking-tight">Message sent</h2>
          <p className="max-w-sm text-[15px] leading-relaxed text-foreground/85">
            Thanks. We&rsquo;ll reply to <strong>{result.replyTo}</strong>.
          </p>
          <p className="text-[13px] text-foreground/70">
            Reference <strong className="text-foreground">{result.reference}</strong> · quote it if
            you email us
          </p>
        </div>
        <div className="rounded-2xl bg-[#f6f5f2] p-4">
          <h3 className="text-[15px] font-semibold">While you wait</h3>
          <ul className="mt-1">
            <li>
              {onOpenArticle ? (
                <button
                  type="button"
                  onClick={() => onOpenArticle("fix-a-problem")}
                  className={`flex min-h-11 w-full items-center text-left text-[15px] ${helpLinkClass()}`}
                >
                  Fix a problem: the common ones
                </button>
              ) : (
                <Link
                  href="/help/fix-a-problem"
                  className={`flex min-h-11 items-center text-[15px] ${helpLinkClass()}`}
                >
                  Fix a problem: the common ones
                </Link>
              )}
            </li>
          </ul>
        </div>
        <div className="flex flex-col gap-2">
          {onDone ? (
            <button
              type="button"
              onClick={onDone}
              className={`flex min-h-12 items-center justify-center rounded-xl bg-[#242723] text-base font-semibold text-[#faf9f5] ${helpFocusRing()}`}
            >
              {doneLabel}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => {
              setResult(null);
              setTopic("");
              setMessage("");
              setRequestId(newRequestId());
              setStartedAt(new Date());
            }}
            className={`flex min-h-11 items-center justify-center text-sm font-medium ${helpLinkClass()}`}
          >
            Send another message
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      data-support-form
      onSubmit={(event) => {
        event.preventDefault();
        if (pending) return;
        startTransition(async () => {
          const response = await send({
            topic,
            message,
            includeContext,
            context: includeContext ? context : null,
            requestId,
          });
          setResult(response);
        });
      }}
    >
      <fieldset aria-describedby={fieldErrors.topic ? `${ids}-topic-error` : undefined}>
        <legend className="mb-2.5 text-[15px] font-semibold">What&rsquo;s it about?</legend>
        <div className="grid grid-cols-2 gap-2">
          {SUPPORT_TOPICS.map((item) => {
            const selected = topic === item.id;
            return (
              <label
                key={item.id}
                className={`flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl px-3 text-sm has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[var(--brand-orange)] ${
                  selected
                    ? "border-2 border-[#242723] bg-[#f6f5f2] font-semibold"
                    : "border border-black/20 bg-white"
                }`}
              >
                <input
                  type="radio"
                  name={`${ids}-topic`}
                  value={item.id}
                  checked={selected}
                  onChange={() => setTopic(item.id)}
                  className="size-4 accent-[#242723]"
                />
                {item.label}
              </label>
            );
          })}
        </div>
        {fieldErrors.topic ? (
          <p id={`${ids}-topic-error`} className="mt-2 text-sm text-destructive">
            {fieldErrors.topic}
          </p>
        ) : null}
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${ids}-message`} className="text-[15px] font-semibold">
          {topic === "idea" ? "What's your idea?" : topic === "question" ? "What's your question?" : "What happened?"}
        </label>
        <p id={`${ids}-message-hint`} className="text-[13px] text-foreground/70">
          {topic === "broken"
            ? "What you did, what you expected, and what you saw instead."
            : "As much detail as you like. Leave out passwords and card numbers."}
        </p>
        <textarea
          id={`${ids}-message`}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          rows={6}
          maxLength={SUPPORT_MESSAGE_MAX}
          aria-invalid={fieldErrors.message ? true : undefined}
          aria-describedby={`${ids}-message-hint${fieldErrors.message ? ` ${ids}-message-error` : ""}`}
          className="min-h-36 resize-y rounded-xl border border-black/20 bg-white p-3 text-base outline-none focus-visible:border-[#242723] focus-visible:ring-2 focus-visible:ring-[var(--brand-orange)]"
        />
        {fieldErrors.message ? (
          <p id={`${ids}-message-error`} className="text-sm text-destructive">
            {fieldErrors.message}
          </p>
        ) : null}
      </div>

      {page ? (
        <div className="rounded-2xl bg-[#f6f5f2] p-4">
          <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm leading-snug">
            <input
              type="checkbox"
              checked={includeContext}
              onChange={(event) => setIncludeContext(event.target.checked)}
              className="mt-0.5 size-5 shrink-0 accent-[#242723]"
            />
            <span>
              <strong>Include where I was</strong>
              <span className="block text-foreground/70">Helps us find the problem faster.</span>
            </span>
          </label>
          {includeContext ? (
            <dl className="mt-2 ml-8 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[13px]">
              <dt className="text-foreground/70">Page</dt>
              <dd>{page}</dd>
              {context.projectId ? (
                <>
                  <dt className="text-foreground/70">Job ID</dt>
                  <dd className="break-all">{context.projectId.slice(0, 8)}…</dd>
                </>
              ) : null}
              {browser ? (
                <>
                  <dt className="text-foreground/70">Browser</dt>
                  <dd>{browser}</dd>
                </>
              ) : null}
              <dt className="text-foreground/70">Time</dt>
              <dd>{sentAtLabel}</dd>
            </dl>
          ) : null}
          <p className="mt-2 ml-8 text-xs text-foreground/70">
            We never attach prices, client details or quote contents.
          </p>
        </div>
      ) : null}

      <p className="text-sm text-foreground/85">
        We&rsquo;ll reply to <strong>{userEmail}</strong>.
      </p>

      {result && !result.ok && result.error ? (
        <p role="alert" className="rounded-xl bg-[#fdecea] px-4 py-3 text-sm text-[#8a1c12]">
          {result.error}
        </p>
      ) : null}

      <div className="flex flex-col gap-2">
        <button
          type="submit"
          disabled={pending}
          className={`flex min-h-[52px] items-center justify-center rounded-xl bg-[#242723] text-base font-semibold text-[#faf9f5] disabled:opacity-70 ${helpFocusRing()}`}
        >
          {pending ? "Sending…" : "Send message"}
        </button>
        <p className="text-center text-[13px] text-foreground/70">
          Prefer email?{" "}
          <a className={helpLinkClass()} href={`mailto:${HELP_SUPPORT_EMAIL}`}>
            {HELP_SUPPORT_EMAIL}
          </a>
        </p>
      </div>
    </form>
  );
}
