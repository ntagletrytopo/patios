import { Router } from "express";
import { db, approvalsTable, usersTable, patiosTable, tasksTable } from "@workspace/db";
import { eq, inArray } from "drizzle-orm";
import { authMiddleware, requireAdmin, generateId, type AuthRequest } from "../lib/auth.js";
import { logActivity } from "../lib/activity.js";

const router = Router();

router.get("/", authMiddleware, async (req, res) => {
  try {
    let items = await db.select().from(approvalsTable);
    if (req.query.status) items = items.filter(a => a.status === req.query.status);

    const userIds = [...new Set([
      ...items.map(a => a.reviewerId),
      ...items.map(a => a.requesterId),
    ].filter(Boolean))] as string[];

    const users = userIds.length > 0 ? await db.select().from(usersTable).where(inArray(usersTable.id, userIds)) : [];
    const userMap = Object.fromEntries(users.map(u => [u.id, u.name]));

    // Fetch target names
    const patioIds = items.filter(a => a.targetType === "patio").map(a => a.targetId);
    const taskIds = items.filter(a => a.targetType === "tarea").map(a => a.targetId);

    const patios = patioIds.length > 0 ? await db.select().from(patiosTable).where(inArray(patiosTable.id, patioIds)) : [];
    const tasks = taskIds.length > 0 ? await db.select().from(tasksTable).where(inArray(tasksTable.id, taskIds)) : [];

    const patioMap = Object.fromEntries(patios.map(p => [p.id, p.nombre]));
    const taskMap = Object.fromEntries(tasks.map(t => [t.id, t.nombre]));

    res.json(items.map(a => ({
      ...a,
      targetNombre: a.targetType === "patio" ? patioMap[a.targetId] ?? null : taskMap[a.targetId] ?? null,
      reviewerNombre: a.reviewerId ? userMap[a.reviewerId] ?? null : null,
      requesterNombre: userMap[a.requesterId] ?? null,
    })).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

router.post("/", authMiddleware, requireAdmin, async (req: AuthRequest, res) => {
  const { approvalId, decision, observaciones } = req.body;
  if (!approvalId || !decision) {
    res.status(400).json({ error: "bad_request", message: "approvalId and decision required" });
    return;
  }
  try {
    const approvals = await db.select().from(approvalsTable).where(eq(approvalsTable.id, approvalId)).limit(1);
    if (!approvals[0]) {
      res.status(404).json({ error: "not_found" });
      return;
    }
    const approval = approvals[0];

    await db.update(approvalsTable).set({
      status: decision,
      reviewerId: req.userId!,
      observaciones: observaciones ?? null,
      updatedAt: new Date(),
    }).where(eq(approvalsTable.id, approvalId));

    // Update the target status based on decision
    if (approval.targetType === "patio") {
      let newStatus: string;
      if (decision === "aprobado") newStatus = "entregado";
      else if (decision === "rechazado") newStatus = "observado";
      else newStatus = "en_ejecucion"; // devuelto

      const patios = await db.select().from(patiosTable).where(eq(patiosTable.id, approval.targetId)).limit(1);
      await db.update(patiosTable).set({ status: newStatus as any, updatedAt: new Date() }).where(eq(patiosTable.id, approval.targetId));

      await logActivity({
        userId: req.userId,
        patioId: approval.targetId,
        accion: `PATIO_${decision.toUpperCase()}`,
        descripcion: `Patio ${decision}: ${observaciones ?? ""}`,
        estadoAnterior: "en_revision",
        estadoNuevo: newStatus,
      });
    } else {
      let newStatus: string;
      if (decision === "aprobado") newStatus = "aprobada";
      else if (decision === "rechazado") newStatus = "rechazada";
      else newStatus = "en_progreso"; // devuelto

      const tasks = await db.select().from(tasksTable).where(eq(tasksTable.id, approval.targetId)).limit(1);
      await db.update(tasksTable).set({ status: newStatus as any, updatedAt: new Date() }).where(eq(tasksTable.id, approval.targetId));

      await logActivity({
        userId: req.userId,
        taskId: approval.targetId,
        accion: `TASK_${decision.toUpperCase()}`,
        descripcion: `Tarea ${decision}: ${observaciones ?? ""}`,
        estadoAnterior: "en_revision",
        estadoNuevo: newStatus,
      });
    }

    const updated = await db.select().from(approvalsTable).where(eq(approvalsTable.id, approvalId)).limit(1);
    res.status(201).json({ ...updated[0], targetNombre: null, reviewerNombre: null, requesterNombre: null });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

export default router;
