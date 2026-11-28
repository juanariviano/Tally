"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { GoogleButton } from "@/components/auth/google-button";
import { PageTransition } from "@/components/layout/page-transition";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useAuth } from "@/hooks/use-auth";
import { continueWithGoogle, signInWithEmail } from "@/lib/auth-actions";
import { authErrorMessage } from "@/lib/firebase/auth-errors";
import { safeNext } from "@/lib/safe-next";

const schema = z.object({
  email: z.email("Format email tidak valid."),
  password: z.string().min(1, "Isi kata sandi."),
});
type Values = z.infer<typeof schema>;

export default function SignInPage() {
  const router = useRouter();
  const search = useSearchParams();
  const next = safeNext(search.get("next"));
  const { user, ready } = useAuth();
  const [googleBusy, setGoogleBusy] = useState(false);
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: "", password: "" } });
  const { errors, isSubmitting } = form.formState;

  // Sudah masuk dengan akun permanen → langsung lanjut.
  useEffect(() => {
    if (ready && user && !user.isAnonymous) router.replace(next);
  }, [ready, user, next, router]);

  async function google() {
    setGoogleBusy(true);
    try {
      const outcome = await continueWithGoogle();
      if (outcome === "linked") toast.success("Akun tamumu kini terhubung ke Google. Grupmu aman.");
      router.replace(next);
    } catch (error) {
      toast.error(authErrorMessage(error));
    } finally {
      setGoogleBusy(false);
    }
  }

  async function onSubmit(values: Values) {
    try {
      await signInWithEmail(values.email, values.password);
      router.replace(next);
    } catch (error) {
      form.setError("password", { message: authErrorMessage(error) });
    }
  }

  return (
    <PageTransition>
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-2">
          <h1 className="text-[1.75rem] leading-tight font-bold tracking-[-0.03em]">Masuk ke Tally</h1>
          <p className="text-[0.9375rem] text-muted-foreground">
            Lanjutkan catatan patungan grupmu. Teman yang diundang tidak wajib punya akun.
          </p>
        </div>

        {user?.isAnonymous && (
          <p className="rounded-xl bg-warning-soft px-4 py-3 text-sm text-warning-ink">
            Kamu sedang masuk sebagai tamu. Masuk dengan Google di bawah akan menghubungkan akun tamumu, jadi grupmu
            tetap ada.
          </p>
        )}

        <GoogleButton onClick={google} busy={googleBusy} />

        <div className="flex items-center gap-3 text-xs font-medium text-muted-foreground" aria-hidden>
          <span className="h-px flex-1 bg-border" />
          atau dengan email
          <span className="h-px flex-1 bg-border" />
        </div>

        <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
          <Field data-invalid={!!errors.email}>
            <FieldLabel htmlFor="email">Email</FieldLabel>
            <Input
              id="email"
              type="email"
              autoComplete="username"
              inputMode="email"
              spellCheck={false}
              required
              aria-invalid={!!errors.email}
              aria-describedby={errors.email?.message ? "signin-email-error" : undefined}
              {...form.register("email")}
            />
            <FieldError id="signin-email-error">{errors.email?.message}</FieldError>
          </Field>
          <Field data-invalid={!!errors.password}>
            <div className="flex items-center justify-between">
              <FieldLabel htmlFor="password">Kata sandi</FieldLabel>
              <Link transitionTypes={["nav-forward"]} href="/lupa-sandi" className="text-sm font-medium text-primary">
                Lupa?
              </Link>
            </div>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              aria-invalid={!!errors.password}
              aria-describedby={errors.password?.message ? "signin-password-error" : undefined}
              {...form.register("password")}
            />
            <FieldError id="signin-password-error">{errors.password?.message}</FieldError>
          </Field>
          <Button type="submit" size="lg" disabled={isSubmitting} className="mt-2">
            {isSubmitting && <Spinner />}
            Masuk
          </Button>
        </form>

        <p className="text-center text-sm text-muted-foreground">
          Belum punya akun?{" "}
          <Link transitionTypes={["nav-tab"]} href={`/daftar${next !== "/groups" ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-primary">
            Daftar dengan email
          </Link>
        </p>
      </div>
    </PageTransition>
  );
}
