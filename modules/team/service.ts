import { DomainError } from "@/lib/result";
import * as repo from "./repository";
import {
  INVALID_LOGIN_MESSAGE,
  ROLES,
  type CreateUserInput,
  type CreatedUser,
  type Role,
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

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

export async function createUser(
  input: CreateUserInput,
): Promise<CreatedUser> {
  const name = typeof input?.name === "string" ? input.name.trim() : "";
  const email =
    typeof input?.email === "string" ? input.email.trim().toLowerCase() : "";

  if (!name) throw new DomainError("Name is required.");
  if (!email) throw new DomainError("Email is required.");
  if (
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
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
    if (isUniqueConstraintError(error)) {
      throw new DomainError("An account with this email already exists.");
    }
    throw error;
  }
}

// TEMPORARY until LOG-4: pretends the first admin is signed in.
export async function getCurrentUser(): Promise<UserItem> {
  const row = await repo.findFirstActiveAdmin();
  if (!row) {
    throw new DomainError("No admin user found. Run `npx prisma db seed`.");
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
