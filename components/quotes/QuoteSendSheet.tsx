"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BillingAccessDenied } from "@/components/billing/BillingAccessDenied";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { formatPricingDate } from "@/lib/pricing/format";
import { quoteDocumentViewModel } from "@/lib/quotes/financial-view-model";
import {
  formatQuoteNumberRevision,
} from "@/lib/quotes/display";
import { defaultQuoteDeliveryMessage } from "@/lib/quotes/delivery-message";
import { sendQuoteToClient, finalizeQuoteDelivery } from "@/lib/quotes/actions";
import { QuotrProgress } from "@/components/brand/QuotrProgress";
import { useIsDesktop } from "@/lib/hooks/use-media-query";
import type { Quote } from "@/lib/quotes/types";
import type { QuoteDeliveryRecord } from "@/lib/quotes/delivery-types";

type QuoteSendSheetProps = {
  quote: Quote;
  projectTitle: string;
  projectClientEmail: string | null;
  deliveries: QuoteDeliveryRecord[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "send" | "resend";
};

function SendFields({
  quote,
  projectTitle,
  recipientName,
  setRecipientName,
  recipientEmail,
  setRecipientEmail,
  message,
  setMessage,
  error,
  denial,
  success,
  publicPath,
  pending,
}: {
  quote: Quote;
  projectTitle: string;
  recipientName: string;
  setRecipientName: (value: string) => void;
  recipientEmail: string;
  setRecipientEmail: (value: string) => void;
  message: string;
  setMessage: (value: string) => void;
  error: string | null;
  denial: {
    reasonCode?: string;
    upgradeTarget?: "builder" | "business" | "builder_or_business" | null;
  } | null;
  success: string | null;
  publicPath: string | null;
  pending: boolean;
}) {
  const view = quoteDocumentViewModel(quote);

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="quote-send-name">Client</Label>
        <p className="text-xs text-muted-foreground">
          Chosen in this step. Nothing is emailed until you confirm.
        </p>
        <Input
          id="quote-send-name"
          className="min-h-11 text-base md:text-sm"
          value={recipientName}
          disabled={pending}
          onChange={(event) => setRecipientName(event.target.value)}
          autoComplete="name"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="quote-send-email">Email</Label>
        <Input
          id="quote-send-email"
          className="min-h-11 text-base md:text-sm"
          type="email"
          inputMode="email"
          autoComplete="email"
          value={recipientEmail}
          disabled={pending}
          onChange={(event) => setRecipientEmail(event.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="quote-send-message">Message</Label>
        <Textarea
          id="quote-send-message"
          className="text-base md:text-sm"
          rows={5}
          value={message}
          disabled={pending}
          onChange={(event) => setMessage(event.target.value)}
        />
      </div>
      <div
        className="rounded-lg border border-border/60 bg-muted/40 px-3 py-2 text-sm"
        data-quote-send-summary="true"
      >
        <p className="font-medium">{formatQuoteNumberRevision(quote)}</p>
        <p className="text-muted-foreground">{projectTitle}</p>
        <p className="mt-1 font-medium tabular-nums">
          {view.showGst
            ? `${view.totalInclGstFormatted} incl GST`
            : view.totalInclGstFormatted}
        </p>
        {quote.valid_until ? (
          <p className="text-muted-foreground">
            Valid until {formatPricingDate(quote.valid_until)}
          </p>
        ) : null}
      </div>
      {error ? (
        denial ? (
          <BillingAccessDenied
            error={error}
            reasonCode={denial.reasonCode}
            upgradeTarget={denial.upgradeTarget}
          />
        ) : (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        )
      ) : null}
      {success || publicPath ? (
        <div className="space-y-2" data-quote-send-success-panel>
          {success ? (
            <p
              className="text-sm text-green-700 dark:text-green-400"
              role="status"
            >
              {success}
            </p>
          ) : null}
          {publicPath ? (
            <Button
              type="button"
              variant="outline"
              className="h-11 w-full"
              data-quote-public-path={publicPath}
              onClick={() => {
                const origin =
                  typeof window !== "undefined" ? window.location.origin : "";
                void navigator.clipboard.writeText(`${origin}${publicPath}`);
              }}
            >
              Copy client link
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function QuoteSendSheet({
  quote,
  projectTitle,
  projectClientEmail,
  deliveries,
  open,
  onOpenChange,
  mode,
}: QuoteSendSheetProps) {
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const [isPending, startTransition] = useTransition();
  // UI v5: after a successful send, show the finished progress screen briefly, then close.
  const [sentTitle, setSentTitle] = useState<string | null>(null);
  const [sentEmailed, setSentEmailed] = useState(true);
  const latest = deliveries[0];
  const defaultMessage = useMemo(
    () =>
      defaultQuoteDeliveryMessage({
        clientName: quote.client_name,
        projectTitle,
      }),
    [quote.client_name, projectTitle]
  );
  const [recipientName, setRecipientName] = useState(quote.client_name || "");
  const [recipientEmail, setRecipientEmail] = useState(
    latest?.recipient_email || projectClientEmail || ""
  );
  const [message, setMessage] = useState(latest?.message || defaultMessage);
  const [error, setError] = useState<string | null>(null);
  const [denial, setDenial] = useState<{
    reasonCode?: string;
    upgradeTarget?: "builder" | "business" | "builder_or_business" | null;
  } | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const publicPathStorageKey = `quotr:quote-public-path:${quote.id}`;
  const [publicPath, setPublicPath] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      return sessionStorage.getItem(publicPathStorageKey);
    } catch {
      return null;
    }
  });
  const [pathQuoteId, setPathQuoteId] = useState(quote.id);
  if (pathQuoteId !== quote.id) {
    setPathQuoteId(quote.id);
    try {
      setPublicPath(sessionStorage.getItem(publicPathStorageKey));
    } catch {
      setPublicPath(null);
    }
  }
  const [needsFinalizeId, setNeedsFinalizeId] = useState<string | null>(
    deliveries.find((row) => row.status === "accepted")?.id ?? null
  );

  const rememberPublicPath = (path: string | null | undefined) => {
    if (!path) return;
    setPublicPath(path);
    try {
      sessionStorage.setItem(publicPathStorageKey, path);
    } catch {
      /* private mode / quota */
    }
  };

  const submit = () => {
    setError(null);
    setDenial(null);
    setSuccess(null);
    startTransition(async () => {
      const result = await sendQuoteToClient({
        quoteId: quote.id,
        recipientName,
        recipientEmail,
        message,
      });
      rememberPublicPath(result.publicPath);
      if (result.needsFinalize) {
        setNeedsFinalizeId(result.deliveryId ?? null);
        setError("Email submitted — finalising Quote status.");
        router.refresh();
        return;
      }
      if (result.error) {
        setError(result.error);
        if (result.reasonCode) {
          setDenial({
            reasonCode: result.reasonCode,
            upgradeTarget: result.upgradeTarget,
          });
        }
        if (result.quoteIssued) router.refresh();
        return;
      }
      if (result.emailInProgress) {
        setSuccess("Send is already in progress.");
        router.refresh();
        return;
      }
      setNeedsFinalizeId(null);
      const sentMessage = result.emailSubmitted
        ? `Quote sent to ${result.recipientEmail ?? recipientEmail}.`
        : "Quote issued.";
      setSuccess(sentMessage);
      setSentEmailed(Boolean(result.emailSubmitted));
      setSentTitle(result.emailSubmitted ? "Quote sent" : "Quote issued");
      router.refresh();
      window.setTimeout(() => {
        setSentTitle(null);
        onOpenChange(false);
      }, 1600);
    });
  };

  const retryFinalize = () => {
    if (!needsFinalizeId) return;
    setError(null);
    startTransition(async () => {
      const result = await finalizeQuoteDelivery(needsFinalizeId);
      if (result.needsFinalize || result.error) {
        setError(
          result.error ?? "Email submitted — finalising Quote status."
        );
        return;
      }
      setNeedsFinalizeId(null);
      setSuccess("Quote status updated.");
      router.refresh();
    });
  };

  const title = mode === "resend" ? "Resend quote" : "Send quote";
  const description =
    "Confirming emails a secure link to this exact revision. The quote snapshot will not change. Cancel closes this step without sending.";
  const fields = (
    <SendFields
      quote={quote}
      projectTitle={projectTitle}
      recipientName={recipientName}
      setRecipientName={setRecipientName}
      recipientEmail={recipientEmail}
      setRecipientEmail={setRecipientEmail}
      message={message}
      setMessage={setMessage}
      error={error}
      denial={denial}
      success={success}
      publicPath={publicPath}
      pending={isPending}
    />
  );
  const actions = (
    <>
      <Button
        type="button"
        variant="outline"
        className="h-11 w-full"
        disabled={isPending}
        onClick={() => onOpenChange(false)}
      >
        Cancel
      </Button>
      <Button
        type="button"
        className="h-11 w-full"
        disabled={isPending}
        data-quote-send-submit="true"
        onClick={submit}
      >
        {isPending
          ? "Sending…"
          : mode === "resend"
            ? "Resend quote"
            : "Send quote"}
      </Button>
      {needsFinalizeId ? (
        <Button
          type="button"
          variant="outline"
          className="h-11 w-full"
          disabled={isPending}
          onClick={retryFinalize}
        >
          Retry Quote status update
        </Button>
      ) : null}
    </>
  );

  const dialogOpen = open && isDesktop;
  const sheetOpen = open && !isDesktop;

  const sendSteps = [
    "Locking this revision",
    "Creating the client's secure link",
    mode === "resend" ? "Emailing it again" : "Emailing your client",
  ];

  return (
    <>
      {isPending && !needsFinalizeId ? (
        <QuotrProgress title={mode === "resend" ? "Resending your quote" : "Sending your quote"} steps={sendSteps} />
      ) : null}
      {sentTitle ? (
        <QuotrProgress
          title={sentTitle}
          // Only claim the email step when the email actually went.
          steps={sentEmailed ? sendSteps : [...sendSteps.slice(0, 2), "Ready to share"]}
          done
        />
      ) : null}
      <Dialog open={dialogOpen} onOpenChange={onOpenChange}>
        <DialogContent
          data-quote-send-mode="dialog"
          className="max-h-[90vh] overflow-y-auto sm:max-w-[36rem]"
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          {fields}
          <DialogFooter className="flex flex-col gap-2 sm:flex-col">
            {actions}
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Sheet open={sheetOpen} onOpenChange={onOpenChange}>
        <SheetContent
          side="bottom"
          data-quote-send-mode="sheet"
          className="h-[100dvh] max-h-[100dvh] overflow-y-auto sm:h-auto sm:max-h-[90dvh]"
        >
          <SheetHeader>
            <SheetTitle>{title}</SheetTitle>
            <SheetDescription>{description}</SheetDescription>
          </SheetHeader>
          <div className="px-6 pb-4">{fields}</div>
          <SheetFooter className="flex flex-col gap-2">{actions}</SheetFooter>
        </SheetContent>
      </Sheet>
    </>
  );
}
