import { db, activityLogTable } from "@workspace/db";

export async function logActivity(params: {
  userId?: string;
  patioId?: string;
  taskId?: string;
  accion: string;
  descripcion: string;
  estadoAnterior?: string;
  estadoNuevo?: string;
}): Promise<void> {
  const id = Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
  await db.insert(activityLogTable).values({
    id,
    userId: params.userId ?? null,
    patioId: params.patioId ?? null,
    taskId: params.taskId ?? null,
    accion: params.accion,
    descripcion: params.descripcion,
    estadoAnterior: params.estadoAnterior ?? null,
    estadoNuevo: params.estadoNuevo ?? null,
  });
}
