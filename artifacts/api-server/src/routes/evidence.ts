import { Router } from "express";
import { db, evidenceTable, usersTable } from "@workspace/db";
import { eq, and, inArray, or } from "drizzle-orm";
import { authMiddleware, generateId, type AuthRequest } from "../lib/auth.js";
import { logActivity } from "../lib/activity.js";
import path from "path";
import fs from "fs";

const router = Router();

router.get("/", authMiddleware, async (req, res) => {
  try {
    let items = await db.select().from(evidenceTable);
    if (req.query.patioId) items = items.filter(e => e.patioId === req.query.patioId);
    if (req.query.taskId) items = items.filter(e => e.taskId === req.query.taskId);
    if (req.query.checklistItemId) items = items.filter(e => e.checklistItemId === req.query.checklistItemId);

    const userIds = [...new Set(items.map(e => e.uploadedBy).filter(Boolean))] as string[];
    const users = userIds.length > 0 ? await db.select().from(usersTable).where(inArray(usersTable.id, userIds)) : [];
    const userMap = Object.fromEntries(users.map(u => [u.id, u.name]));

    res.json(items.map(e => ({ ...e, uploadedByNombre: userMap[e.uploadedBy] ?? null })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

router.post("/", authMiddleware, async (req: AuthRequest, res) => {
  const { patioId, taskId, checklistItemId, imageBase64, comentario } = req.body;
  if (!imageBase64) {
    res.status(400).json({ error: "bad_request", message: "imageBase64 required" });
    return;
  }
  try {
    const id = generateId();
    // Save base64 image to disk
    const uploadsDir = path.join(process.cwd(), "uploads");
    if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
    const filename = `${id}.jpg`;
    const filePath = path.join(uploadsDir, filename);
    const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, "");
    fs.writeFileSync(filePath, Buffer.from(base64Data, "base64"));
    const url = `/api/uploads/${filename}`;

    await db.insert(evidenceTable).values({
      id,
      patioId: patioId ?? null,
      taskId: taskId ?? null,
      checklistItemId: checklistItemId ?? null,
      url,
      thumbnailUrl: url,
      comentario: comentario ?? null,
      uploadedBy: req.userId!,
    });

    await logActivity({
      userId: req.userId,
      patioId: patioId ?? undefined,
      taskId: taskId ?? undefined,
      accion: "EVIDENCE_UPLOADED",
      descripcion: `Evidencia fotográfica cargada`,
    });

    const evidence = await db.select().from(evidenceTable).where(eq(evidenceTable.id, id)).limit(1);
    const users = await db.select().from(usersTable).where(eq(usersTable.id, req.userId!)).limit(1);

    res.status(201).json({ ...evidence[0], uploadedByNombre: users[0]?.name ?? null });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

export default router;
