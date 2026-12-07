import { defineRelationsPart } from "drizzle-orm";
import {
  index,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import type { DatabaseSchema } from "../..";
import { member, workspace, workspaceSchema } from "../workspaces";

export const role = workspaceSchema.table(
  "role",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    description: text("description"),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, {
        onDelete: "restrict",
        onUpdate: "cascade",
      }),
  },
  (table) => [unique().on(table.workspaceId, table.name)]
);

export const permission = workspaceSchema.table("permission", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull().unique(),
  description: text("description"),
});

export const rolePermission = workspaceSchema.table(
  "role_permission",
  {
    roleId: uuid("role_id")
      .notNull()
      .references(() => role.id, { onDelete: "restrict", onUpdate: "cascade" }),
    permissionId: uuid("permission_id")
      .notNull()
      .references(() => permission.id, {
        onDelete: "restrict",
        onUpdate: "cascade",
      }),
  },
  (table) => [primaryKey({ columns: [table.roleId, table.permissionId] })]
);

export const memberPermission = workspaceSchema.table(
  "member_permission",
  {
    memberId: uuid("member_id")
      .notNull()
      .references(() => member.id, {
        onDelete: "restrict",
        onUpdate: "cascade",
      }),
    permissionName: text("permission_name")
      .notNull()
      .references(() => permission.name, {
        onDelete: "restrict",
        onUpdate: "cascade",
      }),
    givenAt: timestamp("given_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [primaryKey({ columns: [table.memberId, table.permissionName] })]
);

export const memberRole = workspaceSchema.table(
  "member_role",
  {
    memberId: uuid("member_id")
      .notNull()
      .references(() => member.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),
    roleId: uuid("role_id")
      .notNull()
      .references(() => role.id, { onDelete: "cascade", onUpdate: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.memberId, table.roleId] }),
    index("member_role_role_id_idx").on(table.roleId),
  ]
);

export function definePermissionRelations(schema: DatabaseSchema) {
  return defineRelationsPart(schema, (r) => ({
    role: {
      workspace: r.one.workspace({
        from: r.role.workspaceId,
        to: r.workspace.id,
        optional: false,
      }),
      members: r.many.member({
        from: r.role.id.through(r.memberRole.roleId),
        to: r.member.id.through(r.memberRole.memberId),
      }),
      rolePermissions: r.many.rolePermission(),
      invitations: r.many.invitation({
        from: r.role.id,
        to: r.invitation.roleId,
      }),
    },
    memberRole: {
      member: r.one.member({
        from: r.memberRole.memberId,
        to: r.member.id,
        optional: false,
      }),
      role: r.one.role({
        from: r.memberRole.roleId,
        to: r.role.id,
        optional: false,
      }),
    },
    permission: {
      rolePermissions: r.many.rolePermission(),
      memberPermissions: r.many.memberPermission(),
    },
    rolePermission: {
      role: r.one.role({
        from: r.rolePermission.roleId,
        to: r.role.id,
        optional: false,
      }),
      permission: r.one.permission({
        from: r.rolePermission.permissionId,
        to: r.permission.id,
        optional: false,
      }),
    },
    memberPermission: {
      member: r.one.member({
        from: r.memberPermission.memberId,
        to: r.member.id,
        optional: false,
      }),
      permission: r.one.permission({
        from: r.memberPermission.permissionName,
        to: r.permission.name,
        optional: false,
      }),
    },
  }));
}
