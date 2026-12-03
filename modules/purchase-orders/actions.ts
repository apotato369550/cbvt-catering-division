"use server";

import { revalidatePath } from "next/cache";
import { DomainError, run } from "@/lib/result";
import { getSession } from "@/lib/session";
import { getUserById } from "@/modules/team";
import { createPurchaseOrder } from "./service";
import type { CreateOrderInput } from "./types";

export async function createOrder(input: CreateOrderInput) {
  return run(async () => {
    const session = await getSession();
    if (!session) throw new DomainError("Sign in to create a purchase order.");

    const user = await getUserById(session.userId);
    if (!user?.isActive) {
      throw new DomainError("Your account is not active.");
    }

    const order = await createPurchaseOrder(input, user.id);
    revalidatePath("/purchase-orders");
    return order;
  });
}
