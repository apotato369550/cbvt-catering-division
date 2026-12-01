"use server";

import { revalidatePath } from "next/cache";
import { DomainError, run } from "@/lib/result";
import { getSession } from "@/lib/session";
import { createUser, getUserById, updateSettings } from "./service";
import type { CreateUserInput, WorkspaceSettings } from "./types";

export async function createTeamMember(input: CreateUserInput) {
  return run(async () => {
    const session = await getSession();
    if (!session) {
      throw new DomainError("Sign in to add a team member.");
    }

    const user = await getUserById(session.userId);
    if (!user?.isActive || user.role !== "ADMIN") {
      throw new DomainError("Only active admins can add team members.");
    }

    const result = await createUser(input);
    revalidatePath("/team");
    return result;
  });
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
