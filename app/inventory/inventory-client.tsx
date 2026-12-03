"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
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
import { addMaterial } from "@/modules/inventory/actions";
// Client components import VALUES from types.ts, never from the module's index.ts.
// (index.ts pulls in the database code, which must stay on the server.)
import { MATERIAL_CATEGORIES } from "@/modules/inventory/types";

const quantity = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

export default function InventoryClient({
  materials,
}: {
  materials: MaterialItem[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [unit, setUnit] = useState("");
  const [reorderLevel, setReorderLevel] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [formMessage, setFormMessage] = useState("");

  async function handleAddMaterial(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setFormError("");
    setFormMessage("");

    try {
      const result = await addMaterial({
        name,
        category,
        unit,
        reorderLevel: reorderLevel.trim() === "" ? null : Number(reorderLevel),
      });
      if (!result.ok) {
        setFormError(result.error);
        return;
      }

      setName("");
      setCategory("");
      setUnit("");
      setReorderLevel("");
      setFormMessage("Material added to the catalog.");
      router.refresh();
    } catch {
      setFormError("Unable to save material. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <KitchenShell
      title="Inventory"
      eyebrow="Raw materials"
      description="Maintain the kitchen material catalog and log daily consumption."
      action={
        <AddButton onClick={() => setOpen(true)}>Log consumption</AddButton>
      }
    >
      <div className="grid gap-6 xl:grid-cols-[.8fr_1.4fr]">
        <Panel className="border-accent/30">
          <h3 className="font-serif text-xl font-bold">Input new material</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            Add ingredients, packaging, or supplies to the catalog.
          </p>
          <form
            className="mt-5 flex flex-col gap-4"
            onSubmit={handleAddMaterial}
          >
            <Field label="Material name">
              <input
                className={inputClass}
                placeholder="e.g. Coconut milk"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
              />
            </Field>
            <Field label="Category">
              <select
                className={inputClass}
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                required
              >
                <option value="" disabled>
                  Choose a category
                </option>
                {MATERIAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Unit">
              <input
                className={inputClass}
                placeholder="kg, cans, bunches"
                value={unit}
                onChange={(event) => setUnit(event.target.value)}
                required
              />
            </Field>
            <Field label="Reorder level (optional)">
              <input
                className={inputClass}
                type="number"
                min="0"
                step="any"
                placeholder="Not tracked"
                value={reorderLevel}
                onChange={(event) => setReorderLevel(event.target.value)}
              />
            </Field>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-accent-foreground hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? "Saving..." : "Add material"}
            </button>
            {formError && (
              <p className="text-sm text-destructive" role="alert">
                {formError}
              </p>
            )}
            {formMessage && (
              <p className="text-sm text-accent-foreground" role="status">
                {formMessage}
              </p>
            )}
          </form>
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
            <Button onClick={() => setOpen(true)}>Log consumption</Button>
          </div>
          <PageNote>
            Removal prompts a warning before the placeholder record disappears.
          </PageNote>
        </Panel>
      </div>

      {open && (
        <Modal title="Log inventory consumption" onClose={() => setOpen(false)}>
          <div className="flex flex-col gap-4">
            <Field label="Material">
              <select className={inputClass}>
                {materials.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Quantity used">
              <input className={inputClass} type="number" placeholder="0" />
            </Field>
            <Field label="Note">
              <textarea
                className={`${inputClass} min-h-24`}
                placeholder="Service or prep note"
              />
            </Field>
            {/* TODO INV-16: save consumption */}
            <Button onClick={() => setOpen(false)}>Save consumption</Button>
          </div>
        </Modal>
      )}
    </KitchenShell>
  );
}
