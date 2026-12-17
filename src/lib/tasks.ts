import type { Task } from "./types";

/** 与后端列表一致的排序：最近更新的在前，同一时间戳按 id 倒序。 */
export function sortTasks(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    const byTime = b.updated_at.localeCompare(a.updated_at);
    return byTime !== 0 ? byTime : b.id - a.id;
  });
}
