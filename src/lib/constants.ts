import type { DocType, TaskPriority, TaskStatus, ThemeMode } from "./types";

export const TASK_STATUSES: TaskStatus[] = ["todo", "in_progress", "done"];

export const TASK_PRIORITIES: TaskPriority[] = ["urgent", "high", "medium", "low"];

export const DOC_TYPES: DocType[] = ["meeting", "report", "note"];

interface StatusMeta {
  label: string;
  /** 列头圆点与进度条使用的背景色 */
  dot: string;
  /** 列头左侧细强调线 */
  accentBar: string;
  /** 列拖拽悬停时的高亮边框 */
  dropRing: string;
  /** 卡片中状态文字的着色 */
  text: string;
}

export const TASK_STATUS_META: Record<TaskStatus, StatusMeta> = {
  todo: {
    label: "待办",
    dot: "bg-faint",
    accentBar: "bg-faint/70",
    dropRing: "border-faint/40",
    text: "text-muted",
  },
  in_progress: {
    label: "进行中",
    dot: "bg-accent",
    accentBar: "bg-accent",
    dropRing: "border-accent/50",
    text: "text-accent-strong",
  },
  done: {
    label: "已完成",
    dot: "bg-success",
    accentBar: "bg-success",
    dropRing: "border-success/50",
    text: "text-success",
  },
};

interface PriorityMeta {
  label: string;
  dot: string;
  pill: string;
  /** 下拉选项中展示的优先级说明 */
  hint: string;
}

export const TASK_PRIORITY_META: Record<TaskPriority, PriorityMeta> = {
  urgent: {
    label: "紧急",
    dot: "bg-p-urgent",
    pill: "border-p-urgent/25 bg-p-urgent/10 text-p-urgent",
    hint: "阻塞发布或有时效风险，需要立即处理",
  },
  high: {
    label: "高",
    dot: "bg-p-high",
    pill: "border-p-high/25 bg-p-high/10 text-p-high",
    hint: "本周关键目标，优先安排",
  },
  medium: {
    label: "中",
    dot: "bg-p-medium",
    pill: "border-p-medium/25 bg-p-medium/10 text-p-medium",
    hint: "常规推进事项",
  },
  low: {
    label: "低",
    dot: "bg-p-low",
    pill: "border-p-low/25 bg-p-low/10 text-p-low",
    hint: "有空再做的优化项",
  },
};

interface DocTypeMeta {
  label: string;
  shortLabel: string;
  pill: string;
  defaultTitle: string;
}

export const DOC_TYPE_META: Record<DocType, DocTypeMeta> = {
  meeting: {
    label: "会议纪要",
    shortLabel: "纪要",
    pill: "border-accent/25 bg-accent/10 text-accent-strong",
    defaultTitle: "未命名会议纪要",
  },
  report: {
    label: "周报",
    shortLabel: "周报",
    pill: "border-success/25 bg-success/10 text-success",
    defaultTitle: "未命名周报",
  },
  note: {
    label: "普通文档",
    shortLabel: "文档",
    pill: "border-line-strong bg-raised text-muted",
    defaultTitle: "未命名文档",
  },
};

export const DOC_FILTERS: Array<{ key: DocType | "all"; label: string }> = [
  { key: "all", label: "全部" },
  { key: "meeting", label: "会议纪要" },
  { key: "report", label: "周报" },
  { key: "note", label: "普通文档" },
];

export interface AIPreset {
  id: string;
  label: string;
  baseUrl: string;
  model: string;
  hint: string;
}

export const AI_PRESETS: AIPreset[] = [
  {
    id: "deepseek",
    label: "DeepSeek",
    baseUrl: "https://api.deepseek.com",
    model: "deepseek-chat",
    hint: "官方 API，使用 deepseek-chat 或 deepseek-reasoner",
  },
  {
    id: "openai",
    label: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4o-mini",
    hint: "官方 API，可替换为任意可用的 Chat 模型",
  },
  {
    id: "ollama",
    label: "Ollama 本地",
    baseUrl: "http://localhost:11434/v1",
    model: "qwen2.5:7b",
    hint: "本地模型无需真实 Key，API Key 可留空",
  },
];

export const DEFAULT_AI_SETTINGS = {
  baseUrl: "https://api.deepseek.com",
  model: "deepseek-chat",
} as const;

export const THEME_STORAGE_KEY = "kanso-theme";

export const THEME_OPTIONS: Record<ThemeMode, { label: string }> = {
  dark: { label: "深色模式" },
  light: { label: "浅色模式" },
};
