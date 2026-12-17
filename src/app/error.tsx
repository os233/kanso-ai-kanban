"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";
import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[page] 页面渲染异常:", error);
  }, [error]);

  return (
    <div className="flex min-h-dvh items-center justify-center bg-canvas px-6 text-ink">
      <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-7 text-center shadow-panel">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-danger-soft text-danger">
          <AlertTriangle size={22} />
        </div>
        <h1 className="mt-4 text-lg font-semibold tracking-tight">页面加载出了点问题</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          本地数据可能暂时不可用，或页面渲染遇到异常。你的数据仍保存在 <code className="font-mono text-xs">data/kanban.db</code> 中。
        </p>
        {error.message && (
          <p className="mt-3 break-words rounded-lg border border-line bg-inset px-3 py-2 font-mono text-[11.5px] leading-relaxed text-faint">
            {error.message}
          </p>
        )}
        <button
          type="button"
          onClick={reset}
          className="mt-5 inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-accent px-4 text-[13px] font-medium text-white shadow-glow transition hover:bg-accent-strong active:scale-[0.98]"
        >
          <RotateCcw size={14} />
          重新加载
        </button>
      </div>
    </div>
  );
}
