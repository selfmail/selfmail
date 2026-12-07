import { defineRelationsPart, sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  doublePrecision,
  index,
  jsonb,
  pgSchema,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import type { DatabaseSchema } from "../..";
import { user } from "../auth";
import { domain, member, workspace } from "../workspaces";

export const mailSchema = pgSchema("mail");

export const mailboxMemberRole = mailSchema.enum("member_role", [
  "owner",
  "admin",
  "member",
]);

export const emailSort = mailSchema.enum("sort", [
  "normal",
  "important",
  "spam",
  "trash",
  "sent",
]);

export const address = mailSchema.table(
  "address",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    handle: text("handle").notNull(),
    email: text("email").notNull().unique(),
    addressSlug: text("address_slug")
      .default(
        sql`translate(substring(md5(random()::text), 1, 5), '0123456789abcdef', 'abcdefghijklmnop')`
      )
      .notNull()
      .unique(),
    usedStorageBytes: bigint("used_storage_bytes", { mode: "bigint" })
      .default(0n)
      .notNull(),
    domainId: uuid("domain_id").references(() => domain.id, {
      onDelete: "set null",
      onUpdate: "cascade",
    }),
  },
  (table) => [unique().on(table.handle, table.domainId)]
);

export const memberAddress = mailSchema.table(
  "member_address",
  {
    memberId: uuid("member_id")
      .notNull()
      .references(() => member.id, {
        onDelete: "restrict",
        onUpdate: "cascade",
      }),
    addressId: uuid("address_id")
      .notNull()
      .references(() => address.id, {
        onDelete: "restrict",
        onUpdate: "cascade",
      }),
    role: mailboxMemberRole("role").default("member").notNull(),
  },
  (table) => [primaryKey({ columns: [table.memberId, table.addressId] })]
);

export const contact = mailSchema.table(
  "contact",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name"),
    description: text("description"),
    image: text("image"),
    blocked: boolean("blocked").default(false).notNull(),
    addressId: uuid("address_id")
      .notNull()
      .references(() => address.id, {
        onDelete: "restrict",
        onUpdate: "cascade",
      }),
    additionalInformation: jsonb("additional_information")
      .array()
      .default(sql`ARRAY[]::jsonb[]`)
      .notNull(),
    email: text("email").notNull(),
  },
  (table) => [unique().on(table.email, table.addressId)]
);

export const email = mailSchema.table(
  "email",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    messageId: text("message_id"),
    subject: text("subject").notNull(),
    date: timestamp("date", { withTimezone: true }).defaultNow().notNull(),
    sizeBytes: bigint("size_bytes", { mode: "bigint" }).notNull(),
    read: boolean("read").default(false).notNull(),
    readAt: timestamp("read_at", { withTimezone: true }),
    from: jsonb("from").notNull(),
    to: jsonb("to").notNull(),
    cc: jsonb("cc"),
    bcc: jsonb("bcc"),
    replyTo: jsonb("reply_to"),
    text: text("text"),
    html: text("html"),
    headers: jsonb("headers"),
    attachments: jsonb("attachments"),
    warning: text("warning"),
    spamScore: doublePrecision("spam_score"),
    virusStatus: text("virus_status"),
    processed: boolean("processed").default(false).notNull(),
    processingError: text("processing_error"),
    rawEmail: text("raw_email"),
    addressId: uuid("address_id")
      .notNull()
      .references(() => address.id, {
        onDelete: "restrict",
        onUpdate: "cascade",
      }),
    contactId: uuid("contact_id").references(() => contact.id, {
      onDelete: "set null",
      onUpdate: "cascade",
    }),
    sort: emailSort("sort").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("email_address_id_idx").on(table.addressId),
    index("email_contact_id_idx").on(table.contactId),
    index("email_date_idx").on(table.date),
    index("email_processed_idx").on(table.processed),
    index("email_read_idx").on(table.read),
  ]
);

export const blocked = mailSchema.table(
  "blocked",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email"),
    domain: text("domain"),
    reason: text("reason").notNull(),
    blockedAt: timestamp("blocked_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [unique().on(table.email, table.domain)]
);

export const smtpCredentials = mailSchema.table(
  "smtp_credentials",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: text("title").notNull(),
    description: text("description"),
    username: text("username").notNull(),
    password: text("password").notNull(),
    passwordViewedAt: timestamp("password_viewed_at", { withTimezone: true }),
    memberId: uuid("member_id")
      .notNull()
      .references(() => member.id, {
        onDelete: "restrict",
        onUpdate: "cascade",
      }),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, {
        onDelete: "restrict",
        onUpdate: "cascade",
      }),
    addressId: uuid("address_id")
      .notNull()
      .references(() => address.id, {
        onDelete: "restrict",
        onUpdate: "cascade",
      }),
    userId: uuid("user_id").references(() => user.id, {
      onDelete: "set null",
      onUpdate: "cascade",
    }),
    activeUntil: timestamp("active_until", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [unique().on(table.username, table.password)]
);

export const draft = mailSchema.table(
  "draft",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: text("title").notNull(),
    from: text("from").notNull(),
    to: text("to"),
    cc: text("cc"),
    bcc: text("bcc"),
    subject: text("subject"),
    body: text("body"),
    public: boolean("public").default(false).notNull(),
    memberId: uuid("member_id")
      .notNull()
      .references(() => member.id, {
        onDelete: "restrict",
        onUpdate: "cascade",
      }),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, {
        onDelete: "restrict",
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
    index("draft_member_id_idx").on(table.memberId),
    index("draft_workspace_id_idx").on(table.workspaceId),
    index("draft_public_idx").on(table.public),
  ]
);

export function defineMailRelations(schema: DatabaseSchema) {
  return defineRelationsPart(schema, (r) => ({
    address: {
      domain: r.one.domain({
        from: r.address.domainId,
        to: r.domain.id,
      }),
      memberAddresses: r.many.memberAddress(),
      emails: r.many.email(),
      smtpCredentials: r.many.smtpCredentials(),
      contacts: r.many.contact(),
    },
    memberAddress: {
      address: r.one.address({
        from: r.memberAddress.addressId,
        to: r.address.id,
        optional: false,
      }),
      member: r.one.member({
        from: r.memberAddress.memberId,
        to: r.member.id,
        optional: false,
      }),
    },
    contact: {
      address: r.one.address({
        from: r.contact.addressId,
        to: r.address.id,
        optional: false,
      }),
      emails: r.many.email(),
    },
    email: {
      address: r.one.address({
        from: r.email.addressId,
        to: r.address.id,
        optional: false,
      }),
      contact: r.one.contact({
        from: r.email.contactId,
        to: r.contact.id,
      }),
    },
    smtpCredentials: {
      address: r.one.address({
        from: r.smtpCredentials.addressId,
        to: r.address.id,
        optional: false,
      }),
      workspace: r.one.workspace({
        from: r.smtpCredentials.workspaceId,
        to: r.workspace.id,
        optional: false,
      }),
      member: r.one.member({
        from: r.smtpCredentials.memberId,
        to: r.member.id,
        optional: false,
      }),
      user: r.one.user({
        from: r.smtpCredentials.userId,
        to: r.user.id,
      }),
    },
    draft: {
      workspace: r.one.workspace({
        from: r.draft.workspaceId,
        to: r.workspace.id,
        optional: false,
      }),
      member: r.one.member({
        from: r.draft.memberId,
        to: r.member.id,
        optional: false,
      }),
    },
  }));
}
