"use server";

import { revalidatePath } from "next/cache";
import { DomainError, run } from "@/lib/result";
import { getSession } from "@/lib/session";
import { getUserById } from "@/modules/team";
import * as service from "./service";
import type { AddMaterialInput, UpdateMaterialInput } from "./types";

async function requireActiveAccount() {
  const session = await getSession();
  if (!session) {
    throw new DomainError("Sign in to manage inventory.");
  }

  const user = await getUserById(session.userId);
  if (!user?.isActive) {
    throw new DomainError("An active account is required to manage inventory.");
  }
  return user;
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

export async function logConsumptionAction(formData: FormData) {
  return run(async () => {
    const user = await requireActiveAccount();
    const materialId = formData.get("materialId");
    if (typeof materialId !== "string" || !materialId.trim()) {
      throw new DomainError("Select a material.");
    }

    const quantityValue = formData.get("quantity");
    const consumedQuantity =
      typeof quantityValue === "string" ? Number(quantityValue) : Number.NaN;
    if (!Number.isFinite(consumedQuantity) || consumedQuantity <= 0) {
      throw new DomainError("Enter a quantity greater than zero.");
    }

    const noteValue = formData.get("note");
    await service.recordMovement({
      materialId: materialId.trim(),
      type: "CONSUMPTION",
      quantity: consumedQuantity,
      note:
        typeof noteValue === "string"
          ? noteValue.trim() || undefined
          : undefined,
      createdById: user.id,
    });
    revalidatePath("/inventory");
    revalidatePath("/");
  });
}
