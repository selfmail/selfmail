import { defineRelationsPart } from "drizzle-orm";
import {
  index,
  inet,
  integer,
  pgSchema,
  text,
  timestamp,
  unique,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import type { DatabaseSchema } from "../..";

export const authSchema = pgSchema("auth");

export const authProvider = authSchema.enum("auth_provider", [
  "GOOGLE",
  "EMAIL",
]);

export const user = authSchema.table("user", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: varchar("email", { length: 320 }).notNull().unique(),
  emailVerified: timestamp("email_verified", { withTimezone: true }),
  name: text("name"),
  avatar: text("avatar"),
  maxWorkspaces: integer("max_workspaces").default(10).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .$onUpdate(() => new Date())
    .notNull(),
});

export const session = authSchema.table(
  "session",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tokenHash: varchar("token_hash", { length: 60 }).notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    userAgent: text("user_agent"),
    ipAddress: inet("ip_address"),
    encryptedMetadata: text("encrypted_metadata"),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade", onUpdate: "cascade" }),
  },
  (table) => [index("session_user_id_idx").on(table.userId)]
);

export const account = authSchema.table(
  "account",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade", onUpdate: "cascade" }),
    type: varchar("type", { length: 255 }).notNull(),
    provider: authProvider("provider").notNull(),
    providerAccountId: varchar("provider_account_id", {
      length: 255,
    }).notNull(),
    refreshToken: text("refresh_token"),
    accessToken: text("access_token"),
    accessTokenExpires: timestamp("access_token_expires", {
      withTimezone: true,
    }),
    tokenType: text("token_type"),
    scope: text("scope"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    unique().on(table.provider, table.providerAccountId),
    index("account_user_id_idx").on(table.userId),
  ]
);

export const magicLink = authSchema.table(
  "magic_link",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: varchar("email", { length: 320 }).notNull(),
    tokenHash: varchar("token_hash", { length: 60 }).notNull().unique(),
    browserTokenHash: text("browser_token_hash"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    userId: uuid("user_id").references(() => user.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }),
  },
  (table) => [index("magic_link_email_idx").on(table.email)]
);

export const emailVerificationToken = authSchema.table(
  "email_verification_token",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: varchar("email", { length: 320 }).notNull(),
    tokenHash: varchar("token_hash", { length: 60 }).notNull().unique(),
    browserTokenHash: text("browser_token_hash"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade", onUpdate: "cascade" }),
  },
  (table) => [
    index("email_verification_token_email_idx").on(table.email),
    index("email_verification_token_user_id_idx").on(table.userId),
  ]
);

export const twoFactorAuthToken = authSchema.table(
  "two_factor_auth_token",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tokenHash: varchar("token_hash", { length: 60 }).notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade", onUpdate: "cascade" }),
  },
  (table) => [index("two_factor_auth_token_user_id_idx").on(table.userId)]
);

export function defineAuthRelations(schema: DatabaseSchema) {
  return defineRelationsPart(schema, (r) => ({
    user: {
      accounts: r.many.account(),
      sessions: r.many.session(),
      magicLinks: r.many.magicLink(),
      emailVerifications: r.many.emailVerificationToken(),
      twoFactorTokens: r.many.twoFactorAuthToken(),
      workspaces: r.many.workspace({
        from: r.user.id,
        to: r.workspace.ownerId,
      }),
      members: r.many.member({
        from: r.user.id,
        to: r.member.userId,
      }),
      activities: r.many.activity({
        from: r.user.id,
        to: r.activity.userId,
      }),
      smtpCredentials: r.many.smtpCredentials({
        from: r.user.id,
        to: r.smtpCredentials.userId,
      }),
      notifications: r.many.notification({
        from: r.user.id,
        to: r.notification.userId,
      }),
      invitations: r.many.invitation({
        from: r.user.id,
        to: r.invitation.userId,
      }),
    },
    account: {
      user: r.one.user({
        from: r.account.userId,
        to: r.user.id,
        optional: false,
      }),
    },
    session: {
      user: r.one.user({
        from: r.session.userId,
        to: r.user.id,
        optional: false,
      }),
    },
    magicLink: {
      user: r.one.user({
        from: r.magicLink.userId,
        to: r.user.id,
      }),
    },
    emailVerificationToken: {
      user: r.one.user({
        from: r.emailVerificationToken.userId,
        to: r.user.id,
        optional: false,
      }),
    },
    twoFactorAuthToken: {
      user: r.one.user({
        from: r.twoFactorAuthToken.userId,
        to: r.user.id,
        optional: false,
      }),
    },
  }));
}
