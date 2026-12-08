"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";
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
import type { MaterialItem, MovementItem } from "@/modules/inventory/types";
import {
  addMaterial,
  archiveMaterialAction,
  logConsumptionAction,
  updateMaterial,
} from "@/modules/inventory/actions";
// Client components import VALUES from types.ts, never from the module's index.ts.
// (index.ts pulls in the database code, which must stay on the server.)
import {
  MATERIAL_CATEGORIES,
  type MaterialCategory,
} from "@/modules/inventory/types";

const quantity = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const movementDate = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Manila",
  month: "short",
  day: "2-digit",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

function movementLabel(type: MovementItem["type"]) {
  return type.charAt(0) + type.slice(1).toLowerCase();
}

function parseReorderLevel(value: string): number | null {
  if (!value.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

function isMaterialCategory(value: string): value is MaterialCategory {
  return MATERIAL_CATEGORIES.some((category) => category === value);
}

export default function InventoryClient({
  materials,
  movements,
}: {
  materials: MaterialItem[];
  movements: MovementItem[];
}) {
  const router = useRouter();
  const savingRef = useRef(false);
  const archivingRef = useRef(false);
  const consumptionRef = useRef(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<MaterialItem | null>(null);
  const [addName, setAddName] = useState("");
  const [addCategory, setAddCategory] = useState<MaterialCategory | "">("");
  const [addUnit, setAddUnit] = useState("");
  const [addReorderLevel, setAddReorderLevel] = useState("");
  const [addError, setAddError] = useState("");
  const [addMessage, setAddMessage] = useState("");
  const [editName, setEditName] = useState("");
  const [editCategory, setEditCategory] = useState<MaterialCategory>("Produce");
  const [editUnit, setEditUnit] = useState("");
  const [editReorderLevel, setEditReorderLevel] = useState("");
  const [editError, setEditError] = useState("");
  const [saving, setSaving] = useState(false);
  const [archivePending, startArchiveTransition] = useTransition();
  const [archiveFeedback, setArchiveFeedback] = useState<{
    text: string;
    error: boolean;
  } | null>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<MaterialCategory | "">("");
  const [consumptionPending, startConsumptionTransition] = useTransition();
  const [consumptionError, setConsumptionError] = useState<string | null>(null);
  const [consumptionSaved, setConsumptionSaved] = useState(false);

  const normalizedSearch = search.trim().toLowerCase();
  const visibleMaterials = materials.filter(
    (material) =>
      material.name.toLowerCase().includes(normalizedSearch) &&
      (!category || material.category === category),
  );

  function openEdit(material: MaterialItem) {
    setEditing(material);
    setEditName(material.name);
    setEditCategory(
      MATERIAL_CATEGORIES.find((category) => category === material.category) ??
        "Produce",
    );
    setEditUnit(material.unit);
    setEditReorderLevel(material.reorderLevel?.toString() ?? "");
    setEditError("");
  }

  function closeEdit() {
    if (savingRef.current) return;
    setEditing(null);
    setEditError("");
  }

  async function handleAddMaterial(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingRef.current) return;

    if (!isMaterialCategory(addCategory)) {
      setAddError("Select a valid material category.");
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setAddError("");
    setAddMessage("");

    try {
      const result = await addMaterial({
        name: addName,
        category: addCategory,
        unit: addUnit,
        reorderLevel: parseReorderLevel(addReorderLevel),
      });
      if (!result.ok) {
        setAddError(result.error);
        return;
      }

      setAddName("");
      setAddCategory("");
      setAddUnit("");
      setAddReorderLevel("");
      setAddMessage("Material added to the catalog.");
      router.refresh();
    } catch {
      setAddError("Unable to save material. Please try again.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  async function handleEditMaterial(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing || savingRef.current) return;

    savingRef.current = true;
    setSaving(true);
    setEditError("");

    try {
      const result = await updateMaterial({
        id: editing.id,
        name: editName,
        category: editCategory,
        unit: editUnit,
        reorderLevel: parseReorderLevel(editReorderLevel),
      });
      if (!result.ok) {
        setEditError(result.error);
        return;
      }

      setEditing(null);
      router.refresh();
    } catch {
      setEditError("Unable to update material. Please try again.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  function confirmRemove(material: MaterialItem) {
    if (
      archivePending ||
      archivingRef.current ||
      !window.confirm(
        `Remove “${material.name}” from active materials? It will no longer appear in lists or dropdowns. Past stock movements and purchase orders will stay intact.`,
      )
    )
      return;

    archivingRef.current = true;
    setArchiveFeedback(null);
    startArchiveTransition(async () => {
      try {
        const result = await archiveMaterialAction(material.id);
        if (!result.ok) {
          setArchiveFeedback({ text: result.error, error: true });
          return;
        }

        setArchiveFeedback({
          text: `${material.name} removed from active materials.`,
          error: false,
        });
        router.refresh();
      } catch {
        setArchiveFeedback({
          text: "Could not confirm the material was removed. Refresh before trying again.",
          error: true,
        });
      } finally {
        archivingRef.current = false;
      }
    });
  }

  function openConsumption() {
    setConsumptionError(null);
    setConsumptionSaved(false);
    setOpen(true);
  }

  function submitConsumption(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (consumptionRef.current) return;
    const formData = new FormData(event.currentTarget);
    const materialId = formData.get("materialId");
    if (typeof materialId !== "string" || !materialId.trim()) {
      setConsumptionError("Select a material.");
      return;
    }

    const quantityValue = formData.get("quantity");
    const requestedQuantity =
      typeof quantityValue === "string" ? Number(quantityValue) : Number.NaN;
    if (!Number.isFinite(requestedQuantity) || requestedQuantity <= 0) {
      setConsumptionError("Enter a quantity greater than zero.");
      return;
    }

    consumptionRef.current = true;
    setConsumptionError(null);
    startConsumptionTransition(async () => {
      try {
        const result = await logConsumptionAction(formData);
        if (!result.ok) {
          setConsumptionError(result.error);
          return;
        }
        setOpen(false);
        setConsumptionSaved(true);
        router.refresh();
      } catch {
        setConsumptionError(
          "Could not confirm the save. Refresh and check the balance before retrying.",
        );
      } finally {
        consumptionRef.current = false;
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
          <form
            className="mt-5 flex flex-col gap-4"
            onSubmit={handleAddMaterial}
            aria-busy={saving}
          >
            <fieldset disabled={saving} className="flex flex-col gap-4">
              <Field label="Material name">
                <input
                  className={inputClass}
                  placeholder="e.g. Coconut milk"
                  value={addName}
                  onChange={(event) => setAddName(event.target.value)}
                  required
                />
              </Field>
              <Field label="Category">
                <select
                  className={inputClass}
                  value={addCategory}
                  onChange={(event) => {
                    const value = event.target.value;
                    setAddCategory(isMaterialCategory(value) ? value : "");
                  }}
                  required
                >
                  <option value="" disabled>
                    Choose a category
                  </option>
                  {MATERIAL_CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Unit">
                <input
                  className={inputClass}
                  placeholder="kg, cans, bunches"
                  value={addUnit}
                  onChange={(event) => setAddUnit(event.target.value)}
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
                  value={addReorderLevel}
                  onChange={(event) => setAddReorderLevel(event.target.value)}
                />
              </Field>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-accent-foreground hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving ? "Saving..." : "Add material"}
              </button>
            </fieldset>
            {addError && (
              <p className="text-sm text-destructive" role="alert">
                {addError}
              </p>
            )}
            {addMessage && (
              <p className="text-sm text-accent-foreground" role="status">
                {addMessage}
              </p>
            )}
          </form>
        </Panel>

        <Panel>
          <div className="mb-5">
            <div className="mb-3">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">
                Catalog
              </p>
              <h3 className="font-serif text-xl font-bold">
                Kitchen materials
              </h3>
            </div>
            <fieldset className="flex min-w-0 flex-wrap items-end gap-3">
              <legend className="sr-only">Catalog filters</legend>
              <div className="min-w-0 flex-[1_1_12rem]">
                <Field label="Search materials">
                  <input
                    type="search"
                    className={`${inputClass} min-w-0`}
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </Field>
              </div>
              <div className="min-w-0 flex-[1_1_9rem]">
                <Field label="Category">
                  <select
                    className={`${inputClass} min-w-0`}
                    value={category}
                    onChange={(event) => {
                      const value = event.target.value;
                      setCategory(
                        value === "" || isMaterialCategory(value) ? value : "",
                      );
                    }}
                  >
                    <option value="">All categories</option>
                    {MATERIAL_CATEGORIES.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <button
                type="button"
                className="rounded-lg border border-border px-3 py-3 text-xs font-semibold hover:bg-muted"
                onClick={() => {
                  setSearch("");
                  setCategory("");
                }}
              >
                Clear filters
              </button>
            </fieldset>
          </div>

          {archivePending && (
            <p role="status" className="mb-3 text-sm">
              Removing material…
            </p>
          )}
          {archiveFeedback && (
            <p
              role={archiveFeedback.error ? "alert" : "status"}
              className={`mb-3 text-sm ${archiveFeedback.error ? "text-destructive" : "text-muted-foreground"}`}
            >
              {archiveFeedback.text}
            </p>
          )}
          <div role="status">
            {visibleMaterials.length === 0 && (
              <p className="py-6 text-sm text-muted-foreground">
                {materials.length === 0
                  ? "No materials yet. Add one to get started."
                  : "No materials match your filters."}
              </p>
            )}
          </div>

          {visibleMaterials.map((material) => (
            <Row key={material.id}>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold">{material.name}</p>
                  {material.isLow && (
                    <span className="rounded-full bg-destructive/10 px-2 py-1 text-xs font-bold text-destructive">
                      Low stock
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {material.category} · {material.unit}
                </p>
              </div>
              <div className="flex items-center gap-4">
                <p className="text-sm font-semibold">
                  {quantity.format(material.balance)} {material.unit}
                </p>
                <div className="flex gap-2">
                  <button
                    className="text-xs font-semibold"
                    onClick={() => openEdit(material)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${material.name}`}
                    disabled={archivePending}
                    onClick={() => confirmRemove(material)}
                    className="text-xs font-semibold text-destructive hover:underline disabled:opacity-60"
                  >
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
            {consumptionSaved && (
              <p role="status" className="mt-2 text-sm text-muted-foreground">
                Consumption logged.
              </p>
            )}
          </div>
          <PageNote>
            Removing a material hides it from active lists. Past stock movements
            and purchase orders stay intact.
          </PageNote>
        </Panel>
      </div>

      <Panel className="mt-6">
        <div className="mb-5">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">
            Latest activity
          </p>
          <h3 className="font-serif text-xl font-bold">
            Movement history
          </h3>
        </div>
        {movements.length === 0 ? (
          <p className="py-6 text-sm text-muted-foreground">
            No inventory movements recorded yet.
          </p>
        ) : (
          <div className="divide-y divide-border">
            {movements.map((movement) => (
              <article
                key={movement.id}
                className="grid gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold">
                      {movement.materialName}
                    </p>
                    <span className="rounded-full border border-border px-2 py-1 text-xs font-semibold">
                      {movementLabel(movement.type)}
                    </span>
                  </div>
                  {movement.note && (
                    <p className="mt-2 text-sm text-muted-foreground">
                      {movement.note}
                    </p>
                  )}
                  <p className="mt-2 text-xs text-muted-foreground">
                    Recorded by {movement.recordedBy}
                  </p>
                </div>
                <div className="sm:text-right">
                  <p
                    className={`text-sm font-bold ${
                      movement.quantity < 0
                        ? "text-destructive"
                        : "text-accent"
                    }`}
                  >
                    {movement.quantity > 0 ? "+" : ""}
                    {quantity.format(movement.quantity)}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {movementDate.format(movement.occurredAt)}
                  </p>
                </div>
              </article>
            ))}
          </div>
        )}
      </Panel>

      {editing && (
        <Modal title="Edit material" onClose={closeEdit}>
          <form
            className="flex flex-col gap-4"
            onSubmit={handleEditMaterial}
            aria-busy={saving}
          >
            <fieldset disabled={saving} className="flex flex-col gap-4">
              <Field label="Material name">
                <input
                  className={inputClass}
                  value={editName}
                  onChange={(event) => setEditName(event.target.value)}
                  required
                />
              </Field>
              <Field label="Category">
                <select
                  className={inputClass}
                  value={editCategory}
                  onChange={(event) => {
                    if (isMaterialCategory(event.target.value)) {
                      setEditCategory(event.target.value);
                    }
                  }}
                  required
                >
                  {MATERIAL_CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Unit">
                <input
                  className={inputClass}
                  value={editUnit}
                  onChange={(event) => setEditUnit(event.target.value)}
                  required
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
            </fieldset>
            {editError && (
              <p
                className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                role="alert"
              >
                {editError}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={closeEdit}
                disabled={saving}
                className="rounded-lg border border-border px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-accent-foreground hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving ? "Saving..." : "Save changes"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {open && (
        <Modal
          title="Log inventory consumption"
          onClose={() => {
            if (!consumptionPending && !consumptionRef.current) {
              setOpen(false);
            }
          }}
        >
          <form
            aria-label="Log inventory consumption"
            aria-busy={consumptionPending}
            onSubmit={submitConsumption}
          >
            <fieldset
              disabled={consumptionPending || materials.length === 0}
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
                  {materials.map((material) => (
                    <option key={material.id} value={material.id}>
                      {material.name} ({material.unit})
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Quantity used">
                <input
                  name="quantity"
                  className={inputClass}
                  type="number"
                  min="0"
                  step="any"
                  placeholder="0"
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
                disabled={consumptionPending || materials.length === 0}
                className="rounded-lg bg-accent px-4 py-3 text-sm font-semibold text-accent-foreground disabled:cursor-not-allowed disabled:opacity-60"
              >
                {consumptionPending ? "Saving…" : "Save consumption"}
              </button>
            </fieldset>
            {consumptionError && (
              <p role="alert" className="mt-3 text-sm text-destructive">
                {consumptionError}
              </p>
            )}
          </form>
        </Modal>
      )}
    </KitchenShell>
  );
}
