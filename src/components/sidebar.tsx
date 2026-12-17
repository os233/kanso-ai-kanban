"use client";

import {
  Columns3,
  FileText,
  Moon,
  Settings,
  Sparkles,
  Sun,
} from "lucide-react";

import { BrandMark } from "@/components/brand";
import type { ModuleKey, ThemeMode } from "@/lib/types";
import { cn } from "@/lib/ui";

export interface SidebarCounts {
  tasks: number;
  todo: number;
  inProgress: number;
  done: number;
  docs: number;
}

interface SidebarProps {
  view: ModuleKey;
  counts: SidebarCounts;
  aiConfigured: boolean;
  aiModel: string;
  theme: ThemeMode;
  onNavigate: (view: ModuleKey) => void;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
}

const NAV_ITEMS: Array<{ key: ModuleKey; label: string; icon: typeof Columns3; hint: string }> = [
  { key: "board", label: "任务看板", icon: Columns3, hint: "看板、拖拽、AI 拆解" },
  { key: "docs", label: "文档与纪要", icon: FileText, hint: "纪要、周报、Markdown 文档" },
];

export function Sidebar({
  view,
  counts,
  aiConfigured,
  aiModel,
  theme,
  onNavigate,
  onToggleTheme,
  onOpenSettings,
}: SidebarProps) {
  const countFor = (key: ModuleKey) => (key === "board" ? counts.tasks : counts.docs);

  return (
    <aside className="hidden h-full w-[228px] shrink-0 flex-col border-r border-line bg-sidebar md:flex">
      <div className="flex items-center gap-2.5 px-5 pb-5 pt-5">
        <BrandMark />
        <div className="min-w-0 leading-tight">
          <p className="text-[15px] font-semibold tracking-tight text-ink">Kanso</p>
          <p className="mt-0.5 text-[10.5px] font-medium uppercase tracking-[0.16em] text-faint">AI Workspace</p>
        </div>
      </div>

      <nav aria-label="主导航" className="px-3">
        <p className="px-2.5 pb-2 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-faint">工作区</p>
        <div className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = view === item.key;
            return (
              <button
                key={item.key}
                type="button"
                title={item.hint}
                aria-current={active ? "page" : undefined}
                onClick={() => onNavigate(item.key)}
                className={cn(
                  "group relative flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13.5px] font-medium transition duration-150",
                  active
                    ? "bg-raised text-ink shadow-card"
                    : "text-muted hover:bg-raised/60 hover:text-ink",
                )}
              >
                {active && (
                  <span className="absolute left-0 top-1/2 h-4 w-[2.5px] -translate-y-1/2 rounded-r-full bg-accent" />
                )}
                <Icon
                  size={16}
                  strokeWidth={2}
                  className={cn("shrink-0 transition-colors", active ? "text-accent-strong" : "text-faint group-hover:text-muted")}
                />
                <span className="flex-1 text-left">{item.label}</span>
                <span
                  className={cn(
                    "rounded-md px-1.5 py-0.5 font-mono text-[10.5px] tabular-nums transition-colors",
                    active ? "bg-accent/12 text-accent-strong" : "bg-surface/60 text-faint",
                  )}
                >
                  {countFor(item.key)}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      <div className="mt-6 px-3">
        <p className="px-2.5 pb-2 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-faint">当前节奏</p>
        <div className="rounded-xl border border-line/80 bg-surface/50 px-3 py-3">
          <div className="flex items-center justify-between text-[11.5px]">
            <span className="flex items-center gap-1.5 text-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-faint" />
              待办
            </span>
            <span className="font-mono tabular-nums text-ink">{counts.todo}</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-[11.5px]">
            <span className="flex items-center gap-1.5 text-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" />
              进行中
            </span>
            <span className="font-mono tabular-nums text-ink">{counts.inProgress}</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-[11.5px]">
            <span className="flex items-center gap-1.5 text-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-success" />
              已完成
            </span>
            <span className="font-mono tabular-nums text-ink">{counts.done}</span>
          </div>
        </div>
      </div>

      <div className="mt-auto space-y-2 p-3">
        <button
          type="button"
          onClick={onOpenSettings}
          title="打开 AI 设置"
          className="flex w-full items-center gap-2.5 rounded-xl border border-line bg-surface/60 px-3 py-2.5 text-left transition hover:border-line-strong hover:bg-raised"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent/12 text-accent-strong">
            <Sparkles size={14} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[10.5px] font-medium uppercase tracking-[0.12em] text-faint">AI 引擎</span>
            <span className="mt-0.5 block truncate text-xs font-medium text-ink">
              {aiConfigured ? aiModel || "已配置" : "未配置 · 点击设置"}
            </span>
          </span>
          <span
            aria-hidden
            className={cn(
              "h-1.5 w-1.5 shrink-0 rounded-full",
              aiConfigured ? "bg-success shadow-[0_0_0_3px_rgb(var(--c-success)/0.12)]" : "bg-warning",
            )}
          />
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleTheme}
            title={theme === "dark" ? "切换到浅色模式" : "切换到深色模式"}
            aria-label={theme === "dark" ? "切换到浅色模式" : "切换到深色模式"}
            className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg text-xs font-medium text-muted transition hover:bg-raised hover:text-ink"
          >
            {theme === "dark" ? <Sun size={14} /> : <Moon size={14} />}
            {theme === "dark" ? "浅色" : "深色"}
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            title="AI 设置"
            aria-label="打开 AI 设置"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition hover:bg-raised hover:text-ink"
          >
            <Settings size={15} />
          </button>
        </div>
      </div>
    </aside>
  );
}

interface MobileHeaderProps {
  view: ModuleKey;
  counts: Pick<SidebarCounts, "tasks" | "docs">;
  theme: ThemeMode;
  onNavigate: (view: ModuleKey) => void;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
}

export function MobileHeader({
  view,
  counts,
  theme,
  onNavigate,
  onToggleTheme,
  onOpenSettings,
}: MobileHeaderProps) {
  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line bg-sidebar px-3 md:hidden">
      <div className="flex items-center gap-2">
        <BrandMark className="h-6 w-6 rounded-lg" />
        <span className="text-sm font-semibold tracking-tight text-ink">Kanso</span>
      </div>
      <nav aria-label="移动端主导航" className="ml-2 flex flex-1 items-center gap-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = view === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onNavigate(item.key)}
              className={cn(
                "flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition",
                active ? "bg-raised text-ink shadow-card" : "text-muted hover:text-ink",
              )}
            >
              <Icon size={14} className={active ? "text-accent-strong" : ""} />
              {item.key === "board" ? `看板 ${counts.tasks}` : `文档 ${counts.docs}`}
            </button>
          );
        })}
      </nav>
      <button
        type="button"
        aria-label={theme === "dark" ? "切换到浅色模式" : "切换到深色模式"}
        onClick={onToggleTheme}
        className="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition hover:bg-raised hover:text-ink"
      >
        {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
      </button>
      <button
        type="button"
        aria-label="打开 AI 设置"
        onClick={onOpenSettings}
        className="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition hover:bg-raised hover:text-ink"
      >
        <Settings size={15} />
      </button>
    </header>
  );
}
