"use client";

import { Fragment, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Field,
  inputClass,
  Panel,
  Row,
  Status,
} from "@/components/kitchen-shell";
import {
  advanceBatchStatusAction,
  voidBatchAction,
} from "@/modules/production/actions";
import type {
  ProductionBatchItem,
  RecordingOutput,
} from "@/modules/production/types";
// Client components import VALUES from types.ts, never from the module's index.ts.
// (index.ts pulls in the database code, which must stay on the server.)
import {
  BATCH_STATUS_LABELS,
  MAX_BATCH_PORTIONS,
} from "@/modules/production/types";
import { formatRecorded } from "./format";

function portionsText(batch: ProductionBatchItem) {
  if (batch.status === "RECORDED") return `${batch.portions} portions`;
  if (batch.targetPortions === null && batch.status === "IN_PROGRESS") {
    return `${batch.portions} portions`;
  }
  return batch.targetPortions !== null
    ? `target ${batch.targetPortions} portions`
    : "not started";
}

export function ProductionHistory({
  batches,
  upcoming = false,
}: {
  batches: ProductionBatchItem[];
  upcoming?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [recording, setRecording] = useState<{
    id: string;
    enteringActual: boolean;
  } | null>(null);
  const [feedback, setFeedback] = useState<{
    text: string;
    error: boolean;
  } | null>(null);
  const [recordingError, setRecordingError] = useState("");

  function advance(batch: ProductionBatchItem, output?: RecordingOutput) {
    if (pending || batch.status === "RECORDED") return;
    const next = batch.status === "QUEUED" ? "IN_PROGRESS" : "RECORDED";
    setFeedback(null);
    setRecordingError("");
    startTransition(async () => {
      try {
        const result = await advanceBatchStatusAction(batch.id, next, output);
        if (result.ok) {
          if (next === "RECORDED") setRecording(null);
          router.refresh();
        }
        if (result.ok) {
          setFeedback({
            text: `${batch.name}: ${BATCH_STATUS_LABELS[next]}.`,
            error: false,
          });
        } else if (output?.kind === "actual") {
          setRecordingError(result.error);
        } else {
          setFeedback({ text: result.error, error: true });
        }
      } catch {
        setFeedback({
          text: "Could not confirm the status update. Refresh before trying again.",
          error: true,
        });
      }
    });
  }

  function confirmVoid(batch: ProductionBatchItem) {
    if (
      pending ||
      !window.confirm(
        `Void “${batch.name}”? It will no longer appear in active history or count toward completion. The record will not be deleted.`,
      )
    ) {
      return;
    }

    setFeedback(null);
    startTransition(async () => {
      try {
        const result = await voidBatchAction(batch.id);
        if (result.ok) {
          setRecording(null);
          router.refresh();
        }
        setFeedback(
          result.ok
            ? { text: `${batch.name} voided.`, error: false }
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
            {upcoming ? "Schedule" : "History"}
          </p>
          <h3 className="font-serif text-xl font-bold">
            {upcoming ? "Upcoming batches" : "Today's production"}
          </h3>
        </div>
        {!upcoming && (
          <Status>
            {batches.length} {batches.length === 1 ? "record" : "records"}
          </Status>
        )}
      </div>

      {pending && (
        <p role="status" className="mb-3 text-sm">
          Updating production…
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
          {upcoming
            ? "No upcoming batches."
            : "No production recorded today yet."}
        </p>
      )}

      {batches.map((batch) => {
        const target = batch.targetPortions;
        const hasTarget = target !== null && target > 0;
        const open =
          batch.status === "IN_PROGRESS" && recording?.id === batch.id;
        return (
          <Fragment key={batch.id}>
            <Row>
              <div className="min-w-0 break-words">
                <p className="text-sm font-semibold">
                  {batch.name} · {portionsText(batch)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Recorded by {batch.recordedBy} ·{" "}
                  {formatRecorded(batch.createdAt)}
                </p>
                {batch.scheduledAt && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Scheduled: {formatRecorded(batch.scheduledAt)} (Manila)
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Status>{BATCH_STATUS_LABELS[batch.status]}</Status>
                {batch.status !== "RECORDED" && (
                  <button
                    type="button"
                    aria-label={`${batch.status === "QUEUED" ? "Start batch" : "Mark recorded"}: ${batch.name}`}
                    disabled={pending}
                    aria-expanded={
                      batch.status === "IN_PROGRESS" ? open : undefined
                    }
                    onClick={() => {
                      if (batch.status === "QUEUED") advance(batch);
                      else {
                        setFeedback(null);
                        setRecordingError("");
                        setRecording(
                          open
                            ? null
                            : {
                                id: batch.id,
                                enteringActual: !hasTarget,
                              },
                        );
                      }
                    }}
                    className="rounded-md border border-border px-3 py-2 text-xs font-semibold hover:bg-muted disabled:opacity-60"
                  >
                    {batch.status === "QUEUED"
                      ? "Start batch"
                      : "Mark recorded"}
                  </button>
                )}
                <button
                  type="button"
                  aria-label={`Void ${batch.name}`}
                  disabled={pending}
                  onClick={() => confirmVoid(batch)}
                  className="rounded-md px-2 py-1 text-sm font-semibold text-destructive hover:underline focus-visible:outline-2 disabled:opacity-60"
                >
                  Void
                </button>
              </div>
            </Row>
            {open && (
              <div className="border-b border-border py-4">
                <p className="mb-3 text-sm font-semibold">
                  Record output for {batch.name}
                </p>
                {recording.enteringActual ? (
                  <form
                    aria-label={`Actual portions for ${batch.name}`}
                    onSubmit={(event) => {
                      event.preventDefault();
                      const value = new FormData(event.currentTarget).get(
                        "actualPortions",
                      );
                      const portions =
                        typeof value === "string" && value.trim()
                          ? Number(value)
                          : NaN;
                      if (
                        !Number.isInteger(portions) ||
                        portions < 1 ||
                        portions > MAX_BATCH_PORTIONS
                      ) {
                        setRecordingError(
                          "Actual portions must be a positive whole number.",
                        );
                        return;
                      }
                      setRecordingError("");
                      advance(batch, {
                        kind: "actual",
                        portions,
                      });
                    }}
                  >
                    <fieldset disabled={pending} className="space-y-3">
                      <Field label="Actual portions">
                        <input
                          name="actualPortions"
                          type="number"
                          min={1}
                          max={MAX_BATCH_PORTIONS}
                          step={1}
                          required
                          aria-invalid={Boolean(recordingError)}
                          onChange={() => setRecordingError("")}
                          className={`${inputClass} max-w-48`}
                        />
                        {recordingError && (
                          <p className="text-sm text-destructive" role="alert">
                            {recordingError}
                          </p>
                        )}
                      </Field>
                      <button
                        type="submit"
                        disabled={pending}
                        className="rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-accent-foreground disabled:opacity-60"
                      >
                        Record actual portions
                      </button>
                    </fieldset>
                  </form>
                ) : hasTarget ? (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() =>
                        advance(batch, { kind: "target", portions: target })
                      }
                      className="rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-accent-foreground disabled:opacity-60"
                    >
                      Record target as actual ({target})
                    </button>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() =>
                        setRecording({ id: batch.id, enteringActual: true })
                      }
                      className="rounded-lg border border-border px-3 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-60"
                    >
                      Enter a different amount
                    </button>
                  </div>
                ) : null}
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    setRecording(null);
                    setFeedback(null);
                    setRecordingError("");
                  }}
                  className="mt-3 rounded-md py-1 text-sm text-muted-foreground hover:underline disabled:opacity-60"
                >
                  Cancel
                </button>
              </div>
            )}
          </Fragment>
        );
      })}
    </Panel>
  );
}
