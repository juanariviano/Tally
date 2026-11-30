"use client";

import { BellIcon, LogOutIcon, MailIcon, ShieldAlertIcon, ShieldCheckIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { displayNameSchema } from "@tally/core";
import { GlobalFrame } from "@/components/app/global-frame";
import { GoogleButton } from "@/components/auth/google-button";
import { PageHeader, Panel } from "@/components/layout/page-header";
import { PageTransition } from "@/components/layout/page-transition";
import { Segmented } from "@/components/ui-extra/segmented";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/hooks/use-auth";
import { useOutbox } from "@/hooks/use-outbox";
import { useTheme, type ThemePreference } from "@/hooks/use-theme";
import { continueWithGoogle, logOut, updateUserName } from "@/lib/auth-actions";
import { authErrorMessage } from "@/lib/firebase/auth-errors";
import { disablePush, enablePush, pushStatus, type PushStatus } from "@/lib/messaging";
import { isTrustedDevice, setTrustedDevice } from "@/lib/trusted-device";

const PUSH_COPY: Record<PushStatus, string> = {
  enabled: "Aktif di perangkat ini.",
  disabled: "Nyalakan untuk menerima pengingat transfer di perangkat ini.",
  denied: "Notifikasi diblokir di pengaturan peramban. Izinkan dulu untuk Tally.",
  unsupported: "Peramban ini belum mendukung notifikasi web. Di iPhone, tambahkan Tally ke Layar Utama dulu.",
  unconfigured: "Notifikasi belum dikonfigurasi di server (kunci VAPID belum diisi).",
};

export default function AccountPage() {
  const { user, refreshUser } = useAuth();
  const { items } = useOutbox();
  const { theme, setTheme } = useTheme();
  const [name, setName] = useState(user?.displayName ?? "");
  const [busy, setBusy] = useState<string | null>(null);
  const [push, setPush] = useState<PushStatus | null>(null);
  const [confirmLogout, setConfirmLogout] = useState(false);

  useEffect(() => {
    pushStatus().then(setPush).catch(() => setPush("unsupported"));
  }, [user?.uid]);

  if (!user) return null;
  const isGuest = user.isAnonymous;
  const hasDrafts = items.length > 0;
  const providers = user.providerData.map((p) => p.providerId);

  async function saveName() {
    const parsed = displayNameSchema.safeParse(name);
    if (!parsed.success) return toast.error(parsed.error.issues[0]?.message ?? "Nama tidak valid.");
    setBusy("name");
    try {
      await updateUserName(parsed.data);
      await refreshUser();
      toast.success("Nama disimpan. Nama di tiap grup bisa diubah di halaman Anggota.");
    } catch {
      toast.error("Gagal menyimpan nama.");
    } finally {
      setBusy(null);
    }
  }

  async function linkGoogle() {
    setBusy("google");
    try {
      await continueWithGoogle();
      await refreshUser();
      toast.success("Akun terhubung ke Google. Grupmu aman.");
    } catch (error) {
      toast.error(authErrorMessage(error));
    } finally {
      setBusy(null);
    }
  }

  async function togglePush(on: boolean) {
    setBusy("push");
    try {
      setPush(on ? await enablePush() : await disablePush());
    } catch {
      toast.error("Gagal mengubah notifikasi.");
    } finally {
      setBusy(null);
    }
  }

  function toggleTrustedDevice(trusted: boolean) {
    try {
      setTrustedDevice(trusted);
      window.location.reload();
    } catch {
      toast.error("Pengaturan perangkat tidak bisa disimpan di peramban ini.");
    }
  }

  async function signOutAccount() {
    if (busy === "logout") return;
    setBusy("logout");
    try {
      await logOut();
      window.location.replace("/");
    } catch (error) {
      toast.error(authErrorMessage(error));
      setBusy(null);
    }
  }

  return (
    <GlobalFrame>
      <PageTransition>
        <div className="flex flex-col gap-6">
          <PageHeader title="Akun" subtitle={isGuest ? "Masuk sebagai tamu" : (user.email ?? "Akun Google")} />

          <Panel title="Status akun">
            {isGuest ? (
              <div className="flex flex-col gap-4">
                <p className="flex items-start gap-2 text-sm text-warning-ink">
                  <ShieldAlertIcon className="mt-0.5 size-4 shrink-0" />
                  Akun tamu hanya tersimpan di peramban ini. Hubungkan ke Google atau email supaya grupmu tidak hilang dan bisa
                  dibuka dari perangkat lain.
                </p>
                <GoogleButton onClick={linkGoogle} busy={busy === "google"} label="Hubungkan dengan Google" />
                <Button asChild variant="outline" size="lg">
                  <Link href="/daftar?next=/akun">
                    <MailIcon /> Hubungkan dengan email
                  </Link>
                </Button>
              </div>
            ) : (
              <p className="flex items-center gap-2 text-sm">
                <ShieldCheckIcon className="size-4 text-positive" />
                Terhubung dengan {providers.includes("google.com") ? "Google" : "email"}. Grupmu tersimpan di akun ini.
              </p>
            )}
          </Panel>

          <Panel title="Nama">
            <form
              className="flex flex-col gap-3 sm:flex-row sm:items-end"
              onSubmit={(e) => {
                e.preventDefault();
                void saveName();
              }}
            >
              <div className="flex flex-1 flex-col gap-2">
                <Label htmlFor="account-name">Nama panggilan default</Label>
                <Input id="account-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="nickname" />
              </div>
              <Button type="submit" variant="secondary" disabled={busy === "name" || name.trim() === (user.displayName ?? "")}>
                {busy === "name" && <Spinner />} Simpan
              </Button>
            </form>
          </Panel>

          <Panel title="Notifikasi push">
            <div className="flex items-center justify-between gap-4">
              <p className="flex items-start gap-2 text-sm text-muted-foreground">
                <BellIcon className="mt-0.5 size-4 shrink-0" />
                {push ? PUSH_COPY[push] : "Memeriksa…"}
              </p>
              <Switch
                checked={push === "enabled"}
                disabled={push === null || push === "unsupported" || push === "unconfigured" || busy === "push"}
                onCheckedChange={togglePush}
                aria-label="Notifikasi pengingat"
              />
            </div>
          </Panel>

          <Panel title="Penyimpanan offline">
            <div className="flex items-center justify-between gap-4">
              <div className="flex flex-col gap-1">
                <Label htmlFor="trusted-device">Perangkat tepercaya</Label>
                <p id="trusted-device-help" className="text-sm text-muted-foreground">
                  Simpan data grup dan draf transaksi di perangkat pribadi ini agar bisa dibuka kembali saat offline.
                  {hasDrafts && " Sinkronkan atau hapus draf sebelum mengubah pengaturan ini."}
                </p>
              </div>
              <Switch
                id="trusted-device"
                aria-describedby="trusted-device-help"
                checked={isTrustedDevice()}
                disabled={hasDrafts || busy === "logout"}
                onCheckedChange={toggleTrustedDevice}
              />
            </div>
          </Panel>

          <Panel title="Tampilan">
            <Segmented<ThemePreference>
              ariaLabel="Tema"
              value={theme}
              onChange={setTheme}
              options={[
                { value: "system", label: "Ikuti sistem" },
                { value: "light", label: "Terang" },
                { value: "dark", label: "Gelap" },
              ]}
            />
          </Panel>

          <Button
            variant="ghost"
            className="w-fit text-negative"
            disabled={busy === "logout" || busy === "push"}
            onClick={() => {
              if (isGuest || hasDrafts) setConfirmLogout(true);
              else void signOutAccount();
            }}
          >
            <LogOutIcon /> Keluar
          </Button>
        </div>

        <AlertDialog open={confirmLogout} onOpenChange={setConfirmLogout}>
          <AlertDialogContent>
            <AlertDialogHeader>
            <AlertDialogTitle>{isGuest ? "Keluar dari akun tamu?" : "Keluar dan hapus draf?"}</AlertDialogTitle>
              <AlertDialogDescription>
              {isGuest && "Untuk kembali sebagai tamu, minta tautan klaim baru dari admin. Kamu juga bisa menghubungkan akun ke Google sebelum keluar."}
              {hasDrafts && " Draf transaksi yang belum tersimpan akan dihapus dari perangkat ini."}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Batal</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-white hover:bg-destructive/90"
                onClick={() => void signOutAccount()}
              >
                Tetap keluar
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </PageTransition>
    </GlobalFrame>
  );
}
