"use server";

import { revalidatePath } from "next/cache";

import { DomainError, run } from "@/lib/result";
import { getSession } from "@/lib/session";
import { logProduction as logProductionService } from "./service";
import type { LogProductionInput } from "./types";

export async function logProduction(input: LogProductionInput) {
  return run(async () => {
    const session = await getSession();
    if (!session) {
      throw new DomainError("Sign in to record production.");
    }

    await logProductionService(input, session.userId);
    revalidatePath("/production");
  });
}
