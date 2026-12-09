import { DomainError } from "../../lib/result";
import { recordReceipt } from "@/modules/inventory";
import {
  countOrdersByStatus,
  createOrder as insertOrder,
  createSupplier,
  findOrderNumbers,
  findOrders,
  findOrderApprovalState,
  findOrderDeliveryLines,
  findOrderStatus,
  saveOrderApproval,
  saveOrderCancellation,
  saveOrderUpdate,
  findRecentOrders,
  findSupplier,
  findSupplierNames,
  findSuppliers,
  inTransaction,
} from "./repository";
import { listActiveMaterials } from "@/modules/inventory";
import { getSettings, getUserById } from "@/modules/team";
import {
  ORDER_STATUSES,
  type CreateOrderInput,
  NEXT_ORDER_STATUS,
  type OrderUpdate,
  type OrderStatus,
  type PurchaseOrderItem,
  type RecentPurchaseOrder,
  type SupplierOption,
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
    approvedByName: o.approvedBy?.name ?? null,
    approvedAt: o.approvedAt,
    lineCount: o.lines.length,
    lines: o.lines.map((line) => ({
      id: line.id,
      materialName: line.material.name,
    })),
  }));
}

export async function listSuppliers(): Promise<SupplierOption[]> {
  return findSuppliers();
}

export async function createPurchaseOrder(
  input: CreateOrderInput,
  createdById: string,
): Promise<{ id: string; poNumber: string }> {
  if (!createdById) throw new DomainError("A signed-in user is required.");
  if (!Array.isArray(input?.lines) || input.lines.length === 0) {
    throw new DomainError("Add at least one product line.");
  }

  const lines = input.lines.map((line) => ({
    materialId:
      typeof line?.materialId === "string" ? line.materialId.trim() : "",
    quantity: line?.quantity,
  }));
  if (
    lines.some(
      (line) =>
        !line.materialId ||
        typeof line.quantity !== "number" ||
        !Number.isFinite(line.quantity) ||
        line.quantity <= 0,
    )
  ) {
    throw new DomainError(
      "Choose a product and enter a quantity greater than zero for every line.",
    );
  }

  const supplierId =
    typeof input.supplierId === "string" ? input.supplierId.trim() : "";
  const newSupplierName =
    typeof input.newSupplierName === "string"
      ? input.newSupplierName.trim()
      : "";
  if ((!supplierId && !newSupplierName) || (supplierId && newSupplierName)) {
    throw new DomainError("Select a supplier or enter a new supplier name.");
  }
  if (newSupplierName.length > 200) {
    throw new DomainError("Supplier name must be 200 characters or fewer.");
  }

  const activeMaterials = await listActiveMaterials();
  const activeIds = new Set(activeMaterials.map((material) => material.id));
  if (lines.some((line) => !activeIds.has(line.materialId))) {
    throw new DomainError(
      "One or more selected products are no longer active inventory materials.",
    );
  }

  return inTransaction(async (tx) => {
    let resolvedSupplierId = supplierId;
    if (newSupplierName) {
      const suppliers = await findSupplierNames(tx);
      if (
        suppliers.some(
          (supplier) =>
            supplier.name.toLocaleLowerCase() ===
            newSupplierName.toLocaleLowerCase(),
        )
      ) {
        throw new DomainError(
          "A supplier with that name already exists. Select it from the list.",
        );
      }
      resolvedSupplierId = (await createSupplier(tx, newSupplierName)).id;
    } else if (!(await findSupplier(tx, supplierId))) {
      throw new DomainError("The selected supplier does not exist.");
    }

    const existingNumbers = await findOrderNumbers(tx);
    const highestNumber = existingNumbers.reduce((highest, order) => {
      const match = /^PO-(\d+)$/.exec(order.poNumber);
      return match ? Math.max(highest, Number(match[1])) : highest;
    }, 0);
    const poNumber = `PO-${String(highestNumber + 1).padStart(4, "0")}`;

    return insertOrder(tx, {
      poNumber,
      supplierId: resolvedSupplierId,
      createdById,
      lines,
    });
  });
}

export async function approvePurchaseOrder(
  id: string,
  approverId: string,
): Promise<void> {
  const normalizedId = typeof id === "string" ? id.trim() : "";
  const normalizedApproverId =
    typeof approverId === "string" ? approverId.trim() : "";
  if (!normalizedId)
    throw new DomainError("Select a purchase order to approve.");
  if (!normalizedApproverId) {
    throw new DomainError(
      "Sign in with an active admin account to approve orders.",
    );
  }

  const approver = await getUserById(normalizedApproverId);
  if (!approver?.isActive || approver.role !== "ADMIN") {
    throw new DomainError("Only active admins can approve purchase orders.");
  }

  const settings = await getSettings();
  if (!settings.requirePoApproval) {
    throw new DomainError(
      "Admin approval is not required for purchase orders.",
    );
  }

  const order = await findOrderApprovalState(normalizedId);
  if (!order) throw new DomainError("Purchase order not found.");
  if (order.status !== "AWAITING") {
    throw new DomainError("Only awaiting purchase orders can be approved.");
  }
  if (order.approvedById !== null || order.approvedAt !== null) {
    throw new DomainError(
      "This purchase order already has approval information.",
    );
  }

  const result = await saveOrderApproval(normalizedId, normalizedApproverId);
  if (result.count !== 1) {
    throw new DomainError(
      "This order has changed. Reload it before approving again.",
    );
  }
}

export async function cancelPurchaseOrder(id: string): Promise<void> {
  const orderId = typeof id === "string" ? id.trim() : "";
  if (!orderId) {
    throw new DomainError("Select a purchase order to cancel.");
  }

  const order = await findOrderStatus(orderId);
  if (!order) throw new DomainError("Purchase order not found.");
  if (order.status === "DELIVERED") {
    throw new DomainError("Delivered purchase orders cannot be cancelled.");
  }
  if (order.status === "CANCELLED") {
    throw new DomainError("This purchase order is already cancelled.");
  }

  const result = await saveOrderCancellation(
    orderId,
    parseOrderStatus(order.status),
  );
  if (result.count !== 1) {
    throw new DomainError(
      "This order has changed. Reload it before cancelling again.",
    );
  }
}

export async function updateOrder(input: OrderUpdate, deliveredById: string) {
  const current = parseOrderStatus(input.previousStatus);
  const target = parseOrderStatus(input.status);
  const next = NEXT_ORDER_STATUS[current];
  if (target !== current && target !== next) {
    throw new DomainError("This status change is not allowed.");
  }

  const requiresApproval =
    target === "CONFIRMED" &&
    current !== "CONFIRMED" &&
    (await getSettings()).requirePoApproval;
  if (requiresApproval) {
    const approval = await findOrderApprovalState(input.id);
    if (!approval?.approvedById || !approval.approvedAt) {
      throw new DomainError(
        "An administrator must approve this purchase order before it can be confirmed.",
      );
    }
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
  await inTransaction(async (tx) => {
    const deliveryOrder =
      target === "DELIVERED" && current !== "DELIVERED"
        ? await findOrderDeliveryLines(tx, input.id)
        : null;
    if (target === "DELIVERED" && current !== "DELIVERED" && !deliveryOrder) {
      throw new DomainError("Purchase order not found.");
    }

    const result = await saveOrderUpdate(
      tx,
      input.id,
      current,
      previous,
      target,
      expectedAt,
      requiresApproval,
    );
    if (result.count !== 1) {
      throw new DomainError("This order has changed. Reload it before saving.");
    }

    if (deliveryOrder) {
      await recordReceipt(
        input.id,
        deliveryOrder.lines.map((line) => ({
          materialId: line.materialId,
          quantity: line.quantity,
          createdById: deliveredById,
        })),
        tx,
      );
    }
  });
}
