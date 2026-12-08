import { DomainError } from "../../lib/result";
import {
  countOrdersByStatus,
  findOrders,
  saveOrderUpdate,
  findRecentOrders,
} from "./repository";
import {
  ORDER_STATUSES,
  NEXT_ORDER_STATUS,
  type OrderUpdate,
  type OrderStatus,
  type PurchaseOrderItem,
  type RecentPurchaseOrder,
} from "./types";

const OPEN_STATUSES: OrderStatus[] = ["AWAITING", "CONFIRMED", "IN_TRANSIT"];

function parseOrderStatus(status: string): OrderStatus {
  const match = ORDER_STATUSES.find((known) => known === status);
  if (!match)
    throw new DomainError(`Unsupported purchase order status: ${status}`);
  return match;
}

export async function getOpenCount(): Promise<number> {
  return countOrdersByStatus(OPEN_STATUSES);
}

export async function getRecentOrders(
  limit: number,
): Promise<RecentPurchaseOrder[]> {
  if (!Number.isSafeInteger(limit) || limit < 0) {
    throw new RangeError("limit must be a non-negative safe integer");
  }
  if (limit === 0) return [];

  const orders = await findRecentOrders(limit);
  return orders.map(({ supplier, status, ...order }) => ({
    ...order,
    status: parseOrderStatus(status),
    supplierName: supplier.name,
  }));
}

export async function listOrders(): Promise<PurchaseOrderItem[]> {
  const rows = await findOrders();

  return rows.map((o) => ({
    id: o.id,
    poNumber: o.poNumber,
    supplierName: o.supplier.name,
    status: parseOrderStatus(o.status),
    expectedAt: o.expectedAt,
    lineCount: o._count.lines,
  }));
}

export async function updateOrder(input: OrderUpdate) {
  const current = parseOrderStatus(input.previousStatus);
  const target = parseOrderStatus(input.status);
  const next = NEXT_ORDER_STATUS[current];
  if (target !== current && target !== next) {
    throw new DomainError("This status change is not allowed.");
  }

  const previous =
    input.previousExpectedAt === null
      ? null
      : new Date(input.previousExpectedAt);
  if (previous && !Number.isFinite(previous.getTime())) {
    throw new DomainError("Reload the order and try again.");
  }

  // Keep the existing arrival time when the user only changes status.
  const previousDay =
    previous?.toLocaleDateString("en-CA", { timeZone: "Asia/Manila" }) ?? "";
  let expectedAt = previous;
  if (input.expectedDay !== previousDay) {
    expectedAt = null;
    if (input.expectedDay !== "") {
      const day = input.expectedDay;
      expectedAt = new Date(day + "T00:00:00+08:00");
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
        !Number.isFinite(expectedAt.getTime()) ||
        expectedAt.toLocaleDateString("en-CA", { timeZone: "Asia/Manila" }) !==
          day
      ) {
        throw new DomainError("Enter a valid expected date.");
      }
    }
  }
  const result = await saveOrderUpdate(
    input.id,
    current,
    previous,
    target,
    expectedAt,
  );
  if (result.count !== 1) {
    throw new DomainError("This order has changed. Reload it before saving.");
  }
}
