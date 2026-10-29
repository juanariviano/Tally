import { cn } from "cn";

/**
 * Tanda Tally: empat garis turus dicoret satu — cara orang Indonesia menghitung "lima"
 * di kertas, dan arti kata "tally" itu sendiri (menghitung).
 */
export function LogoMark({ className, title = "Tally" }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8", className)} role="img" aria-label={title}>
      <rect width="32" height="32" rx="9" className="fill-primary" />
      <g className="stroke-primary-foreground" strokeWidth="2.6" strokeLinecap="round" fill="none">
        <path d="M9.5 9v14M13.5 9v14M17.5 9v14M21.5 9v14" />
        <path d="M6.5 20.5 25.5 11.5" />
      </g>
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark className="size-8" title="" />
      <span className="text-[1.375rem] leading-none font-extrabold tracking-[-0.04em]">Tally</span>
    </span>
  );
}
