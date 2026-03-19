import AsyncStorage from "@react-native-async-storage/async-storage";

const _domain = process.env.EXPO_PUBLIC_DOMAIN ?? "";
const BASE_URL = _domain
  ? _domain.startsWith("http")
    ? `${_domain}/api`
    : `https://${_domain}/api`
  : "/api";

async function getToken(): Promise<string | null> {
  return AsyncStorage.getItem("auth_token");
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  skipAuth = false
): Promise<T> {
  const token = skipAuth ? null : await getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "network_error" }));
    throw new Error(err.message ?? err.error ?? `HTTP ${res.status}`);
  }
  return res.json();
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown, skipAuth = false) =>
    request<T>("POST", path, body, skipAuth),
  patch: <T>(path: string, body?: unknown) => request<T>("PATCH", path, body),
  delete: <T>(path: string) => request<T>("DELETE", path),
};

// Auth
export const authApi = {
  login: (email: string, password: string) =>
    api.post<{ user: User; token: string }>("/auth/login", { email, password }, true),
  me: () => api.get<User>("/auth/me"),
  logout: () => api.post("/auth/logout"),
};

// Types
export interface User {
  id: string;
  name: string;
  email: string;
  role: "admin" | "terreno" | "ejecucion";
  active: boolean;
  createdAt: string;
}

export type PatioStatus =
  | "planificado"
  | "en_ejecucion"
  | "en_revision"
  | "observado"
  | "entrega_parcial"
  | "entregado"
  | "cerrado";

export type TaskStatus =
  | "pendiente"
  | "en_progreso"
  | "bloqueada"
  | "completada"
  | "en_revision"
  | "aprobada"
  | "rechazada";

export type TaskPriority = "baja" | "media" | "alta" | "critica";
export type ChecklistResult = "cumple" | "no_cumple" | "no_aplica" | "pendiente";
export type ApprovalStatus = "pendiente" | "aprobado" | "rechazado" | "devuelto";

export interface Patio {
  id: string;
  codigo: string;
  nombre: string;
  fase: string;
  banco: string;
  poligono?: string | null;
  fechaPlanificada?: string | null;
  fechaReal?: string | null;
  status: PatioStatus;
  responsableId?: string | null;
  responsableNombre?: string | null;
  observaciones?: string | null;
  totalTareas: number;
  tareasCompletadas: number;
  checklistProgress: number;
  createdBy?: string | null;
  createdByNombre?: string | null;
  deletedAt?: string | null;
  deletedBy?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Task {
  id: string;
  patioId: string;
  patioNombre?: string | null;
  patioCodigo?: string | null;
  nombre: string;
  descripcion?: string | null;
  responsableId?: string | null;
  responsableNombre?: string | null;
  fechaCompromiso?: string | null;
  status: TaskStatus;
  prioridad: TaskPriority;
  observaciones?: string | null;
  orden: number;
  duracionDias: number;
  fechaInicioReal?: string | null;
  fechaFinReal?: string | null;
  fechaInicioPlanificada?: string | null;
  fechaFinPlanificada?: string | null;
  esExtra?: boolean;
  estadoEjecucion?: string | null;
  comentarioEjecucion?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ChecklistItem {
  id: string;
  patioId: string;
  orden: number;
  nombre: string;
  descripcion?: string | null;
  resultado: ChecklistResult;
  comentario?: string | null;
  updatedAt: string;
}

export interface Evidence {
  id: string;
  patioId?: string | null;
  taskId?: string | null;
  checklistItemId?: string | null;
  url: string;
  thumbnailUrl?: string | null;
  comentario?: string | null;
  uploadedBy: string;
  uploadedByNombre?: string | null;
  createdAt: string;
}

export interface Approval {
  id: string;
  targetType: "patio" | "tarea";
  targetId: string;
  targetNombre?: string | null;
  status: ApprovalStatus;
  reviewerId?: string | null;
  reviewerNombre?: string | null;
  requesterId: string;
  requesterNombre?: string | null;
  observaciones?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityLog {
  id: string;
  userId?: string | null;
  userNombre?: string | null;
  patioId?: string | null;
  taskId?: string | null;
  accion: string;
  descripcion: string;
  estadoAnterior?: string | null;
  estadoNuevo?: string | null;
  createdAt: string;
}

export interface Novedad {
  id: string;
  tipo: "actividad" | "mensaje";
  accion: string;
  descripcion: string;
  userId: string | null;
  patioId: string | null;
  taskId: string | null;
  userNombre: string | null;
  content?: string;
  createdAt: string;
}

export interface AdminDashboard {
  kpis: {
    planificados: number;
    activos: number;
    enRevision: number;
    finalizados: number;
    atrasados: number;
    total: number;
  };
  novedades: Novedad[];
}

export interface UserDashboard {
  kpis: {
    planificados: number;
    activos: number;
    entregados: number;
    atrasados: number;
  };
  misPatios: Patio[];
}

export interface TaskMessage {
  id: string;
  taskId: string;
  senderId: string;
  content: string;
  createdAt: string;
  senderNombre: string;
  senderRole: string;
}

export interface AdminMessage extends TaskMessage {
  taskNombre: string | null;
  patioId: string | null;
}

// Patios API
export const patiosApi = {
  list: (params?: { status?: PatioStatus; assignedTo?: string }) => {
    const qs = params
      ? "?" + Object.entries(params).filter(([, v]) => v).map(([k, v]) => `${k}=${v}`).join("&")
      : "";
    return api.get<Patio[]>(`/patios${qs}`);
  },
  get: (id: string) => api.get<Patio>(`/patios/${id}`),
  create: (data: {
    nombre: string;
    fechaPlanificada?: string;
    observaciones?: string;
    actividades: { catalogoId: string; nombre: string; descripcion?: string | null; duracionHoras: number; orden: number }[];
  }) => api.post<Patio>("/patios", data),
  softDelete: (id: string) => api.delete<{ ok: boolean }>(`/patios/${id}/soft`),
  delete: (id: string) => api.delete<{ ok: boolean }>(`/patios/${id}`),
  listAvailable: () => api.get<Patio[]>("/patios/available"),
  addToPortfolio: (id: string) => api.post<{ ok: boolean }>(`/patios/${id}/portfolio`, {}),
  removeFromPortfolio: (id: string) => api.delete<{ ok: boolean }>(`/patios/${id}/portfolio`),
  update: (id: string, data: Partial<{
    nombre: string; fase: string; banco: string; poligono: string;
    fechaPlanificada: string | null; fechaReal: string | null;
    status: PatioStatus; responsableId: string | null; observaciones: string;
  }>) => api.patch<Patio>(`/patios/${id}`, data),
  submitReview: (id: string, observaciones?: string) =>
    api.post<Patio>(`/patios/${id}/submit-review`, { observaciones }),
  adminDashboard: () => api.get<AdminDashboard>("/patios/dashboard/admin"),
  userDashboard: () => api.get<UserDashboard>("/patios/dashboard/user"),
};

// Tasks API
export const tasksApi = {
  list: (params?: { patioId?: string; assignedTo?: string; status?: TaskStatus }) => {
    const qs = params
      ? "?" + Object.entries(params).filter(([, v]) => v).map(([k, v]) => `${k}=${v}`).join("&")
      : "";
    return api.get<Task[]>(`/tasks${qs}`);
  },
  get: (id: string) => api.get<Task>(`/tasks/${id}`),
  create: (data: {
    patioId: string; nombre: string; prioridad: TaskPriority;
    descripcion?: string; responsableId?: string; fechaCompromiso?: string;
    observaciones?: string; orden?: number; duracionDias?: number;
  }) => api.post<Task>("/tasks", data),
  update: (id: string, data: Partial<{
    nombre: string; descripcion: string | null; responsableId: string | null;
    fechaCompromiso: string | null; status: TaskStatus; prioridad: TaskPriority;
    observaciones: string; orden: number; duracionDias: number;
    fechaInicioReal: string | null; fechaFinReal: string | null;
    estadoEjecucion: string | null; comentarioEjecucion: string | null;
    latInicio: number | null; lngInicio: number | null;
  }>) => api.patch<Task>(`/tasks/${id}`, data),
  reorder: (taskIds: string[]) =>
    api.post<{ success: boolean }>("/tasks/reorder", { taskIds }),
  addExtraTask: (data: {
    patioId: string;
    nombre: string;
    descripcion?: string;
    fechaInicioReal: string;
    fechaFinReal: string;
    insertAfterOrden: number;
  }) => api.post<Task>("/tasks/extra", data),
  submitReview: (id: string, observaciones?: string) =>
    api.post<Task>(`/tasks/${id}/submit-review`, { observaciones }),
  startTask: (id: string, coords?: { lat: number; lng: number }) =>
    api.patch<Task>(`/tasks/${id}`, {
      fechaInicioReal: new Date().toISOString(),
      status: "en_progreso",
      estadoEjecucion: "proceso",
      ...(coords ? { latInicio: coords.lat, lngInicio: coords.lng } : {}),
    }),
  setEstado: (id: string, estado: "proceso" | "detenido", comentario?: string) =>
    api.patch<Task>(`/tasks/${id}`, { estadoEjecucion: estado, comentarioEjecucion: comentario ?? null }),
  finishTask: (id: string) =>
    api.patch<Task>(`/tasks/${id}`, {
      fechaFinReal: new Date().toISOString(),
      status: "completada",
    }),
};

// Checklist API
export const checklistApi = {
  get: (patioId: string) => api.get<ChecklistItem[]>(`/patios/${patioId}/checklist`),
  update: (patioId: string, itemId: string, data: { resultado?: ChecklistResult; comentario?: string | null }) =>
    api.patch<ChecklistItem>(`/patios/${patioId}/checklist/${itemId}`, data),
};

// Evidence API
export const evidenceApi = {
  list: (params?: { patioId?: string; taskId?: string; checklistItemId?: string }) => {
    const qs = params
      ? "?" + Object.entries(params).filter(([, v]) => v).map(([k, v]) => `${k}=${v}`).join("&")
      : "";
    return api.get<Evidence[]>(`/evidence${qs}`);
  },
  upload: (data: {
    imageBase64: string; patioId?: string; taskId?: string;
    checklistItemId?: string; comentario?: string;
  }) => api.post<Evidence>("/evidence", data),
};

// Approvals API
export const approvalsApi = {
  list: (status?: ApprovalStatus) => {
    const qs = status ? `?status=${status}` : "";
    return api.get<Approval[]>(`/approvals${qs}`);
  },
  decide: (approvalId: string, decision: ApprovalStatus, observaciones?: string) =>
    api.post<Approval>("/approvals", { approvalId, decision, observaciones }),
};

// Activity API
export const activityApi = {
  list: (params?: { patioId?: string; taskId?: string; limit?: number }) => {
    const qs = params
      ? "?" + Object.entries(params).filter(([, v]) => v !== undefined).map(([k, v]) => `${k}=${v}`).join("&")
      : "";
    return api.get<ActivityLog[]>(`/activity${qs}`);
  },
};

// Users API
export const usersApi = {
  list: () => api.get<User[]>("/users"),
  create: (data: { name: string; email: string; password: string; role: "admin" | "terreno" }) =>
    api.post<User>("/users", data),
  update: (id: string, data: Partial<{ name: string; email: string; role: string; active: boolean; password: string }>) =>
    api.patch<User>(`/users/${id}`, data),
};

// Catalogo Actividades
export interface CatalogoActividad {
  id: string;
  orden: number;
  nombre: string;
  descripcion: string | null;
  duracionHoras: number;
  activo: boolean;
  createdAt: string;
  updatedAt: string;
}

async function rawRequest(path: string, options: RequestInit = {}): Promise<Response> {
  const token = await getToken();
  const headers: Record<string, string> = { ...(options.headers as Record<string, string> ?? {}) };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  return fetch(`${BASE_URL}${path}`, { ...options, headers });
}

export const catalogoApi = {
  list: () => api.get<CatalogoActividad[]>("/catalogo"),
  create: (data: { nombre: string; descripcion?: string; duracionHoras?: number }) =>
    api.post<CatalogoActividad>("/catalogo", data),
  update: (id: string, data: { nombre?: string; descripcion?: string; duracionHoras?: number }) =>
    api.patch<CatalogoActividad>(`/catalogo/${id}`, data),
  delete: (id: string) => api.delete<{ ok: boolean }>(`/catalogo/${id}`),
  exportUrl: () => `${BASE_URL}/catalogo/export`,
  downloadExcel: () => rawRequest("/catalogo/export"),
  importExcel: async (fileUri: string, fileName: string): Promise<{ ok: boolean; imported: number }> => {
    const token = await getToken();
    const formData = new FormData();
    formData.append("file", { uri: fileUri, name: fileName, type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" } as any);
    const res = await fetch(`${BASE_URL}/catalogo/import`, {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: "network_error" }));
      throw new Error(err.message ?? err.error ?? `HTTP ${res.status}`);
    }
    return res.json();
  },
};

// Map API
export type GeoTask = {
  id: string;
  nombre: string;
  patioId: string;
  patioNombre: string | null;
  patioCodigo: string | null;
  lat: number;
  lng: number;
  status: TaskStatus;
  fechaInicioReal: string | null;
  responsableNombre: string | null;
};

export const mapApi = {
  getLocations: () => api.get<GeoTask[]>("/patios/map/locations"),
};

// Messages API
export const messagesApi = {
  listForTask: (taskId: string) => api.get<TaskMessage[]>(`/messages/task/${taskId}`),
  sendMessage: (taskId: string, content: string) =>
    api.post<TaskMessage>(`/messages/task/${taskId}`, { content }),
  adminInbox: (userId: string) => api.get<AdminMessage[]>(`/messages/admin-inbox/${userId}`),
  deleteMessage: (messageId: string) => api.delete<{ ok: boolean }>(`/messages/${messageId}`),
};
