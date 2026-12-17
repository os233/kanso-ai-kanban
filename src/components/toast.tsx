"use client";

import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";

import { cn } from "@/lib/ui";

export type ToastKind = "success" | "error" | "info";

export interface ToastItem {
  id: number;
  kind: ToastKind;
  title: string;
  description?: string;
}

interface ToastViewportProps {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
}

export function ToastViewport({ toasts, onDismiss }: ToastViewportProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2 sm:bottom-6 sm:right-6"
    >
      {toasts.map((toast) => {
        const isError = toast.kind === "error";
        return (
          <div
            key={toast.id}
            role={isError ? "alert" : "status"}
            className="pointer-events-auto flex animate-toast-in items-start gap-3 rounded-xl border border-line bg-raised/95 px-3.5 py-3 shadow-pop backdrop-blur-md"
          >
            <span
              className={cn(
                "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full",
                toast.kind === "success" && "bg-success/15 text-success",
                toast.kind === "error" && "bg-danger/15 text-danger",
                toast.kind === "info" && "bg-accent/15 text-accent-strong",
              )}
            >
              {toast.kind === "success" && <CheckCircle2 size={14} />}
              {toast.kind === "error" && <AlertTriangle size={14} />}
              {toast.kind === "info" && <Info size={14} />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-medium leading-5 text-ink">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 break-words text-xs leading-relaxed text-muted">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              aria-label="关闭提示"
              onClick={() => onDismiss(toast.id)}
              className="-mr-1 -mt-0.5 rounded-md p-1 text-faint transition hover:bg-surface hover:text-ink"
            >
              <X size={13} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
