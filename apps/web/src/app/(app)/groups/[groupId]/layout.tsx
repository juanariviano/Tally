import { Suspense, type ReactNode } from "react";
import { ContentSkeleton } from "@/components/app/app-shell";
import { GroupShell } from "@/components/app/group-shell";
import { GroupProvider } from "@/hooks/use-group";

/**
 * Semua halaman grup berbagi satu set listener (grup, anggota, summary, transfer pending)
 * lewat GroupProvider — tidak ada halaman yang membaca ulang data yang sama.
 * GroupProvider membaca `groupId` dari URL (useParams), jadi dibungkus Suspense.
 */
export default function GroupLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<ContentSkeleton />}>
      <GroupProvider>
        <GroupShell>{children}</GroupShell>
      </GroupProvider>
    </Suspense>
  );
}
