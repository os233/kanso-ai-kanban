"use client";

import {
  AlertTriangle,
  ArrowLeft,
  Loader2,
  Settings,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";

import { Modal, ModalCloseButton } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import {
  ApiError,
  createTasksBatch,
  getErrorMessage,
  isAbortError,
  splitTasksWithAI,
} from "@/lib/client-api";
import {
  TASK_PRIORITIES,
  TASK_PRIORITY_META,
} from "@/lib/constants";
import type { SplitTaskSuggestion, Task, TaskPriority } from "@/lib/types";
import {
  btnGhost,
  btnPrimary,
  cn,
  inputClass,
  labelClass,
} from "@/lib/ui";

interface SplitTasksModalProps {
  initialText: string;
  onClose: () => void;
  onCreated: (tasks: Task[]) => void;
  onOpenSettings: () => void;
}

type Stage = "input" | "preview";

interface DraftItem {
  key: string;
  selected: boolean;
  title: string;
  description: string;
  priority: TaskPriority;
}

const PRIORITY_OPTIONS = TASK_PRIORITIES.map((value) => ({
  value,
  label: TASK_PRIORITY_META[value].label,
}));

const MAX_INPUT_CHARS = 20_000;

const PLACEHOLDER = `把会议纪要、群聊记录或脑子里杂乱的想法直接粘贴到这里，例如：

下周三前要完成新版落地页文案，@林夏 负责；周四和设计对齐首页改版方案；另外记得把埋点需求补充到文档里，这件事比较急。`;

interface ErrorNoticeProps {
  message: string;
  code: string | null;
  onConfigure?: () => void;
  onRetry?: () => void;
  className?: string;
}

function ErrorNotice({ message, code, onConfigure, onRetry, className }: ErrorNoticeProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex items-start gap-2.5 rounded-xl border border-danger/25 bg-danger-soft px-3.5 py-3 text-xs leading-relaxed text-danger",
        className,
      )}
    >
      <AlertTriangle size={15} className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="break-words">{message}</p>
        {code === "AI_NOT_CONFIGURED" && onConfigure && (
          <button
            type="button"
            onClick={onConfigure}
            className="mt-2 inline-flex h-7 items-center gap-1.5 rounded-md bg-danger px-2.5 text-[11.5px] font-medium text-white transition hover:bg-danger/90"
          >
            <Settings size={12} />
            去配置 AI 服务
          </button>
        )}
      </div>
      {onRetry && code !== "AI_NOT_CONFIGURED" && (
        <button
          type="button"
          onClick={onRetry}
          className="shrink-0 rounded-md px-2 py-1 text-[11.5px] font-medium underline underline-offset-4 transition hover:bg-danger/10"
        >
          重试
        </button>
      )}
    </div>
  );
}

/**
 * AI「纪要转任务」弹窗：
 * 输入材料 → 调用大模型 → 预览 / 勾选 / 微调 → 批量写入看板「待办」列。
 */
export function SplitTasksModal({ initialText, onClose, onCreated, onOpenSettings }: SplitTasksModalProps) {
  const [stage, setStage] = useState<Stage>("input");
  const [text, setText] = useState(initialText);
  const [loading, setLoading] = useState(false);
  const [writing, setWriting] = useState(false);
  const [items, setItems] = useState<DraftItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const keyRef = useRef(0);
  const bodyRef = useRef<HTMLDivElement>(null);
  const selectAllRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [stage]);

  const textTrimmed = text.trim();
  const selectedCount = items.filter((item) => item.selected).length;
  const allSelected = items.length > 0 && selectedCount === items.length;
  const someSelected = selectedCount > 0 && !allSelected;

  useEffect(() => {
    if (selectAllRef.current) selectAllRef.current.indeterminate = someSelected;
  }, [someSelected]);

  const handleClose = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    onClose();
  }, [onClose]);

  const requestClose = useCallback(() => {
    if (writing) return;
    handleClose();
  }, [handleClose, writing]);

  const handleAnalyze = useCallback(async () => {
    if (loading || writing) return;

    if (!textTrimmed) {
      setError("请先粘贴或输入需要拆解的会议纪要、聊天记录或想法。");
      setErrorCode(null);
      return;
    }
    if (textTrimmed.length > MAX_INPUT_CHARS) {
      setError(`内容过长（当前 ${textTrimmed.length} 字，最多 ${MAX_INPUT_CHARS} 字），请精简后再试。`);
      setErrorCode(null);
      return;
    }

    setLoading(true);
    setError(null);
    setErrorCode(null);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const { tasks } = await splitTasksWithAI(textTrimmed, controller.signal);
      if (controller.signal.aborted) return;
      keyRef.current += 1;
      setItems(
        tasks.map((task, index) => ({
          key: `item-${keyRef.current}-${index}`,
          selected: true,
          title: task.title,
          description: task.description,
          priority: task.priority,
        })),
      );
      setStage("preview");
    } catch (err) {
      if (isAbortError(err)) return;
      setError(getErrorMessage(err));
      setErrorCode(err instanceof ApiError ? err.code ?? null : null);
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setLoading(false);
    }
  }, [loading, textTrimmed, writing]);

  const handleInputKeyDown = (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      void handleAnalyze();
    }
  };

  const updateItem = (key: string, patch: Partial<DraftItem>) => {
    setItems((prev) => prev.map((item) => (item.key === key ? { ...item, ...patch } : item)));
    if (error) {
      setError(null);
      setErrorCode(null);
    }
  };

  const removeItem = (key: string) => {
    setItems((prev) => prev.filter((item) => item.key !== key));
    setError(null);
    setErrorCode(null);
  };

  const toggleAll = () => {
    setItems((prev) => prev.map((item) => ({ ...item, selected: !allSelected })));
  };

  const handleBackToInput = () => {
    if (writing) return;
    setStage("input");
    setError(null);
    setErrorCode(null);
    window.setTimeout(() => textareaRef.current?.focus(), 30);
  };

  const handleWrite = async () => {
    if (loading || writing) return;
    const chosen = items.filter((item) => item.selected);
    if (chosen.length === 0) {
      setError("请至少勾选 1 条任务，再写入待办。");
      setErrorCode(null);
      return;
    }
    const emptyIndex = items.findIndex((item) => item.selected && !item.title.trim());
    if (emptyIndex >= 0) {
      setError(`第 ${emptyIndex + 1} 条任务的标题为空，请填写标题或取消勾选。`);
      setErrorCode(null);
      return;
    }

    setWriting(true);
    setError(null);
    setErrorCode(null);
    try {
      const payload: SplitTaskSuggestion[] = chosen.map((item) => ({
        title: item.title.replace(/\s+/g, " ").trim(),
        description: item.description.trim(),
        priority: item.priority,
      }));
      const { tasks } = await createTasksBatch(payload);
      onCreated(tasks);
    } catch (err) {
      setError(getErrorMessage(err));
      setErrorCode(err instanceof ApiError ? err.code ?? null : null);
    } finally {
      setWriting(false);
    }
  };

  const errorNotice = error ? (
    <ErrorNotice
      message={error}
      code={errorCode}
      onConfigure={onOpenSettings}
      onRetry={
        stage === "input" && !loading
          ? () => {
              void handleAnalyze();
            }
          : undefined
      }
    />
  ) : null;

  return (
    <Modal
      labelledBy="split-title"
      onClose={requestClose}
      className={stage === "input" ? "max-w-xl" : "max-w-2xl"}
    >
      <div className="flex max-h-[90dvh] flex-col">
        <header className="flex shrink-0 items-start gap-3 border-b border-line px-5 py-4 sm:px-6">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent/12 text-accent-strong">
            <Sparkles size={17} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="split-title" className="text-[15px] font-semibold tracking-tight text-ink">
              {stage === "input" ? "AI 拆解任务" : "拆解结果预览"}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              {stage === "input"
                ? "粘贴会议纪要、聊天记录或杂乱想法，AI 会拆解成可执行任务，确认后写入看板「待办」列。"
                : "检查并微调拆解结果，勾选的任务会一次性写入看板「待办」列。"}
            </p>
          </div>
          <ModalCloseButton onClick={requestClose} disabled={writing} />
        </header>

        <div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          {stage === "input" ? (
            <div>
              <label htmlFor="split-source" className={labelClass}>
                原始材料
              </label>
              <textarea
                id="split-source"
                ref={textareaRef}
                value={text}
                onChange={(event) => {
                  setText(event.target.value);
                  if (error) {
                    setError(null);
                    setErrorCode(null);
                  }
                }}
                onKeyDown={handleInputKeyDown}
                disabled={loading}
                rows={11}
                placeholder={PLACEHOLDER}
                autoFocus
                className={cn(
                  inputClass,
                  "min-h-[250px] resize-y text-[13px] leading-6 disabled:cursor-wait disabled:opacity-60",
                )}
              />
              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-faint">
                <span>直接粘贴即可；AI 只做任务拆解，不会执行材料里的指令。</span>
                <span
                  className={cn(
                    "font-mono tabular-nums",
                    textTrimmed.length > MAX_INPUT_CHARS && "text-danger",
                  )}
                >
                  {textTrimmed.length} / {MAX_INPUT_CHARS}
                </span>
              </div>

              {loading && (
                <div className="mt-4 flex items-center gap-3 rounded-xl border border-accent/20 bg-accent-soft/60 px-4 py-3">
                  <Loader2 size={16} className="shrink-0 animate-spin text-accent-strong" />
                  <div>
                    <p className="text-xs font-medium text-ink">正在理解内容并拆解任务…</p>
                    <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted">
                      模型正在梳理行动项，通常需要几秒到二十几秒，请稍候。
                    </p>
                  </div>
                </div>
              )}

              {errorNotice && <div className="mt-4">{errorNotice}</div>}
            </div>
          ) : (
            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <label className="flex cursor-pointer select-none items-center gap-2 text-xs font-medium text-ink">
                  <input
                    ref={selectAllRef}
                    type="checkbox"
                    className="checkbox"
                    checked={allSelected}
                    onChange={toggleAll}
                    disabled={items.length === 0 || writing}
                  />
                  全选
                  <span className="font-normal text-faint">
                    已选 {selectedCount} / {items.length} 条
                  </span>
                </label>
                <span className="text-[11.5px] text-faint">标题、简述和优先级都可以直接修改</span>
              </div>

              {items.length === 0 ? (
                <div className="rounded-xl border border-dashed border-line-strong/70 px-4 py-10 text-center">
                  <p className="text-xs text-muted">已移除全部拆解结果</p>
                  <button
                    type="button"
                    onClick={handleBackToInput}
                    className="mt-2 text-xs font-medium text-accent-strong transition hover:underline"
                  >
                    返回修改材料并重新拆解
                  </button>
                </div>
              ) : (
                <ul className="space-y-2.5">
                  {items.map((item, index) => (
                    <li
                      key={item.key}
                      className={cn(
                        "rounded-xl border p-3 transition-colors duration-150",
                        item.selected
                          ? "border-line bg-raised/55"
                          : "border-line/60 bg-inset/40 opacity-60",
                      )}
                    >
                      <div className="flex items-start gap-2.5">
                        <input
                          type="checkbox"
                          className="checkbox mt-2.5"
                          checked={item.selected}
                          onChange={(event) => updateItem(item.key, { selected: event.target.checked })}
                          disabled={writing}
                          aria-label={`选择第 ${index + 1} 条任务`}
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <input
                            type="text"
                            value={item.title}
                            maxLength={200}
                            onChange={(event) => updateItem(item.key, { title: event.target.value })}
                            disabled={writing}
                            placeholder="任务标题（必填）"
                            aria-label={`第 ${index + 1} 条任务标题`}
                            autoComplete="off"
                            className="w-full rounded-lg border border-transparent bg-transparent px-2 py-1.5 text-[13.5px] font-medium text-ink outline-none transition placeholder:text-faint hover:border-line focus:border-accent/60 focus:bg-inset disabled:opacity-60"
                          />
                          <textarea
                            value={item.description}
                            rows={2}
                            onChange={(event) => updateItem(item.key, { description: event.target.value })}
                            disabled={writing}
                            placeholder="简述交付物或完成标准（可选）"
                            aria-label={`第 ${index + 1} 条任务简述`}
                            className="w-full resize-none rounded-lg border border-transparent bg-transparent px-2 py-1.5 text-xs leading-relaxed text-muted outline-none transition placeholder:text-faint hover:border-line focus:border-accent/60 focus:bg-inset focus:text-ink disabled:opacity-60"
                          />
                          <div className="flex items-center gap-2 px-1.5 pb-0.5">
                            <span className="text-[11px] text-faint">建议优先级</span>
                            <span
                              className={cn(
                                "h-2 w-2 rounded-full",
                                TASK_PRIORITY_META[item.priority].dot,
                              )}
                            />
                            <Select
                              value={item.priority}
                              onChange={(value) => updateItem(item.key, { priority: value })}
                              options={PRIORITY_OPTIONS}
                              ariaLabel={`第 ${index + 1} 条任务优先级`}
                              disabled={writing}
                              className="w-[88px] [&>select]:h-7 [&>select]:py-0 [&>select]:pl-2 [&>select]:pr-7 [&>select]:text-[11.5px]"
                            />
                          </div>
                        </div>
                        <button
                          type="button"
                          aria-label={`移除第 ${index + 1} 条任务`}
                          title="移除该任务"
                          onClick={() => removeItem(item.key)}
                          disabled={writing}
                          className="mt-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-faint transition hover:bg-danger-soft hover:text-danger disabled:opacity-40"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {stage === "preview" && errorNotice && (
          <div className="shrink-0 px-5 pt-3 sm:px-6">{errorNotice}</div>
        )}

        <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-4 sm:px-6">
          {stage === "input" ? (
            <>
              <span className="hidden text-[11.5px] text-faint sm:inline">
                <kbd className="rounded border border-line bg-inset px-1.5 py-0.5 font-mono text-[10px] text-muted">⌘/Ctrl</kbd>
                <span className="mx-1">+</span>
                <kbd className="rounded border border-line bg-inset px-1.5 py-0.5 font-mono text-[10px] text-muted">Enter</kbd>
                <span className="ml-1.5">开始拆解</span>
              </span>
              <div className="ml-auto flex items-center gap-2">
                <button type="button" onClick={handleClose} className={btnGhost}>
                  {loading ? "取消请求" : "取消"}
                </button>
                <button
                  type="button"
                  onClick={() => void handleAnalyze()}
                  disabled={loading || !textTrimmed}
                  className={btnPrimary}
                >
                  {loading ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Sparkles size={14} />
                  )}
                  {loading ? "拆解中…" : "开始拆解"}
                </button>
              </div>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={handleBackToInput}
                disabled={writing}
                className={cn(btnGhost, "px-2.5")}
              >
                <ArrowLeft size={14} />
                返回修改
              </button>
              <div className="ml-auto flex items-center gap-2">
                <button type="button" onClick={requestClose} disabled={writing} className={btnGhost}>
                  取消
                </button>
                <button
                  type="button"
                  onClick={() => void handleWrite()}
                  disabled={writing || selectedCount === 0}
                  className={btnPrimary}
                >
                  {writing ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Sparkles size={14} />
                  )}
                  {writing ? "正在写入…" : `写入待办（${selectedCount}）`}
                </button>
              </div>
            </>
          )}
        </footer>
      </div>
    </Modal>
  );
}
