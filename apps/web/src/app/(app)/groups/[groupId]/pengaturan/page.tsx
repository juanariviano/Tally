"use client";

import { ImageOffIcon, LockIcon, Trash2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { canCloseGroup, groupNameSchema } from "@tally/core";
import { PageHeader, Panel } from "@/components/layout/page-header";
import { PageTransition } from "@/components/layout/page-transition";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { useGroup } from "@/hooks/use-group";
import { call, toCallError } from "@/lib/firebase/callable";

const INTERVALS = [
  { value: "0", label: "Mati" },
  { value: "1", label: "Setiap hari" },
  { value: "2", label: "Setiap 2 hari" },
  { value: "3", label: "Setiap 3 hari" },
  { value: "7", label: "Seminggu sekali" },
  { value: "14", label: "Dua minggu sekali" },
];

const DELETE_CLOSED_ONLY = "Grup hanya bisa dihapus setelah ditutup.";

export default function GroupSettingsPage() {
  const router = useRouter();
  const { groupId, group, isAdmin, summary } = useGroup();
  const [name, setName] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showDeleteNotice, setShowDeleteNotice] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  if (!group || !summary) return <span className="block h-96 animate-pulse rounded-card bg-muted" />;
  const editable = isAdmin && group.status === "open";
  const closeCheck = canCloseGroup(group, summary);

  async function saveName() {
    const parsed = groupNameSchema.safeParse(name ?? "");
    if (!parsed.success) return toast.error(parsed.error.issues[0]?.message ?? "Nama tidak valid.");
    setBusy("name");
    try {
      await call("updateGroup", { groupId, name: parsed.data });
      toast.success("Nama grup disimpan");
      setName(null);
    } catch (error) {
      toast.error(toCallError(error).message);
    } finally {
      setBusy(null);
    }
  }

  async function saveInterval(value: string) {
    setBusy("interval");
    try {
      await call("updateGroup", { groupId, reminderIntervalDays: Number(value) });
      toast.success(value === "0" ? "Pengingat otomatis dimatikan" : "Jadwal pengingat disimpan");
    } catch (error) {
      toast.error(toCallError(error).message);
    } finally {
      setBusy(null);
    }
  }

  async function closeGroup() {
    setBusy("close");
    try {
      await call("closeGroup", { groupId });
      toast.success("Grup ditutup dan foto bukti bayar dihapus. Terima kasih sudah rapi!");
    } catch (error) {
      toast.error(toCallError(error).message);
    } finally {
      setBusy(null);
      setConfirmClose(false);
    }
  }

  async function deleteGroup() {
    setBusy("delete");
    setDeleteError(null);
    try {
      await call("deleteGroup", { groupId });
      toast.success("Grup sudah dihapus.");
      router.replace("/groups", { transitionTypes: ["nav-back"] });
    } catch (error) {
      setDeleteError(toCallError(error).message);
      setBusy(null);
    }
  }

  const closeReason = !closeCheck.ok
    ? {
        already_closed: "Grup ini sudah ditutup.",
        pending_transfers: `Masih ada ${group.pendingCount} transfer yang belum lunas.`,
        unsettled_balances: "Masih ada saldo yang belum di-settle. Lakukan settle up dulu.",
      }[closeCheck.reason]
    : null;

  return (
    <PageTransition>
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
        <PageHeader
          title="Pengaturan grup"
          subtitle={isAdmin ? "Hanya admin yang bisa mengubah pengaturan ini." : "Hanya admin yang bisa mengubah pengaturan grup."}
          back={{ href: `/groups/${groupId}`, label: "Ringkasan" }}
        />

        <Panel title="Nama grup">
          <form
            className="flex flex-col gap-3 sm:flex-row"
            onSubmit={(e) => {
              e.preventDefault();
              void saveName();
            }}
          >
            <Label htmlFor="group-name" className="sr-only">
              Nama grup
            </Label>
            <Input
              id="group-name"
              value={name ?? group.name}
              disabled={!editable}
              onChange={(e) => setName(e.target.value)}
              className="flex-1"
            />
            {editable && (
              <Button type="submit" variant="secondary" disabled={name === null || name.trim() === group.name || busy === "name"}>
                {busy === "name" && <Spinner />} Simpan
              </Button>
            )}
          </form>
        </Panel>

        <Panel title="Pengingat otomatis">
          <div className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">
              Pengingat muncul di Tally sekitar pukul 09.00 WIB untuk transfer yang belum dibayar.
              Anggota bisa mengaktifkan push di halaman Akun.
            </p>
            <Select value={String(group.reminderIntervalDays)} onValueChange={saveInterval} disabled={!editable || busy === "interval"}>
              <SelectTrigger className="w-full sm:w-64" aria-label="Frekuensi pengingat">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {INTERVALS.map((i) => (
                  <SelectItem key={i.value} value={i.value}>
                    {i.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </Panel>

        <Panel title="Tutup grup">
          <div className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">
              Menutup grup mengunci semua catatan. Grup hanya bisa ditutup bila semua saldo sudah di-settle dan semua transfer
              lunas.
            </p>
            <p className="flex items-start gap-2 text-sm text-muted-foreground">
              <ImageOffIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
              Saat grup ditutup, semua foto bukti bayar dihapus permanen agar penyimpanan tidak penuh. Riwayat transaksi dan
              transfer tetap tersimpan.
            </p>
            {closeReason && (
              <p className="flex items-center gap-2 rounded-xl bg-muted px-4 py-3 text-sm">
                <LockIcon className="size-4 shrink-0 text-muted-foreground" /> {closeReason}
              </p>
            )}
            {isAdmin && group.status === "open" && (
              <Button variant="destructive" className="w-fit" disabled={!closeCheck.ok} onClick={() => setConfirmClose(true)}>
                Tutup grup
              </Button>
            )}
          </div>
        </Panel>

        {isAdmin && (
          <Panel title="Hapus grup">
            <div className="flex flex-col gap-3">
              <p className="text-sm text-muted-foreground">
                Hapus permanen grup yang sudah ditutup beserta riwayatnya untuk semua anggota.
              </p>
              <AlertDialog
                open={confirmDelete}
                onOpenChange={(open) => {
                  if (busy === "delete") return;
                  if (open && group.status !== "closed") {
                    setShowDeleteNotice(true);
                    return;
                  }
                  setDeleteError(null);
                  setConfirmDelete(open);
                }}
              >
                <AlertDialogTrigger asChild>
                  <Button variant="destructive" className="w-fit" disabled={busy !== null}>
                    <Trash2Icon aria-hidden /> Hapus grup
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle className="wrap-anywhere">Hapus “{group.name}”?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Grup beserta transaksi, transfer, dan undangannya akan dihapus untuk semua anggota. Tindakan ini
                      tidak bisa dibatalkan.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  {deleteError && <p role="alert" className="text-sm text-negative">{deleteError}</p>}
                  <AlertDialogFooter>
                    <AlertDialogCancel disabled={busy === "delete"}>Batal</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={(event) => {
                        event.preventDefault();
                        if (busy !== "delete") void deleteGroup();
                      }}
                      variant="destructive"
                      disabled={busy === "delete"}
                    >
                      {busy === "delete" ? <><Spinner /> Menghapus…</> : "Hapus permanen"}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
              {showDeleteNotice && group.status !== "closed" && (
                <p role="alert" className="flex items-center gap-2 rounded-xl bg-warning-soft px-4 py-3 text-sm text-warning-ink">
                  <LockIcon className="size-4 shrink-0" aria-hidden /> {DELETE_CLOSED_ONLY}
                </p>
              )}
            </div>
          </Panel>
        )}
      </div>

      <AlertDialog open={confirmClose} onOpenChange={setConfirmClose}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Tutup “{group.name}”?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="flex flex-col gap-3">
                <p>
                  Setelah ditutup, transaksi baru tidak bisa ditambahkan dan catatan tidak bisa diubah. Riwayat transaksi dan
                  transfer tetap bisa dilihat semua anggota.
                </p>
                <p className="flex items-start gap-2 rounded-xl bg-muted px-4 py-3 text-left text-foreground">
                  <ImageOffIcon className="mt-0.5 size-4 shrink-0 text-negative" aria-hidden />
                  <span>
                    <strong className="font-semibold">Semua foto bukti bayar akan dihapus permanen</strong> dan tidak bisa
                    dikembalikan. Simpan dulu bukti yang masih kamu perlukan.
                  </span>
                </p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                void closeGroup();
              }}
              variant="destructive"
              disabled={busy === "close"}
            >
              {busy === "close" && <Spinner />} Tutup grup
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageTransition>
  );
}
