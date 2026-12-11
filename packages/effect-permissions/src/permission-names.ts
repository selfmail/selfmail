import { Schema } from "effect";

export const permissionNames = [
  "activities:delete",
  "activities:read",
  "activities:see-all",
  "address:create",
  "audit_logs:view",
  "billings:update",
  "billings:view",
  "checkout:create",
  "checkout:delete",
  "domains:add",
  "domains:delete",
  "domains:update",
  "members:invite",
  "members:read",
  "members:remove",
  "permissions:update",
  "settings:delete",
  "settings:update-workspace",
  "workspace:delete",
  "workspace:update",
] as const;

export type PermissionName = (typeof permissionNames)[number];

export const isPermissionName = Schema.is(Schema.Literals(permissionNames));
