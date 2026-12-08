"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { DomainError, run, type ActionResult } from "@/lib/result";
import { clearSession, createSession, getSession } from "@/lib/session";
import {
  authenticate,
  createUser,
  deactivateUser as deactivateTeamUser,
  getCurrentUser as getAuthenticatedUser,
  getUserById,
  reactivateUser as reactivateTeamUser,
  updateSettings,
  updateUser,
} from "./service";
import type {
  CreateUserInput,
  UpdateUserInput,
  WorkspaceSettings,
} from "./types";

export async function getShellUser(): Promise<{ name: string }> {
  const user = await getAuthenticatedUser();
  return { name: user.name };
}

export async function logout(): Promise<never> {
  await clearSession();
  redirect("/login");
}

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

export async function updateTeamMember(input: UpdateUserInput) {
  return run(async () => {
    const session = await getSession();
    if (!session) {
      throw new DomainError("Sign in to update a team member.");
    }

    const user = await getUserById(session.userId);
    if (!user?.isActive || user.role !== "ADMIN") {
      throw new DomainError("Only active admins can update team members.");
    }

    const updatedUser = await updateUser(input);
    revalidatePath("/team");
    return updatedUser;
  });
}

export async function deactivateUser(id: string) {
  return run(async () => {
    const session = await getSession();
    if (!session) {
      throw new DomainError("Sign in to deactivate a team member.");
    }

    const user = await getUserById(session.userId);
    if (!user?.isActive || user.role !== "ADMIN") {
      throw new DomainError("Only active admins can deactivate team members.");
    }

    const deactivatedUser = await deactivateTeamUser(id, session.userId);
    revalidatePath("/team");
    return deactivatedUser;
  });
}

export async function reactivateUser(id: string) {
  return run(async () => {
    const session = await getSession();
    if (!session) {
      throw new DomainError("Sign in to reactivate a team member.");
    }

    const user = await getUserById(session.userId);
    if (!user?.isActive || user.role !== "ADMIN") {
      throw new DomainError("Only active admins can reactivate team members.");
    }

    const reactivatedUser = await reactivateTeamUser(id);
    revalidatePath("/team");
    return reactivatedUser;
  });
}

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
