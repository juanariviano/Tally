import { cn } from "cn";
import { ChevronLeftIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Judul layar menyebut tujuan halaman. Baris kedua opsional berisi temuan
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
    <header className={cn("flex flex-col gap-2.5 pb-4", className)}>
      {back && (
        <Link
          href={back.href}
          transitionTypes={["nav-back"]}
          className="-ml-2 inline-flex min-h-12 w-fit items-center gap-1 rounded-full px-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground lg:min-h-11"
        >
          <ChevronLeftIcon className="size-4" />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="font-heading text-[2.75rem] leading-none font-bold tracking-[-0.065em] text-balance wrap-anywhere lg:text-[clamp(2.5rem,2rem+1.6vw,3.75rem)]">
            {title}
          </h1>
          {subtitle && <p className="text-base text-muted-foreground wrap-anywhere lg:text-[0.9375rem]">{subtitle}</p>}
        </div>
        {actions && (
          <div className="flex shrink-0 items-center gap-2 max-lg:max-w-full max-lg:flex-wrap max-lg:[&_[data-slot=button]]:h-auto max-lg:[&_[data-slot=button]]:min-h-12">
            {actions}
          </div>
        )}
      </div>
    </header>
  );
}

/** Panel untuk satu kelompok data atau bidang formulir. */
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
        <div className="flex items-center justify-between gap-3 px-5 pt-5">
          {title && <h2 className="text-base font-bold tracking-tight">{title}</h2>}
          {action}
        </div>
      )}
      <div className={cn("px-5 pt-3 pb-5", !title && !action && "pt-5", bodyClassName)}>{children}</div>
    </section>
  );
}
