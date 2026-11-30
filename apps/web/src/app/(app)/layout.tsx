import { Suspense, type ReactNode } from "react";
import { AppShell, AppShellSkeleton } from "@/components/app/app-shell";
import { NotificationsProvider } from "@/hooks/use-notifications";

/**
 * Area aplikasi. Data grup dibaca di klien lewat listener Firestore (realtime + offline),
 * jadi layout server hanya menyiapkan Suspense: Next mengirim kerangka statis lebih dulu,
 * lalu komponen klien (yang membaca URL & sesi login) mengisi isinya.
 */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<AppShellSkeleton />}>
      <NotificationsProvider>
        <AppShell>{children}</AppShell>
      </NotificationsProvider>
    </Suspense>
  );
}
