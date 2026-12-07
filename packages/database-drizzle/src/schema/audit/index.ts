import {
  index,
  jsonb,
  pgSchema,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const auditSchema = pgSchema("audit");

export const auditLog = auditSchema.table(
  "audit_log",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: text("tenant_id").notNull(),
    actorType: text("actor_type").notNull(),
    actorId: text("actor_id"),
    actorEmail: text("actor_email"),
    action: text("action").notNull(),
    targetType: text("target_type"),
    targetId: text("target_id"),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    requestId: text("request_id"),
    sessionId: text("session_id"),
    metadata: jsonb("metadata").default({}).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("audit_log_tenant_id_created_at_idx").on(
      table.tenantId,
      table.createdAt
    ),
    index("audit_log_tenant_id_action_idx").on(table.tenantId, table.action),
    index("audit_log_actor_id_created_at_idx").on(
      table.actorId,
      table.createdAt
    ),
    index("audit_log_target_type_target_id_idx").on(
      table.targetType,
      table.targetId
    ),
  ]
);
