"use client";

import { cn } from "cn";
import { forwardRef, type ComponentProps } from "react";
import { groupThousands } from "@tally/core";

/**
 * Input nominal rupiah: hanya digit (keyboard angka di ponsel), ditampilkan dengan
 * pemisah ribuan saat diketik ("288.750"). Nilai yang disimpan = string digit polos.
 */
export const AmountInput = forwardRef<
  HTMLInputElement,
  Omit<ComponentProps<"input">, "value" | "onChange" | "size"> & {
    value: string;
    onValueChange: (digits: string) => void;
    size?: "md" | "lg";
  }
>(function AmountInput({ value, onValueChange, className, size = "md", ...props }, ref) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-lg border border-input bg-card px-3.5 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 aria-invalid:border-destructive",
        size === "lg" ? "h-16" : "h-11",
        className,
      )}
    >
      <span className={cn("font-semibold text-muted-foreground", size === "lg" ? "text-xl" : "text-base")}>Rp</span>
      <input
        ref={ref}
        inputMode="numeric"
        autoComplete="off"
        enterKeyHint="next"
        className={cn(
          "money min-w-0 flex-1 bg-transparent font-semibold outline-none placeholder:text-muted-foreground/60",
          size === "lg" ? "text-[1.875rem] tracking-[-0.02em]" : "text-base",
        )}
        value={value ? groupThousands(Number(value)) : ""}
        onChange={(event) => onValueChange(event.target.value.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 15))}
        {...props}
      />
    </div>
  );
});

export function digitsToAmount(digits: string): number {
  return digits ? Number(digits) : 0;
}
