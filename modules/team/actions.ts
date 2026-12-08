"use server";

import { redirect } from "next/navigation";
import { DomainError, run, type ActionResult } from "@/lib/result";
import { createSession, getSession } from "@/lib/session";
import { authenticate, getUserById, updateSettings } from "./service";
import type { WorkspaceSettings } from "./types";

export async function login(
  _previousState: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const email = formData.get("email");
  const password = formData.get("password");

  const result = await run(async () => {
    const user = await authenticate(
      typeof email === "string" ? email : "",
      typeof password === "string" ? password : "",
    );
    await createSession(user.id, {
      remember: formData.get("remember") === "on",
    });
  });

  if (!result.ok) return result;
  redirect("/");
}

export async function saveSettings(input: WorkspaceSettings) {
  return run(async () => {
    const session = await getSession();
    if (!session) {
      throw new DomainError("Sign in to change workspace settings.");
    }

    const user = await getUserById(session.userId);
    if (!user?.isActive || user.role !== "ADMIN") {
      throw new DomainError(
        "Only active admins can change workspace settings.",
      );
    }

    return updateSettings(input);
  });
}

// Server actions for the team module. Keep them thin:
//   1. check who is signed in
//   2. call the service inside run()
//   3. revalidatePath("/team")
//
// Example shape (added by TEAM-2):
//
//   export async function addMember(input: AddMemberInput) {
//     return run(async () => {
//       await service.addMember(input);
//       revalidatePath("/team");
//     });
//   }
