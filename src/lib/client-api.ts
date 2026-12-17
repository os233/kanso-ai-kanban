import type {
  AISettings,
  Doc,
  DocType,
  SplitTaskSuggestion,
  Task,
  TaskPriority,
  TaskStatus,
} from "./types";

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(url, { ...init, headers, cache: "no-store" });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError("无法连接到本地服务，请确认应用仍在运行后重试。", 0, "NETWORK_ERROR");
  }

  let payload: unknown = null;
  const text = await response.text();
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const record = payload && typeof payload === "object" ? (payload as Record<string, unknown>) : null;
    const message =
      typeof record?.error === "string" && record.error.trim()
        ? record.error
        : `请求失败（HTTP ${response.status}），请稍后重试。`;
    const code = typeof record?.code === "string" ? record.code : undefined;
    throw new ApiError(message, response.status, code);
  }

  return payload as T;
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return "操作失败，请稍后重试。";
}

export function isAbortError(error: unknown): boolean {
  return (error instanceof DOMException || error instanceof Error) && error.name === "AbortError";
}

/* ---------------------------------- Tasks --------------------------------- */

export function getTasks(): Promise<{ tasks: Task[] }> {
  return request("/api/tasks");
}

export interface CreateTaskPayload {
  title: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
}

export function createTask(payload: CreateTaskPayload): Promise<{ task: Task }> {
  return request("/api/tasks", { method: "POST", body: JSON.stringify(payload) });
}

export function updateTask(id: number, patch: Partial<CreateTaskPayload>): Promise<{ task: Task }> {
  return request(`/api/tasks/${id}`, { method: "PATCH", body: JSON.stringify(patch) });
}

export function deleteTask(id: number): Promise<{ ok: true }> {
  return request(`/api/tasks/${id}`, { method: "DELETE" });
}

export function createTasksBatch(tasks: SplitTaskSuggestion[]): Promise<{ tasks: Task[] }> {
  return request("/api/tasks/batch", { method: "POST", body: JSON.stringify({ tasks }) });
}

/* ---------------------------------- Docs ---------------------------------- */

export interface CreateDocPayload {
  title: string;
  content?: string;
  doc_type?: DocType;
}

export function getDocs(): Promise<{ docs: Doc[] }> {
  return request("/api/docs");
}

export function createDoc(payload: CreateDocPayload): Promise<{ doc: Doc }> {
  return request("/api/docs", { method: "POST", body: JSON.stringify(payload) });
}

export function updateDoc(id: number, patch: Partial<CreateDocPayload>): Promise<{ doc: Doc }> {
  return request(`/api/docs/${id}`, { method: "PATCH", body: JSON.stringify(patch) });
}

export function deleteDoc(id: number): Promise<{ ok: true }> {
  return request(`/api/docs/${id}`, { method: "DELETE" });
}

/* -------------------------------- Settings -------------------------------- */

export function getSettings(): Promise<{ settings: AISettings }> {
  return request("/api/settings");
}

export function saveSettings(settings: AISettings): Promise<{ settings: AISettings }> {
  return request("/api/settings", { method: "PUT", body: JSON.stringify(settings) });
}

export function testAIConnection(settings: AISettings): Promise<{ ok: true; latencyMs: number; reply: string }> {
  return request("/api/ai/test", { method: "POST", body: JSON.stringify(settings) });
}

/* ----------------------------------- AI ----------------------------------- */

export function splitTasksWithAI(text: string, signal?: AbortSignal): Promise<{ tasks: SplitTaskSuggestion[] }> {
  return request("/api/ai/split-tasks", {
    method: "POST",
    body: JSON.stringify({ text }),
    signal,
  });
}

export function generateWeeklyReport(): Promise<{ doc: Doc }> {
  return request("/api/ai/weekly-report", { method: "POST" });
}
