import { defineRelationsPart } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgSchema,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import type { DatabaseSchema } from "../..";
import { member, workspace } from "../workspaces";

export const billingSchema = pgSchema("billing");

export const checkoutStatus = billingSchema.enum("checkout_status", [
  "pending",
  "open",
  "processing",
  "completed",
  "expired",
  "failed",
  "cancelled",
]);

export const billingVisibility = billingSchema.enum("billing_visibility", [
  "public",
  "private",
]);

// A stripe product
export const plan = billingSchema.table("plan", {
  id: uuid("id").defaultRandom().primaryKey(),

  stripeProductId: text("stripe_product_id").notNull().unique(),
  slug: text("slug").notNull().unique(),

  name: text("name"),
  description: text("description"),

  active: boolean("active").default(true).notNull(),
  visibility: billingVisibility("visibility").default("public").notNull(),

  trialDays: integer("trial_days").default(0).notNull(),

  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

// A stripe price, e.g. a monthly or yearly price
export const price = billingSchema.table("plan_price", {
  id: uuid("id").defaultRandom().primaryKey(),
  planId: uuid("plan_id")
    .notNull()
    .references(() => plan.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }),
  visibility: billingVisibility("visibility").default("public").notNull(),
  stripePriceId: text("stripe_price_id").notNull().unique(),
});

export const billingProductAccess = billingSchema.table(
  "product_access",
  {
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, {
        onDelete: "cascade",
      }),

    productId: uuid("product_id")
      .notNull()
      .references(() => plan.id, {
        onDelete: "cascade",
      }),
  },
  (table) => [
    primaryKey({
      columns: [table.workspaceId, table.productId],
    }),
  ]
);

export const billingPriceAccess = billingSchema.table(
  "price_access",
  {
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, {
        onDelete: "cascade",
      }),

    priceId: uuid("price_id")
      .notNull()
      .references(() => price.id, {
        onDelete: "cascade",
      }),
  },
  (table) => [
    primaryKey({
      columns: [table.workspaceId, table.priceId],
    }),
  ]
);

// Every workspace gets a stripe billing customer entry, not single members
export const billingCustomer = billingSchema.table("billing_customers", {
  workspaceId: uuid("workspace_id")
    .primaryKey()
    .references(() => workspace.id, {
      onDelete: "restrict",
    }),

  stripeCustomerId: text("stripe_customer_id").notNull().unique(),

  createdAt: timestamp("created_at", {
    withTimezone: true,
  })
    .defaultNow()
    .notNull(),
});

export const billingOperationStatus = billingSchema.enum(
  "billing_operation_status",
  ["pending", "unknown", "completed", "failed"]
);

export const billingOperationType = billingSchema.enum(
  "billing_operation_type",
  // TODO: fill in types of billing operations
  ["checkout_created", "subscription", "entitlement"]
);

export const billingOperation = billingSchema.table("billing_operation", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id")
    .notNull()
    .references(() => workspace.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }),

  type: billingOperationType("type").notNull(),
  status: billingOperationStatus("status").default("pending").notNull(),
  payload: jsonb("payload"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .$onUpdate(() => new Date())
    .notNull(),
});

export const subscription = billingSchema.table("subscription", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id")
    .notNull()
    .unique()
    .references(() => workspace.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }),

  price: uuid("price_id")
    .notNull()
    .references(() => price.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }),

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
});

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

    stripeSessionId: text("stripe_session_id").unique(),

    price: uuid("price_id")
      .notNull()
      .references(() => price.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),

    status: checkoutStatus("status").default("pending").notNull(),

    seats: integer("seats").notNull(),

    checkoutUrl: text("checkout_url"),

    createdBy: uuid("created_by_member_id")
      .notNull()
      .references(() => member.id),

    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),

    updatedAt: timestamp("updated_at", { withTimezone: true })
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("checkout_workspace_id_idx").on(table.workspaceId),
    index("checkout_created_by_member_id_idx").on(table.createdBy),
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

export function defineBillingRelations(schema: DatabaseSchema) {
  return defineRelationsPart(schema, (r) => ({
    billingCustomer: {
      workspace: r.one.workspace({
        from: r.billingCustomer.workspaceId,
        to: r.workspace.id,
        optional: false,
      }),
    },
    billingPriceAccess: {
      workspace: r.one.workspace({
        from: r.billingPriceAccess.workspaceId,
        to: r.workspace.id,
        optional: false,
      }),
      price: r.one.price({
        from: r.billingPriceAccess.priceId,
        to: r.price.id,
        optional: false,
      }),
    },
    billingProductAccess: {
      workspace: r.one.workspace({
        from: r.billingProductAccess.workspaceId,
        to: r.workspace.id,
        optional: false,
      }),
      plan: r.one.plan({
        from: r.billingProductAccess.productId,
        to: r.plan.id,
        optional: false,
      }),
    },
    billingOperation: {
      workspace: r.one.workspace({
        from: r.billingOperation.workspaceId,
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
    prices: {
      checkouts: r.many.checkout({
        from: r.price.id,
        to: r.checkout.price,
      }),
    },
    checkout: {
      workspace: r.one.workspace({
        from: r.checkout.workspaceId,
        to: r.workspace.id,
        optional: false,
      }),
      planPrice: r.one.price({
        from: r.checkout.price,
        to: r.price.id,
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
