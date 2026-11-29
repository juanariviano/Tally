import { cn } from "cn";

/**
 * Tanda Tally: empat garis turus dicoret satu — cara orang Indonesia menghitung "lima"
 * di kertas, dan arti kata "tally" itu sendiri (menghitung).
 */
export function LogoMark({ className, title = "Tally" }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8", className)} role={title ? "img" : undefined} aria-label={title || undefined} aria-hidden={!title || undefined}>
      <rect width="32" height="32" rx="9" className="fill-primary" />
      <g className="stroke-primary-foreground" strokeWidth="2.6" strokeLinecap="round" fill="none">
        <path d="M9.5 9v14M13.5 9v14M17.5 9v14M21.5 9v14" />
        <path d="M6.5 20.5 25.5 11.5" />
      </g>
    </svg>
  );
}

export function Logo({ className, size = "default" }: { className?: string; size?: "default" | "mobile-lg" }) {
  const largeOnMobile = size === "mobile-lg";

  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark className={largeOnMobile ? "max-lg:size-10" : undefined} title="" />
      <span className={cn("text-[1.65rem] leading-none font-extrabold tracking-[-0.04em]", largeOnMobile && "max-lg:text-3xl")}>
        Tally
      </span>
    </span>
  );
}
