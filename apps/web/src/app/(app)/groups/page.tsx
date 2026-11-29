"use client";

import { ArrowUpRightIcon, NotebookIcon, PlusIcon, ShieldAlertIcon } from "lucide-react";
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
  const activeCount = list.filter((group) => group.status === "open").length;
  const needsAction = list.filter((g) => g.status === "open" && g.pendingCount > 0).length;

  return (
    <GlobalFrame>
      <PageTransition>
        <div className="grid items-start gap-7 lg:grid-cols-[minmax(15rem,.65fr)_minmax(0,1.35fr)]">
          <div className="flex flex-col gap-3">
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
                    <PlusIcon data-icon="inline-start" aria-hidden /> Buat grup
                  </Button>
                )
              }
            />

            {list.length > 0 && (
              <dl className="grid grid-cols-3 overflow-hidden rounded-card border bg-card lg:grid-cols-1">
                <div className="flex flex-col gap-1 bg-brand-soft p-3 text-brand-ink sm:p-5 lg:flex-row lg:items-center lg:justify-between">
                  <dt className="text-xs font-semibold sm:text-sm">Total grup</dt>
                  <dd className="font-heading text-3xl font-bold">{list.length}</dd>
                </div>
                <div className="flex flex-col gap-1 border-s p-3 sm:p-5 lg:flex-row lg:items-center lg:justify-between lg:border-s-0 lg:border-t">
                  <dt className="text-xs font-semibold text-muted-foreground sm:text-sm">Grup aktif</dt>
                  <dd className="font-heading text-3xl font-bold">{activeCount}</dd>
                </div>
                <div className="flex flex-col gap-1 border-s p-3 sm:p-5 lg:flex-row lg:items-center lg:justify-between lg:border-s-0 lg:border-t">
                  <dt className="text-xs font-semibold text-muted-foreground sm:text-sm">Perlu transfer</dt>
                  <dd className="font-heading text-3xl font-bold">{needsAction}</dd>
                </div>
              </dl>
            )}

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
          </div>
          <section aria-labelledby="groups-list" className="min-w-0">
            <h2 id="groups-list" className="mb-3 text-lg font-bold">Daftar grup</h2>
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
              <ul className="divide-y divide-border overflow-hidden rounded-card border bg-card">
                <AnimatePresence initial={false}>
                  {list.map((group) => (
                    <motion.li key={group.id} layout variants={listItem} initial="initial" animate="animate" exit="exit">
                      <Link
                        href={`/groups/${group.id}`}
                        transitionTypes={["nav-forward"]}
                        className="group grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-3.5 py-4 transition-colors hover:bg-accent focus-visible:-outline-offset-2 sm:gap-x-4 sm:px-5"
                      >
                        <span className="flex size-11 items-center justify-center rounded-xl bg-brand-soft text-brand-ink">
                          <NotebookIcon size={23} aria-hidden />
                        </span>
                        <span className="flex w-full min-w-0 flex-1 flex-col gap-1">
                          <span className="block font-heading text-xl leading-tight font-bold tracking-tight wrap-anywhere">{group.name}</span>
                          <span className="block text-sm text-muted-foreground">
                            {group.memberCount} anggota · diperbarui {formatRelative(group.updatedAt.toDate())}
                          </span>
                        </span>
                        <ArrowUpRightIcon aria-hidden className="size-5 text-muted-foreground group-hover:text-primary motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5" />
                        <span className="col-start-2 justify-self-start">
                          {group.status === "closed" ? (
                          <Badge variant="neutral">Ditutup</Badge>
                        ) : group.pendingCount > 0 ? (
                          <Badge variant="warning">{group.pendingCount} belum lunas</Badge>
                        ) : <Badge variant="neutral">Grup aktif</Badge>}
                        </span>
                      </Link>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            )}
          </section>
        </div>
        <CreateGroupSheet open={creating} onOpenChange={setCreating} />
      </PageTransition>
    </GlobalFrame>
  );
}
