"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { RFQ_LIST_FILTER_KEYS, rfqListStorageKey } from "@/components/rfqs/rfq-layout";
import type { RfqListRow } from "@/lib/rfqs/load";
import { rfqResponseLabel, type RfqResponseState } from "@/lib/rfqs/states";

export function RfqList({
  projectId,
  rows,
  canEdit,
}: {
  projectId: string;
  rows: RfqListRow[];
  canEdit: boolean;
}) {
  useEffect(() => {
    const current = new URLSearchParams(window.location.search);
    const kept = new URLSearchParams();
    for (const key of RFQ_LIST_FILTER_KEYS) {
      const value = current.get(key);
      if (value) kept.set(key, value);
    }
    try {
      const storageKey = rfqListStorageKey(projectId);
      if ([...kept.keys()].length === 0) sessionStorage.removeItem(storageKey);
      else sessionStorage.setItem(storageKey, kept.toString());
    } catch {
      /* Private browsing can block storage. The list link still works. */
    }
  }, [projectId]);
  const questions = rows.reduce((sum, row) => sum + row.questionCount, 0);
  const awaiting = rows.reduce((sum, row) => sum + row.awaitingCount, 0);
  const received = rows.reduce((sum, row) => sum + row.respondedCount, 0);
  return (
    <div className="grid gap-3 pb-28 md:pb-0" data-rfq-list>
      <p className="rfq-nav-feedback-new text-sm text-muted-foreground" role="status" data-rfq-new-pending="true">
        Loading request form…
      </p>
      <div className="rfq-nav-hide-new grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight">Subbie prices</h1>
          <p className="text-sm text-foreground/70">Ask subcontractors to price work. Sending a request does not change the Quote or choose a supplier.</p>
        </div>
        {canEdit && rows.length > 0 ? (
          <Button
            className="h-11 min-h-11"
            render={
              <Link
                href={`/app/projects/${projectId}/requests/new`}
                onClick={() => document.documentElement.setAttribute("data-rfq-nav", "new")}
              />
            }
          >
            Request a price
          </Button>
        ) : null}
      </div>
      {rows.length > 0 ? (
        <p className="text-sm text-foreground/70" data-rfq-queues>
          {questions} open question{questions === 1 ? "" : "s"} · {awaiting} awaiting · {received} received
        </p>
      ) : null}
      {rows.length === 0 ? (
        <div className="rounded-2xl bg-card px-5 py-8 text-center shadow-(--shadow-lift)" data-rfq-empty>
          <p className="text-base font-semibold">No price requests yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-foreground/70">
            Send part of the job — like electrical or tiling — to a subbie and track their price here.
          </p>
          {canEdit ? (
            <Button
              className="mt-4 h-11 min-h-11"
              render={
                <Link
                  href={`/app/projects/${projectId}/requests/new`}
                  onClick={() => document.documentElement.setAttribute("data-rfq-nav", "new")}
                />
              }
            >
              Request a price
            </Button>
          ) : null}
        </div>
      ) : (
        <ul className="grid gap-2">
          {rows.map((row) => (
            <li key={row.id}>
              <Link href={`/app/projects/${projectId}/requests/${row.id}`} className="grid min-h-11 gap-1 rounded-2xl bg-card shadow-(--shadow-lift) px-4 py-3 outline-none transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring">
                <span className="flex flex-wrap items-start justify-between gap-2">
                  <span className="font-semibold break-words">{row.scopeLabel || "Request"}</span>
                  <span
                    className={
                      row.status === "draft"
                        ? "rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-foreground/70"
                        : row.respondedCount > 0
                          ? "rounded-full bg-success-soft px-2.5 py-0.5 text-xs font-semibold text-success"
                          : "rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-foreground"
                    }
                    data-rfq-row-state
                  >
                    {row.status === "draft"
                      ? "Draft"
                      : row.respondedCount > 0
                        ? row.respondedCount === 1
                          ? "Price received"
                          : `${row.respondedCount} prices received`
                        : "Awaiting price"}
                  </span>
                </span>
                <span className="text-sm text-foreground/70">
                  {row.recipientCount} recipient{row.recipientCount === 1 ? "" : "s"}
                  {" · "}
                  {row.respondedCount} response{row.respondedCount === 1 ? "" : "s"}
                  {row.questionCount > 0 ? ` · ${row.questionCount} open question${row.questionCount === 1 ? "" : "s"}` : ""}
                  {row.dueOn ? ` · Due ${row.dueOn}` : ""}
                </span>
                {row.recipients.length > 0 ? (
                  <span className="truncate text-sm text-foreground/70">
                    {row.recipients.map((recipient) => `${recipient.name} · ${rfqResponseLabel(recipient.responseState as RfqResponseState)}${recipient.deliveryFailed ? " · Not delivered" : ""}`).join(" · ")}
                  </span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
      </div>
    </div>
  );
}
