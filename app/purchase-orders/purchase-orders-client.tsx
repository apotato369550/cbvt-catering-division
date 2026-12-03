"use client";

import { useRouter } from "next/navigation";
import { KitchenShell } from "@/components/kitchen-shell";

import { OrderForm } from "@/components/purchase-orders/order-form";
import OrderHistory from "@/components/purchase-orders/order-history";
import type {
  PurchaseOrderItem,
  SupplierOption,
} from "@/modules/purchase-orders/types";
import type { MaterialItem } from "@/modules/inventory/types";

export default function PurchaseOrdersClient({
  orders,
  suppliers,
  materials,
}: {
  orders: PurchaseOrderItem[];
  suppliers: SupplierOption[];
  materials: MaterialItem[];
}) {
  const router = useRouter();

  return (
    <KitchenShell
      title="Purchase orders"
      eyebrow="Supply chain"
      description="Create supplier orders, add product lines, and keep delivery status visible to the team."
    >
      <div className="flex flex-col gap-6">
        <OrderForm
          suppliers={suppliers}
          materials={materials}
          onCreated={() => router.refresh()}
        />

        <OrderHistory orders={orders} />
      </div>
    </KitchenShell>
  );
}
