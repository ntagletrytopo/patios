import { pgTable, text, timestamp, integer, boolean, pgEnum, doublePrecision } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const taskStatusEnum = pgEnum("task_status", [
  "pendiente",
  "en_progreso",
  "bloqueada",
  "completada",
  "en_revision",
  "aprobada",
  "rechazada",
]);

export const taskPriorityEnum = pgEnum("task_priority", [
  "baja",
  "media",
  "alta",
  "critica",
]);

export const tasksTable = pgTable("tasks", {
  id: text("id").primaryKey(),
  patioId: text("patio_id").notNull(),
  nombre: text("nombre").notNull(),
  descripcion: text("descripcion"),
  responsableId: text("responsable_id"),
  fechaCompromiso: timestamp("fecha_compromiso"),
  status: taskStatusEnum("status").notNull().default("pendiente"),
  prioridad: taskPriorityEnum("prioridad").notNull().default("media"),
  observaciones: text("observaciones"),
  orden: integer("orden").notNull().default(0),
  duracionDias: integer("duracion_dias").notNull().default(1),
  fechaInicioReal: timestamp("fecha_inicio_real"),
  fechaFinReal: timestamp("fecha_fin_real"),
  fechaInicioPlanificada: timestamp("fecha_inicio_planificada"),
  fechaFinPlanificada: timestamp("fecha_fin_planificada"),
  esExtra: boolean("es_extra").notNull().default(false),
  latInicio: doublePrecision("lat_inicio"),
  lngInicio: doublePrecision("lng_inicio"),
  estadoEjecucion: text("estado_ejecucion"),
  comentarioEjecucion: text("comentario_ejecucion"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertTaskSchema = createInsertSchema(tasksTable).omit({
  createdAt: true,
  updatedAt: true,
});

export type InsertTask = z.infer<typeof insertTaskSchema>;
export type Task = typeof tasksTable.$inferSelect;
