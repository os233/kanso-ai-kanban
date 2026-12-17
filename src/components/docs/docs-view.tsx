"use client";

import {
  AlertTriangle,
  Check,
  Columns2,
  Eye,
  FileText,
  Loader2,
  PencilLine,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type KeyboardEvent as ReactKeyboardEvent,
  type SetStateAction,
} from "react";

import { MarkdownPreview } from "./markdown-preview";
import type { ToastKind } from "@/components/toast";
import {
  createDoc,
  deleteDoc,
  getErrorMessage,
  updateDoc,
} from "@/lib/client-api";
import {
  DOC_FILTERS,
  DOC_TYPE_META,
  DOC_TYPES,
} from "@/lib/constants";
import { countContentChars, formatShortDate, stripMarkdown } from "@/lib/format";
import type { Doc, DocType } from "@/lib/types";
import {
  btnDanger,
  btnGhost,
  btnPrimary,
  btnSecondary,
  cn,
  iconButton,
} from "@/lib/ui";

export interface DocsHandle {
  /** 切换模块前调用：如有未保存修改则先保存，保存失败返回 false。 */
  flush: () => Promise<boolean>;
}

interface DocsViewProps {
  docs: Doc[];
  onDocsChange: Dispatch<SetStateAction<Doc[]>>;
  pendingDocId: number | null;
  onPendingHandled: () => void;
  onOpenSplit: (text: string) => void;
  onToast: (kind: ToastKind, title: string, description?: string) => void;
}

interface DocDraft {
  title: string;
  content: string;
  doc_type: DocType;
}

type DocFilter = DocType | "all";
type PreviewMode = "edit" | "split" | "preview";
type BusyAction = "creating" | "deleting" | null;

const TITLE_FALLBACK = "未命名文档";

function toDraft(doc: Doc): DocDraft {
  return { title: doc.title, content: doc.content, doc_type: doc.doc_type };
}

function filterDocs(list: Doc[], filter: DocFilter): Doc[] {
  return filter === "all" ? list : list.filter((doc) => doc.doc_type === filter);
}

const PREVIEW_MODES: Array<{ key: PreviewMode; label: string; icon: typeof PencilLine }> = [
  { key: "edit", label: "编辑", icon: PencilLine },
  { key: "split", label: "分屏", icon: Columns2 },
  { key: "preview", label: "预览", icon: Eye },
];

export const DocsView = forwardRef<DocsHandle, DocsViewProps>(function DocsView(
  { docs, onDocsChange, pendingDocId, onPendingHandled, onOpenSplit, onToast },
  ref,
) {
  const initialDoc = useMemo(() => {
    if (pendingDocId != null) return docs.find((doc) => doc.id === pendingDocId) ?? docs[0] ?? null;
    return docs[0] ?? null;
    // 仅在挂载时决定初始选中的文档
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [filter, setFilter] = useState<DocFilter>("all");
  const [activeId, setActiveId] = useState<number | null>(initialDoc?.id ?? null);
  const [editing, setEditing] = useState<DocDraft | null>(initialDoc ? toDraft(initialDoc) : null);
  const [dirty, setDirty] = useState(false);
  const [previewMode, setPreviewMode] = useState<PreviewMode>(() => {
    if (typeof window === "undefined") return "split";
    return window.matchMedia("(min-width: 1024px)").matches ? "split" : "edit";
  });
  const [saving, setSaving] = useState(false);
  const [busyAction, setBusyAction] = useState<BusyAction>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const docsRef = useRef(docs);
  docsRef.current = docs;
  const activeIdRef = useRef(activeId);
  activeIdRef.current = activeId;
  const editingRef = useRef(editing);
  editingRef.current = editing;
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const savingRef = useRef(false);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<HTMLTextAreaElement>(null);

  const applyDoc = useCallback((doc: Doc, nextFilter?: DocFilter) => {
    if (nextFilter) setFilter(nextFilter);
    activeIdRef.current = doc.id;
    setActiveId(doc.id);
    const draft = toDraft(doc);
    editingRef.current = draft;
    setEditing(draft);
    dirtyRef.current = false;
    setDirty(false);
    setConfirmDelete(false);
  }, []);

  const clearEditor = useCallback(() => {
    activeIdRef.current = null;
    setActiveId(null);
    editingRef.current = null;
    setEditing(null);
    dirtyRef.current = false;
    setDirty(false);
    setConfirmDelete(false);
  }, []);

  const changeDraft = useCallback(<K extends keyof DocDraft>(key: K, value: DocDraft[K]) => {
    const current = editingRef.current;
    if (!current) return;
    const next = { ...current, [key]: value };
    editingRef.current = next;
    setEditing(next);
    if (!dirtyRef.current) {
      dirtyRef.current = true;
      setDirty(true);
    }
    setConfirmDelete(false);
  }, []);

  const saveCurrent = useCallback(
    async (options?: { notify?: boolean }): Promise<boolean> => {
      const id = activeIdRef.current;
      const draft = editingRef.current;
      if (id == null || !draft || !dirtyRef.current) return true;
      if (savingRef.current) return false;

      const cleanTitle = draft.title.replace(/\s+/g, " ").trim() || TITLE_FALLBACK;
      const payload = { title: cleanTitle, content: draft.content, doc_type: draft.doc_type };
      const snapshot = JSON.stringify({ title: draft.title, content: draft.content, doc_type: draft.doc_type });

      savingRef.current = true;
      setSaving(true);
      try {
        const { doc } = await updateDoc(id, payload);
        onDocsChange((prev) => prev.map((item) => (item.id === doc.id ? doc : item)));

        const current = editingRef.current;
        const currentSnapshot = current
          ? JSON.stringify({ title: current.title, content: current.content, doc_type: current.doc_type })
          : null;

        if (activeIdRef.current === id && currentSnapshot === snapshot) {
          // 保存期间没有新的输入：用服务端结果回填并清除未保存标记
          const normalized = toDraft(doc);
          editingRef.current = normalized;
          setEditing(normalized);
          dirtyRef.current = false;
          setDirty(false);
          if (options?.notify) onToast("success", "文档已保存", doc.title);
        } else if (options?.notify) {
          // 保存期间用户又继续输入了内容：不覆盖新输入，保持未保存状态
          onToast("info", "已保存上一版内容", "保存期间内容又有更新，请再保存一次最新修改。");
        }
        return true;
      } catch (error) {
        onToast("error", "保存文档失败", getErrorMessage(error));
        return false;
      } finally {
        savingRef.current = false;
        setSaving(false);
      }
    },
    [onDocsChange, onToast],
  );

  useImperativeHandle(ref, () => ({ flush: () => saveCurrent() }), [saveCurrent]);

  /* --------------------------- 打开 AI 生成的周报 --------------------------- */
  useEffect(() => {
    if (pendingDocId == null) return;
    let cancelled = false;

    const openTarget = async () => {
      if (dirtyRef.current) {
        const saved = await saveCurrent();
        if (!saved) {
          if (!cancelled) onPendingHandled();
          return;
        }
      }
      if (cancelled) return;
      const target = docsRef.current.find((doc) => doc.id === pendingDocId);
      if (target) {
        applyDoc(target, "all");
      }
      onPendingHandled();
    };

    void openTarget();
    return () => {
      cancelled = true;
    };
  }, [applyDoc, onPendingHandled, pendingDocId, saveCurrent]);

  /* ----------------------------- 离开页面提醒 ------------------------------ */
  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!dirtyRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, []);

  /* -------------------------------- 文档操作 -------------------------------- */

  const selectDoc = useCallback(
    async (doc: Doc) => {
      if (doc.id === activeIdRef.current || savingRef.current || busyAction) return;
      if (dirtyRef.current) {
        const saved = await saveCurrent();
        if (!saved) return;
      }
      const fresh = docsRef.current.find((item) => item.id === doc.id) ?? doc;
      if (fresh.id === activeIdRef.current) return;
      applyDoc(fresh);
    },
    [applyDoc, busyAction, saveCurrent],
  );

  const handleFilter = useCallback(
    async (next: DocFilter) => {
      if (next === filter || savingRef.current || busyAction) return;
      const visible = filterDocs(docsRef.current, next);
      const currentVisible =
        activeIdRef.current != null && visible.some((doc) => doc.id === activeIdRef.current);

      if (currentVisible) {
        setFilter(next);
        setConfirmDelete(false);
        return;
      }

      if (dirtyRef.current) {
        const saved = await saveCurrent();
        if (!saved) return;
      }

      setFilter(next);
      const freshVisible = filterDocs(docsRef.current, next);
      if (freshVisible[0]) {
        applyDoc(freshVisible[0]);
      } else {
        clearEditor();
      }
    },
    [applyDoc, busyAction, clearEditor, filter, saveCurrent],
  );

  const handleCreate = useCallback(
    async (typeOverride?: DocType) => {
      if (savingRef.current || busyAction) return;
      if (dirtyRef.current) {
        const saved = await saveCurrent();
        if (!saved) return;
      }

      const type: DocType = typeOverride ?? (filter === "all" ? "note" : filter);
      setBusyAction("creating");
      try {
        const { doc } = await createDoc({
          title: DOC_TYPE_META[type].defaultTitle,
          content: "",
          doc_type: type,
        });
        docsRef.current = [doc, ...docsRef.current.filter((item) => item.id !== doc.id)];
        onDocsChange((prev) => [doc, ...prev.filter((item) => item.id !== doc.id)]);
        applyDoc(doc, "all");
        window.setTimeout(() => {
          titleInputRef.current?.focus();
          titleInputRef.current?.select();
        }, 50);
      } catch (error) {
        onToast("error", "新建文档失败", getErrorMessage(error));
      } finally {
        setBusyAction(null);
      }
    },
    [applyDoc, busyAction, filter, onDocsChange, onToast, saveCurrent],
  );

  const handleDelete = useCallback(async () => {
    const id = activeIdRef.current;
    if (id == null || savingRef.current || busyAction) return;

    setBusyAction("deleting");
    try {
      await deleteDoc(id);
      const title = editingRef.current?.title.trim() || TITLE_FALLBACK;
      const remaining = docsRef.current.filter((doc) => doc.id !== id);
      docsRef.current = remaining;
      onDocsChange(remaining);
      onToast("success", "文档已删除", `「${title}」已移除`);
      const visible = filterDocs(remaining, filter);
      if (visible[0]) {
        applyDoc(visible[0]);
      } else {
        clearEditor();
      }
    } catch (error) {
      onToast("error", "删除文档失败", getErrorMessage(error));
    } finally {
      setBusyAction(null);
    }
  }, [applyDoc, busyAction, clearEditor, filter, onDocsChange, onToast]);

  const handleRootKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLElement>) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        if (!savingRef.current && !busyAction && dirtyRef.current) {
          void saveCurrent({ notify: true });
        }
      }
    },
    [busyAction, saveCurrent],
  );

  const handleEditorKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
      if (event.key !== "Tab" || event.shiftKey || event.nativeEvent.isComposing) return;
      event.preventDefault();
      const target = event.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const current = editingRef.current?.content ?? "";
      const next = `${current.slice(0, start)}  ${current.slice(end)}`;
      changeDraft("content", next);
      requestAnimationFrame(() => {
        const el = editorRef.current;
        if (!el) return;
        el.selectionStart = start + 2;
        el.selectionEnd = start + 2;
      });
    },
    [changeDraft],
  );

  /* --------------------------------- 派生数据 -------------------------------- */

  const filterCounts = useMemo(() => {
    const counts: Record<DocFilter, number> = {
      all: docs.length,
      meeting: 0,
      report: 0,
      note: 0,
    };
    for (const doc of docs) counts[doc.doc_type] += 1;
    return counts;
  }, [docs]);

  const visibleDocs = useMemo(() => filterDocs(docs, filter), [docs, filter]);
  const activeDoc = useMemo(() => docs.find((doc) => doc.id === activeId) ?? null, [activeId, docs]);
  const busy = busyAction !== null || saving;
  const contentChars = editing ? countContentChars(editing.content) : 0;

  const emptyCopy =
    filter === "all"
      ? {
          title: "还没有文档",
          description: "新建一篇会议纪要、周报或普通文档；在看板生成的周报也会自动出现在这里。",
          actionLabel: "新建文档",
          createType: "note" as DocType,
        }
      : filter === "report"
        ? {
            title: "还没有周报",
            description: "在看板点击「生成本周进度报告」即可自动生成并归档到这里，也可以手动新建一份。",
            actionLabel: "新建周报",
            createType: "report" as DocType,
          }
        : {
            title: `还没有${DOC_TYPE_META[filter].label}`,
            description:
              filter === "meeting"
                ? "新建一篇会议纪要，记录讨论结论与待办事项，随后可一键让 AI 拆解为任务。"
                : "新建一篇普通文档，用 Markdown 记录想法、方案或资料。",
            actionLabel: `新建${DOC_TYPE_META[filter].label}`,
            createType: filter as DocType,
          };

  return (
    <div className="flex h-full min-h-0 flex-col lg:flex-row">
      {/* 左侧：文档列表 */}
      <aside className="flex max-h-[44vh] shrink-0 flex-col border-b border-line bg-sidebar/50 lg:max-h-none lg:h-full lg:w-[300px] lg:border-b-0 lg:border-r xl:w-[320px]">
        <div className="flex shrink-0 items-start justify-between gap-3 px-4 pb-3 pt-5">
          <div className="min-w-0">
            <h1 className="text-[19px] font-semibold tracking-[-0.02em] text-ink">文档与纪要</h1>
            <p className="mt-0.5 text-xs text-muted">共 {docs.length} 篇 · 支持 Markdown</p>
          </div>
          <button
            type="button"
            onClick={() => void handleCreate()}
            disabled={busy}
            title="新建文档（新建后会按当前分类创建）"
            className={cn(btnSecondary, "h-8 px-2.5 text-xs")}
          >
            {busyAction === "creating" ? <Loader2 size={13} className="animate-spin" /> : <Plus size={14} />}
            新建
          </button>
        </div>

        <div className="shrink-0 px-4 pb-3">
          <div
            role="group"
            aria-label="按类型筛选文档"
            className="flex flex-wrap gap-1 rounded-xl border border-line bg-inset/70 p-1"
          >
            {DOC_FILTERS.map((item) => {
              const active = filter === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => void handleFilter(item.key)}
                  disabled={saving || busyAction !== null}
                  className={cn(
                    "inline-flex h-7 items-center gap-1.5 rounded-lg px-2 text-[11.5px] font-medium transition disabled:cursor-not-allowed disabled:opacity-60",
                    active ? "bg-raised text-ink shadow-card" : "text-muted hover:text-ink",
                  )}
                >
                  {item.label}
                  <span className="font-mono text-[10px] tabular-nums text-faint">{filterCounts[item.key]}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-2.5 pb-3">
          {visibleDocs.length === 0 ? (
            <div className="mx-1 mt-2 rounded-xl border border-dashed border-line-strong/70 px-4 py-8 text-center">
              <p className="text-xs text-faint">
                {filter === "all" ? "还没有文档" : `暂无${DOC_TYPE_META[filter].label}`}
              </p>
              <button
                type="button"
                onClick={() => void handleCreate(emptyCopy.createType)}
                disabled={busy}
                className="mt-2.5 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11.5px] font-medium text-accent-strong transition hover:bg-accent-soft disabled:opacity-50"
              >
                <Plus size={12} />
                {emptyCopy.actionLabel}
              </button>
            </div>
          ) : (
            <ul className="space-y-1">
              {visibleDocs.map((doc) => {
                const active = doc.id === activeId;
                const meta = DOC_TYPE_META[doc.doc_type];
                const snippet = stripMarkdown(doc.content);
                return (
                  <li key={doc.id}>
                    <button
                      type="button"
                      onClick={() => void selectDoc(doc)}
                      disabled={saving || busyAction !== null}
                      aria-current={active ? "true" : undefined}
                      className={cn(
                        "group relative w-full rounded-xl border px-3 py-2.5 text-left transition duration-150 disabled:cursor-wait",
                        active
                          ? "border-accent/30 bg-accent-soft/80 shadow-card"
                          : "border-transparent hover:border-line hover:bg-raised/70",
                      )}
                    >
                      {active && (
                        <span className="absolute left-0 top-1/2 h-6 w-[2.5px] -translate-y-1/2 rounded-r-full bg-accent" />
                      )}
                      <div className="flex items-center gap-1.5">
                        <span className={cn("min-w-0 flex-1 truncate text-[13px] font-medium", active ? "text-ink" : "text-ink/90")}>
                          {doc.title || TITLE_FALLBACK}
                        </span>
                        {active && dirty && (
                          <span
                            aria-label="有未保存的修改"
                            title="有未保存的修改"
                            className="h-1.5 w-1.5 shrink-0 rounded-full bg-warning"
                          />
                        )}
                      </div>
                      <p className="mt-1 line-clamp-1 break-all text-[11.5px] leading-relaxed text-faint">
                        {snippet || "暂无内容，点击开始编辑"}
                      </p>
                      <div className="mt-2 flex items-center gap-2">
                        <span
                          className={cn(
                            "inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-medium leading-none",
                            meta.pill,
                          )}
                        >
                          {meta.label}
                        </span>
                        <span className="text-[10.5px] text-faint">{formatShortDate(doc.created_at)}</span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>

      {/* 右侧：编辑器 / 预览 */}
      {editing ? (
        <section
          aria-label="文档编辑区"
          onKeyDown={handleRootKeyDown}
          className="flex min-h-0 min-w-0 flex-1 flex-col bg-canvas"
        >
          <div className="shrink-0 border-b border-line bg-canvas/95 px-4 pb-3 pt-4 lg:px-7 lg:pt-5">
            <div className="flex items-start gap-2 sm:gap-3">
              <input
                ref={titleInputRef}
                type="text"
                value={editing.title}
                maxLength={200}
                onChange={(event) => changeDraft("title", event.target.value)}
                placeholder={TITLE_FALLBACK}
                aria-label="文档标题"
                autoComplete="off"
                className="min-w-0 flex-1 rounded-lg bg-transparent px-1 py-0.5 text-[19px] font-semibold tracking-[-0.02em] text-ink outline-none transition placeholder:text-faint focus:bg-inset/60 lg:text-[22px]"
              />
              <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
                <span
                  className={cn(
                    "mr-1 hidden items-center gap-1.5 text-[11.5px] sm:inline-flex",
                    dirty ? "text-warning" : "text-faint",
                  )}
                >
                  <span className={cn("h-1.5 w-1.5 rounded-full", dirty ? "bg-warning" : "bg-success/70")} />
                  {saving ? "保存中…" : dirty ? "未保存" : "已保存"}
                </span>
                <button
                  type="button"
                  onClick={() => void saveCurrent({ notify: true })}
                  disabled={!dirty || saving || busyAction !== null}
                  title="保存文档（Ctrl/⌘ + S）"
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition duration-150 disabled:cursor-not-allowed",
                    dirty
                      ? "bg-accent text-white shadow-glow hover:bg-accent-strong disabled:opacity-60"
                      : "border border-line bg-surface text-muted disabled:opacity-70",
                  )}
                >
                  {saving ? <Loader2 size={13} className="animate-spin" /> : dirty ? <Save size={13} /> : <Check size={13} />}
                  {saving ? "保存中…" : dirty ? "保存" : "已保存"}
                </button>
                <button
                  type="button"
                  aria-label="删除文档"
                  title="删除文档"
                  onClick={() => setConfirmDelete(true)}
                  disabled={busy || confirmDelete}
                  className={cn(iconButton, "hover:bg-danger-soft hover:text-danger")}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-2">
              <div
                role="group"
                aria-label="文档类型"
                className="flex items-center gap-0.5 rounded-lg border border-line bg-inset/70 p-0.5"
              >
                {DOC_TYPES.map((type) => {
                  const active = editing.doc_type === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      aria-pressed={active}
                      onClick={() => changeDraft("doc_type", type)}
                      className={cn(
                        "h-7 rounded-md px-2.5 text-[11.5px] font-medium transition",
                        active ? "bg-raised text-ink shadow-card" : "text-muted hover:text-ink",
                      )}
                    >
                      {DOC_TYPE_META[type].label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => onOpenSplit(editingRef.current?.content ?? "")}
                title="用当前文档内容让 AI 拆解为任务"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-accent/25 bg-accent-soft px-2.5 text-xs font-medium text-accent-strong transition hover:border-accent/50 hover:bg-accent/15 active:scale-[0.98]"
              >
                <Sparkles size={13} />
                AI 拆解任务
              </button>

              <span className="hidden text-[11.5px] text-faint xl:inline">
                {contentChars} 字
                {activeDoc && <span className="mx-1.5 text-line-strong">·</span>}
                {activeDoc && `创建于 ${formatShortDate(activeDoc.created_at)}`}
              </span>

              <div className="ml-auto flex items-center gap-2">
                <span className="hidden text-[11.5px] text-faint sm:inline">Markdown</span>
                <div
                  role="group"
                  aria-label="视图模式"
                  className="flex items-center gap-0.5 rounded-lg border border-line bg-inset/70 p-0.5"
                >
                  {PREVIEW_MODES.map((mode) => {
                    const Icon = mode.icon;
                    const active = previewMode === mode.key;
                    return (
                      <button
                        key={mode.key}
                        type="button"
                        aria-pressed={active}
                        title={`${mode.label}视图`}
                        onClick={() => setPreviewMode(mode.key)}
                        className={cn(
                          "inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11.5px] font-medium transition",
                          mode.key === "split" && "hidden lg:inline-flex",
                          active ? "bg-raised text-ink shadow-card" : "text-muted hover:text-ink",
                        )}
                      >
                        <Icon size={12} />
                        {mode.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {confirmDelete && (
            <div
              role="alertdialog"
              aria-label="确认删除文档"
              className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-danger/20 bg-danger-soft px-4 py-2.5 lg:px-7"
            >
              <span className="flex items-center gap-2 text-xs text-danger">
                <AlertTriangle size={14} className="shrink-0" />
                确认删除「{editing.title.trim() || TITLE_FALLBACK}」？删除后不可恢复。
              </span>
              <div className="ml-auto flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  disabled={busyAction === "deleting"}
                  className={cn(btnGhost, "h-7 px-2.5 text-xs")}
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete()}
                  disabled={busyAction === "deleting"}
                  className={cn(btnDanger, "h-7 px-2.5 text-xs")}
                >
                  {busyAction === "deleting" && <Loader2 size={12} className="animate-spin" />}
                  {busyAction === "deleting" ? "删除中…" : "确认删除"}
                </button>
              </div>
            </div>
          )}

          <div className="min-h-0 flex-1 overflow-hidden">
            <div className={cn("grid h-full min-h-0", previewMode === "split" ? "grid-cols-1 lg:grid-cols-2" : "grid-cols-1")}>
              {(previewMode === "edit" || previewMode === "split") && (
                <div
                  className={cn(
                    "flex min-h-0 min-w-0 flex-col",
                    previewMode === "split" && "border-b border-line lg:border-b-0 lg:border-r",
                  )}
                >
                  <textarea
                    ref={editorRef}
                    value={editing.content}
                    onChange={(event) => changeDraft("content", event.target.value)}
                    onKeyDown={handleEditorKeyDown}
                    placeholder={"# 开始写 Markdown…\n\n支持标题、列表、引用、表格、代码块与任务清单。\n写完后可点击上方「AI 拆解任务」，把内容变成可执行待办。"}
                    aria-label="Markdown 编辑区"
                    spellCheck={false}
                    className="h-full min-h-[220px] w-full flex-1 resize-none bg-transparent px-4 py-5 font-mono text-[13px] leading-7 text-ink outline-none placeholder:text-faint/90 lg:px-7 lg:py-6"
                  />
                  {previewMode === "split" && (
                    <div className="hidden shrink-0 items-center justify-between border-t border-line px-4 py-1.5 text-[10.5px] text-faint lg:flex lg:px-7">
                      <span>Markdown 源码 · Tab 缩进 2 空格</span>
                      <span>⌘/Ctrl + S 保存</span>
                    </div>
                  )}
                </div>
              )}

              {(previewMode === "preview" || previewMode === "split") && (
                <div
                  className={cn(
                    "min-h-0 overflow-y-auto bg-inset/30 px-4 py-5 lg:px-7 lg:py-6",
                    previewMode === "split" ? "hidden lg:block" : "block",
                  )}
                >
                  {editing.content.trim() ? (
                    <MarkdownPreview content={editing.content} />
                  ) : (
                    <div className="flex h-full min-h-[220px] flex-col items-center justify-center text-center">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-surface text-faint">
                        <Eye size={18} strokeWidth={1.7} />
                      </div>
                      <p className="mt-3 text-sm font-medium text-muted">预览区域</p>
                      <p className="mt-1 max-w-[240px] text-xs leading-relaxed text-faint">
                        在左侧输入 Markdown，这里会实时渲染标题、列表、表格与任务清单。
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>
      ) : (
        <section className="flex min-h-0 flex-1 items-center justify-center bg-canvas p-6 lg:p-10">
          <div className="w-full max-w-sm text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-line bg-surface text-accent-strong shadow-card">
              <FileText size={24} strokeWidth={1.6} />
            </div>
            <h2 className="mt-4 text-lg font-semibold tracking-tight text-ink">{emptyCopy.title}</h2>
            <p className="mx-auto mt-2 max-w-[320px] text-[13px] leading-relaxed text-muted">{emptyCopy.description}</p>
            <button
              type="button"
              onClick={() => void handleCreate(emptyCopy.createType)}
              disabled={busy}
              className={cn(btnPrimary, "mt-5")}
            >
              {busyAction === "creating" ? <Loader2 size={14} className="animate-spin" /> : <Plus size={15} />}
              {emptyCopy.actionLabel}
            </button>
            <p className="mt-4 text-[11.5px] text-faint">
              也可以回到任务看板，点击「生成本周进度报告」
            </p>
          </div>
        </section>
      )}
    </div>
  );
});
