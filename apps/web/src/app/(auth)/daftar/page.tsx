"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { displayNameSchema } from "@tally/core";
import { GoogleButton } from "@/components/auth/google-button";
import { PageTransition } from "@/components/layout/page-transition";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useAuth } from "@/hooks/use-auth";
import { continueWithGoogle, registerWithEmail } from "@/lib/auth-actions";
import { authErrorCode, authErrorMessage } from "@/lib/firebase/auth-errors";
import { safeNext } from "@/lib/safe-next";

const schema = z.object({
  name: displayNameSchema,
  email: z.email("Format email tidak valid."),
  password: z.string().min(8, "Kata sandi minimal 8 karakter."),
});
type FormIn = z.input<typeof schema>;
type FormOut = z.output<typeof schema>;

export default function SignUpPage() {
  const router = useRouter();
  const search = useSearchParams();
  const next = safeNext(search.get("next"));
  const { user } = useAuth();
  const [googleBusy, setGoogleBusy] = useState(false);
  const form = useForm<FormIn, unknown, FormOut>({
    resolver: zodResolver(schema),
    defaultValues: { name: user?.displayName ?? "", email: "", password: "" },
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: FormOut) {
    try {
      const outcome = await registerWithEmail(values.name, values.email, values.password);
      toast.success(outcome === "linked" ? "Akun tamumu kini terhubung ke email ini." : "Akun dibuat. Selamat datang!");
      router.replace(next);
    } catch (error) {
      const field = authErrorCode(error) === "auth/weak-password" ? "password" : "email";
      form.setError(field, { message: authErrorMessage(error) });
    }
  }

  async function google() {
    setGoogleBusy(true);
    try {
      await continueWithGoogle();
      router.replace(next);
    } catch (error) {
      toast.error(authErrorMessage(error));
    } finally {
      setGoogleBusy(false);
    }
  }

  return (
    <PageTransition>
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-2">
          <h1 className="text-[1.75rem] leading-tight font-bold tracking-[-0.03em]">Buat akun</h1>
          <p className="text-[0.9375rem] text-muted-foreground">
            {user?.isAnonymous
              ? "Akun tamumu akan dihubungkan ke email ini — semua grupmu tetap ada."
              : "Akun dibutuhkan untuk membuat grup. Untuk ikut grup teman, cukup buka tautan undangannya."}
          </p>
        </div>

        <GoogleButton onClick={google} busy={googleBusy} label="Daftar dengan Google" />

        <div className="flex items-center gap-3 text-xs font-medium text-muted-foreground" aria-hidden>
          <span className="h-px flex-1 bg-border" />
          atau dengan email
          <span className="h-px flex-1 bg-border" />
        </div>

        <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
          <Field data-invalid={!!errors.name}>
            <FieldLabel htmlFor="signup-name">Nama panggilan</FieldLabel>
            <Input
              id="signup-name"
              autoComplete="nickname"
              required
              aria-invalid={!!errors.name}
              aria-describedby={errors.name?.message ? "signup-name-error" : undefined}
              {...form.register("name")}
            />
            <FieldError id="signup-name-error">{errors.name?.message}</FieldError>
          </Field>
          <Field data-invalid={!!errors.email}>
            <FieldLabel htmlFor="signup-email">Email</FieldLabel>
            <Input
              id="signup-email"
              type="email"
              autoComplete="username"
              inputMode="email"
              spellCheck={false}
              required
              aria-invalid={!!errors.email}
              aria-describedby={errors.email?.message ? "signup-email-error" : undefined}
              {...form.register("email")}
            />
            <FieldError id="signup-email-error">{errors.email?.message}</FieldError>
          </Field>
          <Field data-invalid={!!errors.password}>
            <FieldLabel htmlFor="signup-password">Kata sandi</FieldLabel>
            <Input
              id="signup-password"
              type="password"
              autoComplete="new-password"
              required
              aria-invalid={!!errors.password}
              aria-describedby={errors.password?.message ? "signup-password-error" : "signup-password-hint"}
              {...form.register("password")}
            />
            <FieldDescription id="signup-password-hint">Minimal 8 karakter.</FieldDescription>
            <FieldError id="signup-password-error">{errors.password?.message}</FieldError>
          </Field>
          <Button type="submit" size="lg" disabled={isSubmitting} className="mt-2">
            {isSubmitting && <Spinner />}
            Buat akun
          </Button>
        </form>

        <p className="text-center text-sm text-muted-foreground">
          Sudah punya akun?{" "}
          <Link transitionTypes={["nav-tab"]} href="/masuk" className="font-semibold text-primary">
            Masuk
          </Link>
        </p>
      </div>
    </PageTransition>
  );
}
