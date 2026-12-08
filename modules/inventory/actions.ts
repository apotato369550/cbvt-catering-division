"use server";

import { revalidatePath } from "next/cache";
import { DomainError, run } from "@/lib/result";
import { getSession } from "@/lib/session";
import { getUserById } from "@/modules/team";
import { createMaterial } from "./service";
import type { AddMaterialInput } from "./types";

// Server actions for the inventory module. Keep them thin:
//   1. check who is signed in
//   2. call the service inside run()
//   3. revalidatePath("/inventory")
//
export async function addMaterial(input: AddMaterialInput) {
  return run(async () => {
    const session = await getSession();
    if (!session) {
      throw new DomainError("Sign in to add materials.");
    }

    const user = await getUserById(session.userId);
    if (!user?.isActive) {
      throw new DomainError("An active account is required to add materials.");
    }

    await createMaterial(input);
    revalidatePath("/inventory");
  });
}
