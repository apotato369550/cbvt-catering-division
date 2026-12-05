"use server";

import { revalidatePath } from "next/cache";
import { DomainError, run } from "@/lib/result";
import { getSession } from "@/lib/session";
import { getUserById } from "@/modules/team";
import { advanceBatchStatus, queueBatch } from "./service";
import type { BatchStatus, QueueBatchInput, RecordingOutput } from "./types";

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

// Server actions for the production module. Keep them thin:
//   1. check who is signed in
//   2. call the service inside run()
//   3. revalidatePath("/production")
//
// Example shape (added by PROD-2):
//
//   export async function logProduction(input: LogProductionInput) {
//     return run(async () => {
//       await service.logProduction(input);
//       revalidatePath("/production");
//     });
//   }
