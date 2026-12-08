"use server";

import { revalidatePath } from "next/cache";
import { DomainError, run } from "@/lib/result";
import { getSession } from "@/lib/session";
import { getUserById } from "@/modules/team";
import * as service from "./service";
import type {
  AddMaterialInput,
  UpdateMaterialInput,
} from "./types";

async function requireActiveAccount() {
  const session = await getSession();
  if (!session) {
    throw new DomainError("Sign in to manage inventory.");
  }

  const user = await getUserById(session.userId);
  if (!user?.isActive) {
    throw new DomainError("An active account is required to manage inventory.");
  }
}

export async function addMaterial(input: AddMaterialInput) {
  return run(async () => {
    await requireActiveAccount();
    await service.addMaterial(input);
    revalidatePath("/inventory");
  });
}

export async function updateMaterial(input: UpdateMaterialInput) {
  return run(async () => {
    await requireActiveAccount();
    await service.updateMaterial(input);
    revalidatePath("/inventory");
  });
}

export async function archiveMaterialAction(materialId: string) {
  return run(async () => {
    await requireActiveAccount();
    await service.archiveMaterial(materialId);
    revalidatePath("/inventory");
    revalidatePath("/");
  });
}
