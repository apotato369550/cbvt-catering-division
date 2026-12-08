import { db } from "@/lib/db";
import type { WorkspaceSettings } from "./types";

// passwordHash is never selected here. LOG-1 adds its own query for sign-in.
const publicFields = {
  id: true,
  name: true,
  email: true,
  role: true,
  isActive: true,
} as const;

export function findAllUsers() {
  return db.user.findMany({ select: publicFields, orderBy: { name: "asc" } });
}

export function findUserById(id: string) {
  return db.user.findUnique({ where: { id }, select: publicFields });
}

export function findUserByEmail(email: string) {
  return db.user.findUnique({ where: { email }, select: { id: true } });
}

export function insertUser(data: {
  name: string;
  email: string;
  role: string;
  passwordHash: string;
}) {
  return db.user.create({
    data,
    select: publicFields,
  });
}

export function updateUserById(
  id: string,
  data: { name: string; email: string; role: string },
) {
  return db.user.update({
    where: { id },
    data,
    select: publicFields,
  });
}

export function updateUserActiveState(id: string, isActive: boolean) {
  return db.user.update({
    where: { id },
    data: { isActive },
    select: publicFields,
  });
}

export function findFirstActiveAdmin() {
  return db.user.findFirst({
    where: { role: "ADMIN", isActive: true },
    select: publicFields,
    orderBy: { createdAt: "asc" },
  });
}

// Used only by sign-in. This is the ONLY query that selects passwordHash.
export function findUserForLogin(email: string) {
  return db.user.findUnique({
    where: { email },
    select: { ...publicFields, passwordHash: true },
  });
}

const settingsId = "default";
const settingsFields = {
  workspaceName: true,
  prepRemindersEnabled: true,
  requirePoApproval: true,
} as const;

export function findSettings() {
  return db.workspaceSetting.findUnique({
    where: { id: settingsId },
    select: settingsFields,
  });
}

export function upsertSettings(settings: WorkspaceSettings) {
  return db.workspaceSetting.upsert({
    where: { id: settingsId },
    create: { id: settingsId, ...settings },
    update: settings,
    select: settingsFields,
  });
}
