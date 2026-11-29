"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Lock, MoreHorizontal } from "lucide-react";
import { StatusBadge } from "@/components/ui/status-badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createDraftVariation, createVariationRevision, deleteUnissuedDraftVariation } from "@/lib/variations/actions";
import {
  formatContractMoney,
  formatSignedAdjustment,
  variationBadgeVariant,
  VARIATION_EMPTY_LIST,
  VARIATION_PRICING_REQUIRED_LABEL,
} from "@/lib/variations/presentation";
import type { VariationListRow, VariationListSummary } from "@/lib/variations/workspace-types";

export function VariationList(props: {
  projectId: string;
  acceptedQuoteHref?: string | null;
  eligible: boolean;
  reason: string | null;
  rows: VariationListRow[];
  summary: VariationListSummary | null;
  notice?: string | null;
}) {
  const router = useRouter();
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState<string | null>(props.notice ?? null);
  const [deleteTarget, setDeleteTarget] = useState<VariationListRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const createKey = useRef("");
  const createLock = useRef(false);
  const currency = props.summary?.currency ?? "NZD";

  function openCreate(): void {
    createKey.current = crypto.randomUUID();
    setError(null);
    setCreateOpen(true);
  }

  function closeCreate(): void {
    if (createLock.current) return;
    setCreateOpen(false);
  }

  async function submitCreate(): Promise<void> {
    if (createLock.current) return;
    createLock.current = true;
    setCreating(true);
    setError(null);
    const created = await createDraftVariation({
      projectId: props.projectId,
      title,
      summary: summary || null,
      idempotencyKey: createKey.current,
    });
    if (!created.ok || !created.variationId) {
      createLock.current = false;
      setCreating(false);
      setError(created.ok ? "That variation could not be created." : created.error);
      return;
    }
    router.push(`/app/projects/${props.projectId}/variations/${created.variationId}`);
  }

  async function confirmListDelete(): Promise<void> {
    if (!deleteTarget?.currentRevisionId || deleting) return;
    setDeleting(true);
    setError(null);
    const result = await deleteUnissuedDraftVariation({
      projectId: props.projectId,
      variationId: deleteTarget.id,
      revisionId: deleteTarget.currentRevisionId,
    });
    if (!result.ok) {
      setDeleting(false);
      setError(result.error);
      return;
    }
    setDeleting(false);
    setDeleteTarget(null);
    setNotice("Draft Variation deleted.");
    router.refresh();
  }

  // UI v5 (mock): one Contract card — the accepted quote as the baseline,
  // each Variation as a row with its change and the running contract.
  const baselineRow = props.summary ? (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_7rem_8rem_2.75rem]" data-variation-baseline>
      <div className="min-w-0">
        <p className="font-semibold">
          {props.acceptedQuoteHref ? (
            <Link href={props.acceptedQuoteHref} className="underline-offset-4 hover:underline">
              Accepted quote
            </Link>
          ) : (
            "Accepted quote"
          )}
        </p>
        <span className="mt-1 inline-flex rounded-full bg-success-soft px-2 py-0.5 text-xs font-semibold text-success">Baseline</span>
        <span className="sr-only">The accepted Quote remains the contract baseline.</span>
      </div>
      <p className="hidden text-right text-sm text-muted-foreground sm:block">—</p>
      <p className="text-right text-sm tabular-nums">
        <span className="block text-xs text-muted-foreground">Contract</span>
        {formatContractMoney(props.summary.originalAcceptedInclGst, currency)}
      </p>
      <span className="hidden sm:block" />
    </li>
  ) : null;

  return (
    <div data-variation-list="true" className="min-w-0">
      <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xl font-semibold tracking-tight">Variations</h2>
          <p className="mt-1 text-sm text-muted-foreground">Changes to the agreed scope and price.</p>
        </div>
        {props.eligible ? (
          <Button type="button" size="touch" onClick={openCreate}>
            Create Variation
          </Button>
        ) : null}
      </div>

      {!props.eligible ? (
        <div className="rounded-2xl bg-card px-5 py-8 text-center shadow-(--shadow-lift)" data-variation-unavailable="true">
          <Lock className="mx-auto size-6 text-muted-foreground" aria-hidden />
          <p className="mt-2 text-base font-semibold">Variations open after the quote is accepted</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            {props.reason ?? "The accepted quote becomes the contract baseline. Changes after that are priced and sent here."}
          </p>
        </div>
      ) : null}

      {notice ? <p role="status" className="rounded-xl border border-border/60 bg-card px-4 py-3 text-sm">{notice}</p> : null}
      {error && !createOpen && deleteTarget == null ? <p role="alert" className="rounded-xl border border-destructive/40 bg-card px-4 py-3 text-sm">{error}</p> : null}

      {props.eligible ? (
        <section className="overflow-hidden rounded-2xl bg-card shadow-(--shadow-lift)" data-variation-contract aria-label="Contract">
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <h3 className="text-base font-semibold">Contract</h3>
            <span className="text-xs text-muted-foreground">Incl GST</span>
          </div>
          <ul className="divide-y divide-border/70 border-t border-border/70">
            {baselineRow}
            {props.rows.map((row) => (
              <li
                key={row.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_7rem_8rem_2.75rem]"
                data-variation-row={row.id}
              >
                <Link
                  href={`/app/projects/${props.projectId}/variations/${row.id}`}
                  className="min-w-0 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="block break-words font-semibold">
                    V{row.variationNumber} · {row.title}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground" data-variation-list-scan="true">
                    {row.revisionNumber == null ? "Current revision pending" : `Revision ${row.revisionNumber}`}
                    {row.issuedAt ? ` · Issued ${row.issuedAt}` : row.createdAt ? ` · Created ${row.createdAt}` : ""}
                    {row.status === "accepted" && row.acceptedAt ? ` · Accepted ${row.acceptedAt}` : ""}
                    {row.status === "rejected" && row.declinedAt ? ` · Declined ${row.declinedAt}` : ""}
                  </span>
                  <span className="mt-1.5 inline-flex">
                    <StatusBadge
                      variant={variationBadgeVariant({
                        status: row.status,
                        latestAttempt:
                          row.deliveryLabel === "Issued · Delivery failed"
                            ? "failed"
                            : row.deliveryLabel === "Issued · Sent"
                              ? "sent"
                              : null,
                      })}
                    >
                      {row.deliveryLabel ?? row.statusLabel}
                    </StatusBadge>
                  </span>
                </Link>
                <p className={`text-right text-sm tabular-nums ${row.inclGst == null ? "font-semibold text-warning" : "font-semibold"}`}>
                  <span className="block text-xs font-normal text-muted-foreground">
                    {row.status === "accepted" ? "Adjustment applied" : "Change"}
                  </span>
                  {row.inclGst == null ? VARIATION_PRICING_REQUIRED_LABEL : formatSignedAdjustment(row.inclGst, currency)}
                </p>
                <p className="hidden text-right text-sm tabular-nums sm:block">
                  <span className="block text-xs text-muted-foreground">Contract</span>
                  {row.status === "accepted" && row.revisedContractInclGst != null
                    ? formatContractMoney(row.revisedContractInclGst, currency)
                    : "—"}
                </p>
                <div className="col-span-2 flex flex-wrap justify-end gap-2 sm:col-span-1">
                  {row.status === "issued" && row.currentRevisionId ? (
                    <CreateRevisionButton
                      projectId={props.projectId}
                      variationId={row.id}
                      revisionId={row.currentRevisionId}
                      onDone={(href) => router.push(href)}
                      onError={setNotice}
                    />
                  ) : null}
                  {row.status === "draft" || row.status === "issued" ? (
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        className="inline-flex size-11 items-center justify-center rounded-xl border text-sm"
                        aria-label={`Actions for Variation ${row.variationNumber}`}
                      >
                        <MoreHorizontal className="size-4" aria-hidden />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-56 max-w-[calc(100vw-2rem)]">
                        <DropdownMenuItem className="min-h-11" onClick={() => router.push(`/app/projects/${props.projectId}/variations/${row.id}`)}>
                          {row.status === "draft" ? "Continue draft" : "View Variation"}
                        </DropdownMenuItem>
                        {row.status === "issued" ? (
                          <DropdownMenuItem className="min-h-11" onClick={() => router.push(`/app/projects/${props.projectId}/variations/${row.id}?preview=1`)}>
                            View client document
                          </DropdownMenuItem>
                        ) : null}
                        {row.status === "draft" && row.currentRevisionId ? (
                          <DropdownMenuItem className="min-h-11" variant="destructive" onClick={() => setDeleteTarget(row)}>
                            Delete draft
                          </DropdownMenuItem>
                        ) : null}
                        {row.status === "issued" && row.currentRevisionId ? (
                          <DropdownMenuItem className="min-h-11" variant="destructive" onClick={() => router.push(`/app/projects/${props.projectId}/variations/${row.id}?withdraw=1`)}>
                            Withdraw Variation
                          </DropdownMenuItem>
                        ) : null}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
          {props.rows.length === 0 ? (
            <p className="border-t border-border/70 px-4 py-4 text-sm text-muted-foreground">{VARIATION_EMPTY_LIST}</p>
          ) : null}
          {props.summary ? (
            <div className="grid gap-3 border-t border-border/70 bg-muted/30 px-4 py-4 sm:grid-cols-2" data-variation-summary="true">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">Revised accepted contract</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">
                  {formatContractMoney(props.summary.revisedAcceptedInclGst, currency)}
                </p>
                <p className="text-xs text-muted-foreground">
                  Original accepted contract {formatContractMoney(props.summary.originalAcceptedInclGst, currency)}
                  {" · "}Accepted Variation adjustments, ex GST {formatSignedAdjustment(props.summary.acceptedAdjustmentExGst, currency)}
                </p>
              </div>
              <div className="text-sm text-muted-foreground sm:text-right">
                <p>Issued or pending Variations — ex GST {formatSignedAdjustment(props.summary.pendingIssuedExGst, currency)}</p>
                <p>Draft Variations {String(props.summary.draftCount)}</p>
              </div>
            </div>
          ) : null}
        </section>
      ) : null}
      </div>

      <Dialog open={deleteTarget != null} onOpenChange={(open) => { if (!open && !deleting) setDeleteTarget(null); }}>
        <DialogContent className="max-h-[min(90vh,640px)] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Delete draft Variation?</DialogTitle>
            <DialogDescription>This will permanently remove this unissued draft and its items. This action can’t be undone. Variation numbers are not reused.</DialogDescription>
          </DialogHeader>
          {error ? <p role="alert" className="text-sm">{error}</p> : null}
          <DialogFooter>
            <Button type="button" variant="outline" size="touch" disabled={deleting} onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button type="button" variant="destructive" size="touch" disabled={deleting} onClick={() => void confirmListDelete()}>
              {deleting ? "Deleting…" : "Delete draft"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {props.eligible && createOpen ? (
        <Dialog open={createOpen} onOpenChange={(open) => { if (!open) closeCreate(); }}>
          <DialogContent className="max-h-[min(90vh,640px)] overflow-y-auto sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Create Variation</DialogTitle>
              <DialogDescription>Add the title and summary of change for a new draft.</DialogDescription>
            </DialogHeader>
            <form
              data-variation-create="true"
              className="grid gap-3"
              onSubmit={(event) => {
                event.preventDefault();
                void submitCreate();
              }}
            >
              <div className="grid gap-1.5">
                <Label htmlFor="new-variation-title">Title</Label>
                <Input id="new-variation-title" className="min-h-11 text-base md:text-sm" value={title} onChange={(event) => setTitle(event.target.value)} required />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="new-variation-summary">Summary of change</Label>
                <textarea
                  id="new-variation-summary"
                  className="min-h-20 w-full rounded-xl border bg-background px-3 py-2 text-base md:text-sm"
                  value={summary}
                  onChange={(event) => setSummary(event.target.value)}
                />
              </div>
              {error ? <p role="alert" className="text-sm">{error}</p> : null}
              <DialogFooter>
                <Button type="button" variant="outline" size="touch" onClick={closeCreate} disabled={creating}>
                  Cancel
                </Button>
                <Button type="submit" size="touch" disabled={creating}>
                  {creating ? "Creating Variation…" : "Create Variation"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      ) : null}
    </div>
  );
}

function CreateRevisionButton(props: {
  projectId: string;
  variationId: string;
  revisionId: string;
  onDone: (href: string) => void;
  onError: (message: string) => void;
}) {
  const [pending, setPending] = useState(false);
  const lock = useRef(false);
  return (
    <Button
      type="button"
      variant="outline"
      size="touch"
      disabled={pending}
      onClick={() => {
        if (lock.current) return;
        lock.current = true;
        setPending(true);
        void createVariationRevision({
          variationId: props.variationId,
          revisionId: props.revisionId,
        }).then((result) => {
          if (!result.ok || !result.variationId) {
            lock.current = false;
            setPending(false);
            props.onError(result.ok ? "That revision could not be created." : result.error);
            return;
          }
          props.onDone(`/app/projects/${props.projectId}/variations/${props.variationId}`);
        });
      }}
    >
      {pending ? "Creating revision…" : "Create new revision"}
    </Button>
  );
}


