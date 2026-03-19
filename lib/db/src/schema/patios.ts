import { pgTable, text, timestamp, integer, real, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const patioStatusEnum = pgEnum("patio_status", [
  "planificado",
  "en_ejecucion",
  "en_revision",
  "observado",
  "entrega_parcial",
  "entregado",
  "cerrado",
]);

export const patiosTable = pgTable("patios", {
  id: text("id").primaryKey(),
  codigo: text("codigo").notNull(),
  nombre: text("nombre").notNull(),
  fase: text("fase").notNull(),
  banco: text("banco").notNull(),
  poligono: text("poligono"),
  fechaPlanificada: timestamp("fecha_planificada"),
  fechaReal: timestamp("fecha_real"),
  status: patioStatusEnum("status").notNull().default("planificado"),
  responsableId: text("responsable_id"),
  observaciones: text("observaciones"),
  totalTareas: integer("total_tareas").notNull().default(0),
  tareasCompletadas: integer("tareas_completadas").notNull().default(0),
  checklistProgress: real("checklist_progress").notNull().default(0),
  createdBy: text("created_by"),
  deletedAt: timestamp("deleted_at"),
  deletedBy: text("deleted_by"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertPatioSchema = createInsertSchema(patiosTable).omit({
  createdAt: true,
  updatedAt: true,
  totalTareas: true,
  tareasCompletadas: true,
  checklistProgress: true,
});

export type InsertPatio = z.infer<typeof insertPatioSchema>;
export type Patio = typeof patiosTable.$inferSelect;
