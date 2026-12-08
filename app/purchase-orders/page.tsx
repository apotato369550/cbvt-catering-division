import { listActiveMaterials } from "@/modules/inventory";
import { listOrders, listSuppliers } from "@/modules/purchase-orders";
import { getSettings } from "@/modules/team";
import PurchaseOrdersClient from "./purchase-orders-client";

// Always read fresh orders instead of caching the page at build time.
export const dynamic = "force-dynamic";

export default async function PurchaseOrdersPage() {
  const [orders, suppliers, materials, settings] = await Promise.all([
    listOrders(),
    listSuppliers(),
    listActiveMaterials(),
    getSettings(),
  ]);
  return (
    <PurchaseOrdersClient
      orders={orders}
      suppliers={suppliers}
      materials={materials}
      requirePoApproval={settings.requirePoApproval}
    />
  );
}
