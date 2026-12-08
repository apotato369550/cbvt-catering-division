export const MATERIAL_CATEGORIES = [
  "Produce",
  "Dry goods",
  "Dairy",
  "Protein",
] as const;
export type MaterialCategory = (typeof MATERIAL_CATEGORIES)[number];

export const MOVEMENT_TYPES = [
  "RECEIPT",
  "CONSUMPTION",
  "WASTE",
  "ADJUSTMENT",
] as const;
export type MovementType = (typeof MOVEMENT_TYPES)[number];

export type MaterialItem = {
  id: string;
  name: string;
  category: string;
  unit: string;
  reorderLevel: number | null;
  balance: number; // sum of all stock movements
  isLow: boolean; // balance is at or below the reorder level
};

export type MaterialInput = {
  name: string;
  category: MaterialCategory;
  unit: string;
  reorderLevel: number | null;
};

export type AddMaterialInput = MaterialInput;

export type UpdateMaterialInput = MaterialInput & {
  id: string;
};

export type InventoryPeriod = { start: Date; end: Date };
export type WasteRates = { current: number | null; previous: number | null };

export type MovementInput = {
  materialId: string;
  type: MovementType;
  quantity: number;
  createdById: string;
  note?: string;
};

export type MovementItem = {
  id: string;
  materialName: string;
  type: MovementType;
  quantity: number;
  note: string | null;
  recordedBy: string;
  occurredAt: Date;
};

export type ReceiptLine = Pick<
  MovementInput,
  "materialId" | "quantity" | "createdById"
>;
