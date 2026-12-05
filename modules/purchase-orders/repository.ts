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
      // Historical lines must still resolve names after a material is archived.
      lines: {
        select: { id: true, material: { select: { name: true } } },
        orderBy: { id: "asc" },
      },
    },
    orderBy: { poNumber: "desc" },
  });
}
