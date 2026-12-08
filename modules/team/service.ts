import { DomainError } from "@/lib/result";
import { getSession } from "@/lib/session";
import * as repo from "./repository";
import {
  INVALID_LOGIN_MESSAGE,
  ROLES,
  type CreateUserInput,
  type CreatedUser,
  type Role,
  type UpdateUserInput,
  type UserItem,
  type WorkspaceSettings,
} from "./types";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";

type UserRow = Awaited<ReturnType<typeof repo.findAllUsers>>[number];

function toUserItem(row: UserRow): UserItem {
  return { ...row, role: row.role as Role };
}

export async function listUsers(): Promise<UserItem[]> {
  return (await repo.findAllUsers()).map(toUserItem);
}

export async function getUserById(id: string): Promise<UserItem | null> {
  const row = await repo.findUserById(id);
  return row ? toUserItem(row) : null;
}

function isRole(value: unknown): value is Role {
  return ROLES.some((role) => role === value);
}

function hasPrismaErrorCode(error: unknown, code: string): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === code
  );
}

export async function createUser(input: CreateUserInput): Promise<CreatedUser> {
  const name = typeof input?.name === "string" ? input.name.trim() : "";
  const email =
    typeof input?.email === "string" ? input.email.trim().toLowerCase() : "";

  if (!name) throw new DomainError("Name is required.");
  if (!email) throw new DomainError("Email is required.");
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new DomainError("Enter a valid email address.");
  }
  if (!isRole(input?.role)) {
    throw new DomainError("Select a valid role.");
  }
  if (await repo.findUserByEmail(email)) {
    throw new DomainError("An account with this email already exists.");
  }

  const temporaryPassword = randomBytes(24).toString("hex");
  const passwordHash = await bcrypt.hash(temporaryPassword, 10);

  try {
    const row = await repo.insertUser({
      name,
      email,
      role: input.role,
      passwordHash,
    });
    return { member: toUserItem(row), temporaryPassword };
  } catch (error) {
    if (hasPrismaErrorCode(error, "P2002")) {
      throw new DomainError("An account with this email already exists.");
    }
    throw error;
  }
}

export async function updateUser(input: UpdateUserInput): Promise<UserItem> {
  const id = typeof input?.id === "string" ? input.id.trim() : "";
  const name = typeof input?.name === "string" ? input.name.trim() : "";
  const email =
    typeof input?.email === "string" ? input.email.trim().toLowerCase() : "";

  if (!id) throw new DomainError("Select a team member to update.");
  if (!name) throw new DomainError("Name is required.");
  if (!email) throw new DomainError("Email is required.");
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new DomainError("Enter a valid email address.");
  }
  if (!isRole(input?.role)) {
    throw new DomainError("Select a valid role.");
  }

  const existingUsers = await repo.findAllUsers();
  if (!existingUsers.some((user) => user.id === id)) {
    throw new DomainError("Team member not found.");
  }
  if (
    existingUsers.some(
      (user) => user.id !== id && user.email.toLowerCase() === email,
    )
  ) {
    throw new DomainError("An account with this email already exists.");
  }

  try {
    const row = await repo.updateUserById(id, {
      name,
      email,
      role: input.role,
    });
    return toUserItem(row);
  } catch (error) {
    if (hasPrismaErrorCode(error, "P2002")) {
      throw new DomainError("An account with this email already exists.");
    }
    if (hasPrismaErrorCode(error, "P2025")) {
      throw new DomainError("Team member not found.");
    }
    throw error;
  }
}

export async function deactivateUser(
  id: string,
  actingAdminId?: string,
): Promise<UserItem> {
  const normalizedId = typeof id === "string" ? id.trim() : "";
  if (!normalizedId) {
    throw new DomainError("Select a team member to deactivate.");
  }

  const existingUsers = await repo.findAllUsers();
  const member = existingUsers.find((user) => user.id === normalizedId);
  if (!member) {
    throw new DomainError("Team member not found.");
  }
  if (!member.isActive) {
    throw new DomainError("Team member is already inactive.");
  }
  if (actingAdminId && normalizedId === actingAdminId) {
    throw new DomainError(
      "Administrators cannot deactivate their own account.",
    );
  }

  if (member.role === "ADMIN") {
    const activeAdmins = existingUsers.filter(
      (user) => user.role === "ADMIN" && user.isActive,
    );
    if (activeAdmins.length <= 1) {
      throw new DomainError("Cannot deactivate the last active administrator.");
    }
  }

  try {
    const row = await repo.updateUserActiveState(normalizedId, false);
    return toUserItem(row);
  } catch (error) {
    if (hasPrismaErrorCode(error, "P2025")) {
      throw new DomainError("Team member not found.");
    }
    throw error;
  }
}

export async function reactivateUser(id: string): Promise<UserItem> {
  const normalizedId = typeof id === "string" ? id.trim() : "";
  if (!normalizedId) {
    throw new DomainError("Select a team member to reactivate.");
  }

  const member = await repo.findUserById(normalizedId);
  if (!member) {
    throw new DomainError("Team member not found.");
  }
  if (member.isActive) {
    throw new DomainError("Team member is already active.");
  }

  try {
    const row = await repo.updateUserActiveState(normalizedId, true);
    return toUserItem(row);
  } catch (error) {
    if (hasPrismaErrorCode(error, "P2025")) {
      throw new DomainError("Team member not found.");
    }
    throw error;
  }
}

export async function getCurrentUser(): Promise<UserItem> {
  const session = await getSession();
  if (!session) {
    throw new DomainError("Sign in to continue.");
  }

  const row = await repo.findUserById(session.userId);
  if (!row?.isActive) {
    throw new DomainError("Your account is unavailable. Sign in again.");
  }

  return toUserItem(row);
}

// Compared against when the email is unknown, so "unknown email"
// takes as long as "wrong password".
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);

export async function authenticate(
  email: string,
  password: string,
): Promise<UserItem> {
  const normalized = (email ?? "").trim().toLowerCase();
  if (!normalized || !password || password.length > 200) {
    throw new DomainError(INVALID_LOGIN_MESSAGE);
  }

  const row = await repo.findUserForLogin(normalized);
  const passwordOk = await bcrypt.compare(
    password,
    row?.passwordHash ?? DUMMY_HASH,
  );

  if (!row || !row.isActive || !passwordOk) {
    throw new DomainError(INVALID_LOGIN_MESSAGE);
  }

  // Built field by field so passwordHash can never leak out.
  return toUserItem({
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    isActive: row.isActive,
  });
}

const defaultSettings: WorkspaceSettings = {
  workspaceName: "CBVT Kitchen",
  prepRemindersEnabled: true,
  requirePoApproval: false,
};

export async function getSettings(): Promise<WorkspaceSettings> {
  return (await repo.findSettings()) ?? { ...defaultSettings };
}

export async function updateSettings(
  input: WorkspaceSettings,
): Promise<WorkspaceSettings> {
  const workspaceName =
    typeof input?.workspaceName === "string" ? input.workspaceName.trim() : "";
  if (!workspaceName) throw new DomainError("Workspace name is required.");

  const { prepRemindersEnabled, requirePoApproval } = input;
  if (
    typeof prepRemindersEnabled !== "boolean" ||
    typeof requirePoApproval !== "boolean"
  ) {
    throw new DomainError("Workspace preferences must be on or off.");
  }

  return repo.upsertSettings({
    workspaceName,
    prepRemindersEnabled,
    requirePoApproval,
  });
}
