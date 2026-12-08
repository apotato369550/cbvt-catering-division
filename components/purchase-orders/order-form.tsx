"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Button, Field, Panel, inputClass } from "@/components/kitchen-shell";
import type { MaterialItem } from "@/modules/inventory/types";
import type { SupplierOption } from "@/modules/purchase-orders/types";
import { createOrder } from "@/modules/purchase-orders/actions";

type OrderFormProps = {
  suppliers: SupplierOption[];
  materials: MaterialItem[];
  onCreated: () => void;
};

type ProductLine = {
  materialId: string;
  quantity: string;
};

export function OrderForm({ suppliers, materials, onCreated }: OrderFormProps) {
  const [supplier, setSupplier] = useState("");
  const [newSupplierName, setNewSupplierName] = useState("");
  const [lines, setLines] = useState<ProductLine[]>([
    { materialId: "", quantity: "" },
  ]);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [pending, startTransition] = useTransition();

  function updateLine(index: number, patch: Partial<ProductLine>) {
    setLines((current) =>
      current.map((line, lineIndex) =>
        lineIndex === index ? { ...line, ...patch } : line,
      ),
    );
    setFeedback(null);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setFeedback(null);

    startTransition(async () => {
      try {
        const result = await createOrder({
          ...(supplier === "__new__"
            ? { newSupplierName }
            : { supplierId: supplier }),
          lines: lines.map((line) => ({
            materialId: line.materialId,
            quantity: Number(line.quantity),
          })),
        });
        if (!result.ok) {
          setFeedback({ ok: false, message: result.error });
          return;
        }

        setSupplier("");
        setNewSupplierName("");
        setLines([{ materialId: "", quantity: "" }]);
        setFeedback({
          ok: true,
          message: `Purchase order ${result.data.poNumber} created.`,
        });
        onCreated();
      } catch {
        setFeedback({
          ok: false,
          message: "Could not create the purchase order. Try again.",
        });
      }
    });
  }

  return (
    <Panel className="border-accent/30">
      <h3 className="font-serif text-xl font-bold">Create purchase order</h3>

      <form onSubmit={submit} className="mt-5" aria-busy={pending}>
        <fieldset disabled={pending} className="flex min-w-0 flex-col gap-5">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Supplier">
              <select
                className={inputClass}
                value={supplier}
                onChange={(event) => {
                  setSupplier(event.target.value);
                  setFeedback(null);
                }}
                required
              >
                <option value="">Select a supplier</option>
                {suppliers.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name}
                  </option>
                ))}
                <option value="__new__">+ Add a new supplier</option>
              </select>
            </Field>

            {supplier === "__new__" && (
              <Field label="New supplier name">
                <input
                  className={inputClass}
                  value={newSupplierName}
                  onChange={(event) => {
                    setNewSupplierName(event.target.value);
                    setFeedback(null);
                  }}
                  maxLength={200}
                  required
                />
              </Field>
            )}
          </div>

          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <h4 className="text-sm font-bold">Product lines</h4>
              <button
                type="button"
                className="text-sm font-semibold text-accent-foreground"
                onClick={() =>
                  setLines((current) => [
                    ...current,
                    { materialId: "", quantity: "" },
                  ])
                }
              >
                + Add product line
              </button>
            </div>

            {lines.map((line, index) => (
              <div
                key={index}
                className="grid gap-3 rounded-xl border border-border p-3 md:grid-cols-[minmax(0,1fr)_10rem_auto]"
              >
                <Field label={`Product ${index + 1}`}>
                  <select
                    className={inputClass}
                    value={line.materialId}
                    onChange={(event) =>
                      updateLine(index, { materialId: event.target.value })
                    }
                    required
                  >
                    <option value="">Select an active material</option>
                    {materials.map((material) => (
                      <option key={material.id} value={material.id}>
                        {material.name} ({material.unit})
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Quantity">
                  <input
                    className={inputClass}
                    type="number"
                    min="0"
                    step="any"
                    value={line.quantity}
                    onChange={(event) =>
                      updateLine(index, { quantity: event.target.value })
                    }
                    required
                  />
                </Field>
                <button
                  type="button"
                  className="self-end rounded-lg border border-border px-3 py-3 text-sm font-semibold hover:bg-muted disabled:opacity-50"
                  aria-label={`Remove product line ${index + 1}`}
                  disabled={lines.length === 1}
                  onClick={() =>
                    setLines((current) =>
                      current.filter((_, lineIndex) => lineIndex !== index),
                    )
                  }
                >
                  Remove
                </button>
              </div>
            ))}

            {materials.length === 0 && (
              <p className="text-sm text-destructive" role="alert">
                There are no active inventory materials available.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit">
              {pending ? "Saving…" : "Create purchase order"}
            </Button>
            {feedback && (
              <p
                className={`text-sm ${feedback.ok ? "text-muted-foreground" : "text-destructive"}`}
                role={feedback.ok ? "status" : "alert"}
              >
                {feedback.message}
              </p>
            )}
          </div>
        </fieldset>
      </form>
    </Panel>
  );
}
