import { pgTable, text, timestamp, primaryKey } from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { patiosTable } from "./patios";

export const userPatiosTable = pgTable("user_patios", {
  userId: text("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  patioId: text("patio_id").notNull().references(() => patiosTable.id, { onDelete: "cascade" }),
  addedAt: timestamp("added_at").notNull().defaultNow(),
}, (t) => ({
  pk: primaryKey({ columns: [t.userId, t.patioId] }),
}));

export type UserPatio = typeof userPatiosTable.$inferSelect;
