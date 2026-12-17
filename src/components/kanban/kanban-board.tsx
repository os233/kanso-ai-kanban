"use client";

import {
  DragDropContext,
  Draggable,
  Droppable,
  type DropResult,
} from "@hello-pangea/dnd";
import {
  CalendarDays,
  CheckCircle2,
  CircleDashed,
  Clock3,
  Loader2,
  Plus,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import {
  useCallback,
  useDeferredValue,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";

import { TaskDrawer } from "./task-drawer";
import type { ToastKind } from "@/components/toast";
import { getErrorMessage, updateTask } from "@/lib/client-api";
import {
  TASK_PRIORITIES,
  TASK_PRIORITY_META,
  TASK_STATUSES,
  TASK_STATUS_META,
} from "@/lib/constants";
import { formatRelativeTime, formatShortDate, stripMarkdown } from "@/lib/format";
import { sortTasks } from "@/lib/tasks";
import type { Task, TaskPriority, TaskStatus } from "@/lib/types";
import { btnPrimary, btnSecondary, cn } from "@/lib/ui";

type DrawerState =
  | { key: string; mode: "create"; defaultStatus: TaskStatus }
  | { key: string; mode: "edit"; task: Task };

type PriorityFilter = TaskPriority | "all";

interface KanbanBoardProps {
  tasks: Task[];
  onTasksChange: Dispatch<SetStateAction<Task[]>>;
  onOpenSplit: (initialText: string) => void;
  onGenerateWeekly: () => void;
  weeklyLoading: boolean;
  onToast: (kind: ToastKind, title: string, description?: string) => void;
}

export function KanbanBoard({
  tasks,
  onTasksChange,
  onOpenSplit,
  onGenerateWeekly,
  weeklyLoading,
  onToast,
}: KanbanBoardProps) {
  const [query, setQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>("all");
  const [drawer, setDrawer] = useState<DrawerState | null>(null);
  const deferredQuery = useDeferredValue(query);
  const pendingMoveIds = useRef<Set<number>>(new Set());
  const justDraggedRef = useRef(false);
  const justDraggedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const normalizedQuery = deferredQuery.trim().toLowerCase();
  const hasActiveFilter = priorityFilter !== "all" || normalizedQuery.length > 0;

  const priorityCounts = useMemo(() => {
    const counts: Record<PriorityFilter, number> = {
      all: tasks.length,
      urgent: 0,
      high: 0,
      medium: 0,
      low: 0,
    };
    for (const task of tasks) counts[task.priority] += 1;
    return counts;
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      if (priorityFilter !== "all" && task.priority !== priorityFilter) return false;
      if (!normalizedQuery) return true;
      return (
        task.title.toLowerCase().includes(normalizedQuery) ||
        task.description.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [normalizedQuery, priorityFilter, tasks]);

  const tasksByStatus = useMemo(() => {
    const groups: Record<TaskStatus, Task[]> = { todo: [], in_progress: [], done: [] };
    for (const task of filteredTasks) groups[task.status].push(task);
    return groups;
  }, [filteredTasks]);

  const clearFilters = useCallback(() => {
    setQuery("");
    setPriorityFilter("all");
  }, []);

  const openCreate = useCallback((defaultStatus: TaskStatus = "todo") => {
    setDrawer({ key: `create-${Date.now()}`, mode: "create", defaultStatus });
  }, []);

  const openEdit = useCallback((task: Task) => {
    setDrawer({ key: `edit-${task.id}`, mode: "edit", task });
  }, []);

  const handleSaved = useCallback(
    (task: Task, mode: "create" | "edit") => {
      onTasksChange((prev) => {
        if (mode === "create") return sortTasks([task, ...prev.filter((item) => item.id !== task.id)]);
        return sortTasks(prev.map((item) => (item.id === task.id ? task : item)));
      });
      setDrawer(null);
      onToast(
        "success",
        mode === "create" ? "任务已创建" : "任务已更新",
        `「${task.title}」已保存到「${TASK_STATUS_META[task.status].label}」`,
      );
    },
    [onTasksChange, onToast],
  );

  const handleDeleted = useCallback(
    (id: number) => {
      const title = drawer?.mode === "edit" ? drawer.task.title : "";
      onTasksChange((prev) => prev.filter((item) => item.id !== id));
      setDrawer(null);
      onToast("success", "任务已删除", title ? `「${title}」已从看板移除` : undefined);
    },
    [drawer, onTasksChange, onToast],
  );

  const handleDragEnd = useCallback(
    async (result: DropResult) => {
      justDraggedRef.current = true;
      if (justDraggedTimer.current) clearTimeout(justDraggedTimer.current);
      justDraggedTimer.current = setTimeout(() => {
        justDraggedRef.current = false;
      }, 120);

      const { destination, source, draggableId } = result;
      if (!destination) return;
      // 数据表没有排序字段：列内顺序由「最近更新」决定，拖拽只用于跨列改变状态。
      if (destination.droppableId === source.droppableId) return;

      const nextStatus = destination.droppableId as TaskStatus;
      if (!TASK_STATUSES.includes(nextStatus)) return;

      const taskId = Number(draggableId);
      if (!Number.isInteger(taskId) || pendingMoveIds.current.has(taskId)) return;

      const target = tasks.find((item) => item.id === taskId);
      if (!target || target.status === nextStatus) return;

      pendingMoveIds.current.add(taskId);
      const previousTask = target;
      const optimistic: Task = {
        ...target,
        status: nextStatus,
        updated_at: new Date().toISOString(),
      };
      onTasksChange((prev) => sortTasks(prev.map((item) => (item.id === taskId ? optimistic : item))));

      try {
        const { task: saved } = await updateTask(taskId, { status: nextStatus });
        onTasksChange((prev) => sortTasks(prev.map((item) => (item.id === taskId ? saved : item))));
        onToast("success", `已移至「${TASK_STATUS_META[nextStatus].label}」`, saved.title);
      } catch (error) {
        onTasksChange((prev) => sortTasks(prev.map((item) => (item.id === taskId ? previousTask : item))));
        onToast("error", "更新任务状态失败", getErrorMessage(error));
      } finally {
        pendingMoveIds.current.delete(taskId);
      }
    },
    [onTasksChange, onToast, tasks],
  );

  const drawerTask = drawer?.mode === "edit" ? drawer.task : undefined;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="shrink-0 border-b border-line bg-canvas/90 px-4 pb-4 pt-5 backdrop-blur lg:px-7 lg:pt-6">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-ink">任务看板</h1>
              <span className="rounded-md border border-line bg-surface/70 px-1.5 py-0.5 font-mono text-[10.5px] text-faint">
                {tasks.length} TASKS
              </span>
            </div>
            <p className="mt-1 text-[13px] leading-relaxed text-muted">
              把想法落到看板，让 AI 负责拆解任务与汇总周报。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenSplit("")}
              className={cn(btnPrimary, "px-3.5")}
              title="粘贴会议纪要或杂乱想法，让 AI 拆解为待办任务"
            >
              <Sparkles size={15} />
              AI 拆解任务
            </button>
            <button
              type="button"
              onClick={onGenerateWeekly}
              disabled={weeklyLoading}
              className={btnSecondary}
              title="读取最近 7 天更新或完成的任务，生成周报并存入文档"
            >
              {weeklyLoading ? (
                <Loader2 size={15} className="animate-spin text-accent-strong" />
              ) : (
                <CalendarDays size={15} className="text-muted" />
              )}
              {weeklyLoading ? "正在生成周报…" : "生成本周进度报告"}
            </button>
            <button
              type="button"
              onClick={() => openCreate("todo")}
              className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-ink px-3.5 text-[13px] font-medium text-canvas transition duration-150 hover:bg-ink/90 active:scale-[0.98]"
            >
              <Plus size={15} strokeWidth={2.4} />
              新建任务
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-3 2xl:flex-row 2xl:items-center 2xl:justify-between">
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
            <div className="relative w-full sm:w-[260px]">
              <Search
                size={14}
                aria-hidden
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint"
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="搜索任务标题或描述…"
                aria-label="搜索任务"
                className="h-9 w-full rounded-lg border border-line bg-inset pl-9 pr-8 text-[13px] text-ink placeholder:text-faint transition-colors focus:border-accent/60 focus:outline-none focus:ring-2 focus:ring-accent/15 [&::-webkit-search-cancel-button]:hidden"
              />
              {query && (
                <button
                  type="button"
                  aria-label="清空搜索"
                  onClick={() => setQuery("")}
                  className="absolute right-2 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded text-faint transition hover:bg-raised hover:text-ink"
                >
                  <X size={12} />
                </button>
              )}
            </div>

            <div
              role="group"
              aria-label="按优先级筛选"
              className="flex w-fit max-w-full flex-wrap items-center gap-0.5 rounded-xl border border-line bg-inset/70 p-1"
            >
              <button
                type="button"
                aria-pressed={priorityFilter === "all"}
                onClick={() => setPriorityFilter("all")}
                className={cn(
                  "inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition",
                  priorityFilter === "all"
                    ? "bg-raised text-ink shadow-card"
                    : "text-muted hover:text-ink",
                )}
              >
                全部
                <span className="font-mono text-[10.5px] tabular-nums text-faint">{priorityCounts.all}</span>
              </button>
              {TASK_PRIORITIES.map((priority) => {
                const meta = TASK_PRIORITY_META[priority];
                const active = priorityFilter === priority;
                return (
                  <button
                    key={priority}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setPriorityFilter(priority)}
                    className={cn(
                      "inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition",
                      active ? "bg-raised text-ink shadow-card" : "text-muted hover:text-ink",
                    )}
                  >
                    <span className={cn("h-1.5 w-1.5 rounded-full", meta.dot)} />
                    {meta.label}
                    <span className="font-mono text-[10.5px] tabular-nums text-faint">
                      {priorityCounts[priority]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-3 text-[11.5px] text-faint">
            {hasActiveFilter ? (
              <>
                <span>
                  显示 <span className="font-medium text-muted">{filteredTasks.length}</span> / 共 {tasks.length} 个任务
                </span>
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-accent-strong transition hover:bg-accent-soft"
                >
                  <X size={11} />
                  清除筛选
                </button>
              </>
            ) : (
              <span>拖动卡片到其他列即可更新状态</span>
            )}
          </div>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-auto">
        <DragDropContext onDragEnd={handleDragEnd}>
          <div className="flex min-h-full min-w-[880px] flex-col px-4 py-4 lg:px-7 lg:py-5">
            <div className="grid flex-1 grid-cols-3 gap-3.5 lg:gap-4">
              {TASK_STATUSES.map((status) => {
                const meta = TASK_STATUS_META[status];
                const columnTasks = tasksByStatus[status];
                return (
                  <Droppable key={status} droppableId={status} type="TASK">
                    {(dropProvided, dropSnapshot) => (
                      <section
                        ref={dropProvided.innerRef}
                        {...dropProvided.droppableProps}
                        aria-label={`${meta.label}列`}
                        className={cn(
                          "flex min-h-[480px] flex-col rounded-2xl border bg-inset/60 transition-colors duration-150",
                          dropSnapshot.isDraggingOver
                            ? cn("bg-accent-soft/40", meta.dropRing)
                            : "border-line/80",
                        )}
                      >
                        <div className="flex shrink-0 items-center justify-between gap-2 px-3 pb-2.5 pt-3">
                          <div className="flex items-center gap-2">
                            <span className={cn("h-2 w-2 rounded-full", meta.dot)} />
                            <h2 className="text-[13px] font-semibold tracking-wide text-ink">{meta.label}</h2>
                            <span className="rounded-md bg-raised px-1.5 py-0.5 font-mono text-[10.5px] tabular-nums text-muted">
                              {columnTasks.length}
                            </span>
                          </div>
                          <button
                            type="button"
                            aria-label={`在「${meta.label}」中新建任务`}
                            title={`在「${meta.label}」中新建任务`}
                            onClick={() => openCreate(status)}
                            className="flex h-6 w-6 items-center justify-center rounded-md text-faint transition hover:bg-raised hover:text-ink"
                          >
                            <Plus size={15} />
                          </button>
                        </div>

                        <div className="flex flex-1 flex-col gap-2 px-2.5 pb-2.5">
                          {columnTasks.map((task, index) => (
                            <Draggable key={task.id} draggableId={String(task.id)} index={index}>
                              {(dragProvided, dragSnapshot) => (
                                <article
                                  ref={dragProvided.innerRef}
                                  {...dragProvided.draggableProps}
                                  {...dragProvided.dragHandleProps}
                                  style={dragProvided.draggableProps.style}
                                  aria-label={`编辑任务：${task.title}`}
                                  onClick={() => {
                                    if (justDraggedRef.current || dragSnapshot.isDragging) return;
                                    openEdit(task);
                                  }}
                                  onKeyDown={(event) => {
                                    if (event.key === "Enter" && !dragSnapshot.isDragging) {
                                      event.preventDefault();
                                      openEdit(task);
                                    }
                                  }}
                                  className={cn(
                                    "group relative cursor-grab select-none rounded-xl border bg-surface p-3.5 text-left shadow-card outline-none transition-[border-color,background-color,box-shadow] duration-150 active:cursor-grabbing",
                                    dragSnapshot.isDragging
                                      ? "border-accent/60 bg-raised shadow-card-drag ring-1 ring-accent/40"
                                      : "border-line hover:border-line-strong hover:bg-raised/70",
                                  )}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-mono text-[10px] font-medium tracking-[0.08em] text-faint">
                                      TASK-{task.id}
                                    </span>
                                    <span
                                      className={cn(
                                        "inline-flex shrink-0 items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10.5px] font-medium leading-none",
                                        TASK_PRIORITY_META[task.priority].pill,
                                      )}
                                    >
                                      <span className={cn("h-1.5 w-1.5 rounded-full", TASK_PRIORITY_META[task.priority].dot)} />
                                      {TASK_PRIORITY_META[task.priority].label}
                                    </span>
                                  </div>

                                  <h3
                                    className={cn(
                                      "mt-2 line-clamp-3 break-words text-[13.5px] font-medium leading-[1.5] tracking-[-0.005em]",
                                      task.status === "done" ? "text-muted" : "text-ink",
                                    )}
                                  >
                                    {task.title}
                                  </h3>

                                  {stripMarkdown(task.description) && (
                                    <p className="mt-1.5 line-clamp-2 break-words text-xs leading-relaxed text-muted">
                                      {stripMarkdown(task.description)}
                                    </p>
                                  )}

                                  <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-faint">
                                    <span className="inline-flex items-center gap-1">
                                      <CalendarDays size={11} />
                                      {formatShortDate(task.updated_at)}
                                    </span>
                                    <span className="inline-flex items-center gap-1">
                                      {task.status === "done" ? (
                                        <>
                                          <CheckCircle2 size={11} className="text-success" />
                                          <span className="text-success">已完成</span>
                                        </>
                                      ) : (
                                        <>
                                          <Clock3 size={11} />
                                          {formatRelativeTime(task.updated_at)}
                                        </>
                                      )}
                                    </span>
                                  </div>
                                </article>
                              )}
                            </Draggable>
                          ))}
                          {dropProvided.placeholder}
                          {columnTasks.length === 0 && !dropSnapshot.isDraggingOver && (
                            <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-line-strong/70 px-4 py-10 text-center">
                              <CircleDashed size={20} className="text-faint/70" strokeWidth={1.6} />
                              {hasActiveFilter ? (
                                <>
                                  <p className="mt-2.5 text-xs text-faint">没有符合筛选条件的任务</p>
                                  <button
                                    type="button"
                                    onClick={clearFilters}
                                    className="mt-2 text-[11.5px] font-medium text-accent-strong transition hover:underline"
                                  >
                                    清除筛选
                                  </button>
                                </>
                              ) : (
                                <p className="mt-2.5 text-xs leading-relaxed text-faint">
                                  暂无任务
                                  <br />
                                  <span className="text-faint/80">点击右上角 + 新建，或把卡片拖到这里</span>
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      </section>
                    )}
                  </Droppable>
                );
              })}
            </div>
          </div>
        </DragDropContext>
      </div>

      {drawer && (
        <TaskDrawer
          key={drawer.key}
          mode={drawer.mode}
          task={drawerTask}
          defaultStatus={drawer.mode === "create" ? drawer.defaultStatus : undefined}
          onClose={() => setDrawer(null)}
          onSaved={handleSaved}
          onDeleted={handleDeleted}
        />
      )}
    </div>
  );
}
