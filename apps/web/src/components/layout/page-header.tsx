import { cn } from "cn";
import { ChevronLeftIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Judul layar: kata benda, 24px/700 (bukan sapaan). Baris kedua opsional berisi temuan
 * atau cakupan data. Aksi utama di kanan judul.
 */
export function PageHeader({
  title,
  subtitle,
  back,
  actions,
  className,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  back?: { href: string; label: string };
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("flex flex-col gap-3", className)}>
      {back && (
        <Link
          href={back.href}
          transitionTypes={["nav-back"]}
          className="-ml-2 inline-flex h-9 w-fit items-center gap-1 rounded-full px-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <ChevronLeftIcon className="size-4" />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-2xl leading-tight font-bold tracking-[-0.02em] text-balance">{title}</h1>
          {subtitle && <p className="text-[0.9375rem] text-muted-foreground">{subtitle}</p>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}

/** Kartu datar: putih, radius 20px, garis 1px, tanpa bayangan (gaya pastel-consumer). */
export function Panel({
  title,
  action,
  children,
  className,
  bodyClassName,
}: {
  title?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("rounded-card border bg-card text-card-foreground", className)}>
      {(title || action) && (
        <div className="flex items-center justify-between gap-3 px-5 pt-4">
          {title && <h2 className="text-base font-semibold">{title}</h2>}
          {action}
        </div>
      )}
      <div className={cn("px-5 pt-3 pb-5", !title && !action && "pt-5", bodyClassName)}>{children}</div>
    </section>
  );
}
