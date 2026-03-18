import { pgTable, text, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const approvalStatusEnum = pgEnum("approval_status", [
  "pendiente",
  "aprobado",
  "rechazado",
  "devuelto",
]);

export const approvalTargetTypeEnum = pgEnum("approval_target_type", [
  "patio",
  "tarea",
]);

export const approvalsTable = pgTable("approvals", {
  id: text("id").primaryKey(),
  targetType: approvalTargetTypeEnum("target_type").notNull(),
  targetId: text("target_id").notNull(),
  status: approvalStatusEnum("status").notNull().default("pendiente"),
  reviewerId: text("reviewer_id"),
  requesterId: text("requester_id").notNull(),
  observaciones: text("observaciones"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertApprovalSchema = createInsertSchema(approvalsTable).omit({
  createdAt: true,
  updatedAt: true,
});

export type InsertApproval = z.infer<typeof insertApprovalSchema>;
export type Approval = typeof approvalsTable.$inferSelect;
