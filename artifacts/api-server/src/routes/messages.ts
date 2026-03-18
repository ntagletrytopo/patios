import { Router } from "express";
import { db, taskMessagesTable, tasksTable, usersTable } from "@workspace/db";
import { eq, asc } from "drizzle-orm";
import { authMiddleware, requireAdmin, generateId, type AuthRequest } from "../lib/auth.js";

const router = Router();

// GET /messages/task/:taskId — list all messages for a task
router.get("/task/:taskId", authMiddleware, async (req: AuthRequest, res) => {
  try {
    const msgs = await db.select().from(taskMessagesTable)
      .where(eq(taskMessagesTable.taskId, req.params.taskId))
      .orderBy(asc(taskMessagesTable.createdAt));

    const senderIds = [...new Set(msgs.map(m => m.senderId))];
    const users = senderIds.length > 0
      ? await db.select().from(usersTable).where(
          eq(usersTable.id, senderIds[0]) // will batch below
        )
      : [];

    // Batch fetch users
    const allUsers = await db.select().from(usersTable);
    const userMap = Object.fromEntries(allUsers.map(u => [u.id, { name: u.name, role: u.role }]));

    res.json(msgs.map(m => ({
      ...m,
      senderNombre: userMap[m.senderId]?.name ?? "Usuario",
      senderRole: userMap[m.senderId]?.role ?? "ejecucion",
    })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

// POST /messages/task/:taskId — send a message
router.post("/task/:taskId", authMiddleware, async (req: AuthRequest, res) => {
  const { content } = req.body;
  if (!content?.trim()) {
    res.status(400).json({ error: "bad_request", message: "El mensaje no puede estar vacío" });
    return;
  }
  try {
    // Verify task exists
    const task = await db.select().from(tasksTable).where(eq(tasksTable.id, req.params.taskId)).limit(1);
    if (!task[0]) {
      res.status(404).json({ error: "not_found" });
      return;
    }

    const id = generateId();
    await db.insert(taskMessagesTable).values({
      id,
      taskId: req.params.taskId,
      senderId: req.userId!,
      content: content.trim(),
    });

    const msg = await db.select().from(taskMessagesTable).where(eq(taskMessagesTable.id, id)).limit(1);
    const sender = await db.select().from(usersTable).where(eq(usersTable.id, req.userId!)).limit(1);

    res.json({
      ...msg[0],
      senderNombre: sender[0]?.name ?? "Usuario",
      senderRole: sender[0]?.role ?? "ejecucion",
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

// DELETE /messages/:id — admin deletes a message from novedades
router.delete("/:id", authMiddleware, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const msg = await db.select().from(taskMessagesTable)
      .where(eq(taskMessagesTable.id, req.params.id)).limit(1);
    if (!msg[0]) {
      res.status(404).json({ error: "not_found" });
      return;
    }
    await db.delete(taskMessagesTable).where(eq(taskMessagesTable.id, req.params.id));
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

// GET /messages/admin-inbox/:userId — admin messages received by a user (for ejecución home)
router.get("/admin-inbox/:userId", authMiddleware, async (req: AuthRequest, res) => {
  try {
    const allUsers = await db.select().from(usersTable);
    const adminIds = allUsers.filter(u => u.role === "admin").map(u => u.id);
    const userMap = Object.fromEntries(allUsers.map(u => [u.id, { name: u.name, role: u.role }]));

    const allMsgs = await db.select().from(taskMessagesTable).orderBy(asc(taskMessagesTable.createdAt));
    const adminMsgs = allMsgs.filter(m => adminIds.includes(m.senderId));

    // Get tasks and their patios for context
    const allTasks = await db.select().from(tasksTable);
    const taskMap = Object.fromEntries(allTasks.map(t => [t.id, t]));

    const result = adminMsgs.slice(-20).map(m => ({
      ...m,
      senderNombre: userMap[m.senderId]?.name ?? "Admin",
      senderRole: "admin" as const,
      taskNombre: taskMap[m.taskId]?.nombre ?? null,
      patioId: taskMap[m.taskId]?.patioId ?? null,
    }));

    res.json(result.reverse());
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

export default router;
