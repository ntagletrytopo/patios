import { Router } from "express";
import { db, patiosTable, tasksTable, checklistItemsTable, evidenceTable, activityLogTable, usersTable, approvalsTable, catalogoActividadesTable, userPatiosTable, taskMessagesTable } from "@workspace/db";
import { eq, and, inArray, asc, notInArray, isNull } from "drizzle-orm";
import { authMiddleware, requireAdmin, generateId, type AuthRequest } from "../lib/auth.js";
import { logActivity } from "../lib/activity.js";

const router = Router();

const CHECKLIST_TEMPLATE = [
  { orden: 1, nombre: "Delimitación ejecutada", descripcion: "Pretiles perimetrales construidos según especificaciones" },
  { orden: 2, nombre: "Acceso habilitado", descripcion: "Acceso de mínimo 10m de ancho habilitado con corchete" },
  { orden: 3, nombre: "Zona de estacionamiento disponible", descripcion: "Área designada para vehículos livianos" },
  { orden: 4, nombre: "Condiciones del terreno verificadas", descripcion: "Superficie nivelada a +/- 0,5m de la cota del banco" },
  { orden: 5, nombre: "Limpieza ejecutada", descripcion: "Patio sin obstáculos, aceros ni materiales" },
  { orden: 6, nombre: "Señalización instalada", descripcion: "Letrero de zona restringida instalado" },
  { orden: 7, nombre: "Borde de banco seguro", descripcion: "Cresta saneada y pata recepcionada por Geotecnia" },
  { orden: 8, nombre: "Cables eléctricos disponibles", descripcion: "Disponibilidad y ubicación de cables eléctricos según necesidades" },
  { orden: 9, nombre: "Observaciones técnicas registradas", descripcion: "Todas las observaciones técnicas documentadas" },
  { orden: 10, nombre: "Patio apto para revisión", descripcion: "Confirmación final de aptitud para perforación" },
];

async function getPatioWithStats(patioId: string) {
  const patios = await db.select().from(patiosTable).where(eq(patiosTable.id, patioId)).limit(1);
  const patio = patios[0];
  if (!patio) return null;

  const tasks = await db.select().from(tasksTable).where(eq(tasksTable.patioId, patioId));
  const checklist = await db.select().from(checklistItemsTable).where(eq(checklistItemsTable.patioId, patioId));

  const totalTareas = tasks.length;
  const tareasCompletadas = tasks.filter(t => t.status === "completada" || t.status === "aprobada").length;
  const checklistDone = checklist.filter(i => i.resultado !== "pendiente").length;
  const checklistProgress = checklist.length > 0 ? checklistDone / checklist.length : 0;

  await db.update(patiosTable).set({ totalTareas, tareasCompletadas, checklistProgress }).where(eq(patiosTable.id, patioId));

  let responsableNombre = null;
  if (patio.responsableId) {
    const users = await db.select().from(usersTable).where(eq(usersTable.id, patio.responsableId)).limit(1);
    responsableNombre = users[0]?.name ?? null;
  }

  return { ...patio, totalTareas, tareasCompletadas, checklistProgress, responsableNombre };
}

router.get("/", authMiddleware, async (req: AuthRequest, res) => {
  try {
    const userRow = await db.select().from(usersTable).where(eq(usersTable.id, req.userId!)).limit(1);
    const role = userRow[0]?.role;
    const isEjecucion = role === "ejecucion" || role === "terreno";

    let patios;

    if (isEjecucion) {
      // Only return non-deleted patios in user's portfolio
      const portfolio = await db.select().from(userPatiosTable).where(eq(userPatiosTable.userId, req.userId!));
      const portfolioIds = portfolio.map(p => p.patioId);
      if (portfolioIds.length === 0) {
        return res.json([]);
      }
      patios = await db.select().from(patiosTable).where(
        and(inArray(patiosTable.id, portfolioIds), isNull(patiosTable.deletedAt))
      );
    } else {
      // Admin sees all patios including soft-deleted
      let conditions: any[] = [];
      if (req.query.status) {
        conditions.push(eq(patiosTable.status, req.query.status as any));
      }
      if (req.query.assignedTo) {
        conditions.push(eq(patiosTable.responsableId, req.query.assignedTo as string));
      }
      patios = conditions.length > 0
        ? await db.select().from(patiosTable).where(and(...conditions))
        : await db.select().from(patiosTable);
    }

    const allUserIds = [...new Set([
      ...patios.map(p => p.responsableId).filter(Boolean),
      ...patios.map(p => p.createdBy).filter(Boolean),
    ])] as string[];
    const users = allUserIds.length > 0 ? await db.select().from(usersTable).where(inArray(usersTable.id, allUserIds)) : [];
    const userMap = Object.fromEntries(users.map(u => [u.id, u.name]));

    const tasks = await db.select().from(tasksTable);
    const checklist = await db.select().from(checklistItemsTable);

    const result = patios.map(patio => {
      const patioTasks = tasks.filter(t => t.patioId === patio.id);
      const patioChecklist = checklist.filter(c => c.patioId === patio.id);
      const totalTareas = patioTasks.length;
      const tareasCompletadas = patioTasks.filter(t => t.status === "completada" || t.status === "aprobada").length;
      const checklistDone = patioChecklist.filter(i => i.resultado !== "pendiente").length;
      const checklistProgress = patioChecklist.length > 0 ? checklistDone / patioChecklist.length : 0;
      return {
        ...patio,
        totalTareas,
        tareasCompletadas,
        checklistProgress,
        responsableNombre: patio.responsableId ? userMap[patio.responsableId] ?? null : null,
        createdByNombre: patio.createdBy ? userMap[patio.createdBy] ?? null : null,
      };
    });

    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

// GET /patios/available — patios NOT yet in user's portfolio (ejecución only)
router.get("/available", authMiddleware, async (req: AuthRequest, res) => {
  try {
    const portfolio = await db.select().from(userPatiosTable).where(eq(userPatiosTable.userId, req.userId!));
    const portfolioIds = portfolio.map(p => p.patioId);

    const allPatios = portfolioIds.length > 0
      ? await db.select().from(patiosTable).where(notInArray(patiosTable.id, portfolioIds))
      : await db.select().from(patiosTable);

    const tasks = await db.select().from(tasksTable);
    const checklist = await db.select().from(checklistItemsTable);

    const result = allPatios.map(patio => {
      const patioTasks = tasks.filter(t => t.patioId === patio.id);
      const patioChecklist = checklist.filter(c => c.patioId === patio.id);
      const totalTareas = patioTasks.length;
      const tareasCompletadas = patioTasks.filter(t => t.status === "completada" || t.status === "aprobada").length;
      const checklistDone = patioChecklist.filter(i => i.resultado !== "pendiente").length;
      const checklistProgress = patioChecklist.length > 0 ? checklistDone / patioChecklist.length : 0;
      return { ...patio, totalTareas, tareasCompletadas, checklistProgress, responsableNombre: null };
    });

    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

// POST /patios/:id/portfolio — add patio to portfolio
router.post("/:id/portfolio", authMiddleware, async (req: AuthRequest, res) => {
  try {
    await db.insert(userPatiosTable).values({
      userId: req.userId!,
      patioId: req.params.id,
    }).onConflictDoNothing();
    // Log the action
    const patio = await db.select().from(patiosTable).where(eq(patiosTable.id, req.params.id)).limit(1);
    await logActivity({
      userId: req.userId!,
      patioId: req.params.id,
      accion: "PORTFOLIO_ADD",
      descripcion: `Patio ${patio[0]?.codigo ?? req.params.id} - ${patio[0]?.nombre ?? ""} agregado a portafolio`,
    }).catch(() => {});
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

// DELETE /patios/:id/portfolio — remove patio from portfolio
router.delete("/:id/portfolio", authMiddleware, async (req: AuthRequest, res) => {
  try {
    await db.delete(userPatiosTable).where(
      and(
        eq(userPatiosTable.userId, req.userId!),
        eq(userPatiosTable.patioId, req.params.id)
      )
    );
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

router.post("/", authMiddleware, requireAdmin, async (req: AuthRequest, res) => {
  const { nombre, fechaPlanificada, observaciones, actividades } = req.body;
  if (!nombre) {
    res.status(400).json({ error: "bad_request", message: "El nombre es obligatorio" });
    return;
  }
  if (!Array.isArray(actividades) || actividades.length === 0) {
    res.status(400).json({ error: "bad_request", message: "Debes seleccionar al menos una actividad" });
    return;
  }
  try {
    const id = generateId();
    const seq = Math.floor(1000 + Math.random() * 9000);
    const codigo = `PLB-${seq}`;

    await db.insert(patiosTable).values({
      id, codigo, nombre,
      fase: "", banco: "",
      poligono: null,
      fechaPlanificada: fechaPlanificada ? new Date(fechaPlanificada) : null,
      responsableId: null,
      observaciones: observaciones ?? null,
      status: "planificado",
      createdBy: req.userId ?? null,
    });

    // Create checklist items
    for (const item of CHECKLIST_TEMPLATE) {
      const checklistId = generateId();
      await db.insert(checklistItemsTable).values({
        id: checklistId, patioId: id,
        orden: item.orden, nombre: item.nombre, descripcion: item.descripcion,
        resultado: "pendiente",
      });
    }

    // Create tasks from selected actividades with their durations
    for (let i = 0; i < actividades.length; i++) {
      const act = actividades[i] as { catalogoId: string; nombre: string; descripcion?: string; duracionHoras?: number; duracionDias?: number; orden: number };
      const horas = act.duracionHoras ?? act.duracionDias ?? 1;
      await db.insert(tasksTable).values({
        id: generateId(),
        patioId: id,
        nombre: act.nombre,
        descripcion: act.descripcion ?? null,
        orden: act.orden ?? i + 1,
        duracionDias: typeof horas === "number" && horas > 0 ? horas : 1,
        prioridad: "media",
        status: "pendiente",
      });
    }

    await logActivity({
      userId: req.userId,
      patioId: id,
      accion: "PATIO_CREATED",
      descripcion: `Patio ${codigo} - ${nombre} creado con ${actividades.length} actividades`,
      estadoNuevo: "planificado",
    });

    const patio = await getPatioWithStats(id);
    res.status(201).json(patio);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

// DELETE /patios/:id/soft — soft delete by creator or admin
router.delete("/:id/soft", authMiddleware, async (req: AuthRequest, res) => {
  try {
    const patio = await db.select().from(patiosTable).where(eq(patiosTable.id, req.params.id)).limit(1);
    if (!patio[0]) {
      res.status(404).json({ error: "not_found" });
      return;
    }
    const userRow = await db.select().from(usersTable).where(eq(usersTable.id, req.userId!)).limit(1);
    const isAdmin = userRow[0]?.role === "admin";
    const isCreator = patio[0].createdBy === req.userId;
    if (!isAdmin && !isCreator) {
      res.status(403).json({ error: "forbidden" });
      return;
    }
    await db.update(patiosTable)
      .set({ deletedAt: new Date(), deletedBy: req.userId! })
      .where(eq(patiosTable.id, req.params.id));
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

router.delete("/:id", authMiddleware, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const patio = await db.select().from(patiosTable).where(eq(patiosTable.id, req.params.id)).limit(1);
    if (!patio[0]) {
      res.status(404).json({ error: "not_found" });
      return;
    }
    await db.delete(activityLogTable).where(eq(activityLogTable.patioId, req.params.id));
    await db.delete(evidenceTable).where(eq(evidenceTable.patioId, req.params.id));
    await db.delete(checklistItemsTable).where(eq(checklistItemsTable.patioId, req.params.id));
    await db.delete(tasksTable).where(eq(tasksTable.patioId, req.params.id));
    await db.delete(approvalsTable).where(and(eq(approvalsTable.targetType, "patio"), eq(approvalsTable.targetId, req.params.id)));
    await db.delete(patiosTable).where(eq(patiosTable.id, req.params.id));
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

router.get("/:id", authMiddleware, async (req, res) => {
  try {
    const patio = await getPatioWithStats(req.params.id);
    if (!patio) {
      res.status(404).json({ error: "not_found" });
      return;
    }

    const tasks = await db.select().from(tasksTable).where(eq(tasksTable.patioId, req.params.id));
    const checklist = await db.select().from(checklistItemsTable).where(eq(checklistItemsTable.patioId, req.params.id));
    const evidence = await db.select().from(evidenceTable).where(eq(evidenceTable.patioId, req.params.id));
    const activity = await db.select().from(activityLogTable).where(eq(activityLogTable.patioId, req.params.id));

    const userIds = [...new Set([
      ...tasks.map(t => t.responsableId),
      ...evidence.map(e => e.uploadedBy),
      ...activity.map(a => a.userId),
    ].filter(Boolean))] as string[];

    const users = userIds.length > 0 ? await db.select().from(usersTable).where(inArray(usersTable.id, userIds)) : [];
    const userMap = Object.fromEntries(users.map(u => [u.id, u.name]));

    res.json({
      ...patio,
      tasks: tasks.map(t => ({
        ...t, responsableNombre: t.responsableId ? userMap[t.responsableId] ?? null : null,
        patioNombre: patio.nombre, patioCodigo: patio.codigo,
      })),
      checklist: checklist.sort((a, b) => a.orden - b.orden),
      evidence: evidence.map(e => ({ ...e, uploadedByNombre: userMap[e.uploadedBy] ?? null })),
      activity: activity.map(a => ({ ...a, userNombre: a.userId ? userMap[a.userId] ?? null : null })).sort((a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      ),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

router.patch("/:id", authMiddleware, async (req: AuthRequest, res) => {
  const { nombre, fase, banco, poligono, fechaPlanificada, fechaReal, status, responsableId, observaciones } = req.body;
  try {
    const existing = await db.select().from(patiosTable).where(eq(patiosTable.id, req.params.id)).limit(1);
    if (!existing[0]) {
      res.status(404).json({ error: "not_found" });
      return;
    }
    const prev = existing[0];
    const updates: any = { updatedAt: new Date() };
    if (nombre !== undefined) updates.nombre = nombre;
    if (fase !== undefined) updates.fase = fase;
    if (banco !== undefined) updates.banco = banco;
    if (poligono !== undefined) updates.poligono = poligono;
    if (fechaPlanificada !== undefined) updates.fechaPlanificada = fechaPlanificada ? new Date(fechaPlanificada) : null;
    if (fechaReal !== undefined) updates.fechaReal = fechaReal ? new Date(fechaReal) : null;
    if (status !== undefined) updates.status = status;
    if (responsableId !== undefined) updates.responsableId = responsableId;
    if (observaciones !== undefined) updates.observaciones = observaciones;

    await db.update(patiosTable).set(updates).where(eq(patiosTable.id, req.params.id));

    if (status && status !== prev.status) {
      await logActivity({
        userId: req.userId,
        patioId: req.params.id,
        accion: "PATIO_STATUS_CHANGED",
        descripcion: `Estado del patio cambiado`,
        estadoAnterior: prev.status,
        estadoNuevo: status,
      });
    }

    const patio = await getPatioWithStats(req.params.id);
    res.json(patio);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

router.post("/:id/submit-review", authMiddleware, async (req: AuthRequest, res) => {
  try {
    const existing = await db.select().from(patiosTable).where(eq(patiosTable.id, req.params.id)).limit(1);
    if (!existing[0]) {
      res.status(404).json({ error: "not_found" });
      return;
    }
    const prev = existing[0];
    await db.update(patiosTable).set({ status: "en_revision", updatedAt: new Date() }).where(eq(patiosTable.id, req.params.id));

    const approvalId = generateId();
    await db.insert(approvalsTable).values({
      id: approvalId,
      targetType: "patio",
      targetId: req.params.id,
      status: "pendiente",
      requesterId: req.userId!,
      observaciones: req.body.observaciones ?? null,
    });

    await logActivity({
      userId: req.userId,
      patioId: req.params.id,
      accion: "PATIO_SUBMITTED_REVIEW",
      descripcion: `Patio enviado a revisión`,
      estadoAnterior: prev.status,
      estadoNuevo: "en_revision",
    });

    const patio = await getPatioWithStats(req.params.id);
    res.json(patio);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

// Dashboard routes
router.get("/dashboard/admin", authMiddleware, async (req: AuthRequest, res) => {
  try {
    const [patios, tasks, allActivity, allUsers, allMessages] = await Promise.all([
      db.select().from(patiosTable),
      db.select().from(tasksTable),
      db.select().from(activityLogTable),
      db.select().from(usersTable),
      db.select().from(taskMessagesTable),
    ]);

    const userMap = Object.fromEntries(allUsers.map(u => [u.id, { name: u.name, role: u.role }]));
    const ejecucionIds = new Set(allUsers.filter(u => u.role !== "admin").map(u => u.id));

    const now = new Date();

    // ── KPIs por estado de patios ───────────────────────────
    const kpis = {
      planificados: patios.filter(p => p.status === "planificado").length,
      activos: patios.filter(p => p.status === "en_ejecucion").length,
      enRevision: patios.filter(p => p.status === "en_revision").length,
      finalizados: patios.filter(p => ["entregado", "cerrado", "finalizado"].includes(p.status)).length,
      atrasados: patios.filter(p =>
        !["entregado", "cerrado", "finalizado"].includes(p.status) &&
        p.fechaPlanificada && new Date(p.fechaPlanificada) < now
      ).length,
      total: patios.length,
    };

    // ── Novedades: activity log de ejecución + mensajes de ejecución ───
    const taskMap = Object.fromEntries(tasks.map(t => [t.id, t]));

    // Activity log entries from ejecución users
    const activityNovedades = allActivity
      .filter(a => !a.userId || ejecucionIds.has(a.userId))
      .map(a => ({
        id: `act_${a.id}`,
        tipo: "actividad" as const,
        accion: a.accion,
        descripcion: a.descripcion,
        userId: a.userId,
        patioId: a.patioId,
        taskId: a.taskId,
        userNombre: a.userId ? (userMap[a.userId]?.name ?? null) : null,
        createdAt: a.createdAt.toISOString(),
      }));

    // Messages from ejecución users
    const messageNovedades = allMessages
      .filter(m => ejecucionIds.has(m.senderId))
      .map(m => ({
        id: `msg_${m.id}`,
        tipo: "mensaje" as const,
        accion: "MESSAGE_SENT",
        descripcion: `Mensaje en "${taskMap[m.taskId]?.nombre ?? 'actividad'}"`,
        userId: m.senderId,
        patioId: taskMap[m.taskId]?.patioId ?? null,
        taskId: m.taskId,
        userNombre: userMap[m.senderId]?.name ?? null,
        content: m.content,
        createdAt: m.createdAt.toISOString(),
      }));

    const novedades = [...activityNovedades, ...messageNovedades]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 20);

    res.json({ kpis, novedades });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

router.get("/dashboard/user", authMiddleware, async (req: AuthRequest, res) => {
  try {
    const userId = req.userId!;

    // Get patios in this user's portfolio
    const portfolio = await db.select().from(userPatiosTable).where(eq(userPatiosTable.userId, userId));
    const portfolioIds = portfolio.map(p => p.patioId);

    const allPatios = portfolioIds.length > 0
      ? await db.select().from(patiosTable).then(rows => rows.filter(p => portfolioIds.includes(p.id)))
      : [];

    const allTasks = await db.select().from(tasksTable);

    const now = new Date();

    // KPIs based on patio status + fechas
    const kpis = {
      planificados: allPatios.filter(p => p.status === "planificado").length,
      activos: allPatios.filter(p => p.status === "en_ejecucion").length,
      entregados: allPatios.filter(p => ["entregado", "cerrado", "finalizado"].includes(p.status)).length,
      atrasados: allPatios.filter(p => {
        // Atrasado = has a planned end date, not finalizado, and date is past
        const sinTerminar = !["entregado", "cerrado", "finalizado"].includes(p.status);
        const fechaFin = (p as any).fechaFinPlanificada || (p as any).fechaFin;
        return sinTerminar && fechaFin && new Date(fechaFin) < now;
      }).length,
    };

    const checklist = await db.select().from(checklistItemsTable);

    const patiosConStats = allPatios.map(patio => {
      const patioTasks = allTasks.filter(t => t.patioId === patio.id);
      const patioChecklist = checklist.filter(c => c.patioId === patio.id);
      const totalTareas = patioTasks.length;
      const tareasCompletadas = patioTasks.filter(t => ["completada", "aprobada"].includes(t.status)).length;
      const checklistDone = patioChecklist.filter(i => i.resultado !== "pendiente").length;
      const checklistProgress = patioChecklist.length > 0 ? checklistDone / patioChecklist.length : 0;
      return { ...patio, totalTareas, tareasCompletadas, checklistProgress, responsableNombre: null };
    });

    res.json({
      kpis,
      misPatios: patiosConStats,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

// GET /patios/map — all tasks with GPS coordinates (admin only)
router.get("/map/locations", authMiddleware, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const tasks = await db.select().from(tasksTable);
    const patios = await db.select().from(patiosTable);
    const users = await db.select().from(usersTable);
    const patioMap = Object.fromEntries(patios.map(p => [p.id, p]));
    const userMap = Object.fromEntries(users.map(u => [u.id, u]));
    const geoTasks = tasks
      .filter(t => t.latInicio !== null && t.lngInicio !== null)
      .map(t => ({
        id: t.id,
        nombre: t.nombre,
        patioId: t.patioId,
        patioNombre: patioMap[t.patioId]?.nombre ?? null,
        patioCodigo: patioMap[t.patioId]?.codigo ?? null,
        lat: t.latInicio,
        lng: t.lngInicio,
        status: t.status,
        fechaInicioReal: t.fechaInicioReal,
        responsableNombre: t.responsableId ? (userMap[t.responsableId]?.name ?? null) : null,
      }));
    res.json(geoTasks);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

export default router;
