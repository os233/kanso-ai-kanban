import { normalizePriority } from "@/lib/ai-parse";
import type { AISettings, DocType, SplitTaskSuggestion, TaskPriority, TaskStatus } from "@/lib/types";
import { isLocalBaseUrl, isValidHttpUrl, normalizeBaseUrl } from "@/lib/url";

export class ValidationError extends Error {
  readonly status = 400;
  readonly code = "VALIDATION_ERROR";

  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

const TASK_STATUS_SET = new Set<TaskStatus>(["todo", "in_progress", "done"]);
const TASK_PRIORITY_SET = new Set<TaskPriority>(["urgent", "high", "medium", "low"]);
const DOC_TYPE_SET = new Set<DocType>(["meeting", "report", "note"]);

const TITLE_MAX = 200;
const TASK_DESC_MAX = 20_000;
const DOC_CONTENT_MAX = 200_000;
const AI_TEXT_MAX = 20_000;
const BATCH_MAX = 30;

function asRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  throw new ValidationError("请求体必须是一个 JSON 对象。");
}

function requireString(value: unknown, fieldLabel: string): string {
  if (typeof value !== "string") throw new ValidationError(`${fieldLabel}必须是字符串。`);
  return value;
}

function parseTaskStatus(value: unknown): TaskStatus {
  if (typeof value !== "string" || !TASK_STATUS_SET.has(value as TaskStatus)) {
    throw new ValidationError("任务状态只能是 todo、in_progress 或 done。");
  }
  return value as TaskStatus;
}

function parseTaskPriority(value: unknown): TaskPriority {
  if (typeof value !== "string" || !TASK_PRIORITY_SET.has(value as TaskPriority)) {
    throw new ValidationError("任务优先级只能是 urgent、high、medium 或 low。");
  }
  return value as TaskPriority;
}

function parseDocType(value: unknown): DocType {
  if (typeof value !== "string" || !DOC_TYPE_SET.has(value as DocType)) {
    throw new ValidationError("文档类型只能是 meeting、report 或 note。");
  }
  return value as DocType;
}

function normalizeTitle(value: unknown, fieldLabel: string, maxLength: number): string {
  const title = requireString(value, fieldLabel).replace(/\s+/g, " ").trim();
  if (!title) throw new ValidationError(`${fieldLabel}不能为空。`);
  if (title.length > maxLength) throw new ValidationError(`${fieldLabel}不能超过 ${maxLength} 个字符。`);
  return title;
}

export function parseIdParam(raw: string): number {
  if (!/^[1-9]\d*$/.test(raw)) throw new ValidationError("无效的 ID 参数。");
  const id = Number(raw);
  if (!Number.isSafeInteger(id)) throw new ValidationError("无效的 ID 参数。");
  return id;
}

/* ---------------------------------- Tasks --------------------------------- */

export interface TaskCreatePayload {
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
}

export type TaskUpdatePayload = Partial<TaskCreatePayload>;

export function parseTaskCreate(body: unknown): TaskCreatePayload {
  const record = asRecord(body);
  const title = normalizeTitle(record.title, "任务标题", TITLE_MAX);
  const description =
    record.description === undefined || record.description === null
      ? ""
      : requireString(record.description, "任务描述");
  if (description.length > TASK_DESC_MAX) {
    throw new ValidationError(`任务描述不能超过 ${TASK_DESC_MAX} 个字符。`);
  }
  return {
    title,
    description,
    status: record.status === undefined ? "todo" : parseTaskStatus(record.status),
    priority: record.priority === undefined ? "medium" : parseTaskPriority(record.priority),
  };
}

export function parseTaskUpdate(body: unknown): TaskUpdatePayload {
  const record = asRecord(body);
  const patch: TaskUpdatePayload = {};

  if (record.title !== undefined) patch.title = normalizeTitle(record.title, "任务标题", TITLE_MAX);
  if (record.description !== undefined) {
    const description = requireString(record.description, "任务描述");
    if (description.length > TASK_DESC_MAX) {
      throw new ValidationError(`任务描述不能超过 ${TASK_DESC_MAX} 个字符。`);
    }
    patch.description = description;
  }
  if (record.status !== undefined) patch.status = parseTaskStatus(record.status);
  if (record.priority !== undefined) patch.priority = parseTaskPriority(record.priority);

  if (Object.keys(patch).length === 0) {
    throw new ValidationError("没有可更新的字段（title / description / status / priority）。");
  }
  return patch;
}

export function parseTasksBatch(body: unknown): SplitTaskSuggestion[] {
  const record = asRecord(body);
  if (!Array.isArray(record.tasks)) throw new ValidationError("tasks 必须是任务数组。");
  if (record.tasks.length === 0) throw new ValidationError("至少需要选择 1 条任务才能写入。");
  if (record.tasks.length > BATCH_MAX) throw new ValidationError(`一次最多写入 ${BATCH_MAX} 条任务。`);

  return record.tasks.map((item, index) => {
    const entry = asRecord(item);
    const label = `第 ${index + 1} 条任务`;
    const title = normalizeTitle(entry.title, `${label}的标题`, TITLE_MAX);
    let description = "";
    if (entry.description !== undefined && entry.description !== null) {
      description = requireString(entry.description, `${label}的描述`).trim();
      if (description.length > TASK_DESC_MAX) {
        throw new ValidationError(`${label}的描述不能超过 ${TASK_DESC_MAX} 个字符。`);
      }
    }
    return { title, description, priority: normalizePriority(entry.priority) };
  });
}

/* ---------------------------------- Docs ---------------------------------- */

export interface DocCreatePayload {
  title: string;
  content: string;
  doc_type: DocType;
}

export type DocUpdatePayload = Partial<DocCreatePayload>;

export function parseDocCreate(body: unknown): DocCreatePayload {
  const record = asRecord(body);
  const title = normalizeTitle(record.title, "文档标题", TITLE_MAX);
  const content = record.content === undefined || record.content === null ? "" : requireString(record.content, "文档内容");
  if (content.length > DOC_CONTENT_MAX) throw new ValidationError("文档内容过长，无法保存。");
  return {
    title,
    content,
    doc_type: record.doc_type === undefined ? "note" : parseDocType(record.doc_type),
  };
}

export function parseDocUpdate(body: unknown): DocUpdatePayload {
  const record = asRecord(body);
  const patch: DocUpdatePayload = {};

  if (record.title !== undefined) patch.title = normalizeTitle(record.title, "文档标题", TITLE_MAX);
  if (record.content !== undefined) {
    const content = requireString(record.content, "文档内容");
    if (content.length > DOC_CONTENT_MAX) throw new ValidationError("文档内容过长，无法保存。");
    patch.content = content;
  }
  if (record.doc_type !== undefined) patch.doc_type = parseDocType(record.doc_type);

  if (Object.keys(patch).length === 0) {
    throw new ValidationError("没有可更新的字段（title / content / doc_type）。");
  }
  return patch;
}

/* -------------------------------- Settings -------------------------------- */

export function parseAISettingsInput(body: unknown): AISettings {
  const record = asRecord(body);
  const baseUrlRaw = record.baseUrl === undefined || record.baseUrl === null ? "" : requireString(record.baseUrl, "API Base URL");
  const baseUrl = normalizeBaseUrl(baseUrlRaw);
  if (!baseUrl) throw new ValidationError("请填写 API Base URL。");
  if (!isValidHttpUrl(baseUrl)) {
    throw new ValidationError("API Base URL 格式不正确，需要以 http:// 或 https:// 开头，例如 https://api.deepseek.com。");
  }

  const modelRaw = record.model === undefined || record.model === null ? "" : requireString(record.model, "Model Name");
  const model = modelRaw.trim();
  if (!model) throw new ValidationError("请填写模型名称（Model Name）。");
  if (model.length > 160) throw new ValidationError("模型名称过长，请检查是否填写正确。");

  const apiKeyRaw = record.apiKey === undefined || record.apiKey === null ? "" : requireString(record.apiKey, "API Key");
  const apiKey = apiKeyRaw.trim();
  if (apiKey.length > 500) throw new ValidationError("API Key 过长，请检查是否填写正确。");
  if (!apiKey && !isLocalBaseUrl(baseUrl)) {
    throw new ValidationError("使用云端 AI 服务时必须填写 API Key（Ollama 等本地地址可留空）。");
  }

  return { baseUrl, apiKey, model };
}

/* ---------------------------------- AI ------------------------------------ */

export function parseSplitTaskRequest(body: unknown): { text: string } {
  const record = asRecord(body);
  const text = requireString(record.text, "待拆解内容").trim();
  if (!text) throw new ValidationError("请先粘贴需要拆解的会议纪要或想法。");
  if (text.length > AI_TEXT_MAX) {
    throw new ValidationError(`内容过长（当前 ${text.length} 字，最多 ${AI_TEXT_MAX} 字），请精简后再试。`);
  }
  return { text };
}
