import { DomainError } from "../../lib/result";
import { Prisma } from "@/generated/prisma/client";
import { MATERIAL_CATEGORIES, MOVEMENT_TYPES } from "./types";
import * as repo from "./repository";
import type {
  InventoryPeriod,
  MaterialItem,
  MaterialInput,
  MovementInput,
  ReceiptLine,
  WasteRates,
  UpdateMaterialInput,
  MovementItem,
} from "./types";

function validateMaterialInput(input: MaterialInput): {
  name: string;
  category: (typeof MATERIAL_CATEGORIES)[number];
  unit: string;
  reorderLevel: number | null;
} {
  const name = typeof input?.name === "string" ? input.name.trim() : "";
  const unit = typeof input?.unit === "string" ? input.unit.trim() : "";
  const category = MATERIAL_CATEGORIES.find(
    (candidate) => candidate === input?.category,
  );
  if (!name) throw new DomainError("Material name is required.");
  if (!category) {
    throw new DomainError("Select a valid material category.");
  }
  if (!unit) throw new DomainError("Unit is required.");
  if (
    input?.reorderLevel !== null &&
    (typeof input?.reorderLevel !== "number" ||
      !Number.isFinite(input.reorderLevel) ||
      input.reorderLevel < 0)
  ) {
    throw new DomainError("Reorder level must be zero or greater.");
  }
  return {
    name,
    category,
    unit,
    reorderLevel: input.reorderLevel,
  };
}

async function ensureUniqueName(name: string, currentId?: string) {
  if (await repo.materialNameExists(name, currentId)) {
    throw new DomainError("A material with this name already exists.");
  }
}

export async function addMaterial(input: MaterialInput): Promise<string> {
  const validated = validateMaterialInput(input);
  await ensureUniqueName(validated.name);
  try {
    const material = await repo.createMaterial(validated);
    return material.id;
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new DomainError("A material with this name already exists.");
    }
    throw error;
  }
}

export async function updateMaterial(
  input: UpdateMaterialInput,
): Promise<string> {
  const id = typeof input?.id === "string" ? input.id.trim() : "";
  if (!id) throw new DomainError("Material does not exist.");
  const existing = await repo.findMaterialForUpdate(id);
  if (!existing || existing.archivedAt)
    throw new DomainError("Material is not active.");

  const validated = validateMaterialInput(input);
  await ensureUniqueName(validated.name, id);
  try {
    const material = await repo.updateMaterial(id, validated);
    return material.id;
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new DomainError("A material with this name already exists.");
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      throw new DomainError("Material is not active.");
    }
    throw error;
  }
}

export async function listActiveMaterials(): Promise<MaterialItem[]> {
  const [materials, balances] = await Promise.all([
    repo.findActiveMaterials(),
    repo.sumQuantityByMaterial(),
  ]);

  return materials.map((m) => {
    const balance = balances.get(m.id) ?? 0;
    return {
      id: m.id,
      name: m.name,
      category: m.category,
      unit: m.unit,
      reorderLevel: m.reorderLevel,
      balance,
      isLow: m.reorderLevel !== null && balance <= m.reorderLevel,
    };
  });
}

export const listMaterials = listActiveMaterials;

export async function createMaterial(input: MaterialInput): Promise<void> {
  await addMaterial(input);
}

export async function archiveMaterial(id: string): Promise<void> {
  const materialId = typeof id === "string" ? id.trim() : "";
  if (!materialId) {
    throw new DomainError("Select a material to remove.");
  }
  if (!(await repo.markMaterialArchived(materialId, new Date()))) {
    throw new DomainError(
      "This material was already removed or no longer exists.",
    );
  }
}

export async function getLowStock(): Promise<MaterialItem[]> {
  return (await listActiveMaterials()).filter((material) => material.isLow);
}

export async function listRecentMovements(limit = 20): Promise<MovementItem[]> {
  const rows = await repo.findRecentMovements(limit);
  return rows.map((row) => ({
    id: row.id,
    materialName: row.material.name,
    type: row.type as MovementItem["type"],
    quantity: row.quantity,
    note: row.note,
    recordedBy: row.createdBy.name,
    occurredAt: row.occurredAt,
  }));
}

async function wasteRate(start: Date, end: Date): Promise<number | null> {
  const counts = await repo.countWasteMovements(start, end);
  const total = counts.reduce((sum, row) => sum + row._count._all, 0);
  const waste = counts.find((row) => row.type === "WASTE")?._count._all ?? 0;
  return total === 0 ? null : waste / total;
}

export async function getWasteRate({
  start,
  end,
}: InventoryPeriod): Promise<WasteRates> {
  const duration = end.getTime() - start.getTime();
  const previousStart = new Date(start.getTime() - duration);
  if (!(duration > 0) || !Number.isFinite(previousStart.getTime())) {
    throw new DomainError(
      "Waste rate requires a valid start and end date in order",
    );
  }
  const [current, previous] = await Promise.all([
    wasteRate(start, end),
    wasteRate(previousStart, start),
  ]);
  return { current, previous };
}

export async function recordMovement(input: MovementInput): Promise<string> {
  const { materialId, type, quantity, createdById, note } = input;
  if (
    !MOVEMENT_TYPES.includes(type) ||
    !Number.isFinite(quantity) ||
    (type === "ADJUSTMENT" ? quantity === 0 : quantity <= 0)
  ) {
    throw new DomainError("Invalid movement type or quantity");
  }

  const delta =
    type === "CONSUMPTION" || type === "WASTE" ? -quantity : quantity;
  return repo.inTransaction(async (tx) => {
    const material = await repo.findMaterial(tx, materialId);
    if (!material || material.archivedAt)
      throw new DomainError("Material is not active");
    if (!(await repo.findActor(tx, createdById)))
      throw new DomainError("Actor does not exist");
    const balance = await repo.getBalance(tx, materialId);
    const nextBalance = balance + delta;
    if (type === "CONSUMPTION" && nextBalance < 0) {
      throw new DomainError("Not enough stock to log that quantity.");
    }
    if (!Number.isFinite(nextBalance) || nextBalance < 0) {
      throw new DomainError("Movement would leave an invalid stock balance");
    }
    const movement = await repo.appendMovement(tx, {
      materialId,
      type,
      quantity: delta,
      createdById,
      note,
    });
    return movement.id;
  });
}

export async function recordStockCount(
  materialId: string,
  countedQuantity: number,
  createdById: string,
  note?: string,
): Promise<string | null> {
  const id = typeof materialId === "string" ? materialId.trim() : "";
  if (!id) throw new DomainError("Select a material.");
  if (!Number.isFinite(countedQuantity) || countedQuantity < 0) {
    throw new DomainError("Enter a valid counted quantity.");
  }

  return repo.inTransaction(async (tx) => {
    const material = await repo.findMaterial(tx, id);
    if (!material || material.archivedAt)
      throw new DomainError("Material is not active");
    if (!(await repo.findActor(tx, createdById)))
      throw new DomainError("Actor does not exist");

    const balance = await repo.getBalance(tx, id);
    const adjustment = countedQuantity - balance;
    if (!Number.isFinite(adjustment)) {
      throw new DomainError("Enter a valid counted quantity.");
    }
    if (adjustment === 0) return null;

    const movement = await repo.appendMovement(tx, {
      materialId: id,
      type: "ADJUSTMENT",
      quantity: adjustment,
      createdById,
      note: note?.trim() || undefined,
    });
    return movement.id;
  });
}

export async function recordReceipt(
  poId: string,
  lines: readonly ReceiptLine[],
  transaction?: repo.InventoryTransaction,
): Promise<void> {
  const post = async (tx: repo.InventoryTransaction) => {
    if (await repo.findReceipt(tx, poId)) return;

    const actor = lines[0]?.createdById;
    if (!poId || !actor || !(await repo.findActor(tx, actor))) {
      throw new DomainError(
        "Receipt requires a purchase order, lines, and a valid actor",
      );
    }

    const quantities = new Map<string, number>();
    for (const line of lines) {
      const total = (quantities.get(line.materialId) ?? 0) + line.quantity;
      if (
        line.createdById !== actor ||
        line.quantity <= 0 ||
        !Number.isFinite(total)
      ) {
        throw new DomainError(
          "Receipt lines require positive quantities and the same actor",
        );
      }
      quantities.set(line.materialId, total);
    }
    for (const materialId of quantities.keys()) {
      if (!(await repo.findMaterial(tx, materialId)))
        throw new DomainError("Material does not exist");
    }

    let first = true;
    for (const [materialId, quantity] of quantities) {
      // A PO-wide key prevents duplicate posting even when concurrent payloads differ.
      await repo.appendMovement(tx, {
        ...(first ? { id: `po-receipt:${poId}` } : {}),
        purchaseOrderId: poId,
        materialId,
        quantity,
        type: "RECEIPT",
        createdById: actor,
      });
      first = false;
    }
  };

  if (transaction) await post(transaction);
  else await repo.inTransaction(post);
}
