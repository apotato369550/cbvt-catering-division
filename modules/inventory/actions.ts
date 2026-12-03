"use server";

import { revalidatePath } from "next/cache";
import { DomainError, run } from "@/lib/result";
import { getSession } from "@/lib/session";
import { getUserById } from "@/modules/team";
import { archiveMaterial } from "./service";

export async function archiveMaterialAction(materialId: string) {
  return run(async () => {
    const session = await getSession();
    const user = session ? await getUserById(session.userId) : null;
    if (!user?.isActive) {
      throw new DomainError(
        "Sign in with an active account to remove a material.",
      );
    }

    await archiveMaterial(materialId);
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
