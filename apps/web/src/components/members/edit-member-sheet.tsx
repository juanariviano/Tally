"use client";

import { PlusIcon, Trash2Icon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { LIMITS, PAYMENT_PROVIDERS, paymentMethodSchema, whatsAppPhoneSchema, type PaymentMethod } from "@tally/core";
import { ResponsiveSheet } from "@/components/layout/responsive-sheet";
import { Segmented } from "@/components/ui-extra/segmented";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import type { Member } from "@/hooks/use-group";
import { call, toCallError } from "@/lib/firebase/callable";
import { listItem } from "@/lib/motion";

interface MethodRow extends PaymentMethod {
  key: string;
}

/** Ubah profil grup, rekening penerima, dan nomor WhatsApp opsional. */
export function EditMemberSheet({
  groupId,
  member,
  canEditPayment,
  canEditWhatsApp,
  open,
  onOpenChange,
}: {
  groupId: string;
  member: Member;
  canEditPayment: boolean;
  canEditWhatsApp: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [name, setName] = useState(member.displayName);
  const [phone, setPhone] = useState(member.whatsAppPhone ? `+${member.whatsAppPhone}` : "");
  const [phoneError, setPhoneError] = useState("");
  const phoneInput = useRef<HTMLInputElement>(null);
  const [methods, setMethods] = useState<MethodRow[]>(
    member.paymentMethods.map((m, i) => ({ ...m, key: `${i}-${m.provider}` })),
  );
  const [busy, setBusy] = useState(false);

  function update(key: string, patch: Partial<PaymentMethod>) {
    setMethods((rows) => rows.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  }

  async function save() {
    const parsedPhone = whatsAppPhoneSchema.nullable().safeParse(phone.trim() || null);
    if (canEditWhatsApp && !parsedPhone.success) {
      setPhoneError(parsedPhone.error.issues[0]?.message ?? "Periksa nomor WhatsApp.");
      phoneInput.current?.focus();
      return;
    }

    const cleaned: PaymentMethod[] = [];
    for (const row of methods) {
      if (!row.provider.trim() && !row.accountNumber.trim()) continue;
      const parsed = paymentMethodSchema.safeParse({
        kind: row.kind,
        provider: row.provider,
        accountNumber: row.accountNumber,
        ...(row.accountName?.trim() ? { accountName: row.accountName } : {}),
      });
      if (!parsed.success) return toast.error(parsed.error.issues[0]?.message ?? "Periksa info rekening.");
      cleaned.push(parsed.data);
    }
    setBusy(true);
    try {
      await call("updateMember", {
        groupId,
        memberId: member.id,
        ...(name.trim() !== member.displayName ? { displayName: name.trim() } : {}),
        ...(canEditPayment ? { paymentMethods: cleaned } : {}),
        ...(canEditWhatsApp && parsedPhone.success && parsedPhone.data !== (member.whatsAppPhone ?? null)
          ? { whatsAppPhone: parsedPhone.data }
          : {}),
      });
      toast.success("Tersimpan");
      onOpenChange(false);
    } catch (error) {
      toast.error(toCallError(error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <ResponsiveSheet open={open} onOpenChange={onOpenChange} title={`Ubah ${member.displayName}`}>
      <div className="flex flex-col gap-5 pb-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="member-name">Nama di grup</Label>
          <Input id="member-name" value={name} maxLength={LIMITS.displayNameMax} onChange={(e) => setName(e.target.value)} />
        </div>

        {canEditWhatsApp && (
          <FieldGroup>
            <Field data-invalid={Boolean(phoneError)} data-disabled={busy}>
              <FieldLabel htmlFor="member-whatsapp">Nomor WhatsApp (opsional)</FieldLabel>
              <Input
                ref={phoneInput}
                id="member-whatsapp"
                type="tel"
                autoComplete="tel"
                maxLength={32}
                value={phone}
                disabled={busy}
                aria-invalid={Boolean(phoneError)}
                aria-describedby={phoneError ? "member-whatsapp-hint member-whatsapp-error" : "member-whatsapp-hint"}
                onChange={(event) => {
                  setPhone(event.target.value);
                  setPhoneError("");
                }}
              />
              <FieldDescription id="member-whatsapp-hint">
                Bagikan nomor Indonesia (08 atau +628) ke anggota grup ini untuk pengingat manual. Kosongkan untuk menghapus.
              </FieldDescription>
              <FieldError id="member-whatsapp-error">{phoneError}</FieldError>
            </Field>
          </FieldGroup>
        )}

        {canEditPayment && (
          <div className="flex flex-col gap-3">
            <div>
              <p className="text-sm font-semibold">Rekening & e-wallet</p>
              <p className="text-xs text-muted-foreground">Ditampilkan ke anggota grup yang perlu transfer ke kamu.</p>
            </div>
            <datalist id="providers-bank">
              {PAYMENT_PROVIDERS.bank.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
            <datalist id="providers-ewallet">
              {PAYMENT_PROVIDERS.ewallet.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
            <ul className="flex flex-col gap-3">
              <AnimatePresence initial={false}>
                {methods.map((row, index) => (
                  <motion.li
                    key={row.key}
                    layout
                    variants={listItem}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    className="flex flex-col gap-3 rounded-2xl bg-raised p-3"
                  >
                    <div className="flex items-center gap-2">
                      <Segmented
                        ariaLabel={`Jenis rekening ${index + 1}`}
                        value={row.kind}
                        onChange={(kind) => update(row.key, { kind })}
                        options={[
                          { value: "bank", label: "Bank" },
                          { value: "ewallet", label: "E-wallet" },
                        ]}
                        className="flex-1"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Hapus rekening"
                        onClick={() => setMethods((rows) => rows.filter((r) => r.key !== row.key))}
                      >
                        <Trash2Icon />
                      </Button>
                    </div>
                    <Input
                      list={row.kind === "bank" ? "providers-bank" : "providers-ewallet"}
                      placeholder={row.kind === "bank" ? "Nama bank, mis. BCA" : "Nama e-wallet, mis. GoPay"}
                      value={row.provider}
                      onChange={(e) => update(row.key, { provider: e.target.value })}
                      aria-label="Nama bank atau e-wallet"
                    />
                    <Input
                      inputMode="numeric"
                      placeholder={row.kind === "bank" ? "Nomor rekening" : "Nomor HP"}
                      value={row.accountNumber}
                      onChange={(e) => update(row.key, { accountNumber: e.target.value })}
                      aria-label="Nomor rekening atau HP"
                    />
                    <Input
                      placeholder="Atas nama (opsional)"
                      value={row.accountName ?? ""}
                      onChange={(e) => update(row.key, { accountName: e.target.value })}
                      aria-label="Atas nama"
                    />
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
            {methods.length < LIMITS.maxPaymentMethods && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-fit"
                onClick={() =>
                  setMethods((rows) => [...rows, { key: String(Date.now()), kind: "bank", provider: "", accountNumber: "" }])
                }
              >
                <PlusIcon /> Tambah rekening
              </Button>
            )}
          </div>
        )}

        <Button onClick={save} disabled={busy || !name.trim()}>
          {busy && <Spinner />} Simpan
        </Button>
      </div>
    </ResponsiveSheet>
  );
}
