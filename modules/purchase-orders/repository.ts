import { db } from "../../lib/db";
import type { OrderStatus } from "./types";

export function countOrdersByStatus(statuses: OrderStatus[]) {
  return db.purchaseOrder.count({ where: { status: { in: statuses } } });
}

export function findRecentOrders(limit: number) {
  return db.purchaseOrder.findMany({
    orderBy: [{ createdAt: "desc" }, { poNumber: "asc" }],
    take: limit,
    select: {
      poNumber: true,
      supplier: { select: { name: true } },
      status: true,
      expectedAt: true,
    },
  });
}

export function findOrders() {
  return db.purchaseOrder.findMany({
    include: {
      supplier: { select: { name: true } },
      approvedBy: { select: { name: true } },
      // Historical lines must still resolve names after a material is archived.
      lines: {
        select: { id: true, material: { select: { name: true } } },
        orderBy: { id: "asc" },
      },
    },
    orderBy: { poNumber: "desc" },
  });
}

export function findOrderApprovalState(id: string) {
  return db.purchaseOrder.findUnique({
    where: { id },
    select: {
      status: true,
      approvedById: true,
      approvedAt: true,
    },
  });
}

export function findOrderStatus(id: string) {
  return db.purchaseOrder.findUnique({
    where: { id },
    select: { status: true },
  });
}

export function saveOrderCancellation(id: string, previousStatus: OrderStatus) {
  return db.purchaseOrder.updateMany({
    where: { id, status: previousStatus },
    data: { status: "CANCELLED" },
  });
}

export function saveOrderApproval(id: string, approvedById: string) {
  return db.purchaseOrder.updateMany({
    where: {
      id,
      status: "AWAITING",
      approvedById: null,
      approvedAt: null,
    },
    data: { approvedById, approvedAt: new Date() },
  });
}

export function findSuppliers() {
  return db.supplier.findMany({
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
}

export type PurchaseOrderTransaction = Pick<
  typeof db,
  "purchaseOrder" | "supplier" | "material" | "stockMovement" | "user"
>;

export function inTransaction<T>(
  work: (tx: PurchaseOrderTransaction) => Promise<T>,
) {
  return db.$transaction((tx) => work(tx));
}

export function findOrderNumbers(tx: PurchaseOrderTransaction) {
  return tx.purchaseOrder.findMany({ select: { poNumber: true } });
}

export function findSupplier(tx: PurchaseOrderTransaction, supplierId: string) {
  return tx.supplier.findUnique({
    where: { id: supplierId },
    select: { id: true },
  });
}

export function findSupplierNames(tx: PurchaseOrderTransaction) {
  return tx.supplier.findMany({ select: { name: true } });
}

export function createSupplier(tx: PurchaseOrderTransaction, name: string) {
  return tx.supplier.create({
    data: { name },
    select: { id: true },
  });
}

export function createOrder(
  tx: PurchaseOrderTransaction,
  data: {
    poNumber: string;
    supplierId: string;
    createdById: string;
    lines: { materialId: string; quantity: number }[];
  },
) {
  return tx.purchaseOrder.create({
    data: {
      poNumber: data.poNumber,
      supplierId: data.supplierId,
      createdById: data.createdById,
      status: "AWAITING",
      lines: { create: data.lines },
    },
    select: { id: true, poNumber: true },
  });
}

export function findOrderDeliveryLines(
  tx: PurchaseOrderTransaction,
  id: string,
) {
  return tx.purchaseOrder.findUnique({
    where: { id },
    select: { lines: { select: { materialId: true, quantity: true } } },
  });
}

export function saveOrderUpdate(
  tx: PurchaseOrderTransaction,
  id: string,
  previousStatus: OrderStatus,
  previousExpectedAt: Date | null,
  status: OrderStatus,
  expectedAt: Date | null,
  requireApproval = false,
) {
  return tx.purchaseOrder.updateMany({
    where: {
      id,
      status: previousStatus,
      expectedAt: previousExpectedAt,
      ...(requireApproval
        ? { approvedById: { not: null }, approvedAt: { not: null } }
        : {}),
    },
    data: {
      status,
      expectedAt,
      ...(status === "DELIVERED" && previousStatus !== status
        ? { deliveredAt: new Date() }
        : {}),
    },
  });
}
