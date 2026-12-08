"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KitchenShell } from "@/components/kitchen-shell";
import { OrderForm } from "@/components/purchase-orders/order-form";
import OrderHistory from "@/components/purchase-orders/order-history";
import { UpdateOrderModal } from "@/components/purchase-orders/update-order-modal";
import type { MaterialItem } from "@/modules/inventory/types";
import type {
  PurchaseOrderItem,
  SupplierOption,
} from "@/modules/purchase-orders/types";

export default function PurchaseOrdersClient({
  orders,
  suppliers,
  materials,
  requirePoApproval,
}: {
  orders: PurchaseOrderItem[];
  suppliers: SupplierOption[];
  materials: MaterialItem[];
  requirePoApproval: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<PurchaseOrderItem | null>(null);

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
        <OrderHistory
          orders={orders}
          requirePoApproval={requirePoApproval}
          onUpdate={setEditing}
        />
      </div>

      {editing && (
        <UpdateOrderModal
          key={editing.id}
          order={editing}
          requirePoApproval={requirePoApproval}
          onClose={() => setEditing(null)}
        />
      )}
    </KitchenShell>
  );
}
