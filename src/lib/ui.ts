/** 跨组件复用的 Tailwind class 组合（已纳入 tailwind content 扫描）。 */

export const inputClass =
  "w-full rounded-lg border border-line bg-inset px-3 py-2 text-[13.5px] text-ink placeholder:text-faint transition-colors duration-150 focus:border-accent/60 focus:outline-none focus:ring-2 focus:ring-accent/15 disabled:cursor-not-allowed disabled:opacity-50";

export const labelClass = "mb-1.5 block text-xs font-medium text-muted";

export const btnPrimary =
  "inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-accent px-3.5 text-[13px] font-medium text-white shadow-glow transition duration-150 hover:bg-accent-strong active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100";

export const btnSecondary =
  "inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-3.5 text-[13px] font-medium text-ink transition duration-150 hover:border-line-strong hover:bg-raised active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100";

export const btnGhost =
  "inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg px-3 text-[13px] font-medium text-muted transition duration-150 hover:bg-raised hover:text-ink disabled:cursor-not-allowed disabled:opacity-50";

export const btnDanger =
  "inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-danger px-3.5 text-[13px] font-medium text-white transition duration-150 hover:bg-danger/90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50";

export const btnDangerGhost =
  "inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg px-3 text-[13px] font-medium text-danger transition duration-150 hover:bg-danger-soft disabled:cursor-not-allowed disabled:opacity-50";

export const iconButton =
  "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted transition duration-150 hover:bg-raised hover:text-ink disabled:cursor-not-allowed disabled:opacity-40";

export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}
