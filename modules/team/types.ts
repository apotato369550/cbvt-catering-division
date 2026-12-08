export const ROLES = [
  "ADMIN",
  "MANAGEMENT",
  "KITCHEN_STAFF",
  "VIEWER",
] as const;
export type Role = (typeof ROLES)[number];

export type UpdateUserInput = {
  id: string;
  name: string;
  email: string;
  role: Role;
};

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "Admin",
  MANAGEMENT: "Management",
  KITCHEN_STAFF: "Kitchen staff",
  VIEWER: "Viewer",
};

// Safe to send to the browser. Never includes the password hash.
export type UserItem = {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
};

export type CreateUserInput = {
  name: string;
  email: string;
  role: Role;
};

export type CreatedUser = {
  member: UserItem;
  temporaryPassword: string;
};

export const INVALID_LOGIN_MESSAGE = "Invalid email or password";

export type WorkspaceSettings = {
  workspaceName: string;
  prepRemindersEnabled: boolean;
  requirePoApproval: boolean;
};
