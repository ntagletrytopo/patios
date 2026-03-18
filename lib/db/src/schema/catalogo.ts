import { pgTable, text, timestamp, integer, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const catalogoActividadesTable = pgTable("catalogo_actividades", {
  id: text("id").primaryKey(),
  orden: integer("orden").notNull().default(0),
  nombre: text("nombre").notNull(),
  descripcion: text("descripcion"),
  duracionHoras: integer("duracion_horas").notNull().default(1),
  activo: boolean("activo").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertCatalogoSchema = createInsertSchema(catalogoActividadesTable).omit({
  createdAt: true,
  updatedAt: true,
});

export type InsertCatalogo = z.infer<typeof insertCatalogoSchema>;
export type CatalogoActividad = typeof catalogoActividadesTable.$inferSelect;
