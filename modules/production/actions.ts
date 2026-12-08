"use server";

import { revalidatePath } from "next/cache";
import { DomainError, run } from "@/lib/result";
import { getSession } from "@/lib/session";
import { getUserById } from "@/modules/team";
import { createProductionBatch } from "./service";
import type { ProductionEntryInput } from "./types";

export async function createProductionBatchAction(
  input: ProductionEntryInput,
  status: "QUEUED" | "RECORDED",
) {
  return run(async () => {
    const session = await getSession();
    const user = session ? await getUserById(session.userId) : null;
    if (!user?.isActive) {
      throw new DomainError(
        "Sign in with an active account to update production.",
      );
    }

    await createProductionBatch(input, status, user.id);
    revalidatePath("/production");
    revalidatePath("/");
  });
}
