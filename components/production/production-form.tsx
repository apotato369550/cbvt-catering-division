"use client";

import { useState, useTransition, type FormEvent } from "react";

import { Panel, Field, inputClass } from "@/components/kitchen-shell";
import { logProduction } from "@/modules/production/actions";

type ProductionFormProps = {
  onSaved: () => void;
};

function todayInManila() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const value = (type: "year" | "month" | "day") =>
    parts.find((part) => part.type === type)?.value;
  return `${value("year")}-${value("month")}-${value("day")}`;
}

export function ProductionForm({ onSaved }: ProductionFormProps) {
  const [productionDate, setProductionDate] = useState(todayInManila);
  const [name, setName] = useState("");
  const [portions, setPortions] = useState("");
  const [notes, setNotes] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    portions?: string;
  }>({});
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const nameError = name.trim() ? undefined : "Batch name is required.";
    const numericPortions = Number(portions);
    const portionsError =
      portions.trim() &&
      Number.isInteger(numericPortions) &&
      numericPortions > 0 &&
      numericPortions <= 2_147_483_647
        ? undefined
        : "Portions must be a positive whole number.";
    setFieldErrors({ name: nameError, portions: portionsError });
    if (nameError || portionsError) {
      setFeedback(null);
      return;
    }

    setFeedback(null);
    startTransition(async () => {
      try {
        const result = await logProduction({
          productionDate,
          name,
          portions: Number(portions),
          notes,
        });
        if (!result.ok) {
          setFeedback({ ok: false, message: result.error });
          return;
        }

        setProductionDate(todayInManila());
        setName("");
        setPortions("");
        setNotes("");
        setFeedback({ ok: true, message: "Production record added." });
        onSaved();
      } catch {
        setFeedback({
          ok: false,
          message: "Could not save production. Try again.",
        });
      }
    });
  }

  return (
    <Panel className="border-accent/30">
      <h3 className="font-serif text-xl font-bold">Rapid entry</h3>

      <p className="mt-2 text-sm text-muted-foreground">
        Capture one batch at a time, then add another without leaving the
        workflow.
      </p>

      <form onSubmit={submit} className="mt-5" aria-busy={pending}>
        <fieldset disabled={pending} className="flex flex-col gap-4">
          <Field label="Production date">
            <input
              type="date"
              required
              value={productionDate}
              onChange={(event) => {
                setProductionDate(event.target.value);
                setFeedback(null);
              }}
              className={inputClass}
            />
          </Field>

          <Field label="Product / batch">
            <input
              name="name"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setFieldErrors((current) => ({ ...current, name: undefined }));
                setFeedback(null);
              }}
              aria-invalid={Boolean(fieldErrors.name)}
              className={inputClass}
              placeholder="e.g. Sauce base"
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

          <Field label="Quantity">
            <input
              type="number"
              min="1"
              step="1"
              value={portions}
              onChange={(event) => {
                setPortions(event.target.value);
                setFieldErrors((current) => ({
                  ...current,
                  portions: undefined,
                }));
                setFeedback(null);
              }}
              aria-invalid={Boolean(fieldErrors.portions)}
              className={inputClass}
              placeholder="24"
            />
            {fieldErrors.portions && (
              <span
                className="text-xs normal-case text-destructive"
                role="alert"
              >
                {fieldErrors.portions}
              </span>
            )}
          </Field>

          <Field label="Notes">
            <textarea
              value={notes}
              onChange={(event) => {
                setNotes(event.target.value);
                setFeedback(null);
              }}
              className={`${inputClass} min-h-24`}
              placeholder="Optional preparation note"
            />
          </Field>

          <button
            type="submit"
            className="rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-accent-foreground hover:brightness-95 disabled:opacity-60"
          >
            {pending ? "Saving…" : "Save production"}
          </button>
        </fieldset>

        {feedback && (
          <p
            className={`mt-3 rounded-lg px-4 py-3 text-sm ${feedback.ok ? "bg-accent/15 text-accent-foreground" : "text-destructive"}`}
            role={feedback.ok ? "status" : "alert"}
          >
            {feedback.message}
          </p>
        )}
      </form>
    </Panel>
  );
}
