"use client";

import { ChevronRightIcon, PlusIcon, ShieldAlertIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { GlobalFrame } from "@/components/app/global-frame";
import { EmptyState, ErrorBlock } from "@/components/feedback/states";
import { CreateGroupSheet } from "@/components/groups/create-group-sheet";
import { PageHeader } from "@/components/layout/page-header";
import { PageTransition } from "@/components/layout/page-transition";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { useMyGroups } from "@/hooks/use-my-groups";
import { formatRelative } from "@/lib/dates";
import { listItem } from "@/lib/motion";

export default function GroupsPage() {
  const { user } = useAuth();
  const groups = useMyGroups();
  const [creating, setCreating] = useState(false);
  const isGuest = user?.isAnonymous ?? false;
  const list = groups.data ?? [];
  const needsAction = list.filter((g) => g.status === "open" && g.pendingCount > 0).length;

  return (
    <GlobalFrame>
      <PageTransition>
        <div className="flex flex-col gap-6">
          <PageHeader
            title="Grup saya"
            subtitle={
              list.length === 0
                ? "Satu grup untuk satu kos, satu trip, atau satu acara."
                : needsAction > 0
                  ? `${needsAction} grup masih punya transfer yang belum lunas.`
                  : `${list.length} grup · semua transfer lunas.`
            }
            actions={
              !isGuest && (
                <Button onClick={() => setCreating(true)}>
                  <PlusIcon /> Buat grup
                </Button>
              )
            }
          />

          {isGuest && (
            <div className="flex flex-col gap-3 rounded-card border border-warning-line bg-warning-soft p-5 text-warning-ink">
              <p className="flex items-center gap-2 font-semibold">
                <ShieldAlertIcon className="size-4" /> Kamu masuk sebagai tamu
              </p>
              <p className="text-sm">
                Akun tamu tersimpan di peramban ini saja. Hubungkan ke Google atau email agar grupmu tidak hilang
                saat data peramban dihapus — dan supaya bisa membuat grup sendiri.
              </p>
              <Button asChild variant="outline" size="sm" className="w-fit">
                <Link href="/akun">Hubungkan akun</Link>
              </Button>
            </div>
          )}

          {groups.error && groups.error.code !== "permission-denied" ? (
            <ErrorBlock message="Gagal memuat grup. Periksa koneksimu." onRetry={() => location.reload()} />
          ) : groups.loading && !groups.data ? (
            <div className="flex flex-col gap-3">
              {[0, 1, 2].map((i) => (
                <span key={i} className="block h-20 animate-pulse rounded-card bg-muted" />
              ))}
            </div>
          ) : list.length === 0 ? (
            <EmptyState
              title="Belum ada grup"
              action={
                !isGuest ? (
                  <Button onClick={() => setCreating(true)} size="sm">
                    <PlusIcon /> Buat grup pertama
                  </Button>
                ) : undefined
              }
            >
              Buat grup baru, atau buka tautan undangan dari temanmu untuk bergabung.
            </EmptyState>
          ) : (
            <ul className="flex flex-col gap-3">
              <AnimatePresence initial={false}>
                {list.map((group) => (
                  <motion.li key={group.id} layout variants={listItem} initial="initial" animate="animate" exit="exit">
                    <Link
                      href={`/groups/${group.id}`}
                      transitionTypes={["nav-forward"]}
                      className="flex items-center gap-4 rounded-card border bg-card px-5 py-4 transition-colors hover:bg-accent/40"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-base font-semibold">{group.name}</span>
                        <span className="block text-sm text-muted-foreground">
                          {group.memberCount} anggota · diperbarui {formatRelative(group.updatedAt.toDate())}
                        </span>
                      </span>
                      {group.status === "closed" ? (
                        <Badge variant="neutral">Ditutup</Badge>
                      ) : group.pendingCount > 0 ? (
                        <Badge variant="warning">{group.pendingCount} belum lunas</Badge>
                      ) : null}
                      <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
                    </Link>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </div>
        <CreateGroupSheet open={creating} onOpenChange={setCreating} />
      </PageTransition>
    </GlobalFrame>
  );
}
