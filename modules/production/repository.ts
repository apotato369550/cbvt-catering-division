import { db } from "../../lib/db";
import type { BatchStatus, ProductionPeriod } from "./types";

type QueuedBatchData = {
  name: string;
  productionDate: Date;
  scheduledAt: Date;
  targetPortions: number;
  notes: string | null;
  createdById: string;
};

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

export async function markBatchVoided(id: string, voidedAt: Date) {
  const { count } = await db.productionBatch.updateMany({
    where: { id, voidedAt: null },
    data: { voidedAt },
  });
  return count === 1;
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
  dueBy?: Date,
) {
  return db.productionBatch.findMany({
    where: {
      ...eligibleBatches({ start, end }),
      ...(dueBy && {
        OR: [{ scheduledAt: null }, { scheduledAt: { lte: dueBy } }],
      }),
    },
    include: { createdBy: { select: { name: true } } },
    orderBy:
      order === "newest"
        ? [{ createdAt: "desc" }, { id: "desc" }]
        : [{ scheduledAt: "asc" }, { createdAt: "asc" }],
  });
}

export function findUpcomingBatches(
  { start, end }: ProductionPeriod,
  now: Date,
) {
  return db.productionBatch.findMany({
    where: {
      voidedAt: null,
      OR: [
        {
          productionDate: { gte: start, lt: end },
          scheduledAt: { gt: now },
        },
        {
          productionDate: { gte: end },
          status: { in: ["QUEUED", "IN_PROGRESS"] },
        },
      ],
    },
    include: { createdBy: { select: { name: true } } },
    orderBy: [
      { scheduledAt: { sort: "asc", nulls: "last" } },
      { productionDate: "asc" },
      { id: "asc" },
    ],
  });
}

export function createQueuedBatch(data: QueuedBatchData) {
  return db.productionBatch.create({
    data: { ...data, status: "QUEUED" },
    select: { id: true },
  });
}

export async function updateBatchStatus(
  id: string,
  expected: BatchStatus,
  status: BatchStatus,
  portions?: number,
  expectedTarget?: number,
) {
  const { count } = await db.productionBatch.updateMany({
    where: {
      id,
      status: expected,
      voidedAt: null,
      ...(expectedTarget === undefined
        ? {}
        : { targetPortions: expectedTarget }),
    },
    data: { status, ...(portions === undefined ? {} : { portions }) },
  });
  return count === 1;
}
