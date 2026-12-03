"use client";

import { useState } from "react";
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
// Client components import VALUES from types.ts, never from the module's index.ts.
// (index.ts pulls in the database code, which must stay on the server.)
import { MATERIAL_CATEGORIES } from "@/modules/inventory/types";
import { addMaterial, updateMaterial } from "@/modules/inventory/actions";

const quantity = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

export default function InventoryClient({
  materials,
}: {
  materials: MaterialItem[];
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<MaterialItem | null>(null);
  const [addName, setAddName] = useState("");
  const [addCategory, setAddCategory] =
    useState<(typeof MATERIAL_CATEGORIES)[number]>("Produce");
  const [addUnit, setAddUnit] = useState("");
  const [addReorderLevel, setAddReorderLevel] = useState("");
  const [editName, setEditName] = useState("");
  const [editCategory, setEditCategory] =
    useState<(typeof MATERIAL_CATEGORIES)[number]>("Produce");
  const [editUnit, setEditUnit] = useState("");
  const [editReorderLevel, setEditReorderLevel] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const router = useRouter();

  function openEdit(material: MaterialItem) {
    setEditing(material);
    setEditName(material.name);
    setEditCategory(material.category as (typeof MATERIAL_CATEGORIES)[number]);
    setEditUnit(material.unit);
    setEditReorderLevel(material.reorderLevel?.toString() ?? "");
    setError("");
  }

  function closeEdit() {
    setEditing(null);
    setError("");
  }

  function parseReorderLevel(value: string) {
    if (!value.trim()) return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : Number.NaN;
  }

  async function handleAdd() {
    setSaving(true);
    setError("");
    const result = await addMaterial({
      name: addName,
      category: addCategory,
      unit: addUnit,
      reorderLevel: parseReorderLevel(addReorderLevel),
    });
    setSaving(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setAddName("");
    setAddCategory("Produce");
    setAddUnit("");
    setAddReorderLevel("");
    router.refresh();
  }

  async function handleEdit() {
    if (!editing) return;
    setSaving(true);
    setError("");
    const result = await updateMaterial({
      id: editing.id,
      name: editName,
      category: editCategory,
      unit: editUnit,
      reorderLevel: parseReorderLevel(editReorderLevel),
    });
    setSaving(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    closeEdit();
    router.refresh();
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
          <div className="mt-5 flex flex-col gap-4">
            <Field label="Material name">
              <input
                className={inputClass}
                placeholder="e.g. Coconut milk"
                value={addName}
                onChange={(event) => setAddName(event.target.value)}
              />
            </Field>
            <Field label="Category">
              <select
                className={inputClass}
                value={addCategory}
                onChange={(event) =>
                  setAddCategory(
                    event.target.value as (typeof MATERIAL_CATEGORIES)[number],
                  )
                }
              >
                {MATERIAL_CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Unit">
              <input
                className={inputClass}
                placeholder="kg, cans, bunches"
                value={addUnit}
                onChange={(event) => setAddUnit(event.target.value)}
              />
            </Field>
            <Field label="Reorder level (optional)">
              <input
                className={inputClass}
                type="number"
                min="0"
                step="any"
                placeholder="e.g. 10"
                value={addReorderLevel}
                onChange={(event) => setAddReorderLevel(event.target.value)}
              />
            </Field>
            {error && !editing && (
              <p
                className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                role="alert"
              >
                {error}
              </p>
            )}
            <Button onClick={handleAdd}>
              {saving ? "Saving..." : "Add material"}
            </Button>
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
                  <button
                    className="text-xs font-semibold"
                    onClick={() => openEdit(m)}
                  >
                    Edit
                  </button>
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

      {editing && (
        <Modal title="Edit material" onClose={closeEdit}>
          <div className="flex flex-col gap-4">
            <Field label="Material name">
              <input
                className={inputClass}
                value={editName}
                onChange={(event) => setEditName(event.target.value)}
              />
            </Field>
            <Field label="Category">
              <select
                className={inputClass}
                value={editCategory}
                onChange={(event) =>
                  setEditCategory(
                    event.target.value as (typeof MATERIAL_CATEGORIES)[number],
                  )
                }
              >
                {MATERIAL_CATEGORIES.map((category) => (
                  <option key={category}>{category}</option>
                ))}
              </select>
            </Field>
            <Field label="Unit">
              <input
                className={inputClass}
                value={editUnit}
                onChange={(event) => setEditUnit(event.target.value)}
              />
            </Field>
            <Field label="Reorder level (optional)">
              <input
                className={inputClass}
                type="number"
                min="0"
                step="any"
                value={editReorderLevel}
                onChange={(event) => setEditReorderLevel(event.target.value)}
              />
            </Field>
            {error && (
              <p
                className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                role="alert"
              >
                {error}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button onClick={closeEdit}>Cancel</Button>
              <Button onClick={handleEdit}>
                {saving ? "Saving..." : "Save changes"}
              </Button>
            </div>
          </div>
        </Modal>
      )}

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
