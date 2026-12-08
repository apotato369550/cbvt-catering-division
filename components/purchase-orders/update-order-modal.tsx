"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Field, Modal, inputClass } from "@/components/kitchen-shell";
import {
  approvePurchaseOrder,
  updatePurchaseOrder,
} from "@/modules/purchase-orders/actions";
import {
  NEXT_ORDER_STATUS,
  ORDER_STATUS_LABELS,
  type OrderStatus,
  type PurchaseOrderItem,
} from "@/modules/purchase-orders/types";
import { formatApprovalStatus } from "./format";

export function UpdateOrderModal({
  order,
  requirePoApproval,
  onClose,
}: {
  order: PurchaseOrderItem;
  requirePoApproval: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [status, setStatus] = useState(order.status);
  const [day, setDay] = useState(
    order.expectedAt?.toLocaleDateString("en-CA", {
      timeZone: "Asia/Manila",
    }) ?? "",
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const next = NEXT_ORDER_STATUS[order.status];
  const canApprove =
    requirePoApproval &&
    order.status === "AWAITING" &&
    !order.approvedByName &&
    !order.approvedAt;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const result = await updatePurchaseOrder({
        id: order.id,
        previousStatus: order.status,
        previousExpectedAt: order.expectedAt?.toISOString() ?? null,
        status,
        expectedDay: day,
      });
      if (result.ok) {
        router.refresh();
        onClose();
      } else setError(result.error);
    } catch {
      setError("Could not save the order. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function approve() {
    setSaving(true);
    setError("");
    try {
      const result = await approvePurchaseOrder(order.id);
      if (result.ok) {
        router.refresh();
        onClose();
      } else setError(result.error);
    } catch {
      setError("Could not approve the order. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      title={`Update ${order.poNumber}`}
      onClose={() => {
        if (!saving) onClose();
      }}
    >
      <form onSubmit={submit} className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          {formatApprovalStatus(order, requirePoApproval)}
        </p>
        <Field label="Status">
          <select
            className={inputClass}
            value={status}
            onChange={(e) => setStatus(e.target.value as OrderStatus)}
          >
            <option value={order.status}>
              {ORDER_STATUS_LABELS[order.status]}
            </option>
            {next && <option value={next}>{ORDER_STATUS_LABELS[next]}</option>}
          </select>
        </Field>
        <Field label="Expected date">
          <input
            type="date"
            className={inputClass}
            value={day}
            onChange={(e) => setDay(e.target.value)}
          />
        </Field>
        {error && <p role="alert">{error}</p>}
        {canApprove && (
          <button
            type="button"
            disabled={saving}
            onClick={approve}
            className="rounded-lg border border-accent px-4 py-2 font-semibold disabled:opacity-60"
          >
            {saving ? "Approving…" : "Approve purchase order"}
          </button>
        )}
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-accent px-4 py-2 font-semibold"
        >
          {saving ? "Saving…" : "Save update"}
        </button>
      </form>
    </Modal>
  );
}
