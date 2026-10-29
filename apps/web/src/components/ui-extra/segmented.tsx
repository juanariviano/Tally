"use client";

import { cn } from "cn";
import { motion } from "motion/react";
import { useId } from "react";
import { SPRING_SNAPPY } from "@/lib/motion";

/**
 * Kontrol segmen (radio group). Latar opsi aktif "meluncur" ke opsi baru (layoutId),
 * jadi mata mengikuti satu objek. Bisa digeser horizontal bila tidak muat di ponsel.
 */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
  className,
}: {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
  ariaLabel: string;
  className?: string;
}) {
  const id = useId();
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn("scrollbar-none -mx-1 flex overflow-x-auto px-1", className)}
    >
      <div className="flex min-w-full gap-0.5 rounded-xl bg-muted p-[3px]">
        {options.map((option) => {
          const active = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(option.value)}
              className={cn(
                "relative h-10 min-w-0 flex-1 shrink-0 rounded-[9px] px-2 text-[0.8125rem] font-semibold whitespace-nowrap transition-colors sm:px-3.5 sm:text-sm",
                active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {active && (
                <motion.span
                  layoutId={`segment-${id}`}
                  transition={SPRING_SNAPPY}
                  className="absolute inset-0 rounded-[9px] bg-card shadow-sm ring-1 ring-border"
                />
              )}
              <span className="relative">{option.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
