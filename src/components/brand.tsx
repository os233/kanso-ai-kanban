import { cn } from "@/lib/ui";

interface BrandMarkProps {
  className?: string;
}

/** 产品标识：Kanso（简素）——克制的几何 K 字标记。 */
export function BrandMark({ className }: BrandMarkProps) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] bg-gradient-to-br from-[#7f8dff] via-[#6675f5] to-[#4d59d8] text-white shadow-[0_6px_18px_-6px_rgba(110,124,255,0.9)]",
        className,
      )}
    >
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <path d="M7 6.5v11" />
        <path d="M12.2 6.5 7.6 12l4.9 5.5" />
        <path d="M15.4 8.5h2.8M15.4 12h2.8M15.4 15.5h1.8" opacity="0.85" />
      </svg>
    </span>
  );
}
