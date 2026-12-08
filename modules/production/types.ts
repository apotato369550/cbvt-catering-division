export const BATCH_STATUSES = ["QUEUED", "IN_PROGRESS", "RECORDED"] as const;
export type BatchStatus = (typeof BATCH_STATUSES)[number];

export const MAX_BATCH_PORTIONS = 2_147_483_647;

export type RecordingOutput =
  { kind: "target"; portions: number } | { kind: "actual"; portions: number };

export type QueueBatchInput = {
  name: string;
  scheduledDateTime: string; // Manila wall time, YYYY-MM-DDTHH:mm.
  targetPortions: number;
  notes?: string;
};

export type ProductionBatchItem = {
  id: string;
  name: string;
  productionDate: Date;
  createdAt: Date;
  scheduledAt: Date | null;
  targetPortions: number | null;
  portions: number;
  status: BatchStatus;
  notes: string | null;
  recordedBy: string; // name of the user who created it
};

export const BATCH_STATUS_LABELS: Record<BatchStatus, string> = {
  QUEUED: "Queued",
  IN_PROGRESS: "In progress",
  RECORDED: "Recorded",
};

export type ProductionPeriod = { start: Date; end: Date };

export type LogProductionInput = {
  productionDate: string;
  name: string;
  portions: number;
  notes?: string;
};

export type ProductionScheduleEntry = {
  id: string;
  name: string;
  status: BatchStatus;
  productionDate: Date;
  scheduledAt: Date | null;
};
