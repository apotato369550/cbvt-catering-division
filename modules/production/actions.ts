"use server";

import { revalidatePath } from "next/cache";
import { DomainError, run } from "@/lib/result";
import { getSession } from "@/lib/session";
import { getUserById } from "@/modules/team";
import {
  advanceBatchStatus,
  logProduction as logProductionService,
  queueBatch,
  voidBatch as voidBatchService,
} from "./service";
import type {
  BatchStatus,
  LogProductionInput,
  QueueBatchInput,
  RecordingOutput,
} from "./types";

async function requireActiveUser() {
  const session = await getSession();
  const user = session ? await getUserById(session.userId) : null;
  if (!user?.isActive) {
    throw new DomainError(
      "Sign in with an active account to update production.",
    );
  }
  return user;
}

function refreshProduction() {
  revalidatePath("/production");
  revalidatePath("/");
}

export async function logProduction(input: LogProductionInput) {
  return run(async () => {
    const user = await requireActiveUser();
    await logProductionService(input, user.id);
    refreshProduction();
  });
}

export async function queueBatchAction(input: QueueBatchInput) {
  return run(async () => {
    const user = await requireActiveUser();
    const batch = await queueBatch(input, user.id);
    refreshProduction();
    return batch;
  });
}

export async function advanceBatchStatusAction(
  id: string,
  next: BatchStatus,
  output?: RecordingOutput,
) {
  return run(async () => {
    await requireActiveUser();
    await advanceBatchStatus(id, next, output);
    refreshProduction();
  });
}

export async function voidBatchAction(batchId: string) {
  return run(async () => {
    await requireActiveUser();
    const id = typeof batchId === "string" ? batchId.trim() : "";
    if (!id) {
      throw new DomainError("Select a batch to void.");
    }

    await voidBatchService(id);
    refreshProduction();
  });
}
