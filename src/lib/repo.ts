import "server-only";

import { DEFAULT_AI_SETTINGS } from "@/lib/constants";
import { getDb } from "@/lib/db";
import type {
  AISettings,
  Doc,
  DocType,
  SplitTaskSuggestion,
  Task,
  TaskPriority,
  TaskStatus,
} from "@/lib/types";
import { normalizeBaseUrl } from "@/lib/url";

const SETTING_KEYS = {
  baseUrl: "ai_base_url",
  apiKey: "ai_api_key",
  model: "ai_model",
} as const;

const nowIso = () => new Date().toISOString();

/* -------------------------------------------------------------------------- */
/*                                    Tasks                                   */
/* -------------------------------------------------------------------------- */

export interface TaskCreateInput {
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
}

export type TaskUpdateInput = Partial<TaskCreateInput>;

export function listTasks(): Task[] {
  return getDb()
    .prepare(
      `SELECT id, title, description, status, priority, created_at, updated_at
       FROM tasks
       ORDER BY updated_at DESC, id DESC`,
    )
    .all() as Task[];
}

export function getTaskById(id: number): Task | undefined {
  return getDb()
    .prepare(
      `SELECT id, title, description, status, priority, created_at, updated_at
       FROM tasks WHERE id = ?`,
    )
    .get(id) as Task | undefined;
}

export function listRecentTasks(sinceIso: string): Task[] {
  return getDb()
    .prepare(
      `SELECT id, title, description, status, priority, created_at, updated_at
       FROM tasks
       WHERE updated_at >= ?
       ORDER BY updated_at DESC, id DESC`,
    )
    .all(sinceIso) as Task[];
}

export function createTask(input: TaskCreateInput): Task {
  const timestamp = nowIso();
  const result = getDb()
    .prepare(
      `INSERT INTO tasks (title, description, status, priority, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(input.title, input.description, input.status, input.priority, timestamp, timestamp);
  return getTaskById(Number(result.lastInsertRowid)) as Task;
}

/**
 * 批量写入「待办」任务。
 * 为了让列表按输入顺序展示（列表按 updated_at 倒序），第 i 条的时间戳递减 1ms。
 */
export function createTasksBatch(items: SplitTaskSuggestion[]): Task[] {
  const db = getDb();
  const insert = db.prepare(
    `INSERT INTO tasks (title, description, status, priority, created_at, updated_at)
     VALUES (?, ?, 'todo', ?, ?, ?)`,
  );
  const base = Date.now();
  const createdIds: number[] = [];

  const run = db.transaction(() => {
    items.forEach((item, index) => {
      const timestamp = new Date(base - index).toISOString();
      const result = insert.run(item.title, item.description, item.priority, timestamp, timestamp);
      createdIds.push(Number(result.lastInsertRowid));
    });
  });
  run();

  const select = db.prepare(
    `SELECT id, title, description, status, priority, created_at, updated_at FROM tasks WHERE id = ?`,
  );
  return createdIds.map((id) => select.get(id) as Task);
}

export function updateTask(id: number, patch: TaskUpdateInput): Task | undefined {
  const fields: string[] = [];
  const values: Array<string | number> = [];

  if (patch.title !== undefined) {
    fields.push("title = ?");
    values.push(patch.title);
  }
  if (patch.description !== undefined) {
    fields.push("description = ?");
    values.push(patch.description);
  }
  if (patch.status !== undefined) {
    fields.push("status = ?");
    values.push(patch.status);
  }
  if (patch.priority !== undefined) {
    fields.push("priority = ?");
    values.push(patch.priority);
  }
  if (fields.length === 0) return getTaskById(id);

  fields.push("updated_at = ?");
  values.push(nowIso(), id);

  const result = getDb()
    .prepare(`UPDATE tasks SET ${fields.join(", ")} WHERE id = ?`)
    .run(...values);
  if (result.changes === 0) return undefined;
  return getTaskById(id);
}

export function deleteTask(id: number): boolean {
  const result = getDb().prepare("DELETE FROM tasks WHERE id = ?").run(id);
  return result.changes > 0;
}

/* -------------------------------------------------------------------------- */
/*                                    Docs                                    */
/* -------------------------------------------------------------------------- */

export interface DocCreateInput {
  title: string;
  content: string;
  doc_type: DocType;
}

export type DocUpdateInput = Partial<DocCreateInput>;

export function listDocs(): Doc[] {
  return getDb()
    .prepare(
      `SELECT id, title, content, doc_type, created_at
       FROM docs
       ORDER BY created_at DESC, id DESC`,
    )
    .all() as Doc[];
}

export function getDocById(id: number): Doc | undefined {
  return getDb()
    .prepare(`SELECT id, title, content, doc_type, created_at FROM docs WHERE id = ?`)
    .get(id) as Doc | undefined;
}

export function createDoc(input: DocCreateInput): Doc {
  const result = getDb()
    .prepare(`INSERT INTO docs (title, content, doc_type, created_at) VALUES (?, ?, ?, ?)`)
    .run(input.title, input.content, input.doc_type, nowIso());
  return getDocById(Number(result.lastInsertRowid)) as Doc;
}

export function updateDoc(id: number, patch: DocUpdateInput): Doc | undefined {
  const fields: string[] = [];
  const values: string[] = [];

  if (patch.title !== undefined) {
    fields.push("title = ?");
    values.push(patch.title);
  }
  if (patch.content !== undefined) {
    fields.push("content = ?");
    values.push(patch.content);
  }
  if (patch.doc_type !== undefined) {
    fields.push("doc_type = ?");
    values.push(patch.doc_type);
  }
  if (fields.length === 0) return getDocById(id);

  const result = getDb()
    .prepare(`UPDATE docs SET ${fields.join(", ")} WHERE id = ?`)
    .run(...values, id);
  if (result.changes === 0) return undefined;
  return getDocById(id);
}

export function deleteDoc(id: number): boolean {
  const result = getDb().prepare("DELETE FROM docs WHERE id = ?").run(id);
  return result.changes > 0;
}

/* -------------------------------------------------------------------------- */
/*                                  Settings                                  */
/* -------------------------------------------------------------------------- */

export function getAISettings(): AISettings {
  const rows = getDb()
    .prepare("SELECT key, value FROM settings WHERE key IN (?, ?, ?)")
    .all(SETTING_KEYS.baseUrl, SETTING_KEYS.apiKey, SETTING_KEYS.model) as Array<{
    key: string;
    value: string;
  }>;
  const map = new Map(rows.map((row) => [row.key, row.value]));

  const storedBaseUrl = map.get(SETTING_KEYS.baseUrl)?.trim() ?? "";
  const storedModel = map.get(SETTING_KEYS.model)?.trim() ?? "";

  return {
    baseUrl: storedBaseUrl ? normalizeBaseUrl(storedBaseUrl) : DEFAULT_AI_SETTINGS.baseUrl,
    apiKey: map.get(SETTING_KEYS.apiKey)?.trim() ?? "",
    model: storedModel || DEFAULT_AI_SETTINGS.model,
  };
}

export function saveAISettings(settings: AISettings): AISettings {
  const db = getDb();
  const upsert = db.prepare(
    `INSERT INTO settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
  );
  const normalized: AISettings = {
    baseUrl: normalizeBaseUrl(settings.baseUrl),
    apiKey: settings.apiKey.trim(),
    model: settings.model.trim(),
  };

  const run = db.transaction(() => {
    upsert.run(SETTING_KEYS.baseUrl, normalized.baseUrl);
    upsert.run(SETTING_KEYS.apiKey, normalized.apiKey);
    upsert.run(SETTING_KEYS.model, normalized.model);
  });
  run();

  return getAISettings();
}
