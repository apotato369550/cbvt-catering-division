import { DomainError } from "../../lib/result";
import { BATCH_STATUSES, MAX_BATCH_PORTIONS } from "./types";
import {
  countByStatus,
  createProductionBatch,
  createQueuedBatch,
  findBatchesBetween,
  findSchedule,
  findUpcomingBatches,
  markBatchVoided,
  updateBatchStatus,
} from "./repository";
import type {
  BatchStatus,
  ProductionBatchItem,
  ProductionPeriod,
  ProductionScheduleEntry,
  LogProductionInput,
  QueueBatchInput,
  RecordingOutput,
} from "./types";

const MANILA_OFFSET_MS = 8 * 3_600_000;

const manilaDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Manila",
  calendar: "gregory",
  numberingSystem: "latn",
  year: "numeric",
  month: "numeric",
  day: "numeric",
});
const DAY_MS = 86_400_000;
function todayInManila(now = new Date()): ProductionPeriod {
  const parts = manilaDate.formatToParts(now);
  const part = (type: "year" | "month" | "day") =>
    Number(parts.find((entry) => entry.type === type)?.value);
  // Present-day Manila uses UTC+08:00 with no daylight saving time.
  const midnight =
    Date.UTC(part("year"), part("month") - 1, part("day")) - MANILA_OFFSET_MS;
  return { start: new Date(midnight), end: new Date(midnight + DAY_MS) };
}

function compareSchedule(
  a: ProductionScheduleEntry,
  b: ProductionScheduleEntry,
) {
  if (a.scheduledAt && b.scheduledAt) {
    const difference = a.scheduledAt.getTime() - b.scheduledAt.getTime();
    if (difference !== 0) return difference;
  } else if (a.scheduledAt || b.scheduledAt) {
    return a.scheduledAt ? -1 : 1;
  }

  return (
    a.productionDate.getTime() - b.productionDate.getTime() ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  );
}

function parseBatchStatus(status: string): BatchStatus {
  const match = BATCH_STATUSES.find((known) => known === status);
  if (!match)
    throw new DomainError(`Unsupported production batch status: ${status}`);
  return match;
}

export async function getTodaySchedule(): Promise<ProductionScheduleEntry[]> {
  const batches = await findSchedule(todayInManila());
  return batches
    .map((batch) => ({
      ...batch,
      status: parseBatchStatus(batch.status),
    }))
    .sort(compareSchedule);
}

export async function voidBatch(id: string): Promise<void> {
  const batchId = typeof id === "string" ? id.trim() : "";
  if (!batchId) {
    throw new DomainError("Select a batch to void.");
  }
  if (!(await markBatchVoided(batchId, new Date()))) {
    throw new DomainError("This batch was already voided or no longer exists.");
  }
}

export async function getCompletion(period: ProductionPeriod): Promise<number> {
  const start = period.start.getTime();
  const end = period.end.getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || start >= end) {
    throw new RangeError("period must have valid dates with start before end");
  }

  const counts = await countByStatus(period);
  const total = counts.reduce((sum, group) => sum + group._count._all, 0);
  const recorded =
    counts.find((group) => group.status === "RECORDED")?._count._all ?? 0;
  return total === 0 ? 0 : recorded / total;
}

export async function listTodaysBatches(
  now = new Date(),
): Promise<ProductionBatchItem[]> {
  const { start, end } = todayInManila(now);
  return (await findBatchesBetween(start, end, "newest", now)).map(toBatchItem);
}

export async function getUpcomingBatches(
  now = new Date(),
): Promise<ProductionBatchItem[]> {
  return (await findUpcomingBatches(todayInManila(now), now)).map(toBatchItem);
}

function toBatchItem(
  b: Awaited<ReturnType<typeof findBatchesBetween>>[number],
): ProductionBatchItem {
  return {
    id: b.id,
    name: b.name,
    productionDate: b.productionDate,
    createdAt: b.createdAt,
    scheduledAt: b.scheduledAt,
    targetPortions: b.targetPortions,
    portions: b.portions,
    status: b.status as BatchStatus,
    notes: b.notes,
    recordedBy: b.createdBy.name,
  };
}

export async function queueBatch(input: QueueBatchInput, createdById: string) {
  const name = typeof input?.name === "string" ? input.name.trim() : "";
  if (!name) throw new DomainError("Batch name is required.");

  const { scheduledDateTime, targetPortions, notes } = input;
  if (
    typeof scheduledDateTime !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(scheduledDateTime)
  ) {
    throw new DomainError("Enter a valid scheduled date and time.");
  }
  const scheduledAt = new Date(`${scheduledDateTime}:00+08:00`);
  const local = new Date(scheduledAt.getTime() + MANILA_OFFSET_MS);
  if (
    !Number.isFinite(local.getTime()) ||
    local.toISOString().slice(0, 16) !== scheduledDateTime
  ) {
    throw new DomainError("Enter a valid scheduled date and time.");
  }
  if (
    !Number.isInteger(targetPortions) ||
    targetPortions < 1 ||
    targetPortions > MAX_BATCH_PORTIONS
  ) {
    throw new DomainError(
      "Target portions must be a positive whole number within range.",
    );
  }

  return createQueuedBatch({
    name,
    productionDate: new Date(
      `${scheduledDateTime.slice(0, 10)}T00:00:00+08:00`,
    ),
    scheduledAt,
    targetPortions,
    notes: typeof notes === "string" ? notes.trim() || null : null,
    createdById,
  });
}

export async function advanceBatchStatus(
  id: string,
  next: BatchStatus,
  output?: RecordingOutput,
) {
  const expected =
    next === "IN_PROGRESS"
      ? "QUEUED"
      : next === "RECORDED"
        ? "IN_PROGRESS"
        : null;
  if (typeof id !== "string" || !id || !expected) {
    throw new DomainError("Invalid batch status transition.");
  }
  let portions: number | undefined;
  let expectedTarget: number | undefined;
  if (next === "RECORDED") {
    if (
      !output ||
      (output.kind !== "target" && output.kind !== "actual") ||
      !Number.isInteger(output.portions) ||
      output.portions < 1 ||
      output.portions > MAX_BATCH_PORTIONS
    ) {
      throw new DomainError(
        "Choose the target or enter a whole number of actual portions greater than zero.",
      );
    }
    portions = output.portions;
    // Do not record a target that changed after the user saw it.
    if (output.kind === "target") expectedTarget = portions;
  }

  if (
    !(await updateBatchStatus(id, expected, next, portions, expectedTarget))
  ) {
    throw new DomainError(
      "This batch can no longer make that status change. Refresh and try again.",
    );
  }
}

function manilaDateMidnight(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new DomainError("Enter a valid production date.");

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const midnight = new Date(Date.UTC(year, month - 1, day));
  if (
    midnight.getUTCFullYear() !== year ||
    midnight.getUTCMonth() !== month - 1 ||
    midnight.getUTCDate() !== day
  ) {
    throw new DomainError("Enter a valid production date.");
  }

  return new Date(midnight.getTime() - MANILA_OFFSET_MS);
}

export async function logProduction(
  input: LogProductionInput,
  createdById: string,
) {
  const name = typeof input?.name === "string" ? input.name.trim() : "";
  if (!name) throw new DomainError("Batch name is required.");

  if (
    !Number.isInteger(input?.portions) ||
    input.portions <= 0
  ) {
    throw new DomainError("Portions must be greater than zero.");
  }
  if (input.portions > MAX_BATCH_PORTIONS) {
    throw new DomainError("Portions must not exceed the allowed range.");
  }

  const productionDate = manilaDateMidnight(
    typeof input?.productionDate === "string" ? input.productionDate : "",
  );
  const notes =
    typeof input?.notes === "string" ? input.notes.trim() || null : null;

  return createProductionBatch({
    name,
    productionDate,
    portions: input.portions,
    notes,
    createdById,
  });
}
