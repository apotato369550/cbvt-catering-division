 "use client";

import { useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { Field, Modal, inputClass } from "@/components/kitchen-shell";
import { logProduction } from "@/modules/production/actions";
import {
  logStockCountAction,
  logWasteAction,
} from "@/modules/inventory/actions";
import type { MaterialItem } from "@/modules/inventory/types";

type ActivityType = "production" | "waste" | "stock";

type ActivityModalProps = {
  open: boolean;
  onClose: () => void;
  materials: MaterialItem[];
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

export function ActivityModal({
  open,
  onClose,
  materials,
}: ActivityModalProps) {
  const router = useRouter();
  const savingRef = useRef(false);
  const [activityType, setActivityType] = useState<ActivityType>("production");
  const [productionDate, setProductionDate] = useState(todayInManila);
  const [batchName, setBatchName] = useState("");
  const [portions, setPortions] = useState("");
  const [materialId, setMaterialId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  if (!open) return null;

  function close() {
    if (savingRef.current) return;
    setError("");
    onClose();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingRef.current) return;

    setError("");

    if (activityType === "production") {
      const portionsNumber = Number(portions);
      if (!batchName.trim()) {
        setError("Batch name is required.");
        return;
      }
      if (!Number.isInteger(portionsNumber) || portionsNumber <= 0) {
        setError("Portions must be greater than zero.");
        return;
      }

      savingRef.current = true;
      startTransition(async () => {
        try {
          const result = await logProduction({
            productionDate,
            name: batchName,
            portions: portionsNumber,
            notes: note,
          });
          if (!result.ok) {
            setError(result.error);
            return;
          }
          resetAndClose();
        } catch {
          setError("Could not save production. Try again.");
        } finally {
          savingRef.current = false;
        }
      });
      return;
    }

    if (!materialId) {
      setError("Select a material.");
      return;
    }
    const quantityNumber = Number(quantity);
    if (!Number.isFinite(quantityNumber) || quantityNumber < 0) {
      setError(
        activityType === "waste"
          ? "Enter a waste quantity greater than zero."
          : "Enter a valid counted quantity.",
      );
      return;
    }
    if (activityType === "waste" && quantityNumber <= 0) {
      setError("Enter a waste quantity greater than zero.");
      return;
    }

    savingRef.current = true;
    startTransition(async () => {
      try {
        const result =
          activityType === "waste"
            ? await logWasteAction({
                materialId,
                quantity: quantityNumber,
                note,
              })
            : await logStockCountAction({
                materialId,
                countedQuantity: quantityNumber,
                note,
              });
        if (!result.ok) {
          setError(result.error);
          return;
        }
        resetAndClose();
      } catch {
        setError("Could not save the inventory activity. Try again.");
      } finally {
        savingRef.current = false;
      }
    });
  }

  function resetAndClose() {
    setProductionDate(todayInManila());
    setBatchName("");
    setPortions("");
    setMaterialId("");
    setQuantity("");
    setNote("");
    setError("");
    router.refresh();
    onClose();
  }

  return (
    <Modal title="Log kitchen activity" onClose={close}>
      <form onSubmit={submit} aria-busy={pending}>
        <fieldset disabled={pending} className="flex flex-col gap-4">
          <Field label="Activity type">
            <select
              value={activityType}
              onChange={(event) => {
                setActivityType(event.target.value as ActivityType);
                setError("");
                setMaterialId("");
                setQuantity("");
              }}
              className={inputClass}
            >
              <option value="production">Production batch</option>
              <option value="waste">Waste record</option>
              <option value="stock">Stock count</option>
            </select>
          </Field>

          {activityType === "production" ? (
            <>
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
                  required
                  value={batchName}
                  onChange={(event) => {
                    setBatchName(event.target.value);
                    setError("");
                  }}
                  className={inputClass}
                  placeholder="Product or prep batch"
                />
              </Field>
              <Field label="Portions">
                <input
                  type="number"
                  required
                  min="1"
                  step="1"
                  value={portions}
                  onChange={(event) => {
                    setPortions(event.target.value);
                    setError("");
                  }}
                  className={inputClass}
                  placeholder="0"
                />
              </Field>
            </>
          ) : (
            <>
              <Field label="Material">
                <select
                  required
                  value={materialId}
                  onChange={(event) => {
                    setMaterialId(event.target.value);
                    setError("");
                  }}
                  className={inputClass}
                >
                  <option value="">Select an active material</option>
                  {materials.map((material) => (
                    <option key={material.id} value={material.id}>
                      {material.name} ({material.unit})
                    </option>
                  ))}
                </select>
              </Field>
              <Field
                label={
                  activityType === "waste"
                    ? "Waste quantity"
                    : "Counted quantity"
                }
              >
                <input
                  type="number"
                  required
                  min="0"
                  step="any"
                  value={quantity}
                  onChange={(event) => {
                    setQuantity(event.target.value);
                    setError("");
                  }}
                  className={inputClass}
                  placeholder="0"
                />
              </Field>
            </>
          )}

          <Field label="Notes">
            <textarea
              value={note}
              onChange={(event) => {
                setNote(event.target.value);
                setError("");
              }}
              className={`${inputClass} min-h-24`}
              placeholder={
                activityType === "production"
                  ? "Optional preparation note"
                  : "Optional activity note"
              }
            />
          </Field>

          <button
            type="submit"
            disabled={pending}
            className="rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-accent-foreground hover:brightness-95 disabled:opacity-60"
          >
            {pending ? "Saving…" : "Save activity"}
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
