"use client";

import { UsersRoundIcon } from "lucide-react";
import { motion } from "motion/react";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { displayNameSchema, type InvitePreview } from "@tally/core";
import { GoogleButton } from "@/components/auth/google-button";
import { EmptyState } from "@/components/feedback/states";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useAuth } from "@/hooks/use-auth";
import { continueWithGoogle, signInAsGuest } from "@/lib/auth-actions";
import { authErrorMessage } from "@/lib/firebase/auth-errors";
import { call, toCallError } from "@/lib/firebase/callable";
import { EASE_OUT } from "@/lib/motion";

export function JoinInvite() {
  const { token } = useParams<{ token: string }>();
  const router = useRouter();
  const { user, ready } = useAuth();
  const [preview, setPreview] = useState<InvitePreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nameInput, setName] = useState<string | null>(null);
  const name = nameInput ?? user?.displayName ?? "";
  const [nameError, setNameError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"guest" | "google" | "join" | null>(null);

  useEffect(() => {
    let cancelled = false;
    call("previewInvite", { token })
      .then((result) => !cancelled && setPreview(result))
      .catch((err) => !cancelled && setError(toCallError(err).message));
    return () => {
      cancelled = true;
    };
  }, [token]);

  const isClaim = Boolean(preview?.memberName);

  async function join(displayName?: string) {
    const result = await call("joinGroup", { token, ...(displayName ? { displayName } : {}) });
    toast.success(result.alreadyMember ? "Kamu sudah anggota grup ini." : `Selamat datang di ${preview?.groupName}!`);
    router.replace(`/groups/${result.groupId}`, { transitionTypes: ["nav-forward"] });
  }

  function validName(): string | null {
    if (isClaim) return preview?.memberName ?? null;
    const parsed = displayNameSchema.safeParse(name);
    if (!parsed.success) {
      setNameError(parsed.error.issues[0]?.message ?? "Isi namamu.");
      return null;
    }
    setNameError(null);
    return parsed.data;
  }

  async function joinAsGuest() {
    const displayName = validName();
    if (!displayName) return;
    setBusy("guest");
    try {
      if (!user) await signInAsGuest(displayName);
      await join(isClaim ? undefined : displayName);
    } catch (err) {
      const message = (err as { code?: string }).code?.startsWith("auth/") ? authErrorMessage(err) : toCallError(err).message;
      toast.error(message);
    } finally {
      setBusy(null);
    }
  }

  async function joinWithGoogle() {
    setBusy("google");
    try {
      await continueWithGoogle();
      const displayName = isClaim ? undefined : (name.trim() || undefined);
      await join(displayName);
    } catch (err) {
      const message = (err as { code?: string }).code?.startsWith("auth/") ? authErrorMessage(err) : toCallError(err).message;
      toast.error(message);
    } finally {
      setBusy(null);
    }
  }

  if (error) {
    return (
      <EmptyState title="Undangan tidak bisa dipakai">
        {error} Minta tautan baru dari admin grupmu.
      </EmptyState>
    );
  }

  if (!preview || !ready) {
    return <span className="block h-80 w-full animate-pulse rounded-card bg-muted" />;
  }

  if (preview.groupStatus === "closed") {
    return <EmptyState title={`${preview.groupName} sudah ditutup`}>Grup ini sudah selesai dan tidak menerima anggota baru.</EmptyState>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: EASE_OUT }}
      className="flex flex-col gap-8"
    >
      <div className="flex flex-col gap-3">
        <p className="text-sm font-medium text-muted-foreground">
          {preview.inviterName ? `${preview.inviterName} mengajakmu bergabung` : "Kamu diundang bergabung"}
        </p>
        <h1 className="text-[1.75rem] leading-tight font-bold tracking-[-0.03em] text-balance">{preview.groupName}</h1>
        <p className="flex items-center gap-2 text-[0.9375rem] text-muted-foreground">
          <UsersRoundIcon className="size-4" /> {preview.memberCount} anggota
        </p>
      </div>

      {isClaim ? (
        <p className="rounded-xl bg-secondary px-4 py-3 text-[0.9375rem] text-secondary-foreground">
          Tautan ini untuk <strong>{preview.memberName}</strong>. Semua catatan atas nama itu akan jadi milikmu setelah
          bergabung.
        </p>
      ) : (
        <Field data-invalid={!!nameError}>
          <FieldLabel htmlFor="join-name">Namamu</FieldLabel>
          <Input
            id="join-name"
            value={name}
            autoComplete="nickname"
            placeholder="mis. Citra"
            onChange={(e) => setName(e.target.value)}
          />
          <FieldDescription>Nama ini yang dilihat teman-temanmu di grup.</FieldDescription>
          <FieldError>{nameError}</FieldError>
        </Field>
      )}

      <div className="flex flex-col gap-3">
        {user && !user.isAnonymous ? (
          <Button size="lg" onClick={() => joinAsGuest()} disabled={busy !== null}>
            {busy && <Spinner />} Gabung sebagai {user.displayName || user.email}
          </Button>
        ) : (
          <>
            <Button size="lg" onClick={joinAsGuest} disabled={busy !== null}>
              {busy === "guest" && <Spinner />}
              {user?.isAnonymous ? "Gabung" : "Gabung tanpa daftar"}
            </Button>
            <GoogleButton onClick={joinWithGoogle} busy={busy === "google"} label="Gabung dengan Google" />
            <p className="text-center text-xs text-muted-foreground">
              Tanpa daftar, aksesmu tersimpan di peramban ini. Kamu bisa menghubungkan Google kapan saja agar tidak hilang.
            </p>
          </>
        )}
      </div>
    </motion.div>
  );
}
