import { db } from "@/lib/db";
import type { MaterialInput, MovementInput } from "./types";

export function findActiveMaterials() {
  return db.material.findMany({
    where: { archivedAt: null },
    orderBy: { name: "asc" },
  });
}

export async function materialNameExists(
  name: string,
  excludeId?: string,
): Promise<boolean> {
  const rows = await db.$queryRaw<{ id: string }[]>`
    SELECT "id" FROM "Material"
    WHERE "name" = ${name} COLLATE NOCASE
      AND (${excludeId ?? null} IS NULL OR "id" != ${excludeId ?? null})
    LIMIT 1
  `;
  return rows.length > 0;
}

export function findMaterialForUpdate(id: string) {
  return db.material.findUnique({
    where: { id },
    select: { id: true, name: true, archivedAt: true },
  });
}

export function createMaterial(data: MaterialInput) {
  return db.material.create({ data, select: { id: true } });
}

export function updateMaterial(id: string, data: MaterialInput) {
  return db.material.update({
    where: { id },
    data,
    select: { id: true },
  });
}

export async function markMaterialArchived(id: string, archivedAt: Date) {
  const { count } = await db.material.updateMany({
    where: { id, archivedAt: null },
    data: { archivedAt },
  });
  return count === 1;
}

// Stock balance = sum of every movement (receipts are +, consumption and waste are -).
export async function sumQuantityByMaterial() {
  const rows = await db.stockMovement.groupBy({
    by: ["materialId"],
    _sum: { quantity: true },
  });
  return new Map(rows.map((r) => [r.materialId, r._sum.quantity ?? 0]));
}

export function inTransaction<T>(
  work: (tx: InventoryTransaction) => Promise<T>,
) {
  return db.$transaction(work);
}

export type InventoryTransaction = Pick<
  typeof db,
  "material" | "stockMovement" | "user"
>;

export function findMaterial(tx: InventoryTransaction, id: string) {
  return tx.material.findUnique({
    where: { id },
    select: { archivedAt: true },
  });
}

export function findActor(tx: InventoryTransaction, id: string) {
  return tx.user.findUnique({ where: { id }, select: { id: true } });
}

export async function getBalance(tx: InventoryTransaction, materialId: string) {
  const result = await tx.stockMovement.aggregate({
    where: { materialId },
    _sum: { quantity: true },
  });
  return result._sum.quantity ?? 0;
}

export function findReceipt(tx: InventoryTransaction, purchaseOrderId: string) {
  return tx.stockMovement.findFirst({
    where: { purchaseOrderId, type: "RECEIPT" },
    select: { id: true },
  });
}

export function appendMovement(
  tx: InventoryTransaction,
  data: MovementInput & { id?: string; purchaseOrderId?: string },
) {
  return tx.stockMovement.create({ data, select: { id: true } });
}

export function countWasteMovements(start: Date, end: Date) {
  return db.stockMovement.groupBy({
    by: ["type"],
    where: {
      occurredAt: { gte: start, lt: end },
      type: { in: ["CONSUMPTION", "WASTE"] },
    },
    _count: { _all: true },
  });
}

export function findRecentMovements(limit = 20) {
  return db.stockMovement.findMany({
    take: limit,
    orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
    select: {
      id: true,
      type: true,
      quantity: true,
      note: true,
      occurredAt: true,
      material: { select: { name: true } },
      createdBy: { select: { name: true } },
    },
  });
}
