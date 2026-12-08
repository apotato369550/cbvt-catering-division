"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { KitchenShell, AddButton } from "@/components/kitchen-shell";
import { ProductionForm } from "@/components/production/production-form";
import { ProductionHistory } from "@/components/production/production-history";
import { ProductionQueueForm } from "@/components/production/production-queue-form";
import { ProductionModal } from "@/components/production/production-modal";
import type { ProductionBatchItem } from "@/modules/production/types";

export default function ProductionClient({
  batches,
  upcoming,
}: {
  batches: ProductionBatchItem[];
  upcoming: ProductionBatchItem[];
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  function handleSaved() {
    router.refresh();
  }

  return (
    <KitchenShell
      title="Production log"
      eyebrow="Kitchen workflow"
      description="Record what the team produces each day. Entries are append-only so the kitchen history stays clear."
      action={
        <AddButton onClick={() => setOpen(true)}>Log production</AddButton>
      }
    >
      <div className="grid gap-6 xl:grid-cols-[.8fr_1.4fr]">
        <div className="flex min-w-0 flex-col gap-6">
          <ProductionForm onSaved={handleSaved} />
          <ProductionQueueForm />
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <ProductionHistory batches={batches} />
          <ProductionHistory batches={upcoming} upcoming />
        </div>
      </div>

      <ProductionModal
        open={open}
        onClose={() => setOpen(false)}
        onSaved={handleSaved}
      />
    </KitchenShell>
  );
}
