"use client";

import { sendPasswordResetEmail } from "firebase/auth";
import { MailCheckIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { PageTransition } from "@/components/layout/page-transition";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { authErrorMessage } from "@/lib/firebase/auth-errors";
import { getFirebase } from "@/lib/firebase/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await sendPasswordResetEmail(getFirebase().auth, email.trim());
      setSent(true);
    } catch (err) {
      // Pesan sama untuk email terdaftar/tidak, kecuali format salah (hindari bocor daftar akun).
      if ((err as { code?: string }).code === "auth/invalid-email") setError(authErrorMessage(err));
      else setSent(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageTransition>
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-2">
          <h1 className="text-[1.75rem] leading-tight font-bold tracking-[-0.03em]">Atur ulang kata sandi</h1>
          <p className="text-[0.9375rem] text-muted-foreground">Kami kirim tautan untuk membuat kata sandi baru ke emailmu.</p>
        </div>
        {sent ? (
          <div className="flex flex-col gap-4 rounded-card border bg-card p-5">
            <MailCheckIcon className="size-6 text-positive" />
            <p className="text-[0.9375rem]">
              Bila <strong>{email}</strong> terdaftar, tautan pengaturan ulang sudah dikirim. Cek juga folder spam.
            </p>
            <Button asChild variant="secondary" className="w-fit">
              <Link transitionTypes={["nav-back"]} href="/masuk">Kembali ke halaman masuk</Link>
            </Button>
          </div>
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
            <Field data-invalid={!!error}>
              <FieldLabel htmlFor="reset-email">Email</FieldLabel>
              <Input
                id="reset-email"
                type="email"
                required
                autoComplete="email"
                spellCheck={false}
                value={email}
                aria-invalid={!!error}
                aria-describedby={error ? "reset-email-error" : undefined}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError(null);
                }}
              />
              <FieldError id="reset-email-error">{error}</FieldError>
            </Field>
            <Button type="submit" size="lg" disabled={busy || !email.includes("@")}>
              {busy && <Spinner />} Kirim tautan
            </Button>
          </form>
        )}
      </div>
    </PageTransition>
  );
}
