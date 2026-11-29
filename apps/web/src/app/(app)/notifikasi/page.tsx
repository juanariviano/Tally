"use client";

import type { NotificationDoc } from "@tally/core";
import { collection, limit, orderBy, query, type Timestamp } from "firebase/firestore";
import { ChevronRightIcon } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { GlobalFrame } from "@/components/app/global-frame";
import { EmptyState, ErrorBlock, SkeletonLine } from "@/components/feedback/states";
import { PageHeader } from "@/components/layout/page-header";
import { PageTransition } from "@/components/layout/page-transition";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/use-auth";
import { useCollection } from "@/hooks/use-firestore";
import { formatDateTime } from "@/lib/dates";
import { call, toCallError } from "@/lib/firebase/callable";
import { getFirebase } from "@/lib/firebase/client";

export default function NotificationsPage() {
  const { user } = useAuth();
  const uid = user?.uid;
  const inbox = useCollection<NotificationDoc<Timestamp>>(
    uid ? query(collection(getFirebase().db, "users", uid, "notifications"), orderBy("createdAt", "desc"), limit(20)) : null,
    uid ? `notifications:${uid}` : null,
  );

  return (
    <GlobalFrame>
      <PageTransition>
        <PageHeader title="Notifikasi" subtitle="Pengingat transfer dan pembaruan pembayaran." />
        {inbox.loading ? (
          <div aria-busy="true" aria-label="Memuat notifikasi"><SkeletonLine className="h-24 w-full" /></div>
        ) : inbox.error ? (
          <ErrorBlock message="Gagal memuat notifikasi." />
        ) : !inbox.data?.length ? (
          <EmptyState title="Belum ada notifikasi">Pengingat dan perubahan status pembayaran akan muncul di sini.</EmptyState>
        ) : (
          <ul className="divide-y overflow-hidden rounded-card border bg-card">
            {inbox.data.map((notice) => {
              const date = notice.createdAt.toDate();
              return (
                <li key={notice.id}>
                  <Link
                    href={notice.path}
                    onNavigate={() => {
                      if (!notice.readAt) {
                        void call("markNotificationRead", { notificationId: notice.id })
                          .catch((error: unknown) => toast.error(toCallError(error).message));
                      }
                    }}
                    className="flex items-center gap-3 px-4 py-4 hover:bg-muted focus-visible:bg-muted sm:px-5"
                  >
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="wrap-anywhere font-semibold">{notice.title}</span>
                        {!notice.readAt && <Badge variant="secondary">Belum dibaca</Badge>}
                      </div>
                      <p className="wrap-anywhere text-sm text-muted-foreground">{notice.body}</p>
                      <time dateTime={date.toISOString()} className="text-xs text-muted-foreground">{formatDateTime(date)}</time>
                    </div>
                    <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </PageTransition>
    </GlobalFrame>
  );
}
