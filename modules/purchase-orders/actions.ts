"use server";

import { revalidatePath } from "next/cache";
import { DomainError, run } from "@/lib/result";
import { getSession } from "@/lib/session";
import { updateOrder } from "./service";
import type { OrderUpdate } from "./types";

export async function updatePurchaseOrder(input: OrderUpdate) {
  return run(async () => {
    if (!(await getSession()))
      throw new DomainError("Sign in to update an order.");
    await updateOrder(input);
    revalidatePath("/purchase-orders");
    revalidatePath("/");
  });
}
