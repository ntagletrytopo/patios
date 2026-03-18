import { Router } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { authMiddleware, requireAdmin, generateId, type AuthRequest } from "../lib/auth.js";

const router = Router();

function simpleHash(password: string): string {
  let hash = 0;
  for (let i = 0; i < password.length; i++) {
    const char = password.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash;
  }
  return hash.toString(16);
}

function formatUser(user: typeof usersTable.$inferSelect) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    active: user.active,
    createdAt: user.createdAt,
  };
}

router.get("/", authMiddleware, requireAdmin, async (_req, res) => {
  try {
    const users = await db.select().from(usersTable);
    res.json(users.map(formatUser));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

router.post("/", authMiddleware, requireAdmin, async (req, res) => {
  const { name, email, password, role } = req.body;
  if (!name || !email || !password || !role) {
    res.status(400).json({ error: "bad_request", message: "Missing required fields" });
    return;
  }
  try {
    const id = generateId();
    const passwordHash = simpleHash(password);
    await db.insert(usersTable).values({
      id, name, email, passwordHash, role, active: true,
    });
    const users = await db.select().from(usersTable).where(eq(usersTable.id, id)).limit(1);
    res.status(201).json(formatUser(users[0]));
  } catch (err: any) {
    if (err.code === "23505") {
      res.status(409).json({ error: "conflict", message: "Email already in use" });
      return;
    }
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

router.get("/:id", authMiddleware, async (req: AuthRequest, res) => {
  try {
    const users = await db.select().from(usersTable).where(eq(usersTable.id, req.params.id)).limit(1);
    if (!users[0]) {
      res.status(404).json({ error: "not_found" });
      return;
    }
    res.json(formatUser(users[0]));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

router.patch("/:id", authMiddleware, requireAdmin, async (req, res) => {
  const { name, email, role, active, password } = req.body;
  try {
    const updates: any = { updatedAt: new Date() };
    if (name !== undefined) updates.name = name;
    if (email !== undefined) updates.email = email;
    if (role !== undefined) updates.role = role;
    if (active !== undefined) updates.active = active;
    if (password) updates.passwordHash = simpleHash(password);

    await db.update(usersTable).set(updates).where(eq(usersTable.id, req.params.id));
    const users = await db.select().from(usersTable).where(eq(usersTable.id, req.params.id)).limit(1);
    if (!users[0]) {
      res.status(404).json({ error: "not_found" });
      return;
    }
    res.json(formatUser(users[0]));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server_error" });
  }
});

export default router;
