"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { PlusIcon, XIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { displayNameSchema, groupNameSchema, LIMITS } from "@tally/core";
import { ResponsiveSheet } from "@/components/layout/responsive-sheet";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useAuth } from "@/hooks/use-auth";
import { call, toCallError } from "@/lib/firebase/callable";
import { newId } from "@/lib/ids";
import { listItem } from "@/lib/motion";

// Skema form memakai skema bersama dari @tally/core (sumber kebenaran yang sama dengan server).
const formSchema = z.object({
  name: groupNameSchema,
  displayName: displayNameSchema,
});
type FormInput = z.input<typeof formSchema>;
type FormOutput = z.output<typeof formSchema>;

export function CreateGroupSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { user } = useAuth();
  const router = useRouter();
  const [friends, setFriends] = useState<string[]>([]);
  const [friendDraft, setFriendDraft] = useState("");
  // Satu ID per pembukaan form: kirim ulang (mis. sinyal putus) tidak membuat grup ganda.
  const [requestId] = useState(() => newId());

  const form = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(formSchema),
    defaultValues: { name: "", displayName: user?.displayName ?? "" },
  });
  const { errors, isSubmitting } = form.formState;

  function addFriend() {
    const name = friendDraft.trim().replace(/\s+/g, " ");
    if (!name) return;
    if (friends.length >= LIMITS.maxFriendNamesOnCreate) return toast.error("Maksimal 20 nama sekaligus.");
    if (friends.some((f) => f.toLowerCase() === name.toLowerCase())) return toast.error("Nama itu sudah ada.");
    setFriends([...friends, name.slice(0, LIMITS.displayNameMax)]);
    setFriendDraft("");
  }

  async function onSubmit(values: FormOutput) {
    try {
      const result = await call("createGroup", {
        clientRequestId: requestId,
        name: values.name,
        displayName: values.displayName,
        friendNames: friends,
      });
      toast.success(`Grup "${values.name}" dibuat`);
      onOpenChange(false);
      router.push(`/groups/${result.groupId}`, { transitionTypes: ["nav-forward"] });
    } catch (error) {
      const err = toCallError(error);
      for (const [field, messages] of Object.entries(err.fieldErrors ?? {})) {
        if (field === "name" || field === "displayName") form.setError(field, { message: messages?.[0] });
      }
      toast.error(err.message);
    }
  }

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Buat grup"
      description="Untuk satu kos, satu trip, atau satu acara. Kamu jadi admin grup ini."
    >
      <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-5 pb-2" noValidate>
        <Field data-invalid={!!errors.name}>
          <FieldLabel htmlFor="group-name">Nama grup</FieldLabel>
          <Input
            id="group-name"
            placeholder="mis. Liburan Bali 2026"
            autoComplete="off"
            required
            aria-invalid={!!errors.name}
            aria-describedby={errors.name?.message ? "group-name-error" : undefined}
            {...form.register("name")}
          />
          <FieldError id="group-name-error">{errors.name?.message}</FieldError>
        </Field>
        <Field data-invalid={!!errors.displayName}>
          <FieldLabel htmlFor="display-name">Namamu di grup ini</FieldLabel>
          <Input
            id="display-name"
            autoComplete="nickname"
            required
            aria-invalid={!!errors.displayName}
            aria-describedby={errors.displayName?.message ? "display-name-error" : undefined}
            {...form.register("displayName")}
          />
          <FieldError id="display-name-error">{errors.displayName?.message}</FieldError>
        </Field>

        <div className="flex flex-col gap-2">
          <label htmlFor="friend-name" className="text-sm font-medium">
            Nama teman <span className="font-normal text-muted-foreground">(opsional)</span>
          </label>
          <div className="flex gap-2">
            <Input
              id="friend-name"
              value={friendDraft}
              placeholder="mis. Budi"
              onChange={(e) => setFriendDraft(e.target.value)}
              onKeyDown={(event) => {
                if (event.key !== "Enter") return;
                // Safari bisa mengakhiri komposisi sebelum mengirim keydown Enter.
                if (event.nativeEvent.isComposing || event.keyCode === 229) return;
                event.preventDefault();
                addFriend();
              }}
            />
            <Button type="button" variant="secondary" size="icon" onClick={addFriend} aria-label="Tambah nama teman">
              <PlusIcon />
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Teman bisa langsung dicatat walau belum punya akun. Nanti mereka mengklaim namanya lewat tautan.
          </p>
          {friends.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              <AnimatePresence initial={false}>
                {friends.map((name) => (
                  <motion.li key={name} layout variants={listItem} initial="initial" animate="animate" exit="exit">
                    <span className="inline-flex h-8 items-center gap-1 rounded-full bg-secondary pr-1 pl-3 text-sm font-medium text-secondary-foreground">
                      {name}
                      <button
                        type="button"
                        aria-label={`Hapus ${name}`}
                        className="flex size-6 items-center justify-center rounded-full hover:bg-accent"
                        onClick={() => setFriends(friends.filter((f) => f !== name))}
                      >
                        <XIcon className="size-3.5" />
                      </button>
                    </span>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </div>

        <Button type="submit" size="lg" disabled={isSubmitting}>
          {isSubmitting && <Spinner />}
          {isSubmitting ? "Membuat…" : "Buat grup"}
        </Button>
      </form>
    </ResponsiveSheet>
  );
}
