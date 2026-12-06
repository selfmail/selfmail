import { sql } from "drizzle-orm";
import {
  inet,
  pgSchema,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const authSchema = pgSchema("auth");

export const session = authSchema.table("session", {
  id: uuid("id").primaryKey().default(sql`uuidv7()`),
  tokenHash: varchar("tokenHash", { length: 60 }).notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  userAgent: text("user_agent"),
  ipAddress: inet("ip_address"),
});

export const user = authSchema.table("user", {
  id: uuid("id").primaryKey().default(sql`uuidv7()`),

  email: varchar("email", { length: 320 }).notNull().unique(),
  emailVerified: timestamp("email_verified", { withTimezone: true }),

  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),

  name: text("name"),
  image: text("image"),
});

export const account = authSchema.table("account", {
  id: uuid("id").primaryKey().default(sql`uuidv7()`),

  userId: uuid("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),

  type: varchar("type", { length: 255 }).notNull(),
  provider: varchar("provider", { length: 255 }).notNull(),
  providerAccountId: varchar("provider_account_id", { length: 255 }).notNull(),
  refreshToken: text("refresh_token"),
  accessToken: text("access_token"),
  accessTokenExpires: timestamp("access_token_expires", { withTimezone: true }),
});

export const magicLink = authSchema.table("magic_link", {
  id: uuid("id").primaryKey().default(sql`uuidv7()`),
  tokenHash: varchar("token_hash", { length: 60 }).notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),

  userId: uuid("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

export const emailVerificationToken = authSchema.table(
  "email_verification_token",
  {
    id: uuid("id").primaryKey().default(sql`uuidv7()`),
    tokenHash: varchar("token_hash", { length: 60 }).notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),

    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  }
);

export const twoFactorAuthToken = authSchema.table("two_factor_auth_token", {
  id: uuid("id").primaryKey().default(sql`uuidv7()`),
  tokenHash: varchar("token_hash", { length: 60 }).notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),

  userId: uuid("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});
