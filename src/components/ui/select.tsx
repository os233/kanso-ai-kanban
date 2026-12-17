"use client";

import { ChevronDown } from "lucide-react";

import { cn } from "@/lib/ui";

export interface SelectOption<T extends string> {
  value: T;
  label: string;
}

interface SelectProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: Array<SelectOption<T>>;
  ariaLabel: string;
  className?: string;
  disabled?: boolean;
  id?: string;
}

/** 统一风格的原生下拉选择（保留移动端原生体验与键盘可访问性）。 */
export function Select<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
  className,
  disabled,
  id,
}: SelectProps<T>) {
  return (
    <div className={cn("relative", className)}>
      <select
        id={id}
        aria-label={ariaLabel}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value as T)}
        className="h-full w-full cursor-pointer appearance-none rounded-lg border border-line bg-inset py-2 pl-3 pr-8 text-[13px] text-ink transition-colors duration-150 hover:border-line-strong focus:border-accent/60 focus:outline-none focus:ring-2 focus:ring-accent/15 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown
        size={14}
        aria-hidden
        className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-faint"
      />
    </div>
  );
}
