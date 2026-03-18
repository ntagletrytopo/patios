import { pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const activityLogTable = pgTable("activity_log", {
  id: text("id").primaryKey(),
  userId: text("user_id"),
  patioId: text("patio_id"),
  taskId: text("task_id"),
  accion: text("accion").notNull(),
  descripcion: text("descripcion").notNull(),
  estadoAnterior: text("estado_anterior"),
  estadoNuevo: text("estado_nuevo"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertActivitySchema = createInsertSchema(activityLogTable).omit({
  createdAt: true,
});

export type InsertActivity = z.infer<typeof insertActivitySchema>;
export type ActivityLog = typeof activityLogTable.$inferSelect;
