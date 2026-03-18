import { Router } from "express";
import { db, tasksTable, patiosTable, usersTable, approvalsTable, catalogoActividadesTable } from "@workspace/db";
import { eq, and, inArray, asc, gt } from "drizzle-orm";
import { authMiddleware, requireAdmin, generateId, type AuthRequest } from "../lib/auth.js";
import { logActivity } from "../lib/activity.js";

const router = Router();

/**
 * After a task's real start or end time is set, cascade-recalculate the
 * planned start/end for all subsequent pending tasks.
 *
 * @param patioId The patio to recalculate for.
 * @param fromOrden The orden of the task just updated (recalculate tasks with orden > fromOrden).
 * @param pivotTime The time from which to start projecting (usually the updated task's planned end).
 */
async function cascadePlannedTimes(patioId: string, fromOrden: number, pivotTime: Date) {
  const tasks = await db.select().from(tasksTable)
    .where(eq(tasksTable.patioId, patioId))
    .orderBy(asc(tasksTable.orden));

  let cursor = pivotTime;
  for (const t of tasks) {
    if (t.orden <= fromOrden) continue;
    if (t.status === "completada" || t.status === "aprobada") {
      // Completed: use actual end as pivot if available, else skip
      if (t.fechaFinReal) cursor = t.fechaFinReal;
      continue;
    }
    const durH = t.duracionDias ?? 1;
    const plannedStart = new Date(cursor);
    const plannedEnd = new Date(cursor.getTime() + durH * 3600000);
    await db.update(tasksTable).set({
      fechaInicioPlanificada: plannedStart,
      fechaFinPlanificada: plannedEnd,
      updatedAt: new Date(),
    }).where(eq(tasksTable.id, t.id));
    cursor = plannedEnd;
  }
}

router.get("/", authMiddleware, async (req: AuthRequest, res) => {
  try {
    let conditions: any[] = [];
    if (req.query.patioId) conditions.push(eq(tasksTable.patioId, req.query.patioId as string));
    if (req.query.assignedTo) conditions.push(eq(tasksTable.responsableId, req.query.assignedTo as string));
    if (req.query.status) conditions.push(eq(tasksTable.status, req.query.status as any));

    const tasks = conditions.length > 0
      ? await db.select().from(tasksTable).where(and(...conditions))
      : await db.select().from(tasksTable);

    const patioIds = [...new Set(tasks.map(t => t.patioId))];
    const userIds = [...new Set(tasks.map(t => t.responsableId).filter(Boolean))] as string[];

    const patios = patioIds.length > 0 ? await db.select().from(patiosTable).where(inArray(patiosTable.id, patioIds)) : [];
    const users = userIds.length > 0 ? await db.select().from(usersTable).where(inArray(usersTable.id, userIds)) : [];

    const patioMap = Object.fromEntries(patios.map(p => [p.id, { nombre: p.nombre, codigo: p.codigo }]));
    const userMap = Object.fromEntries(users.map(u => [u.id, u.name]));

    res.json(tasks.map(t => ({
      ...t,
      patioNombre: patioMap[t.patioId]?.nombre ?? null,
      patioCodigo: patioMap[t.patioId]?.codigo ?? null,
      responsableNombre: t.responsableId ? userMap[t.responsableId] ?? null : null,
    })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

router.post("/", authMiddleware, async (req: AuthRequest, res) => {
  const { patioId, nombre, descripcion, responsableId, fechaCompromiso, prioridad, observaciones, orden, duracionDias } = req.body;
  if (!patioId || !nombre || !prioridad) {
    res.status(400).json({ error: "bad_request", message: "Missing required fields" });
    return;
  }
  try {
    const id = generateId();

    // Auto-assign orden if not provided: put at the end
    let taskOrden = typeof orden === "number" ? orden : 0;
    if (typeof orden !== "number") {
      const existing = await db.select().from(tasksTable).where(eq(tasksTable.patioId, patioId));
      taskOrden = existing.length > 0 ? Math.max(...existing.map(t => t.orden)) + 1 : 1;
    }

    await db.insert(tasksTable).values({
      id, patioId, nombre,
      descripcion: descripcion ?? null,
      responsableId: responsableId ?? null,
      fechaCompromiso: fechaCompromiso ? new Date(fechaCompromiso) : null,
      prioridad, status: "pendiente",
      observaciones: observaciones ?? null,
      orden: taskOrden,
      duracionDias: typeof duracionDias === "number" ? duracionDias : 1,
    });

    await logActivity({
      userId: req.userId,
      patioId,
      taskId: id,
      accion: "TASK_CREATED",
      descripcion: `Tarea "${nombre}" creada`,
      estadoNuevo: "pendiente",
    });

    const tasks = await db.select().from(tasksTable).where(eq(tasksTable.id, id)).limit(1);
    const patios = await db.select().from(patiosTable).where(eq(patiosTable.id, patioId)).limit(1);

    let responsableNombre = null;
    if (responsableId) {
      const users = await db.select().from(usersTable).where(eq(usersTable.id, responsableId)).limit(1);
      responsableNombre = users[0]?.name ?? null;
    }

    res.status(201).json({
      ...tasks[0],
      patioNombre: patios[0]?.nombre ?? null,
      patioCodigo: patios[0]?.codigo ?? null,
      responsableNombre,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

// Reorder tasks within a patio
router.post("/reorder", authMiddleware, requireAdmin, async (req: AuthRequest, res) => {
  const { taskIds } = req.body as { taskIds: string[] };
  if (!Array.isArray(taskIds) || taskIds.length === 0) {
    res.status(400).json({ error: "bad_request", message: "taskIds must be a non-empty array" });
    return;
  }
  try {
    for (let i = 0; i < taskIds.length; i++) {
      await db.update(tasksTable)
        .set({ orden: i + 1, updatedAt: new Date() })
        .where(eq(tasksTable.id, taskIds[i]));
    }
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

router.get("/:id", authMiddleware, async (req, res) => {
  try {
    const tasks = await db.select().from(tasksTable).where(eq(tasksTable.id, req.params.id)).limit(1);
    if (!tasks[0]) {
      res.status(404).json({ error: "not_found" });
      return;
    }
    const task = tasks[0];
    const patios = await db.select().from(patiosTable).where(eq(patiosTable.id, task.patioId)).limit(1);
    let responsableNombre = null;
    if (task.responsableId) {
      const users = await db.select().from(usersTable).where(eq(usersTable.id, task.responsableId)).limit(1);
      responsableNombre = users[0]?.name ?? null;
    }
    res.json({ ...task, patioNombre: patios[0]?.nombre ?? null, patioCodigo: patios[0]?.codigo ?? null, responsableNombre });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

router.patch("/:id", authMiddleware, async (req: AuthRequest, res) => {
  const { nombre, descripcion, responsableId, fechaCompromiso, status, prioridad, observaciones, orden, duracionDias,
    fechaInicioReal, fechaFinReal, estadoEjecucion, comentarioEjecucion, latInicio, lngInicio } = req.body;
  try {
    const existing = await db.select().from(tasksTable).where(eq(tasksTable.id, req.params.id)).limit(1);
    if (!existing[0]) {
      res.status(404).json({ error: "not_found" });
      return;
    }
    const prev = existing[0];
    const updates: any = { updatedAt: new Date() };
    if (nombre !== undefined) updates.nombre = nombre;
    if (descripcion !== undefined) updates.descripcion = descripcion;
    if (responsableId !== undefined) updates.responsableId = responsableId;
    if (fechaCompromiso !== undefined) updates.fechaCompromiso = fechaCompromiso ? new Date(fechaCompromiso) : null;
    if (status !== undefined) updates.status = status;
    if (prioridad !== undefined) updates.prioridad = prioridad;
    if (observaciones !== undefined) updates.observaciones = observaciones;
    if (typeof orden === "number") updates.orden = orden;
    if (typeof duracionDias === "number") updates.duracionDias = duracionDias;
    if (fechaInicioReal !== undefined) updates.fechaInicioReal = fechaInicioReal ? new Date(fechaInicioReal) : null;
    if (fechaFinReal !== undefined) updates.fechaFinReal = fechaFinReal ? new Date(fechaFinReal) : null;
    if (estadoEjecucion !== undefined) updates.estadoEjecucion = estadoEjecucion;
    if (comentarioEjecucion !== undefined) updates.comentarioEjecucion = comentarioEjecucion;
    if (typeof latInicio === "number") updates.latInicio = latInicio;
    if (typeof lngInicio === "number") updates.lngInicio = lngInicio;

    // When starting: set planned end = start + duration; cascade rest
    if (fechaInicioReal && !prev.fechaInicioReal) {
      const startTime = new Date(fechaInicioReal);
      const durH = (typeof duracionDias === "number" ? duracionDias : prev.duracionDias) ?? 1;
      updates.fechaInicioPlanificada = startTime;
      updates.fechaFinPlanificada = new Date(startTime.getTime() + durH * 3600000);
    }

    await db.update(tasksTable).set(updates).where(eq(tasksTable.id, req.params.id));

    // Cascade planned times to subsequent tasks after start or finish
    const isStarting = fechaInicioReal && !prev.fechaInicioReal;
    const isFinishing = fechaFinReal && !prev.fechaFinReal;
    if (isStarting || isFinishing) {
      const updatedTask = await db.select().from(tasksTable).where(eq(tasksTable.id, req.params.id)).limit(1);
      if (updatedTask[0]) {
        const pivot = isFinishing
          ? (updatedTask[0].fechaFinReal ?? updatedTask[0].fechaFinPlanificada)
          : updatedTask[0].fechaFinPlanificada;
        if (pivot) {
          await cascadePlannedTimes(prev.patioId, prev.orden, pivot);
        }
      }
    }

    if (status && status !== prev.status) {
      await logActivity({
        userId: req.userId,
        patioId: prev.patioId,
        taskId: req.params.id,
        accion: "TASK_STATUS_CHANGED",
        descripcion: `Tarea "${prev.nombre}" cambió de estado`,
        estadoAnterior: prev.status,
        estadoNuevo: status,
      });

      // Auto-submit patio for approval when all tasks completed
      if (status === "completada") {
        const allTasks = await db.select().from(tasksTable).where(eq(tasksTable.patioId, prev.patioId));
        const allDone = allTasks.every(t =>
          t.id === req.params.id ? true : (t.status === "completada" || t.status === "aprobada")
        );
        if (allDone && allTasks.length > 0) {
          const { patiosTable: pt, approvalsTable: at } = { patiosTable, approvalsTable };
          const patioRow = await db.select().from(pt).where(eq(pt.id, prev.patioId)).limit(1);
          if (patioRow[0] && !["en_revision", "entregado", "cerrado"].includes(patioRow[0].status)) {
            await db.update(pt).set({ status: "en_revision", updatedAt: new Date() }).where(eq(pt.id, prev.patioId));
            await db.insert(at).values({
              id: generateId(),
              targetType: "patio",
              targetId: prev.patioId,
              status: "pendiente",
              requesterId: req.userId!,
              observaciones: "Todas las actividades completadas — enviado automáticamente",
            });
            await logActivity({
              userId: req.userId,
              patioId: prev.patioId,
              accion: "PATIO_STATUS_CHANGED",
              descripcion: "Patio enviado a revisión automáticamente (100% actividades)",
              estadoAnterior: patioRow[0].status,
              estadoNuevo: "en_revision",
            });
          }
        }
      }
    }

    const tasks = await db.select().from(tasksTable).where(eq(tasksTable.id, req.params.id)).limit(1);
    const patios = await db.select().from(patiosTable).where(eq(patiosTable.id, tasks[0].patioId)).limit(1);
    let responsableNombre = null;
    if (tasks[0].responsableId) {
      const users = await db.select().from(usersTable).where(eq(usersTable.id, tasks[0].responsableId)).limit(1);
      responsableNombre = users[0]?.name ?? null;
    }

    res.json({ ...tasks[0], patioNombre: patios[0]?.nombre ?? null, patioCodigo: patios[0]?.codigo ?? null, responsableNombre });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

// POST /tasks/extra — create an unplanned activity with explicit start/end and reorder/cascade
router.post("/extra", authMiddleware, async (req: AuthRequest, res) => {
  const { patioId, nombre, fechaInicioReal, fechaFinReal, insertAfterOrden } = req.body;
  if (!patioId || !nombre || !fechaInicioReal || !fechaFinReal) {
    res.status(400).json({ error: "bad_request", message: "patioId, nombre, fechaInicioReal, fechaFinReal son requeridos" });
    return;
  }
  try {
    const start = new Date(fechaInicioReal);
    const end = new Date(fechaFinReal);
    const durH = Math.max(1, Math.round((end.getTime() - start.getTime()) / 3600000));

    // Determine insertion position
    const allTasks = await db.select().from(tasksTable)
      .where(eq(tasksTable.patioId, patioId))
      .orderBy(asc(tasksTable.orden));

    const insertAfter = typeof insertAfterOrden === "number" ? insertAfterOrden : Math.max(...allTasks.map(t => t.orden), 0);
    const newOrden = insertAfter + 1;

    // Shift all tasks with orden >= newOrden up by 1
    for (const t of allTasks) {
      if (t.orden >= newOrden) {
        await db.update(tasksTable).set({ orden: t.orden + 1, updatedAt: new Date() }).where(eq(tasksTable.id, t.id));
      }
    }

    const id = generateId();
    await db.insert(tasksTable).values({
      id,
      patioId,
      nombre,
      descripcion: req.body.descripcion ?? null,
      prioridad: "media",
      status: "completada",
      orden: newOrden,
      duracionDias: durH,
      fechaInicioReal: start,
      fechaFinReal: end,
      fechaInicioPlanificada: start,
      fechaFinPlanificada: end,
      esExtra: true,
      estadoEjecucion: null,
      comentarioEjecucion: null,
      responsableId: null,
    });

    // Cascade planned times for tasks after this one
    await cascadePlannedTimes(patioId, newOrden, end);

    await logActivity({
      userId: req.userId,
      patioId,
      taskId: id,
      accion: "TASK_CREATED",
      descripcion: `Actividad extra "${nombre}" registrada`,
      estadoNuevo: "completada",
    });

    const tasks = await db.select().from(tasksTable).where(eq(tasksTable.id, id)).limit(1);
    res.json(tasks[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

router.post("/:id/submit-review", authMiddleware, async (req: AuthRequest, res) => {
  try {
    const existing = await db.select().from(tasksTable).where(eq(tasksTable.id, req.params.id)).limit(1);
    if (!existing[0]) {
      res.status(404).json({ error: "not_found" });
      return;
    }
    const prev = existing[0];
    await db.update(tasksTable).set({ status: "en_revision", updatedAt: new Date() }).where(eq(tasksTable.id, req.params.id));

    const approvalId = generateId();
    await db.insert(approvalsTable).values({
      id: approvalId,
      targetType: "tarea",
      targetId: req.params.id,
      status: "pendiente",
      requesterId: req.userId!,
      observaciones: req.body.observaciones ?? null,
    });

    await logActivity({
      userId: req.userId,
      patioId: prev.patioId,
      taskId: req.params.id,
      accion: "TASK_SUBMITTED_REVIEW",
      descripcion: `Tarea "${prev.nombre}" enviada a revisión`,
      estadoAnterior: prev.status,
      estadoNuevo: "en_revision",
    });

    const tasks = await db.select().from(tasksTable).where(eq(tasksTable.id, req.params.id)).limit(1);
    res.json({ ...tasks[0], patioNombre: null, patioCodigo: null, responsableNombre: null });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

export default router;
