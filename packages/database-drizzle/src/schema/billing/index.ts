import { defineRelationsPart } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgSchema,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import type { DatabaseSchema } from "../..";
import { workspace } from "../workspaces";

export const billingSchema = pgSchema("billing");

export const billingPlan = billingSchema.enum("plan", ["FREE", "BASIC"]);
export const checkoutStatus = billingSchema.enum("checkout_status", [
  "PENDING",
  "COMPLETED",
  "CANCELED",
]);

export const billingCustomer = billingSchema.table("customer", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id")
    .notNull()
    .unique()
    .references(() => workspace.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }),
  polarCustomerId: text("polar_customer_id").notNull().unique(),
  polarExternalId: text("polar_external_id").notNull().unique(),
  type: text("type").notNull(),
  email: text("email"),
  name: text("name"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .$onUpdate(() => new Date())
    .notNull(),
});

export const subscription = billingSchema.table(
  "subscription",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .unique()
      .references(() => workspace.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),
    polarSubscriptionId: text("polar_subscription_id").notNull().unique(),
    polarCustomerId: text("polar_customer_id").notNull(),
    polarProductId: text("polar_product_id").notNull(),
    plan: billingPlan("plan").default("FREE").notNull(),
    status: text("status").notNull(),
    seats: integer("seats"),
    amount: integer("amount"),
    currency: text("currency"),
    currentPeriodStart: timestamp("current_period_start", {
      withTimezone: true,
    }),
    currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }),
    trialStart: timestamp("trial_start", { withTimezone: true }),
    trialEnd: timestamp("trial_end", { withTimezone: true }),
    cancelAtPeriodEnd: boolean("cancel_at_period_end").default(false).notNull(),
    canceledAt: timestamp("canceled_at", { withTimezone: true }),
    startedAt: timestamp("started_at", { withTimezone: true }),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    metadata: jsonb("metadata"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("subscription_polar_customer_id_idx").on(table.polarCustomerId),
  ]
);

export const checkout = billingSchema.table(
  "checkout",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),
    polarCheckoutId: text("polar_checkout_id").notNull().unique(),
    stripeSessionId: text("stripe_session_id").unique(),
    plan: billingPlan("plan").notNull(),
    status: checkoutStatus("status").default("PENDING").notNull(),
    seats: integer("seats").notNull(),
    url: text("url"),
    createdByMemberId: uuid("created_by_member_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("checkout_workspace_id_idx").on(table.workspaceId),
    index("checkout_created_by_member_id_idx").on(table.createdByMemberId),
  ]
);

export const billingEntitlement = billingSchema.table(
  "entitlement",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),
    key: text("key").notNull(),
    polarBenefitId: text("polar_benefit_id"),
    active: boolean("active").default(true).notNull(),
    limit: integer("limit"),
    metadata: jsonb("metadata"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    unique().on(table.workspaceId, table.key),
    index("entitlement_polar_benefit_id_idx").on(table.polarBenefitId),
  ]
);

export const billingWebhookEvent = billingSchema.table(
  "webhook_event",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    polarEventId: text("polar_event_id").notNull().unique(),
    type: text("type").notNull(),
    workspaceId: uuid("workspace_id"),
    processedAt: timestamp("processed_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    payload: jsonb("payload"),
  },
  (table) => [
    index("webhook_event_workspace_id_idx").on(table.workspaceId),
    index("webhook_event_type_idx").on(table.type),
  ]
);

export const stripePrices = billingSchema.table("stripe_prices", {
  id: uuid("id").defaultRandom().primaryKey(),
  stripePriceId: text("stripe_price_id").unique(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export function defineBillingRelations(schema: DatabaseSchema) {
  return defineRelationsPart(schema, (r) => ({
    billingCustomer: {
      workspace: r.one.workspace({
        from: r.billingCustomer.workspaceId,
        to: r.workspace.id,
        optional: false,
      }),
    },
    subscription: {
      workspace: r.one.workspace({
        from: r.subscription.workspaceId,
        to: r.workspace.id,
        optional: false,
      }),
    },
    checkout: {
      workspace: r.one.workspace({
        from: r.checkout.workspaceId,
        to: r.workspace.id,
        optional: false,
      }),
    },
    billingEntitlement: {
      workspace: r.one.workspace({
        from: r.billingEntitlement.workspaceId,
        to: r.workspace.id,
        optional: false,
      }),
    },
  }));
}
