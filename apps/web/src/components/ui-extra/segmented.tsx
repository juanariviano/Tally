"use client";

import { cn } from "cn";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

/** Kontrol pilihan tunggal dengan label yang bisa turun baris saat ruang terbatas. */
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
  return (
    <ToggleGroup
      type="single"
      role="radiogroup"
      aria-label={ariaLabel}
      value={value}
      onValueChange={(next) => {
        const option = options.find((item) => item.value === next);
        if (option) onChange(option.value);
      }}
      className={cn("w-full min-w-0 flex-wrap items-stretch gap-1 rounded-xl bg-muted p-1", className)}
    >
      {options.map(({ value: optionValue, label }) => (
        <ToggleGroupItem
          key={optionValue}
          value={optionValue}
          className="h-auto min-h-11 min-w-11 max-w-full flex-auto rounded-lg border border-transparent px-2 py-1.5 text-center text-[0.8125rem] leading-tight font-semibold whitespace-normal text-muted-foreground transition-colors data-[state=on]:border-border data-[state=on]:bg-card data-[state=on]:text-foreground data-[state=on]:shadow-xs"
        >
          <span className="min-w-0 [overflow-wrap:anywhere]">{label}</span>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
