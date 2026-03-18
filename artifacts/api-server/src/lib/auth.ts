import { Request, Response, NextFunction } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

export interface AuthRequest extends Request {
  userId?: string;
  userRole?: string;
}

export async function authMiddleware(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token = req.headers.authorization?.replace("Bearer ", "");
  if (!token) {
    res.status(401).json({ error: "unauthorized", message: "No token provided" });
    return;
  }
  try {
    const user = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, token))
      .limit(1);
    if (!user[0] || !user[0].active) {
      res.status(401).json({ error: "unauthorized", message: "Invalid token" });
      return;
    }
    req.userId = user[0].id;
    req.userRole = user[0].role;
    next();
  } catch {
    res.status(401).json({ error: "unauthorized", message: "Invalid token" });
  }
}

export function requireAdmin(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): void {
  if (req.userRole !== "admin") {
    res.status(403).json({ error: "forbidden", message: "Admin required" });
    return;
  }
  next();
}

export function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
}
