"use client";

import { X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/ui";

interface ModalProps {
  children: ReactNode;
  onClose: () => void;
  labelledBy?: string;
  className?: string;
  closeOnBackdrop?: boolean;
}

/** 通用居中弹窗：Portal 渲染、Esc 关闭、锁定背景滚动。 */
export function Modal({ children, onClose, labelledBy, className, closeOnBackdrop = true }: ModalProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [mounted, onClose]);

  if (!mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-6">
      <div
        aria-hidden
        className="absolute inset-0 animate-fade-in bg-black/60 backdrop-blur-[3px]"
        onClick={closeOnBackdrop ? onClose : undefined}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className={cn(
          "relative z-10 w-full animate-scale-in overflow-hidden rounded-2xl border border-line bg-surface shadow-panel",
          className,
        )}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}

interface ModalCloseButtonProps {
  onClick: () => void;
  disabled?: boolean;
  label?: string;
}

export function ModalCloseButton({ onClick, disabled, label = "关闭" }: ModalCloseButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-faint transition hover:bg-raised hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
    >
      <X size={16} />
    </button>
  );
}
