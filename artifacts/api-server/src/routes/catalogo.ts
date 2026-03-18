import { Router } from "express";
import multer from "multer";
import * as XLSX from "xlsx";
import { db, catalogoActividadesTable } from "@workspace/db";
import { eq, asc } from "drizzle-orm";
import { authMiddleware, requireAdmin, generateId, type AuthRequest } from "../lib/auth.js";

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

const DEFAULT_ACTIVIDADES = [
  { orden: 1, nombre: "Replanteo de vértices del polígono en terreno", descripcion: "Marcación en terreno de los vértices del patio para definir el área a construir." },
  { orden: 2, nombre: "Replanteo inicial de polígono", descripcion: "Validación inicial del polígono definido para comenzar la habilitación del patio." },
  { orden: 3, nombre: "Evaluación de condición inicial del área", descripcion: "Revisión general del área para estimar condición inicial, factibilidad y fecha estimada de entrega." },
  { orden: 4, nombre: "Revisión de condición de caja", descripcion: "Verificación de logro de LP, caja rematada y condición general de la caja antes de recepción." },
  { orden: 5, nombre: "Recepción de caja", descripcion: "Validación formal de la caja como condición previa para la entrega del patio." },
  { orden: 6, nombre: "Revisión de condición de borde", descripcion: "Evaluación de estabilidad y condición del borde antes de habilitar el patio." },
  { orden: 7, nombre: "Construcción de pretil de contorno", descripcion: "Construcción del pretil perimetral según corresponda: 0,8 m sin paso CAEX o 1,8 m con paso CAEX." },
  { orden: 8, nombre: "Construcción de pretil de borde", descripcion: "Construcción del pretil interior de borde con altura y base según estándar." },
  { orden: 9, nombre: "Recepción de pretiles", descripcion: "Validación formal de que los pretiles construidos cumplen con el estándar." },
  { orden: 10, nombre: "Habilitación de acceso al patio", descripcion: "Construcción o adecuación del acceso principal al patio, con máximo dos accesos." },
  { orden: 11, nombre: "Habilitación de rampa de acceso", descripcion: "Construcción o validación de rampa con ancho mínimo y pendiente máxima permitida." },
  { orden: 12, nombre: "Habilitación de estacionamiento", descripcion: "Preparación de sector de estacionamiento para vehículos livianos y de servicio." },
  { orden: 13, nombre: "Nivelación del patio", descripcion: "Ajuste del patio mediante corte y/o relleno para dejarlo dentro de tolerancia operacional." },
  { orden: 14, nombre: "Limpieza de materiales gruesos", descripcion: "Retiro de material grueso en el trayecto de la perforadora para asegurar tránsito seguro." },
  { orden: 15, nombre: "Verificación de condición de piso", descripcion: "Confirmación de que el piso quede nivelado, transitable y apto para perforación." },
  { orden: 16, nombre: "Gestión de cables eléctricos", descripcion: "Liberar el patio de cables, switch house y descuelgues, o segregar adecuadamente si aplica recepción parcial." },
  { orden: 17, nombre: "Definición de fecha estimada de entrega", descripcion: "Registrar fecha estimada de entrega del patio según condición inicial y avance de trabajos." },
  { orden: 18, nombre: "Registro de trabajos adicionales requeridos", descripcion: "Identificación de actividades adicionales necesarias cuando algún ítem queda fuera de estándar o F/E." },
  { orden: 19, nombre: "Solicitud de recepción del patio", descripcion: "Envío del patio a revisión formal una vez ejecutadas las actividades requeridas." },
  { orden: 20, nombre: "Recepción parcial o total del patio", descripcion: "Validación final del patio como entrega total o parcial, indicando brechas si corresponde." },
  { orden: 21, nombre: "Registro de observaciones de entrega", descripcion: "Documentación de observaciones, restricciones o faltantes detectados durante la recepción." },
  { orden: 22, nombre: "Limpieza post tronadura", descripcion: "Limpieza de proyección de tronadura y recuperación de condiciones de piso posteriores a tronadura." },
  { orden: 23, nombre: "Marcación de última línea tronada", descripcion: "Solicitud a Topografía para marcar última línea de pozos tronados y redefinir borde si aplica." },
  { orden: 24, nombre: "Ajuste de diseño de borde", descripcion: "Ajuste del borde en caso de que la condición post tronadura lo requiera." },
  { orden: 25, nombre: "Validación para reingreso de perforadoras", descripcion: "Confirmación final con P&T antes de volver a ingresar equipos de perforación al sector." },
];

router.get("/", authMiddleware, async (_req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(catalogoActividadesTable)
      .where(eq(catalogoActividadesTable.activo, true))
      .orderBy(asc(catalogoActividadesTable.orden));
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

router.post("/seed", authMiddleware, requireAdmin, async (_req: AuthRequest, res) => {
  try {
    const existing = await db.select().from(catalogoActividadesTable);
    if (existing.length > 0) {
      res.json({ message: "already_seeded", count: existing.length });
      return;
    }
    const rows = DEFAULT_ACTIVIDADES.map(a => ({
      id: generateId(),
      orden: a.orden,
      nombre: a.nombre,
      descripcion: a.descripcion,
      duracionHoras: 1,
      activo: true,
    }));
    await db.insert(catalogoActividadesTable).values(rows);
    res.json({ message: "seeded", count: rows.length });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

router.post("/", authMiddleware, requireAdmin, async (req: AuthRequest, res) => {
  const { nombre, descripcion, duracionHoras } = req.body;
  if (!nombre?.trim()) {
    res.status(400).json({ error: "bad_request", message: "nombre is required" });
    return;
  }
  try {
    const all = await db.select({ orden: catalogoActividadesTable.orden })
      .from(catalogoActividadesTable)
      .where(eq(catalogoActividadesTable.activo, true));
    const maxOrden = all.length > 0 ? Math.max(...all.map(r => r.orden)) : 0;
    const row = {
      id: generateId(),
      orden: maxOrden + 1,
      nombre: nombre.trim(),
      descripcion: descripcion?.trim() ?? null,
      duracionHoras: typeof duracionHoras === "number" && duracionHoras > 0 ? Math.round(duracionHoras) : 1,
      activo: true,
    };
    const [created] = await db.insert(catalogoActividadesTable).values(row).returning();
    res.status(201).json(created);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

router.patch("/:id", authMiddleware, requireAdmin, async (req: AuthRequest, res) => {
  const { nombre, descripcion, duracionHoras } = req.body;
  try {
    const updates: Record<string, any> = { updatedAt: new Date() };
    if (nombre !== undefined) updates.nombre = nombre.trim();
    if (descripcion !== undefined) updates.descripcion = descripcion?.trim() ?? null;
    if (duracionHoras !== undefined) {
      const h = Number(duracionHoras);
      updates.duracionHoras = !isNaN(h) && h > 0 ? Math.round(h) : 1;
    }
    const [updated] = await db
      .update(catalogoActividadesTable)
      .set(updates)
      .where(eq(catalogoActividadesTable.id, req.params.id))
      .returning();
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

router.delete("/:id", authMiddleware, requireAdmin, async (req: AuthRequest, res) => {
  try {
    await db
      .update(catalogoActividadesTable)
      .set({ activo: false })
      .where(eq(catalogoActividadesTable.id, req.params.id));
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

router.get("/export", authMiddleware, requireAdmin, async (_req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(catalogoActividadesTable)
      .where(eq(catalogoActividadesTable.activo, true))
      .orderBy(asc(catalogoActividadesTable.orden));

    const data = [
      ["Tarea Num.", "Tarea", "Duración (horas)", "Descripción (breve)"],
      ...rows.map(r => [r.orden, r.nombre, r.duracionHoras ?? 1, r.descripcion ?? ""]),
    ];

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(data);
    ws["!cols"] = [{ wch: 12 }, { wch: 55 }, { wch: 18 }, { wch: 80 }];
    XLSX.utils.book_append_sheet(wb, ws, "Actividades");

    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
    res.setHeader("Content-Disposition", 'attachment; filename="Actividades_Pelambres.xlsx"');
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.send(buf);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

router.post("/import", authMiddleware, requireAdmin, upload.single("file"), async (req: AuthRequest, res) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: "bad_request", message: "No file uploaded" });
      return;
    }
    const wb = XLSX.read(req.file.buffer, { type: "buffer" });
    const sheetName = wb.SheetNames.find(n => n.toLowerCase().includes("activ")) ?? wb.SheetNames[0];
    const ws = wb.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json<any[]>(ws, { header: 1 });

    const actividades: { orden: number; nombre: string; duracionHoras: number; descripcion: string | null }[] = [];
    for (const row of rows) {
      if (!row || row.length < 2) continue;
      const orden = Number(row[0]);
      const nombre = String(row[1] ?? "").trim();
      if (!nombre || isNaN(orden)) continue;
      const col2 = row[2];
      const col3 = row[3];
      let duracionHoras = 1;
      let descripcion: string | null = null;
      if (col2 !== undefined && !isNaN(Number(col2)) && Number(col2) > 0) {
        duracionHoras = Math.round(Number(col2));
        descripcion = col3 ? String(col3).trim() : null;
      } else {
        descripcion = col2 ? String(col2).trim() : null;
      }
      actividades.push({ orden, nombre, duracionHoras, descripcion });
    }

    if (actividades.length === 0) {
      res.status(400).json({ error: "bad_request", message: "No valid rows found in Excel" });
      return;
    }

    await db.update(catalogoActividadesTable).set({ activo: false });

    const newRows = actividades.map(a => ({
      id: generateId(),
      orden: a.orden,
      nombre: a.nombre,
      descripcion: a.descripcion,
      duracionHoras: a.duracionHoras,
      activo: true,
    }));
    await db.insert(catalogoActividadesTable).values(newRows);

    res.json({ ok: true, imported: newRows.length });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

export default router;
