import { useState, useTransition, type FormEvent } from "react";

import { Modal, Field, inputClass } from "@/components/kitchen-shell";
import { logProduction } from "@/modules/production/actions";

type ProductionModalProps = {
  open: boolean;
  onClose: () => void;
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

export function ProductionModal({
  open,
  onClose,
  onSaved,
}: ProductionModalProps) {
  const [productionDate, setProductionDate] = useState(todayInManila);
  const [name, setName] = useState("");
  const [portions, setPortions] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    portions?: string;
  }>({});
  const [pending, startTransition] = useTransition();

  if (!open) return null;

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
    if (nameError || portionsError) return;

    setError("");
    startTransition(async () => {
      try {
        const result = await logProduction({
          productionDate,
          name,
          portions: Number(portions),
          notes,
        });
        if (!result.ok) {
          setError(result.error);
          return;
        }

        setProductionDate(todayInManila());
        setName("");
        setPortions("");
        setNotes("");
        onSaved();
        onClose();
      } catch {
        setError("Could not save production. Try again.");
      }
    });
  }

  return (
    <Modal title="Log production batch" onClose={onClose}>
      <form onSubmit={submit} aria-busy={pending}>
        <fieldset disabled={pending} className="flex flex-col gap-4">
          <Field label="Production date">
            <input
              type="date"
              required
              value={productionDate}
              onChange={(event) => {
                setProductionDate(event.target.value);
                setError("");
              }}
              className={inputClass}
            />
          </Field>

          <Field label="Batch name">
            <input
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setFieldErrors((current) => ({ ...current, name: undefined }));
                setError("");
              }}
              aria-invalid={Boolean(fieldErrors.name)}
              className={inputClass}
              placeholder="Product or prep batch"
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

          <Field label="Portions">
            <input
              min="1"
              step="1"
              value={portions}
              onChange={(event) => {
                setPortions(event.target.value);
                setFieldErrors((current) => ({
                  ...current,
                  portions: undefined,
                }));
                setError("");
              }}
              aria-invalid={Boolean(fieldErrors.portions)}
              className={inputClass}
              type="number"
              placeholder="0"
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
                setError("");
              }}
              className={`${inputClass} min-h-24`}
              placeholder="Optional preparation note"
            />
          </Field>

          <button
            type="submit"
            className="rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-accent-foreground hover:brightness-95 disabled:opacity-60"
          >
            {pending ? "Saving…" : "Save batch"}
          </button>
        </fieldset>

        {error && (
          <p className="mt-3 text-sm text-destructive" role="alert">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}
