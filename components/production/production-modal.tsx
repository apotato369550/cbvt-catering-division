"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Modal, Field, Button, inputClass } from "@/components/kitchen-shell";
import { createProductionBatchAction } from "@/modules/production/actions";

type ProductionModalProps = {
  open: boolean;
  today: string;
  onClose: () => void;
};

export function ProductionModal({
  open,
  today,
  onClose,
}: ProductionModalProps) {
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<string | null>(null);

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
        },
        "QUEUED",
      );
      if (!result.ok) {
        setFeedback(result.error);
        return;
      }
      form.reset();
      onClose();
    });
  }

  if (!open) return null;

  return (
    <Modal title="Log production batch" onClose={onClose}>
      <form
        className="flex flex-col gap-4"
        onSubmit={submit}
        aria-busy={pending}
      >
        <p className="text-sm text-muted-foreground">
          Add a batch to today&apos;s production queue ({today}).
        </p>
        <fieldset disabled={pending} className="flex flex-col gap-4">
          <Field label="Batch name">
            <input
              name="name"
              className={inputClass}
              placeholder="Product or prep batch"
              required
              maxLength={120}
            />
          </Field>

          <Field label="Portions">
            <input
              name="portions"
              className={inputClass}
              type="number"
              placeholder="24"
              min="1"
              step="1"
              required
            />
          </Field>

          <Button type="submit">
            {pending ? "Saving…" : "Save batch"}
          </Button>
        </fieldset>
        {feedback && (
          <p className="text-sm text-destructive" role="alert">
            {feedback}
          </p>
        )}
      </form>
    </Modal>
  );
}
