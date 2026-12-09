"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Field, Panel, inputClass } from "@/components/kitchen-shell";
import { queueBatchAction } from "@/modules/production/actions";

export function ProductionQueueForm() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{
    text: string;
    error: boolean;
  } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    targetPortions?: string;
  }>({});

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const name = String(fields.get("name") ?? "").trim();
    const targetText = String(fields.get("targetPortions") ?? "").trim();
    const targetPortions = Number(targetText);
    const nameError = name ? undefined : "Batch name is required.";
    const targetError =
      targetText &&
      Number.isInteger(targetPortions) &&
      targetPortions > 0 &&
      targetPortions <= 2_147_483_647
        ? undefined
        : "Target portions must be a positive whole number.";
    setFieldErrors({ name: nameError, targetPortions: targetError });
    if (nameError || targetError) {
      setFeedback(null);
      return;
    }
    setFeedback(null);
    startTransition(async () => {
      try {
        const result = await queueBatchAction({
          name: String(fields.get("name") ?? ""),
          scheduledDateTime: String(fields.get("scheduledDateTime") ?? ""),
          targetPortions: Number(fields.get("targetPortions")),
          notes: String(fields.get("notes") ?? ""),
        });
        if (!result.ok) {
          setFeedback({ text: result.error, error: true });
          return;
        }
        form.reset();
        setFeedback({ text: "Batch queued.", error: false });
        router.refresh();
      } catch {
        setFeedback({
          text: "Could not confirm the batch was queued. Refresh before trying again.",
          error: true,
        });
      }
    });
  }

  return (
    <Panel>
      <h3 className="font-serif text-xl font-bold">Queue a batch</h3>
      <form
        className="mt-4"
        onSubmit={submit}
        onChange={() => setFeedback(null)}
        aria-busy={pending}
      >
        <fieldset disabled={pending} className="flex min-w-0 flex-col gap-4">
          <Field label="Batch name">
            <input
              name="name"
              className={inputClass}
              aria-invalid={Boolean(fieldErrors.name)}
              onChange={() =>
                setFieldErrors((current) => ({ ...current, name: undefined }))
              }
            />
            {fieldErrors.name && (
              <span
                className="text-xs normal-case text-destructive"
                role="alert"
              >
                {fieldErrors.name}
              </span>
            )}
          </Field>
          <Field label="Scheduled date and time (Manila)">
            <input
              name="scheduledDateTime"
              type="datetime-local"
              className={inputClass}
              required
            />
          </Field>
          <Field label="Target portions">
            <input
              name="targetPortions"
              type="number"
              min={1}
              max={2147483647}
              step={1}
              className={inputClass}
              aria-invalid={Boolean(fieldErrors.targetPortions)}
              onChange={() =>
                setFieldErrors((current) => ({
                  ...current,
                  targetPortions: undefined,
                }))
              }
            />
            {fieldErrors.targetPortions && (
              <span
                className="text-xs normal-case text-destructive"
                role="alert"
              >
                {fieldErrors.targetPortions}
              </span>
            )}
          </Field>
          <Field label="Notes (optional)">
            <textarea name="notes" className={inputClass} />
          </Field>
          <button
            type="submit"
            className="self-start rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-accent-foreground hover:brightness-95 disabled:opacity-60"
          >
            {pending ? "Queuing…" : "Queue batch"}
          </button>
        </fieldset>
        {feedback && (
          <p
            className={`mt-3 text-sm ${feedback.error ? "text-destructive" : "text-muted-foreground"}`}
            role={feedback.error ? "alert" : "status"}
          >
            {feedback.text}
          </p>
        )}
      </form>
    </Panel>
  );
}
