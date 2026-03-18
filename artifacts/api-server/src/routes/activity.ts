import { Router } from "express";
import { db, activityLogTable, usersTable } from "@workspace/db";
import { eq, inArray } from "drizzle-orm";
import { authMiddleware } from "../lib/auth.js";

const router = Router();

router.get("/", authMiddleware, async (req, res) => {
  try {
    let items = await db.select().from(activityLogTable);
    if (req.query.patioId) items = items.filter(a => a.patioId === req.query.patioId);
    if (req.query.taskId) items = items.filter(a => a.taskId === req.query.taskId);
    const limit = parseInt(req.query.limit as string) || 50;

    items = items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, limit);

    const userIds = [...new Set(items.map(a => a.userId).filter(Boolean))] as string[];
    const users = userIds.length > 0 ? await db.select().from(usersTable).where(inArray(usersTable.id, userIds)) : [];
    const userMap = Object.fromEntries(users.map(u => [u.id, u.name]));

    res.json(items.map(a => ({ ...a, userNombre: a.userId ? userMap[a.userId] ?? null : null })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

export default router;
