"use client";

import { useState, useTransition, type FormEvent } from "react";
import {
  AddButton,
  Button,
  Field,
  KitchenShell,
  Modal,
  PageNote,
  Panel,
  Row,
  inputClass,
} from "@/components/kitchen-shell";
import type { MaterialItem } from "@/modules/inventory";
import { logConsumptionAction } from "@/modules/inventory/actions";
// Client components import VALUES from types.ts, never from the module's index.ts.
// (index.ts pulls in the database code, which must stay on the server.)
import { MATERIAL_CATEGORIES } from "@/modules/inventory/types";

const quantity = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

export default function InventoryClient({
  materials,
}: {
  materials: MaterialItem[];
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  function openConsumption() {
    setError(null);
    setSaved(false);
    setOpen(true);
  }

  function submitConsumption(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const formData = new FormData(event.currentTarget);
    setError(null);
    startTransition(async () => {
      try {
        const result = await logConsumptionAction(formData);
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setOpen(false);
        setSaved(true);
      } catch {
        setError(
          "Could not confirm the save. Refresh and check the balance before retrying.",
        );
      }
    });
  }

  return (
    <KitchenShell
      title="Inventory"
      eyebrow="Raw materials"
      description="Maintain the kitchen material catalog and log daily consumption."
      action={<AddButton onClick={openConsumption}>Log consumption</AddButton>}
    >
      <div className="grid gap-6 xl:grid-cols-[.8fr_1.4fr]">
        <Panel className="border-accent/30">
          <h3 className="font-serif text-xl font-bold">Input new material</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            Add ingredients, packaging, or supplies to the catalog.
          </p>
          <div className="mt-5 flex flex-col gap-4">
            <Field label="Material name">
              <input className={inputClass} placeholder="e.g. Coconut milk" />
            </Field>
            <Field label="Category">
              <select className={inputClass}>
                {MATERIAL_CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Unit">
              <input className={inputClass} placeholder="kg, cans, bunches" />
            </Field>
            {/* TODO INV-12: save to the database */}
            <Button>Add material</Button>
          </div>
        </Panel>

        <Panel>
          <div className="mb-5 flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-muted-foreground">
                Catalog
              </p>
              <h3 className="font-serif text-xl font-bold">
                Kitchen materials
              </h3>
            </div>
            {/* TODO INV-15: search */}
            <input
              className={`${inputClass} max-w-44`}
              placeholder="Search materials"
            />
          </div>

          {materials.length === 0 && (
            <p className="py-6 text-sm text-muted-foreground">
              No materials yet. Add one to get started.
            </p>
          )}

          {materials.map((m) => (
            <Row key={m.id}>
              <div>
                <p className="text-sm font-semibold">{m.name}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {m.category} · {m.unit}
                </p>
              </div>
              <div className="flex items-center gap-4">
                <p className="text-sm font-semibold">
                  {quantity.format(m.balance)} {m.unit}
                </p>
                <div className="flex gap-2">
                  {/* TODO INV-13: edit */}
                  <button className="text-xs font-semibold">Edit</button>
                  {/* TODO INV-14: archive */}
                  <button className="text-xs font-semibold text-destructive">
                    Remove
                  </button>
                </div>
              </div>
            </Row>
          ))}

          <div className="mt-5 border-t border-border pt-5">
            <h4 className="text-sm font-bold">Consumption log</h4>
            <p className="mt-1 text-sm text-muted-foreground">
              Log what was used during service without changing the catalog.
            </p>
            <Button onClick={openConsumption}>Log consumption</Button>
            {saved && (
              <p role="status" className="mt-2 text-sm text-muted-foreground">
                Consumption logged.
              </p>
            )}
          </div>
          <PageNote>
            Removal prompts a warning before the placeholder record disappears.
          </PageNote>
        </Panel>
      </div>

      {open && (
        <Modal
          title="Log inventory consumption"
          onClose={() => {
            if (!pending) setOpen(false);
          }}
        >
          <form
            aria-label="Log inventory consumption"
            aria-busy={pending}
            onSubmit={submitConsumption}
          >
            <fieldset
              disabled={pending || materials.length === 0}
              className="flex min-w-0 flex-col gap-4"
            >
              <Field label="Material">
                <select
                  name="materialId"
                  className={inputClass}
                  defaultValue=""
                  required
                >
                  <option value="" disabled>
                    {materials.length
                      ? "Select a material"
                      : "No active materials"}
                  </option>
                  {materials.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.unit})
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Quantity used">
                <input
                  name="quantity"
                  className={inputClass}
                  type="number"
                  min={0}
                  step="any"
                  required
                />
              </Field>
              <Field label="Note (optional)">
                <textarea
                  name="note"
                  className={`${inputClass} min-h-24`}
                  placeholder="Service or prep note"
                />
              </Field>
              <button
                type="submit"
                className="rounded-lg bg-accent px-4 py-3 text-sm font-semibold text-accent-foreground disabled:opacity-60"
              >
                {pending ? "Saving…" : "Save consumption"}
              </button>
            </fieldset>
            {error && (
              <p role="alert" className="mt-3 text-sm text-destructive">
                {error}
              </p>
            )}
          </form>
        </Modal>
      )}
    </KitchenShell>
  );
}
