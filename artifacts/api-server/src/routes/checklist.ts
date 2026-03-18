import { Router } from "express";
import { db, checklistItemsTable, patiosTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { authMiddleware, type AuthRequest } from "../lib/auth.js";
import { logActivity } from "../lib/activity.js";

const router = Router({ mergeParams: true });

router.get("/", authMiddleware, async (req, res) => {
  try {
    const items = await db.select().from(checklistItemsTable)
      .where(eq(checklistItemsTable.patioId, req.params.patioId));
    res.json(items.sort((a, b) => a.orden - b.orden));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

router.patch("/:itemId", authMiddleware, async (req: AuthRequest, res) => {
  const { resultado, comentario } = req.body;
  try {
    const items = await db.select().from(checklistItemsTable)
      .where(and(
        eq(checklistItemsTable.id, req.params.itemId),
        eq(checklistItemsTable.patioId, req.params.patioId)
      )).limit(1);

    if (!items[0]) {
      res.status(404).json({ error: "not_found" });
      return;
    }

    const updates: any = { updatedAt: new Date() };
    if (resultado !== undefined) updates.resultado = resultado;
    if (comentario !== undefined) updates.comentario = comentario;

    await db.update(checklistItemsTable).set(updates).where(eq(checklistItemsTable.id, req.params.itemId));

    await logActivity({
      userId: req.userId,
      patioId: req.params.patioId,
      accion: "CHECKLIST_UPDATED",
      descripcion: `Ítem de checklist "${items[0].nombre}" actualizado: ${resultado}`,
      estadoAnterior: items[0].resultado,
      estadoNuevo: resultado,
    });

    const updated = await db.select().from(checklistItemsTable).where(eq(checklistItemsTable.id, req.params.itemId)).limit(1);
    res.json(updated[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

export default router;
