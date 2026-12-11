import { PgClient as EffectPgClient } from "@effect/sql-pg";
import { defineRelationsPart } from "drizzle-orm";
import { makeWithDefaults } from "drizzle-orm/effect-postgres";
import { drizzle } from "drizzle-orm/node-postgres";
import { Config } from "effect";

import {
  adminAccount,
  adminSession,
  adminUser,
  adminVerification,
  defineAdminRelations,
} from "./schema/admin";
import { auditLog } from "./schema/audit";
import {
  account,
  defineAuthRelations,
  emailVerificationToken,
  magicLink,
  session,
  twoFactorAuthToken,
  user,
} from "./schema/auth";
import {
  billingCustomer,
  billingEntitlement,
  billingOperation,
  billingOperationStatus,
  billingOperationType,
  billingPriceAccess,
  billingProductAccess,
  billingSchema,
  billingVisibility,
  billingWebhookEvent,
  checkout,
  checkoutStatus,
  defineBillingRelations,
  plan,
  price,
  subscription,
} from "./schema/billing";
import {
  address,
  blocked,
  contact,
  defineMailRelations,
  draft,
  email,
  memberAddress,
  smtpCredentials,
} from "./schema/mail";
import {
  definePermissionRelations,
  memberPermission,
  memberRole,
  permission,
  role,
  rolePermission,
} from "./schema/permissions";
import {
  activity,
  defineWorkspaceRelations,
  domain,
  member,
  notification,
  workspace,
} from "./schema/workspaces";
import {
  defineInvitationRelations,
  invitation,
} from "./schema/workspaces/invitation";

export const schema = {
  adminAccount,
  adminSession,
  adminUser,
  adminVerification,
  auditLog,
  account,
  billingProductAccess,
  billingPriceAccess,
  emailVerificationToken,
  magicLink,
  session,
  twoFactorAuthToken,
  user,
  billingCustomer,
  billingEntitlement,
  billingOperation,
  billingOperationStatus,
  billingVisibility,
  billingOperationType,
  billingWebhookEvent,
  checkout,
  billingSchema,
  checkoutStatus,
  plan,
  price,
  subscription,
  address,
  blocked,
  contact,
  draft,
  email,
  memberAddress,
  smtpCredentials,
  memberPermission,
  memberRole,
  permission,
  role,
  rolePermission,
  activity,
  domain,
  member,
  notification,
  workspace,
  invitation,
};

export type DatabaseSchema = typeof schema;

export const relations = {
  // Include standalone tables before adding each module's relations.
  ...defineRelationsPart(schema),
  ...defineAdminRelations(schema),
  ...defineAuthRelations(schema),
  ...defineBillingRelations(schema),
  ...defineMailRelations(schema),
  ...definePermissionRelations(schema),
  ...defineWorkspaceRelations(schema),
  ...defineInvitationRelations(schema),
};

export const PgClientLive = EffectPgClient.layerConfig(
  Config.all({ url: Config.Redacted("DATABASE_URL") })
);
export const PgClient = makeWithDefaults({ relations });
export const db = drizzle(process.env.DATABASE_URL || "", { relations });
