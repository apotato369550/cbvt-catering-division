import { listActiveMaterials } from "@/modules/inventory";
import { listOrders, listSuppliers } from "@/modules/purchase-orders";
import PurchaseOrdersClient from "./purchase-orders-client";

// Always read fresh orders instead of caching the page at build time.
export const dynamic = "force-dynamic";

export default async function PurchaseOrdersPage() {
  const [orders, suppliers, materials] = await Promise.all([
    listOrders(),
    listSuppliers(),
    listActiveMaterials(),
  ]);
  return (
    <PurchaseOrdersClient
      orders={orders}
      suppliers={suppliers}
      materials={materials}
    />
  );
}
