"use client";

import { cn } from "cn";
import { BellIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { UNREAD_NOTIFICATION_STATUS_ID, useNotifications } from "@/hooks/use-notifications";

export function UnreadNotificationBadge({ count, className }: { count: number; className?: string }) {
  if (count === 0) return null;
  return (
    <Badge variant="negative" aria-hidden="true" className={cn("pointer-events-none h-5 min-w-5 px-1", className)}>
      {count}
    </Badge>
  );
}

export function NotificationButton({ variant }: { variant: "ghost" | "on-toolbar" }) {
  const pathname = usePathname();
  const { unreadCount } = useNotifications();

  return (
    <Button asChild variant={variant} size="icon-lg" className="relative">
      <Link
        href="/notifikasi"
        aria-label="Notifikasi"
        aria-current={pathname === "/notifikasi" ? "page" : undefined}
        aria-describedby={unreadCount > 0 ? UNREAD_NOTIFICATION_STATUS_ID : undefined}
      >
        <BellIcon aria-hidden />
        <UnreadNotificationBadge count={unreadCount} className="absolute end-0.5 top-0.5" />
      </Link>
    </Button>
  );
}
