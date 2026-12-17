"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { DocsView, type DocsHandle } from "@/components/docs/docs-view";
import { BoardSkeleton } from "@/components/kanban/board-skeleton";
import { SettingsModal } from "@/components/modals/settings-modal";
import { SplitTasksModal } from "@/components/modals/split-tasks-modal";
import { MobileHeader, Sidebar, type SidebarCounts } from "@/components/sidebar";
import { ToastViewport, type ToastItem, type ToastKind } from "@/components/toast";
import {
  ApiError,
  generateWeeklyReport,
  getErrorMessage,
} from "@/lib/client-api";
import { THEME_STORAGE_KEY } from "@/lib/constants";
import { sortTasks } from "@/lib/tasks";
import type { AISettings, Doc, ModuleKey, Task, ThemeMode } from "@/lib/types";
import { hasUsableAIConfig } from "@/lib/url";

// 拖拽库依赖浏览器 API，关闭 SSR 以避免服务端 / 客户端生成不一致的拖拽 ID。
const KanbanBoard = dynamic(
  () => import("@/components/kanban/kanban-board").then((mod) => mod.KanbanBoard),
  { ssr: false, loading: () => <BoardSkeleton /> },
);

interface WorkspaceProps {
  initialTasks: Task[];
  initialDocs: Doc[];
  initialSettings: AISettings;
}

interface SplitSeed {
  key: number;
  text: string;
}

export function Workspace({ initialTasks, initialDocs, initialSettings }: WorkspaceProps) {
  const [view, setView] = useState<ModuleKey>("board");
  const [theme, setTheme] = useState<ThemeMode>("dark");
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [docs, setDocs] = useState<Doc[]>(initialDocs);
  const [settings, setSettings] = useState<AISettings>(initialSettings);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [splitSeed, setSplitSeed] = useState<SplitSeed | null>(null);
  const [pendingDocId, setPendingDocId] = useState<number | null>(null);
  const [weeklyLoading, setWeeklyLoading] = useState(false);

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastIdRef = useRef(0);
  const toastTimersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());
  const docsRef = useRef<DocsHandle>(null);

  /* ---------------------------------- 主题 --------------------------------- */

  useEffect(() => {
    const current = document.documentElement.dataset.theme === "light" ? "light" : "dark";
    setTheme(current);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: ThemeMode = prev === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      document.documentElement.style.colorScheme = next;
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // 隐私模式下 localStorage 可能不可用，忽略即可
      }
      return next;
    });
  }, []);

  /* ---------------------------------- Toast -------------------------------- */

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
    const timer = toastTimersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      toastTimersRef.current.delete(id);
    }
  }, []);

  const pushToast = useCallback(
    (kind: ToastKind, title: string, description?: string) => {
      toastIdRef.current += 1;
      const id = toastIdRef.current;
      setToasts((prev) => [...prev.slice(-2), { id, kind, title, description }]);
      const duration = kind === "error" ? 7000 : 4500;
      const timer = setTimeout(() => {
        setToasts((prev) => prev.filter((toast) => toast.id !== id));
        toastTimersRef.current.delete(id);
      }, duration);
      toastTimersRef.current.set(id, timer);
    },
    [],
  );

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  /* --------------------------------- 模块切换 ------------------------------- */

  const handleNavigate = useCallback(
    async (next: ModuleKey) => {
      if (next === view) return;
      // 离开文档模块前先保存未保存的修改；保存失败则留在原页面。
      if (view === "docs" && docsRef.current) {
        const saved = await docsRef.current.flush();
        if (!saved) return;
      }
      setView(next);
    },
    [view],
  );

  /* --------------------------------- AI 能力 -------------------------------- */

  const openSplit = useCallback((text: string) => {
    setSplitSeed((prev) => ({ key: (prev?.key ?? 0) + 1, text }));
  }, []);

  const handleSplitCreated = useCallback(
    (created: Task[]) => {
      setTasks((prev) => sortTasks([...created, ...prev.filter((item) => !created.some((c) => c.id === item.id))]));
      setSplitSeed(null);
      pushToast(
        "success",
        `已写入 ${created.length} 条待办任务`,
        "已出现在看板「待办」列，可继续拖拽或点击编辑。",
      );
    },
    [pushToast],
  );

  const handleGenerateWeekly = useCallback(async () => {
    if (weeklyLoading) return;
    setWeeklyLoading(true);
    try {
      const { doc } = await generateWeeklyReport();
      setDocs((prev) => [doc, ...prev.filter((item) => item.id !== doc.id)]);
      setPendingDocId(doc.id);
      setView("docs");
      pushToast("success", "本周进度报告已生成", "已自动保存到「文档 → 周报」分类");
    } catch (error) {
      pushToast("error", "周报生成失败", getErrorMessage(error));
      if (error instanceof ApiError && error.code === "AI_NOT_CONFIGURED") {
        setSettingsOpen(true);
      }
    } finally {
      setWeeklyLoading(false);
    }
  }, [pushToast, weeklyLoading]);

  const handleSettingsSaved = useCallback(
    (saved: AISettings) => {
      setSettings(saved);
      pushToast("success", "AI 配置已保存", `当前模型：${saved.model}，配置已写入本机 SQLite。`);
    },
    [pushToast],
  );

  const handlePendingHandled = useCallback(() => setPendingDocId(null), []);

  /* --------------------------------- 派生数据 ------------------------------- */

  const counts: SidebarCounts = useMemo(() => {
    let todo = 0;
    let inProgress = 0;
    let done = 0;
    for (const task of tasks) {
      if (task.status === "todo") todo += 1;
      else if (task.status === "in_progress") inProgress += 1;
      else done += 1;
    }
    return { tasks: tasks.length, todo, inProgress, done, docs: docs.length };
  }, [docs.length, tasks]);

  const aiConfigured = hasUsableAIConfig(settings);

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-canvas text-ink">
      <Sidebar
        view={view}
        counts={counts}
        aiConfigured={aiConfigured}
        aiModel={settings.model}
        theme={theme}
        onNavigate={(next) => void handleNavigate(next)}
        onToggleTheme={toggleTheme}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <MobileHeader
          view={view}
          counts={{ tasks: counts.tasks, docs: counts.docs }}
          theme={theme}
          onNavigate={(next) => void handleNavigate(next)}
          onToggleTheme={toggleTheme}
          onOpenSettings={() => setSettingsOpen(true)}
        />

        <main className="relative min-h-0 flex-1 overflow-hidden">
          {view === "board" ? (
            <KanbanBoard
              tasks={tasks}
              onTasksChange={setTasks}
              onOpenSplit={openSplit}
              onGenerateWeekly={() => void handleGenerateWeekly()}
              weeklyLoading={weeklyLoading}
              onToast={pushToast}
            />
          ) : (
            <DocsView
              ref={docsRef}
              docs={docs}
              onDocsChange={setDocs}
              pendingDocId={pendingDocId}
              onPendingHandled={handlePendingHandled}
              onOpenSplit={openSplit}
              onToast={pushToast}
            />
          )}
        </main>
      </div>

      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onClose={() => setSettingsOpen(false)}
          onSaved={handleSettingsSaved}
        />
      )}

      {splitSeed && (
        <SplitTasksModal
          key={splitSeed.key}
          initialText={splitSeed.text}
          onClose={() => setSplitSeed(null)}
          onCreated={handleSplitCreated}
          onOpenSettings={() => {
            setSplitSeed(null);
            setSettingsOpen(true);
          }}
        />
      )}

      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
