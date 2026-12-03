"use client";

import { useState, useTransition } from "react";
import { Panel, Row, Status } from "@/components/kitchen-shell";
import { voidBatchAction } from "@/modules/production/actions";
import type { ProductionBatchItem } from "@/modules/production";
// Client components import VALUES from types.ts, never from the module's index.ts.
// (index.ts pulls in the database code, which must stay on the server.)
import { BATCH_STATUS_LABELS } from "@/modules/production/types";
import { formatRecorded } from "./format";

function portionsText(batch: ProductionBatchItem) {
  if (batch.status !== "QUEUED") return `${batch.portions} portions`;
  return batch.targetPortions !== null
    ? `target ${batch.targetPortions} portions`
    : "not started";
}

export function ProductionHistory({
  batches,
}: {
  batches: ProductionBatchItem[];
}) {
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{
    text: string;
    error: boolean;
  } | null>(null);

  function confirmVoid(batch: ProductionBatchItem) {
    if (
      pending ||
      !window.confirm(
        `Void “${batch.name}”? It will no longer appear in active history or count toward completion. The record will not be deleted.`,
      )
    )
      return;

    setFeedback(null);
    startTransition(async () => {
      try {
        const result = await voidBatchAction(batch.id);
        setFeedback(
          result.ok
            ? { text: "Batch voided.", error: false }
            : { text: result.error, error: true },
        );
      } catch {
        setFeedback({
          text: "Could not confirm that the batch was voided. Refresh before trying again.",
          error: true,
        });
      }
    });
  }

  return (
    <Panel>
      <div className="mb-5 flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-wider text-muted-foreground">
            History
          </p>
          <h3 className="font-serif text-xl font-bold">
            Today&apos;s production
          </h3>
        </div>
        <Status>
          {batches.length} {batches.length === 1 ? "record" : "records"}
        </Status>
      </div>

      {pending && (
        <p role="status" className="mb-3 text-sm">
          Voiding batch…
        </p>
      )}
      {feedback && (
        <p
          role={feedback.error ? "alert" : "status"}
          className={`mb-3 text-sm ${feedback.error ? "text-destructive" : "text-muted-foreground"}`}
        >
          {feedback.text}
        </p>
      )}

      {batches.length === 0 && (
        <p className="py-6 text-sm text-muted-foreground">
          No production recorded today yet.
        </p>
      )}

      {batches.map((b) => (
        <Row key={b.id}>
          <div>
            <p className="text-sm font-semibold">
              {b.name} · {portionsText(b)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Recorded by {b.recordedBy} · {formatRecorded(b.createdAt)}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Status>{BATCH_STATUS_LABELS[b.status]}</Status>
            <button
              type="button"
              aria-label={`Void ${b.name}`}
              disabled={pending}
              onClick={() => confirmVoid(b)}
              className="rounded-md px-2 py-1 text-sm font-semibold text-destructive hover:underline focus-visible:outline-2 disabled:opacity-60"
            >
              Void
            </button>
          </div>
        </Row>
      ))}
    </Panel>
  );
}
