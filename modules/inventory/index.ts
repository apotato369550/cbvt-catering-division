// Public API of the inventory module. Other modules and pages import from here only.
export {
  createMaterial,
  addMaterial,
  archiveMaterial,
  getLowStock,
  getWasteRate,
  listActiveMaterials,
  listMaterials,
  listRecentMovements,
  recordMovement,
  recordStockCount,
  recordReceipt,
  updateMaterial,
} from "./service";
export { MATERIAL_CATEGORIES, MOVEMENT_TYPES } from "./types";
export type {
  AddMaterialInput,
  InventoryPeriod,
  MaterialCategory,
  MaterialItem,
  MaterialInput,
  MovementItem,
  MovementInput,
  MovementType,
  ReceiptLine,
  WasteRates,
  UpdateMaterialInput,
} from "./types";
