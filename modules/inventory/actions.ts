"use server";

import { revalidatePath } from "next/cache";
import { DomainError, run } from "@/lib/result";
import { getSession } from "@/lib/session";
import * as service from "./service";
import type { MaterialInput, UpdateMaterialInput } from "./types";

async function requireSession() {
  const session = await getSession();
  if (!session) throw new DomainError("Sign in to manage inventory.");
}

export async function addMaterial(input: MaterialInput) {
  return run(async () => {
    await requireSession();
    await service.addMaterial(input);
    revalidatePath("/inventory");
  });
}

export async function updateMaterial(input: UpdateMaterialInput) {
  return run(async () => {
    await requireSession();
    await service.updateMaterial(input);
    revalidatePath("/inventory");
  });
}
