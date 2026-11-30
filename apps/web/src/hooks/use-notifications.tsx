"use client";

import type { NotificationDoc } from "@tally/core";
import { collection, limit, orderBy, query, type Timestamp } from "firebase/firestore";
import { createContext, use, useMemo, type ReactNode } from "react";
import { getFirebase } from "@/lib/firebase/client";
import { useAuth } from "./use-auth";
import { useCollection, type SnapshotState, type WithId } from "./use-firestore";

type Inbox = Pick<SnapshotState<WithId<NotificationDoc<Timestamp>>[] | undefined>, "data" | "error" | "loading">;
const NotificationsContext = createContext<(Inbox & { unreadCount: number }) | null>(null);
export const UNREAD_NOTIFICATION_STATUS_ID = "unread-notifications";

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const uid = user?.uid;
  const { data, error, loading } = useCollection<NotificationDoc<Timestamp>>(
    uid ? query(collection(getFirebase().db, "users", uid, "notifications"), orderBy("createdAt", "desc"), limit(20)) : null,
    uid ? `notifications:${uid}` : null,
  );

  const value = useMemo(() => ({
    data,
    error,
    loading,
    unreadCount: data?.filter((notice) => !notice.readAt).length ?? 0,
  }), [data, error, loading]);

  return (
    <NotificationsContext value={value}>
      <span id={UNREAD_NOTIFICATION_STATUS_ID} role="status" aria-atomic="true" className="sr-only">
        {value.unreadCount > 0 ? `${value.unreadCount} notifikasi belum dibaca` : ""}
      </span>
      {children}
    </NotificationsContext>
  );
}

export function useNotifications() {
  const context = use(NotificationsContext);
  if (!context) throw new Error("useNotifications harus dipakai di dalam <NotificationsProvider>.");
  return context;
}
