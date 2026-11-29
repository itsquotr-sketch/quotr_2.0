"use client";

/**
 * UI v5: record a price a subbie gave by phone, email or text. Saves it on
 * the request as their reply (marked as recorded by the builder), so it can
 * be compared and used on Pricing like any other price.
 */
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { recordRfqResponseForRecipient } from "@/lib/rfqs/actions";
import { parseManualPrice } from "@/lib/rfqs/manual-response";
import { cn } from "@/lib/utils";

const GST_OPTIONS = [
  ["extra", "Plus GST"],
  ["none", "No GST"],
  ["unknown", "Not sure"],
] as const;

export function RecordPriceDialog({
  projectId,
  rfqId,
  recipientId,
  recipientName,
  onRecorded,
}: {
  projectId: string;
  rfqId: string;
  recipientId: string;
  recipientName: string;
  onRecorded?: (message: string) => void;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [price, setPrice] = useState("");
  const [gst, setGst] = useState<"extra" | "none" | "unknown">("extra");
  const [included, setIncluded] = useState("");
  const [excluded, setExcluded] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const reset = () => {
    setPrice("");
    setGst("extra");
    setIncluded("");
    setExcluded("");
    setNote("");
    setError(null);
  };

  async function save() {
    if (saving) return;
    if (parseManualPrice(price) == null) {
      setError("Enter their price ex GST, for example 4250.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const result = await recordRfqResponseForRecipient({
        projectId,
        rfqId,
        recipientId,
        price,
        gst,
        includedScope: included,
        excludedScope: excluded,
        note,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setOpen(false);
      reset();
      onRecorded?.(`Price from ${recipientName} recorded.`);
      router.refresh();
    } catch {
      setError("Could not record this price. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Button type="button" variant="ghost" className="h-11 min-h-11" onClick={() => setOpen(true)} data-rfq-record-price>
        Record a price they gave you
      </Button>
      <Dialog open={open} onOpenChange={(next) => (saving ? null : setOpen(next))}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Record {recipientName}’s price</DialogTitle>
            <DialogDescription>
              For a price they gave you by phone, email or text. It is saved as their reply and marked as recorded by you.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <label className="grid gap-1.5 text-sm font-medium">
              Their price ex GST
              <span className="flex h-11 items-center rounded-xl border border-border bg-background px-3 focus-within:ring-2 focus-within:ring-[var(--brand-orange)]">
                <span className="text-muted-foreground">$</span>
                <Input
                  inputMode="decimal"
                  autoFocus
                  aria-label="Their price ex GST"
                  className="h-10 border-0 bg-transparent px-1.5 text-base shadow-none outline-none focus-visible:border-0 focus-visible:ring-0 focus-visible:ring-offset-0 md:text-sm"
                  placeholder="4,250"
                  value={price}
                  onChange={(event) => setPrice(event.target.value)}
                />
              </span>
            </label>
            <fieldset className="grid gap-1.5">
              <legend className="mb-1.5 text-sm font-medium">GST</legend>
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1" role="radiogroup" aria-label="GST">
                {GST_OPTIONS.map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={gst === value}
                    onClick={() => setGst(value)}
                    className={cn(
                      "min-h-10 rounded-lg text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-orange)]",
                      gst === value ? "bg-card shadow-sm" : "text-foreground/70"
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </fieldset>
            <details className="rounded-xl border border-border px-3">
              <summary className="min-h-11 cursor-pointer text-sm font-medium leading-[2.75rem]">Add what’s included or left out</summary>
              <div className="grid gap-3 pb-3">
                <label className="grid gap-1.5 text-sm font-medium">
                  Included
                  <Textarea rows={2} value={included} onChange={(event) => setIncluded(event.target.value)} placeholder="e.g. Supply and install, all fixings" />
                </label>
                <label className="grid gap-1.5 text-sm font-medium">
                  Left out
                  <Textarea rows={2} value={excluded} onChange={(event) => setExcluded(event.target.value)} placeholder="e.g. Rubbish removal" />
                </label>
                <label className="grid gap-1.5 text-sm font-medium">
                  Note
                  <Textarea rows={2} value={note} onChange={(event) => setNote(event.target.value)} placeholder="e.g. Phil, by phone on Tuesday" />
                </label>
              </div>
            </details>
            {error ? (
              <p className="text-sm text-destructive" role="alert">
                {error}
              </p>
            ) : null}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" className="h-11" disabled={saving} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="button" className="h-11" disabled={saving} onClick={() => void save()}>
              {saving ? "Saving…" : "Record price"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
