"use client";

import { AlertTriangle, Loader2, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";

import { Select } from "@/components/ui/select";
import {
  createTask,
  deleteTask,
  getErrorMessage,
  updateTask,
} from "@/lib/client-api";
import {
  TASK_PRIORITIES,
  TASK_PRIORITY_META,
  TASK_STATUSES,
  TASK_STATUS_META,
} from "@/lib/constants";
import type { Task, TaskPriority, TaskStatus } from "@/lib/types";
import { formatDateTime } from "@/lib/format";
import {
  btnDanger,
  btnDangerGhost,
  btnGhost,
  btnPrimary,
  btnSecondary,
  cn,
  inputClass,
  labelClass,
} from "@/lib/ui";

interface TaskDrawerProps {
  mode: "create" | "edit";
  task?: Task;
  defaultStatus?: TaskStatus;
  onClose: () => void;
  onSaved: (task: Task, mode: "create" | "edit") => void;
  onDeleted: (id: number) => void;
}

interface DraftState {
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
}

const STATUS_OPTIONS = TASK_STATUSES.map((value) => ({ value, label: TASK_STATUS_META[value].label }));
const PRIORITY_OPTIONS = TASK_PRIORITIES.map((value) => ({ value, label: TASK_PRIORITY_META[value].label }));

function buildInitialDraft(mode: "create" | "edit", task?: Task, defaultStatus: TaskStatus = "todo"): DraftState {
  if (mode === "edit" && task) {
    return {
      title: task.title,
      description: task.description,
      status: task.status,
      priority: task.priority,
    };
  }
  return { title: "", description: "", status: defaultStatus, priority: "medium" };
}

/** 右侧任务编辑抽屉：新建、编辑、删除任务；含未保存离开确认与快捷键保存。 */
export function TaskDrawer({ mode, task, defaultStatus, onClose, onSaved, onDeleted }: TaskDrawerProps) {
  const initial = useRef(buildInitialDraft(mode, task, defaultStatus)).current;
  const [draft, setDraft] = useState<DraftState>(initial);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const titleRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const isDirty =
    draft.title !== initial.title ||
    draft.description !== initial.description ||
    draft.status !== initial.status ||
    draft.priority !== initial.priority;
  const busy = submitting || deleting;

  useEffect(() => {
    if (mode === "create") {
      titleRef.current?.focus();
    } else {
      panelRef.current?.focus();
    }
  }, [mode]);

  const updateDraft = useCallback(<K extends keyof DraftState>(key: K, value: DraftState[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setError(null);
    setConfirmDelete(false);
  }, []);

  const requestClose = useCallback(() => {
    if (busy) return;
    if (isDirty) {
      setShowDiscardConfirm(true);
      return;
    }
    onClose();
  }, [busy, isDirty, onClose]);

  const handleSubmit = useCallback(
    async (event?: FormEvent) => {
      event?.preventDefault();
      if (busy || showDiscardConfirm) return;

      const title = draft.title.replace(/\s+/g, " ").trim();
      if (!title) {
        setError("请填写任务标题。");
        titleRef.current?.focus();
        return;
      }

      setSubmitting(true);
      setError(null);
      try {
        if (mode === "create") {
          const { task: created } = await createTask({
            title,
            description: draft.description,
            status: draft.status,
            priority: draft.priority,
          });
          onSaved(created, "create");
        } else if (task) {
          if (!isDirty) {
            onClose();
            return;
          }
          const { task: updated } = await updateTask(task.id, {
            title,
            description: draft.description,
            status: draft.status,
            priority: draft.priority,
          });
          onSaved(updated, "edit");
        }
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setSubmitting(false);
      }
    },
    [busy, draft, isDirty, mode, onClose, onSaved, showDiscardConfirm, task],
  );

  const handleDelete = useCallback(async () => {
    if (!task || deleting || submitting) return;
    setDeleting(true);
    setError(null);
    try {
      await deleteTask(task.id);
      onDeleted(task.id);
    } catch (err) {
      setError(getErrorMessage(err));
      setConfirmDelete(false);
      setDeleting(false);
    }
  }, [deleting, onDeleted, submitting, task]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        if (showDiscardConfirm) {
          setShowDiscardConfirm(false);
        } else {
          requestClose();
        }
        return;
      }
      if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
        event.preventDefault();
        void handleSubmit();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [handleSubmit, requestClose, showDiscardConfirm]);

  return (
    <div className="fixed inset-0 z-[70]">
      <div
        aria-hidden
        className="absolute inset-0 animate-fade-in bg-black/55 backdrop-blur-[2px]"
        onClick={requestClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-drawer-title"
        tabIndex={-1}
        className="absolute right-0 top-0 flex h-full w-full max-w-[500px] animate-slide-in-right flex-col border-l border-line bg-surface shadow-panel outline-none"
      >
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-faint">
              {mode === "create" ? "New Task" : `Task #${task?.id ?? ""}`}
            </span>
            <h2 id="task-drawer-title" className="text-[15px] font-semibold tracking-tight text-ink">
              {mode === "create" ? "新建任务" : "编辑任务"}
            </h2>
          </div>
          <button
            type="button"
            aria-label="关闭抽屉"
            onClick={requestClose}
            disabled={busy}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-faint transition hover:bg-raised hover:text-ink disabled:opacity-40"
          >
            <X size={16} />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-danger/25 bg-danger-soft px-3 py-2.5 text-xs leading-relaxed text-danger"
              >
                <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                <span className="break-words">{error}</span>
              </div>
            )}

            <div>
              <label htmlFor="task-title" className={labelClass}>
                标题 <span className="text-danger">*</span>
              </label>
              <input
                id="task-title"
                ref={titleRef}
                type="text"
                value={draft.title}
                maxLength={200}
                onChange={(event) => updateDraft("title", event.target.value)}
                placeholder="用动词开头，写清楚要完成什么"
                className={cn(inputClass, "text-[15px] font-medium")}
                autoComplete="off"
              />
            </div>

            <div>
              <label htmlFor="task-description" className={labelClass}>
                描述 <span className="font-normal text-faint">· 支持 Markdown</span>
              </label>
              <textarea
                id="task-description"
                value={draft.description}
                onChange={(event) => updateDraft("description", event.target.value)}
                placeholder={"补充背景、交付物或验收标准，例如：\n- 完成登录与邀请流程联调\n- 覆盖过期链接等异常场景"}
                rows={9}
                className={cn(inputClass, "min-h-[190px] resize-y text-[13px] leading-6")}
              />
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-faint">
                看板卡片会显示描述的纯文本摘要，AI 生成周报时也会参考这里的上下文。
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="task-status" className={labelClass}>
                  状态
                </label>
                <Select
                  id="task-status"
                  ariaLabel="任务状态"
                  value={draft.status}
                  options={STATUS_OPTIONS}
                  onChange={(value) => updateDraft("status", value)}
                  className="[&>select]:h-10"
                />
                <p className="mt-1.5 flex items-center gap-1.5 text-[11.5px] text-faint">
                  <span className={cn("h-1.5 w-1.5 rounded-full", TASK_STATUS_META[draft.status].dot)} />
                  {draft.status === "todo" && "尚未开始，等待排期"}
                  {draft.status === "in_progress" && "正在推进中"}
                  {draft.status === "done" && "已完成，将进入周报的「本周已完成」"}
                </p>
              </div>
              <div>
                <label htmlFor="task-priority" className={labelClass}>
                  优先级
                </label>
                <Select
                  id="task-priority"
                  ariaLabel="任务优先级"
                  value={draft.priority}
                  options={PRIORITY_OPTIONS}
                  onChange={(value) => updateDraft("priority", value)}
                  className="[&>select]:h-10"
                />
                <p className="mt-1.5 flex items-center gap-1.5 text-[11.5px] text-faint">
                  <span className={cn("h-1.5 w-1.5 rounded-full", TASK_PRIORITY_META[draft.priority].dot)} />
                  {TASK_PRIORITY_META[draft.priority].hint}
                </p>
              </div>
            </div>

            {mode === "edit" && task && (
              <div className="rounded-xl border border-line/80 bg-inset/60 px-3.5 py-3 text-[11.5px] leading-relaxed text-faint">
                创建于 {formatDateTime(task.created_at)}
                <span className="mx-1.5 text-line-strong">·</span>
                最近更新 {formatDateTime(task.updated_at)}
              </div>
            )}
          </div>

          <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-4 sm:px-6">
            {mode === "edit" && task ? (
              confirmDelete ? (
                <div className="flex items-center gap-1.5">
                  <span className="mr-1 text-xs text-danger">确认删除？</span>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    disabled={deleting}
                    className={cn(btnGhost, "h-8 px-2.5")}
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete()}
                    disabled={deleting || submitting}
                    className={cn(btnDanger, "h-8 px-3 text-xs")}
                  >
                    {deleting ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                    {deleting ? "删除中…" : "删除任务"}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  disabled={busy}
                  className={cn(btnDangerGhost, "h-8 px-2.5 text-xs")}
                >
                  <Trash2 size={14} />
                  删除
                </button>
              )
            ) : (
              <span className="text-[11.5px] text-faint">
                <kbd className="rounded border border-line bg-inset px-1.5 py-0.5 font-mono text-[10px] text-muted">⌘/Ctrl</kbd>
                <span className="mx-1">+</span>
                <kbd className="rounded border border-line bg-inset px-1.5 py-0.5 font-mono text-[10px] text-muted">Enter</kbd>
                <span className="ml-1.5">保存</span>
              </span>
            )}

            <div className="ml-auto flex items-center gap-2">
              <button type="button" onClick={requestClose} disabled={busy} className={btnGhost}>
                取消
              </button>
              <button type="submit" disabled={busy} className={btnPrimary}>
                {submitting && <Loader2 size={14} className="animate-spin" />}
                {submitting ? "保存中…" : mode === "create" ? "创建任务" : "保存修改"}
              </button>
            </div>
          </footer>
        </form>

        {showDiscardConfirm && (
          <div className="absolute inset-0 z-20 flex animate-fade-in items-center justify-center bg-black/55 p-6 backdrop-blur-[2px]">
            <div
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="discard-title"
              className="w-full max-w-xs animate-scale-in rounded-2xl border border-line bg-surface p-5 shadow-pop"
            >
              <div className="flex items-start gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-warning-soft text-warning">
                  <AlertTriangle size={16} />
                </span>
                <div>
                  <h3 id="discard-title" className="text-sm font-semibold text-ink">
                    放弃未保存的修改？
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    关闭后，本次对任务「{task?.title ?? (draft.title || "未命名")}」的修改将不会保留。
                  </p>
                </div>
              </div>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowDiscardConfirm(false)}
                  className={cn(btnSecondary, "h-8 px-3 text-xs")}
                >
                  继续编辑
                </button>
                <button type="button" onClick={onClose} className={cn(btnDanger, "h-8 px-3 text-xs")}>
                  放弃修改
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
