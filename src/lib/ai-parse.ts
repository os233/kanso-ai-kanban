import type { SplitTaskSuggestion, TaskPriority } from "./types";

/**
 * AI 返回内容无法解析时抛出的错误。
 * message 面向最终用户，可直接展示在界面上。
 */
export class AIParseError extends Error {
  readonly rawPreview: string;

  constructor(message: string, raw?: string) {
    super(message);
    this.name = "AIParseError";
    this.rawPreview = (raw ?? "").slice(0, 400);
  }
}

const MAX_SPLIT_TASKS = 30;

/** 去掉模型可能输出的 <think>…</think> 推理段落与 BOM。 */
export function stripModelThinking(raw: string): string {
  return raw
    .replace(/^\uFEFF/, "")
    .replace(/<think(?:ing)?>[\s\S]*?<\/think(?:ing)?>/gi, "")
    .replace(/^[\s\S]*?<\/think(?:ing)?>/i, "")
    .trim();
}

/** 若整段文本被一个 Markdown 代码块包裹（``` 或 ```json），剥掉外层围栏。 */
export function stripOuterCodeFence(raw: string): string {
  const text = raw.trim();
  const match = text.match(/^```[a-zA-Z0-9_-]*[ \t]*\r?\n?([\s\S]*?)\r?\n?```[ \t]*$/);
  return match ? match[1].trim() : text;
}

/** 从 start 位置的 { 或 [ 开始，找到与之配对的闭合括号（正确处理字符串与转义）。 */
function findBalancedJson(text: string, start: number): string | null {
  const open = text[start];
  const close = open === "{" ? "}" : "]";
  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === open) {
      depth += 1;
    } else if (ch === close) {
      depth -= 1;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

/**
 * 尽最大努力从模型输出里提取 JSON：
 * 1. 去掉 <think> 与 BOM；
 * 2. 整体解析（含 ```json 围栏内内容）；
 * 3. 扫描文本中第一个可成功解析的平衡 JSON 对象 / 数组（忽略前后的解释性文字）。
 */
export function extractJsonFromModelOutput(raw: string): unknown {
  if (typeof raw !== "string" || !raw.trim()) {
    throw new AIParseError("AI 返回了空内容，无法解析任务。请重试，或更换模型后再试。", raw ?? "");
  }

  const cleaned = stripModelThinking(raw);
  const attempts: string[] = [];

  if (cleaned) attempts.push(cleaned);
  const unfenced = stripOuterCodeFence(cleaned);
  if (unfenced && unfenced !== cleaned) attempts.push(unfenced);

  // 去掉所有 ``` 围栏标记后再整体尝试一次（有些模型会输出多个代码块）。
  const noFences = cleaned.replace(/```[a-zA-Z0-9_-]*/g, "").replace(/```/g, "").trim();
  if (noFences) attempts.push(noFences);

  for (const candidate of attempts) {
    try {
      return JSON.parse(candidate);
    } catch {
      // 继续尝试扫描式提取
    }
  }

  for (const candidate of [unfenced, cleaned].filter(Boolean)) {
    let tried = 0;
    for (let i = 0; i < candidate.length && tried < 60; i += 1) {
      const ch = candidate[i];
      if (ch !== "{" && ch !== "[") continue;
      tried += 1;
      const slice = findBalancedJson(candidate, i);
      if (!slice) continue;
      try {
        return JSON.parse(slice);
      } catch {
        // 继续尝试下一个起始位置
      }
    }
  }

  throw new AIParseError(
    "AI 返回的内容不是有效的 JSON，无法解析出任务列表。请重试；若多次失败，可尝试更换模型或让输入材料更具体。",
    cleaned,
  );
}

const PRIORITY_ALIASES: Record<string, TaskPriority> = {
  urgent: "urgent",
  critical: "urgent",
  blocker: "urgent",
  p0: "urgent",
  紧急: "urgent",
  最高: "urgent",
  非常紧急: "urgent",
  high: "high",
  p1: "high",
  高: "high",
  较高: "high",
  高优先级: "high",
  medium: "medium",
  normal: "medium",
  p2: "medium",
  中: "medium",
  中等: "medium",
  一般: "medium",
  普通: "medium",
  low: "low",
  p3: "low",
  低: "low",
  较低: "low",
  低优先级: "low",
};

export function normalizePriority(value: unknown): TaskPriority {
  if (typeof value !== "string") return "medium";
  const key = value.trim().toLowerCase().replace(/[\s_-]+/g, "");
  if (PRIORITY_ALIASES[key]) return PRIORITY_ALIASES[key];

  if (/urgent|critical|blocker|紧急|最高/.test(key)) return "urgent";
  if (/high|高/.test(key)) return "high";
  if (/low|低/.test(key)) return "low";
  return "medium";
}

function pickString(record: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
  }
  return "";
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

/** 从解析后的 JSON 里找出任务数组：支持直接数组、{ tasks }，以及常见的同义字段。 */
function pickTaskArray(parsed: unknown): unknown[] | null {
  if (Array.isArray(parsed)) return parsed;
  const record = asRecord(parsed);
  if (!record) return null;
  for (const key of ["tasks", "subtasks", "items", "data", "result", "taskList", "任务"]) {
    const value = record[key];
    if (Array.isArray(value)) return value;
    // 偶尔模型会把数组再序列化成字符串
    if (typeof value === "string" && /^[\s]*\[/.test(value)) {
      try {
        const inner = JSON.parse(value);
        if (Array.isArray(inner)) return inner;
      } catch {
        // 忽略
      }
    }
  }
  return null;
}

function cleanTitle(raw: string): string {
  return raw
    .replace(/^\s*(?:[-*•]|\d+[.)、])\s*/, "")
    .replace(/^\s*\[[ xX]\]\s*/, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}

function cleanDescription(raw: string): string {
  return raw.replace(/\r\n/g, "\n").trim().slice(0, 2000);
}

/**
 * 解析并规范化「AI 拆解任务」的返回值。
 * 支持 ```json 围栏、前后解释文字、{ tasks: [...] } 或直接数组；字段缺失时做保守补全。
 */
export function parseSplitTasks(raw: string): SplitTaskSuggestion[] {
  const parsed = extractJsonFromModelOutput(raw);
  const list = pickTaskArray(parsed);

  if (!list) {
    throw new AIParseError(
      "AI 返回的 JSON 结构不符合预期（缺少 tasks 数组）。请重试，或更换模型后再试。",
      stripModelThinking(raw),
    );
  }

  const results: SplitTaskSuggestion[] = [];
  for (const item of list) {
    if (results.length >= MAX_SPLIT_TASKS) break;

    if (typeof item === "string") {
      const title = cleanTitle(item);
      if (title) results.push({ title, description: "", priority: "medium" });
      continue;
    }

    const record = asRecord(item);
    if (!record) continue;

    let title = cleanTitle(
      pickString(record, ["title", "name", "task", "task_title", "summary", "标题", "任务", "任务标题"]),
    );
    const description = cleanDescription(
      pickString(record, ["description", "desc", "detail", "details", "note", "notes", "content", "描述", "简述", "说明"]),
    );

    // 容错：模型只给了描述没给标题时，用描述首句兜底作为标题，避免整条有效信息被丢弃。
    if (!title && description) {
      const firstLine = description.split(/[\n。！？!?]/)[0] ?? description;
      title = cleanTitle(firstLine).slice(0, 80);
    }
    if (!title) continue;

    const priority = normalizePriority(
      record.priority ?? record.level ?? record.urgency ?? record["优先级"],
    );

    results.push({
      title,
      description: description === title ? "" : description,
      priority,
    });
  }

  if (results.length === 0) {
    throw new AIParseError(
      "AI 没有拆解出可用的任务（返回列表为空或缺少标题）。请补充更具体的材料后重试。",
      stripModelThinking(raw),
    );
  }

  return results;
}

/** 清理周报 Markdown：去掉 <think>、整体代码围栏、标题前的寒暄语，并统一换行。 */
export function cleanReportMarkdown(raw: string): string {
  const cleaned = stripOuterCodeFence(stripModelThinking(raw ?? "").replace(/\r\n/g, "\n")).trim();
  // 有些模型会在标题前加「好的，以下是周报：」之类的寒暄，从第一个一级标题开始截取。
  const lines = cleaned.split("\n");
  const firstHeading = lines.findIndex((line) => /^\s*#\s+\S/.test(line));
  if (firstHeading <= 0) return cleaned;

  const preamble = lines.slice(0, firstHeading);
  const hadOpeningFence = preamble.some((line) => /^\s*```/.test(line));
  let body = lines.slice(firstHeading);
  if (hadOpeningFence) {
    // 若寒暄后用了 ```markdown 围栏，截掉标题前内容后还要去掉末尾的闭合围栏。
    let end = body.length;
    while (end > 0 && body[end - 1].trim() === "") end -= 1;
    if (end > 0 && /^\s*```\s*$/.test(body[end - 1])) {
      body = body.slice(0, end - 1);
    }
  }
  return body.join("\n").trim();
}

/** 校验周报是否包含要求的三段结构。 */
export function hasRequiredReportSections(markdown: string): boolean {
  const text = markdown.replace(/\r\n/g, "\n");
  const hasDone = /本周已完成/.test(text);
  const hasDoing = /进行中/.test(text);
  const hasRisk = /待推进|风险/.test(text);
  return hasDone && hasDoing && hasRisk;
}
