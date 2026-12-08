"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Panel, Field, Button, inputClass } from "@/components/kitchen-shell";
import { createProductionBatchAction } from "@/modules/production/actions";

export function ProductionForm({ today }: { today: string }) {
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    setFeedback(null);
    startTransition(async () => {
      const result = await createProductionBatchAction(
        {
          name: String(data.get("name") ?? ""),
          portions: Number(data.get("portions")),
          productionDate: String(data.get("productionDate") ?? ""),
          notes: String(data.get("notes") ?? ""),
        },
        "RECORDED",
      );
      if (!result.ok) {
        setFeedback({ ok: false, message: result.error });
        return;
      }
      form.reset();
      setFeedback({ ok: true, message: "Production record saved." });
    });
  }

  return (
    <Panel className="border-accent/30">
      <h3 className="font-serif text-xl font-bold">Rapid entry</h3>

      <p className="mt-2 text-sm text-muted-foreground">
        Capture one batch at a time, then add another without leaving the
        workflow.
      </p>

      <form
        className="mt-5 flex flex-col gap-4"
        onSubmit={submit}
        aria-busy={pending}
      >
        <fieldset disabled={pending} className="flex flex-col gap-4">
          <Field label="Production date">
            <input
              type="date"
              name="productionDate"
              defaultValue={today}
              required
              className={inputClass}
            />
          </Field>

          <Field label="Product / batch">
            <input
              name="name"
              className={inputClass}
              placeholder="e.g. Sauce base"
              required
              maxLength={120}
            />
          </Field>

          <Field label="Portions">
            <input
              type="number"
              name="portions"
              className={inputClass}
              placeholder="24"
              min="1"
              step="1"
              required
            />
          </Field>

          <Field label="Notes">
            <textarea
              name="notes"
              className={`${inputClass} min-h-24`}
              placeholder="Optional preparation note"
            />
          </Field>

          <Button type="submit">
            {pending ? "Saving…" : "Save production"}
          </Button>
        </fieldset>
        {feedback && (
          <p
            className={`rounded-lg px-4 py-3 text-sm font-semibold ${
              feedback.ok
                ? "bg-accent/15 text-accent-foreground"
                : "bg-destructive/10 text-destructive"
            }`}
            role={feedback.ok ? "status" : "alert"}
          >
            {feedback.message}
          </p>
        )}
      </form>
    </Panel>
  );
}
