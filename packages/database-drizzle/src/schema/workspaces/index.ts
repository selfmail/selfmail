import { defineRelationsPart, sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  index,
  pgSchema,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import type { DatabaseSchema } from "../..";
import { user } from "../auth";

export const workspaceSchema = pgSchema("workspace");

export const workspace = workspaceSchema.table(
  "workspace",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    description: text("description"),
    avatar: text("avatar"),
    slug: text("slug").default(sql`gen_random_uuid()::text`).notNull().unique(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict", onUpdate: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("workspace_owner_id_idx").on(table.ownerId)]
);

export const member = workspaceSchema.table(
  "member",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    profileName: text("profile_name").notNull(),
    nickName: text("nickname"),
    description: text("description"),
    image: text("image"),
    storageBytes: bigint("storage_bytes", { mode: "bigint" })
      .default(0n)
      .notNull(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, {
        onDelete: "restrict",
        onUpdate: "cascade",
      }),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict", onUpdate: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [unique().on(table.workspaceId, table.userId)]
);

export const domain = workspaceSchema.table("domain", {
  id: uuid("id").defaultRandom().primaryKey(),
  domain: text("domain").notNull().unique(),
  workspaceId: uuid("workspace_id")
    .notNull()
    .references(() => workspace.id, {
      onDelete: "restrict",
      onUpdate: "cascade",
    }),
  verified: boolean("verified").default(false).notNull(),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  public: boolean("public").default(false).notNull(),
  verificationToken: text("verification_token").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .$onUpdate(() => new Date())
    .notNull(),
});

export const notificationType = workspaceSchema.enum("notification_type", [
  "info",
  "warning",
  "error",
]);

export const notification = workspaceSchema.table("notification", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => user.id, {
    onDelete: "set null",
    onUpdate: "cascade",
  }),
  memberId: uuid("member_id").references(() => member.id, {
    onDelete: "set null",
    onUpdate: "cascade",
  }),
  type: notificationType("type").default("info").notNull(),
  title: text("title").notNull(),
  message: text("message").notNull(),
  read: boolean("read").default(false).notNull(),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const activityColor = workspaceSchema.enum("activity_color", [
  "neutral",
  "positive",
  "negative",
]);

export const activityType = workspaceSchema.enum("activity_type", [
  "task",
  "note",
  "event",
  "reminder",
]);

export const activity = workspaceSchema.table(
  "activity",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: text("title").notNull(),
    description: text("description"),
    color: activityColor("color").notNull(),
    type: activityType("type").notNull(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, {
        onDelete: "restrict",
        onUpdate: "cascade",
      }),
    userId: uuid("user_id").references(() => user.id, {
      onDelete: "set null",
      onUpdate: "cascade",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("activity_workspace_id_idx").on(table.workspaceId),
    index("activity_user_id_idx").on(table.userId),
    index("activity_created_at_idx").on(table.createdAt),
    index("activity_type_idx").on(table.type),
  ]
);

export function defineWorkspaceRelations(schema: DatabaseSchema) {
  return defineRelationsPart(schema, (r) => ({
    workspace: {
      owner: r.one.user({
        from: r.workspace.ownerId,
        to: r.user.id,
        optional: false,
      }),
      members: r.many.member(),
      roles: r.many.role({
        from: r.workspace.id,
        to: r.role.workspaceId,
      }),
      domains: r.many.domain(),
      smtpCredentials: r.many.smtpCredentials({
        from: r.workspace.id,
        to: r.smtpCredentials.workspaceId,
      }),
      activities: r.many.activity(),
      invitations: r.many.invitation({
        from: r.workspace.id,
        to: r.invitation.workspaceId,
      }),
      drafts: r.many.draft({
        from: r.workspace.id,
        to: r.draft.workspaceId,
      }),
      billingCustomer: r.one.billingCustomer({
        from: r.workspace.id,
        to: r.billingCustomer.workspaceId,
      }),
      billingOperation: r.many.billingOperation({
        from: r.workspace.id,
        to: r.billingOperation.workspaceId,
      }),
      billingPriceAccess: r.many.billingPriceAccess({
        from: r.workspace.id,
        to: r.billingPriceAccess.workspaceId,
      }),
      billingProductAccess: r.many.billingProductAccess({
        from: r.workspace.id,
        to: r.billingProductAccess.workspaceId,
      }),
      billingSubscription: r.one.subscription({
        from: r.workspace.id,
        to: r.subscription.workspaceId,
      }),
      billingCheckouts: r.many.checkout({
        from: r.workspace.id,
        to: r.checkout.workspaceId,
      }),
      billingEntitlements: r.many.billingEntitlement({
        from: r.workspace.id,
        to: r.billingEntitlement.workspaceId,
      }),
    },
    member: {
      user: r.one.user({
        from: r.member.userId,
        to: r.user.id,
        optional: false,
      }),
      workspace: r.one.workspace({
        from: r.member.workspaceId,
        to: r.workspace.id,
        optional: false,
      }),
      roles: r.many.role({
        from: r.member.id.through(r.memberRole.memberId),
        to: r.role.id.through(r.memberRole.roleId),
      }),
      memberPermissions: r.many.memberPermission({
        from: r.member.id,
        to: r.memberPermission.memberId,
      }),
      memberAddresses: r.many.memberAddress({
        from: r.member.id,
        to: r.memberAddress.memberId,
      }),
      smtpCredentials: r.many.smtpCredentials({
        from: r.member.id,
        to: r.smtpCredentials.memberId,
      }),
      notifications: r.many.notification(),
      invitations: r.many.invitation({
        from: r.member.id,
        to: r.invitation.invitedById,
      }),
      drafts: r.many.draft({
        from: r.member.id,
        to: r.draft.memberId,
      }),
    },
    domain: {
      workspace: r.one.workspace({
        from: r.domain.workspaceId,
        to: r.workspace.id,
        optional: false,
      }),
      addresses: r.many.address({
        from: r.domain.id,
        to: r.address.domainId,
      }),
    },
    notification: {
      member: r.one.member({
        from: r.notification.memberId,
        to: r.member.id,
      }),
      user: r.one.user({
        from: r.notification.userId,
        to: r.user.id,
      }),
    },
    activity: {
      workspace: r.one.workspace({
        from: r.activity.workspaceId,
        to: r.workspace.id,
        optional: false,
      }),
      user: r.one.user({
        from: r.activity.userId,
        to: r.user.id,
      }),
    },
  }));
}
