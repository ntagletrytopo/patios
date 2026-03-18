import { pgTable, text, integer, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const checklistResultEnum = pgEnum("checklist_result", [
  "cumple",
  "no_cumple",
  "no_aplica",
  "pendiente",
]);

export const checklistItemsTable = pgTable("checklist_items", {
  id: text("id").primaryKey(),
  patioId: text("patio_id").notNull(),
  orden: integer("orden").notNull(),
  nombre: text("nombre").notNull(),
  descripcion: text("descripcion"),
  resultado: checklistResultEnum("resultado").notNull().default("pendiente"),
  comentario: text("comentario"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertChecklistItemSchema = createInsertSchema(checklistItemsTable);

export type InsertChecklistItem = z.infer<typeof insertChecklistItemSchema>;
export type ChecklistItem = typeof checklistItemsTable.$inferSelect;
