import { db } from "../../lib/db";
import type { ProductionPeriod } from "./types";

export type CreateProductionBatchInput = {
  name: string;
  productionDate: Date;
  portions: number;
  notes: string | null;
  createdById: string;
};

function eligibleBatches({ start, end }: ProductionPeriod) {
  return { productionDate: { gte: start, lt: end }, voidedAt: null };
}

export function findSchedule(period: ProductionPeriod) {
  return db.productionBatch.findMany({
    where: eligibleBatches(period),
    select: {
      id: true,
      name: true,
      status: true,
      productionDate: true,
      scheduledAt: true,
    },
  });
}

export function countByStatus(period: ProductionPeriod) {
  return db.productionBatch.groupBy({
    by: ["status"],
    where: eligibleBatches(period),
    _count: { _all: true },
  });
}

export function createProductionBatch(input: CreateProductionBatchInput) {
  return db.productionBatch.create({
    data: {
      name: input.name,
      productionDate: input.productionDate,
      portions: input.portions,
      targetPortions: input.portions,
      status: "RECORDED",
      notes: input.notes,
      createdById: input.createdById,
    },
  });
}

// Voided batches are never returned.
export function findBatchesBetween(
  start: Date,
  end: Date,
  order: "newest" | "scheduled" = "scheduled",
) {
  return db.productionBatch.findMany({
    where: { voidedAt: null, productionDate: { gte: start, lt: end } },
    include: { createdBy: { select: { name: true } } },
    orderBy:
      order === "newest"
        ? [{ createdAt: "desc" }, { id: "desc" }]
        : [{ scheduledAt: "asc" }, { createdAt: "asc" }],
  });
}
