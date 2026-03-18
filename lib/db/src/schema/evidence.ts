import { pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const evidenceTable = pgTable("evidence", {
  id: text("id").primaryKey(),
  patioId: text("patio_id"),
  taskId: text("task_id"),
  checklistItemId: text("checklist_item_id"),
  url: text("url").notNull(),
  thumbnailUrl: text("thumbnail_url"),
  comentario: text("comentario"),
  uploadedBy: text("uploaded_by").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertEvidenceSchema = createInsertSchema(evidenceTable).omit({
  createdAt: true,
});

export type InsertEvidence = z.infer<typeof insertEvidenceSchema>;
export type Evidence = typeof evidenceTable.$inferSelect;
