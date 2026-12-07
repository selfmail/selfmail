import { defineRelationsPart } from "drizzle-orm";
import { boolean, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { DatabaseSchema } from "../..";
import { user } from "../auth";
import { role } from "../permissions";
import { member, workspace, workspaceSchema } from "./index";

export const invitationStatus = workspaceSchema.enum("invitation_status", [
  "PENDING",
  "ACCEPTED",
  "DECLINED",
]);

export const invitation = workspaceSchema.table("invitation", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull(),
  message: text("message"),
  tokenHash: text("token_hash").notNull().unique(),
  userToken: text("user_token").unique(),
  roleId: uuid("role_id").references(() => role.id, {
    onDelete: "set null",
    onUpdate: "cascade",
  }),
  inviteAsAdmin: boolean("invite_as_admin").default(false).notNull(),
  status: invitationStatus("status").default("PENDING").notNull(),
  workspaceId: uuid("workspace_id")
    .notNull()
    .references(() => workspace.id, {
      onDelete: "restrict",
      onUpdate: "cascade",
    }),
  invitedById: uuid("invited_by_id")
    .notNull()
    .references(() => member.id, { onDelete: "restrict", onUpdate: "cascade" }),
  userId: uuid("user_id").references(() => user.id, {
    onDelete: "set null",
    onUpdate: "cascade",
  }),
  respondedAt: timestamp("responded_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .$onUpdate(() => new Date())
    .notNull(),
});

export function defineInvitationRelations(schema: DatabaseSchema) {
  return defineRelationsPart(schema, (r) => ({
    invitation: {
      workspace: r.one.workspace({
        from: r.invitation.workspaceId,
        to: r.workspace.id,
        optional: false,
      }),
      invitedBy: r.one.member({
        from: r.invitation.invitedById,
        to: r.member.id,
        optional: false,
      }),
      role: r.one.role({
        from: r.invitation.roleId,
        to: r.role.id,
      }),
      user: r.one.user({
        from: r.invitation.userId,
        to: r.user.id,
      }),
    },
  }));
}
