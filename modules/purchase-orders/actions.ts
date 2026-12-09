"use server";

import { revalidatePath } from "next/cache";
import { DomainError, run } from "@/lib/result";
import { getSession } from "@/lib/session";
import { getUserById } from "@/modules/team";
import {
  approvePurchaseOrder as approveOrder,
  cancelPurchaseOrder as cancelOrder,
  createPurchaseOrder,
  updateOrder,
} from "./service";
import type { CreateOrderInput, OrderUpdate } from "./types";

async function requireActiveUser() {
  const session = await getSession();
  const user = session ? await getUserById(session.userId) : null;
  if (!user?.isActive) {
    throw new DomainError("Sign in with an active account to manage orders.");
  }
  return user;
}

export async function createOrder(input: CreateOrderInput) {
  return run(async () => {
    const user = await requireActiveUser();
    const order = await createPurchaseOrder(input, user.id);
    revalidatePath("/purchase-orders");
    revalidatePath("/");
    return order;
  });
}

export async function updatePurchaseOrder(input: OrderUpdate) {
  return run(async () => {
    const user = await requireActiveUser();
    await updateOrder(input, user.id);
    revalidatePath("/purchase-orders");
    revalidatePath("/inventory");
    revalidatePath("/");
  });
}

export async function approvePurchaseOrder(id: string) {
  return run(async () => {
    const user = await requireActiveUser();
    if (user.role !== "ADMIN") {
      throw new DomainError("Only active admins can approve purchase orders.");
    }
    await approveOrder(id, user.id);
    revalidatePath("/purchase-orders");
    revalidatePath("/");
  });
}

export async function cancelPurchaseOrder(id: string) {
  return run(async () => {
    await requireActiveUser();
    await cancelOrder(id);
    revalidatePath("/purchase-orders");
    revalidatePath("/");
  });
}
