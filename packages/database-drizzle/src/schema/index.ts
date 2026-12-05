import { pgSchema, text, uuid } from "drizzle-orm/pg-core";

export const workspaceSchema = pgSchema("workspace");
export const mailSchema = pgSchema("mail");

export const workspaces = workspaceSchema.table("workspaces", {
  id: uuid().primaryKey().defaultRandom(),
  name: text().notNull(),
});

export const messages = mailSchema.table("messages", {
  id: uuid().primaryKey().defaultRandom(),
  workspaceId: uuid()
    .notNull()
    .references(() => workspaces.id),
  subject: text(),
});
