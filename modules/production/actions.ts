"use server";

import { revalidatePath } from "next/cache";
import { DomainError, run } from "@/lib/result";
import { getSession } from "@/lib/session";
import { getUserById } from "@/modules/team";
import { voidBatch } from "./service";

export async function voidBatchAction(batchId: string) {
  return run(async () => {
    const session = await getSession();
    const user = session ? await getUserById(session.userId) : null;
    if (!user?.isActive) {
      throw new DomainError("Sign in with an active account to void a batch.");
    }
    if (typeof batchId !== "string" || !batchId.trim()) {
      throw new DomainError("Select a batch to void.");
    }

    await voidBatch(batchId);
    revalidatePath("/production");
    revalidatePath("/");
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
