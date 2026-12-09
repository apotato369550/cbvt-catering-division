"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Panel, Row, Status, inputClass } from "@/components/kitchen-shell";
import { cancelPurchaseOrder } from "@/modules/purchase-orders/actions";
import type { OrderStatus, PurchaseOrderItem } from "@/modules/purchase-orders";
// Client components import VALUES from types.ts, never from the module's index.ts.
// (index.ts pulls in the database code, which must stay on the server.)
import {
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
} from "@/modules/purchase-orders/types";
import { formatApprovalStatus, formatExpected } from "./format";

type StatusFilter = "ALL" | OrderStatus;

export default function OrderHistory({
  orders,
  requirePoApproval,
  onUpdate,
}: {
  orders: PurchaseOrderItem[];
  requirePoApproval: boolean;
  onUpdate?: (order: PurchaseOrderItem) => void;
}) {
  const router = useRouter();
  const [filter, setFilter] = useState<StatusFilter>("ALL");
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{
    text: string;
    error: boolean;
  } | null>(null);

  const visible =
    filter === "ALL" ? orders : orders.filter((o) => o.status === filter);

  function cancel(order: PurchaseOrderItem) {
    if (
      pending ||
      order.status === "DELIVERED" ||
      order.status === "CANCELLED" ||
      !window.confirm(
        `Cancel ${order.poNumber}? The purchase order and its product lines will be kept in history.`,
      )
    ) {
      return;
    }

    setFeedback(null);
    startTransition(async () => {
      try {
        const result = await cancelPurchaseOrder(order.id);
        if (result.ok) router.refresh();
        setFeedback(
          result.ok
            ? { text: `${order.poNumber} cancelled.`, error: false }
            : { text: result.error, error: true },
        );
      } catch {
        setFeedback({
          text: "Could not confirm that the purchase order was cancelled. Refresh before trying again.",
          error: true,
        });
      }
    });
  }

  return (
    <Panel>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-wider text-muted-foreground">
            Active orders
          </p>
          <h3 className="font-serif text-xl font-bold">
            Purchase order tracking
          </h3>
        </div>
        <select
          aria-label="Filter by status"
          className={`${inputClass} max-w-40`}
          value={filter}
          onChange={(e) => setFilter(e.target.value as StatusFilter)}
        >
          <option value="ALL">All statuses</option>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {ORDER_STATUS_LABELS[s]}
            </option>
          ))}
        </select>
      </div>

      {pending && (
        <p role="status" className="mb-3 text-sm">
          Cancelling purchase order…
        </p>
      )}
      {feedback && (
        <p
          role={feedback.error ? "alert" : "status"}
          className={`mb-3 text-sm ${feedback.error ? "text-destructive" : "text-muted-foreground"}`}
        >
          {feedback.text}
        </p>
      )}

      {orders.length === 0 && (
        <p className="py-6 text-sm text-muted-foreground">
          No purchase orders yet. Create one to get started.
        </p>
      )}

      {orders.length > 0 && visible.length === 0 && (
        <p className="py-6 text-sm text-muted-foreground">
          No {ORDER_STATUS_LABELS[filter as OrderStatus].toLowerCase()} orders.{" "}
          <button
            onClick={() => setFilter("ALL")}
            className="font-semibold text-accent-foreground"
          >
            Show all
          </button>
        </p>
      )}

      {visible.map((o) => (
        <Row key={o.id}>
          <div>
            <p className="font-mono text-xs font-semibold">{o.poNumber}</p>
            <p className="mt-1 text-sm font-semibold">{o.supplierName}</p>
            <p className="text-xs text-muted-foreground">
              Arrival: {formatExpected(o.expectedAt)} · {o.lineCount}{" "}
              {o.lineCount === 1 ? "product line" : "product lines"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {formatApprovalStatus(o, requirePoApproval)}
            </p>
            {o.lines.length > 0 && (
              <details className="mt-2 text-xs">
                <summary className="cursor-pointer font-medium text-accent-foreground">
                  View product lines
                </summary>
                <ul className="mt-1 list-disc space-y-1 pl-4 text-muted-foreground">
                  {o.lines.map((line) => (
                    <li key={line.id} className="break-words">
                      {line.materialName}
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </div>
          <div className="flex items-center gap-3">
            <Status>{ORDER_STATUS_LABELS[o.status]}</Status>
            {onUpdate && (
              <button
                onClick={() => onUpdate(o)}
                className="text-xs font-semibold"
              >
                Update
              </button>
            )}
            {o.status !== "DELIVERED" && o.status !== "CANCELLED" && (
              <button
                type="button"
                aria-label={`Cancel ${o.poNumber}`}
                disabled={pending}
                onClick={() => cancel(o)}
                className="text-xs font-semibold text-destructive disabled:opacity-60"
              >
                Cancel
              </button>
            )}
          </div>
        </Row>
      ))}
    </Panel>
  );
}
