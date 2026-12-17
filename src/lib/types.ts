export type TaskStatus = "todo" | "in_progress" | "done";

export type TaskPriority = "urgent" | "high" | "medium" | "low";

export type DocType = "meeting" | "report" | "note";

export interface Task {
  id: number;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  created_at: string;
  updated_at: string;
}

export interface Doc {
  id: number;
  title: string;
  content: string;
  doc_type: DocType;
  created_at: string;
}

export interface AISettings {
  baseUrl: string;
  apiKey: string;
  model: string;
}

/** AI「纪要转任务」返回的单个建议任务（尚未入库）。 */
export interface SplitTaskSuggestion {
  title: string;
  description: string;
  priority: TaskPriority;
}

export type ModuleKey = "board" | "docs";

export type ThemeMode = "dark" | "light";
