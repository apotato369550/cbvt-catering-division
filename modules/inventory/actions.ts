"use server";

import { revalidatePath } from "next/cache";
import { DomainError, run } from "@/lib/result";
import { getSession } from "@/lib/session";
import { getUserById } from "@/modules/team";
import { recordMovement } from "./service";

export async function logConsumptionAction(formData: FormData) {
  return run(async () => {
    const session = await getSession();
    const user = session ? await getUserById(session.userId) : null;
    if (!user?.isActive) {
      throw new DomainError(
        "Sign in with an active account to log consumption.",
      );
    }

    const materialId = formData.get("materialId");
    if (typeof materialId !== "string" || !materialId.trim()) {
      throw new DomainError("Select a material.");
    }

    const quantityInput = formData.get("quantity");
    const quantity =
      typeof quantityInput === "string" ? Number(quantityInput) : NaN;
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new DomainError("Enter a quantity greater than zero.");
    }

    const note = formData.get("note");
    await recordMovement({
      materialId,
      type: "CONSUMPTION",
      quantity,
      note: typeof note === "string" ? note.trim() || undefined : undefined,
      createdById: user.id,
    });
    revalidatePath("/inventory");
    revalidatePath("/");
  });
}

// Server actions for the inventory module. Keep them thin:
//   1. check who is signed in
//   2. call the service inside run()
//   3. revalidatePath("/inventory")
//
// Example shape (added by INV-12):
//
//   export async function addMaterial(input: AddMaterialInput) {
//     return run(async () => {
//       await service.addMaterial(input);
//       revalidatePath("/inventory");
//     });
//   }
