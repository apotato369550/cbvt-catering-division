export const ORDER_STATUSES = [
  "AWAITING",
  "CONFIRMED",
  "IN_TRANSIT",
  "DELIVERED",
  "CANCELLED",
] as const;

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  AWAITING: "Awaiting",
  CONFIRMED: "Confirmed",
  IN_TRANSIT: "In transit",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export type PurchaseOrderItem = {
  id: string;
  poNumber: string;
  supplierName: string;
  status: OrderStatus;
  expectedAt: Date | null;
  approvedByName: string | null;
  approvedAt: Date | null;
  lineCount: number;
  lines: { id: string; materialName: string }[];
};

export type RecentPurchaseOrder = {
  poNumber: string;
  supplierName: string;
  status: OrderStatus;
  expectedAt: Date | null;
};

export type SupplierOption = {
  id: string;
  name: string;
};

export type CreateOrderInput = {
  supplierId?: string;
  newSupplierName?: string;
  lines: {
    materialId: string;
    quantity: number;
  }[];
};

export const NEXT_ORDER_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  AWAITING: "CONFIRMED",
  CONFIRMED: "IN_TRANSIT",
  IN_TRANSIT: "DELIVERED",
};

export type OrderUpdate = {
  id: string;
  previousStatus: OrderStatus;
  previousExpectedAt: string | null;
  status: OrderStatus;
  expectedDay: string;
};
