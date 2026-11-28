"use client";

import { cn } from "cn";
import { CheckCircle2Icon, PlusIcon, Trash2Icon, TriangleAlertIcon, UsersRoundIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useId, useMemo, useState } from "react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import {
  addTransactionInputSchema,
  buildTransaction,
  formatRupiah,
  isTallyError,
  LIMITS,
  parseQuickEntry,
  receiptChargesMultiplier,
  TRANSACTION_CATEGORIES,
  type Allocation,
  type ScanReceiptResult,
  type SplitMode,
  type SplitSpec,
  type TransactionCategory,
} from "@tally/core";
import { MemberAvatar } from "@/components/members/member-avatar";
import { MemberChip, MemberChips } from "@/components/members/member-chips";
import { Money, MoneyChange } from "@/components/money/money";
import { Panel } from "@/components/layout/page-header";
import { Segmented } from "@/components/ui-extra/segmented";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useGroup, type Member } from "@/hooks/use-group";
import { useOutbox } from "@/hooks/use-outbox";
import type { Transaction } from "@/hooks/use-transactions";
import { todayIso } from "@/lib/dates";
import { call, toCallError } from "@/lib/firebase/callable";
import { newId } from "@/lib/ids";
import { DURATION, EASE_OUT, listItem } from "@/lib/motion";
import { AmountInput, digitsToAmount } from "./amount-input";
import { ReceiptScanButton } from "./receipt-scan-button";

interface ItemRow {
  key: string;
  name: string;
  price: string;
  memberIds: string[];
}

interface FormValues {
  title: string;
  total: string;
  multiPayer: boolean;
  payerIds: string[];
  payerAmounts: Record<string, string>;
  splitMode: SplitMode;
  equalIds: string[];
  specificId: string;
  exactAmounts: Record<string, string>;
  items: ItemRow[];
  category: TransactionCategory;
  occurredAt: string;
  note: string;
}

const SPLIT_OPTIONS: { value: SplitMode; label: string }[] = [
  { value: "equal", label: "Rata" },
  { value: "exact", label: "Nominal" },
  { value: "itemized", label: "Struk" },
  { value: "specific", label: "1 orang" },
  { value: "self", label: "Sendiri" },
];

function initialValues(members: Member[], meId: string | null, tx?: Transaction): FormValues {
  const allIds = members.map((m) => m.id);
  const base: FormValues = {
    title: "",
    total: "",
    multiPayer: false,
    payerIds: meId ? [meId] : allIds.slice(0, 1),
    payerAmounts: {},
    splitMode: "equal",
    equalIds: allIds,
    specificId: allIds.find((id) => id !== meId) ?? allIds[0] ?? "",
    exactAmounts: {},
    items: [{ key: newId(), name: "", price: "", memberIds: [] }],
    category: "lainnya",
    occurredAt: todayIso(),
    note: "",
  };
  if (!tx) return base;
  const values: FormValues = {
    ...base,
    title: tx.title,
    total: String(tx.total),
    multiPayer: tx.payers.length > 1,
    payerIds: tx.payers.map((p) => p.memberId),
    payerAmounts: Object.fromEntries(tx.payers.map((p) => [p.memberId, String(p.amount)])),
    splitMode: tx.split.mode,
    category: tx.category,
    occurredAt: tx.occurredAt,
    note: tx.note ?? "",
  };
  if (tx.split.mode === "equal") values.equalIds = tx.split.memberIds;
  if (tx.split.mode === "specific") values.specificId = tx.split.memberId;
  if (tx.split.mode === "exact") values.exactAmounts = Object.fromEntries(tx.split.amounts.map((a) => [a.memberId, String(a.amount)]));
  if (tx.split.mode === "itemized") {
    values.items = tx.split.items.map((item) => ({ key: newId(), name: item.name, price: String(item.price), memberIds: item.memberIds }));
  }
  return values;
}

function itemsSubtotal(items: ItemRow[]) {
  return items.reduce((sum, item) => sum + digitsToAmount(item.price), 0);
}

/** Mengubah isi form menjadi draf transaksi (bentuk yang dipahami core & server). */
function toDraft(v: FormValues): { total: number; payers: Allocation[]; split: SplitSpec } {
  const subtotal = itemsSubtotal(v.items);
  const total = v.splitMode === "itemized" && !v.total ? subtotal : digitsToAmount(v.total);
  const payers = v.multiPayer
    ? v.payerIds.map((id) => ({ memberId: id, amount: digitsToAmount(v.payerAmounts[id] ?? "") })).filter((p) => p.amount > 0)
    : v.payerIds[0]
      ? [{ memberId: v.payerIds[0], amount: total }]
      : [];
  let split: SplitSpec;
  switch (v.splitMode) {
    case "equal":
      split = { mode: "equal", memberIds: v.equalIds };
      break;
    case "self":
      split = { mode: "self" };
      break;
    case "specific":
      split = { mode: "specific", memberId: v.specificId };
      break;
    case "exact":
      split = {
        mode: "exact",
        amounts: Object.entries(v.exactAmounts)
          .map(([memberId, digits]) => ({ memberId, amount: digitsToAmount(digits) }))
          .filter((a) => a.amount > 0),
      };
      break;
    case "itemized":
      split = {
        mode: "itemized",
        items: v.items
          .filter((item) => item.name.trim() || item.price)
          .map((item) => ({ name: item.name.trim() || "Item", price: digitsToAmount(item.price), memberIds: item.memberIds })),
      };
      break;
  }
  return { total, payers, split };
}

export function TransactionForm({ transaction }: { transaction?: Transaction }) {
  const router = useRouter();
  const { groupId, members, membersById, memberOrder, me } = useGroup();
  const { submitTransaction } = useOutbox();
  const [requestId] = useState(() => newId());
  const [scan, setScan] = useState<ScanReceiptResult | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const editing = Boolean(transaction);
  const meId = me?.id ?? null;

  const form = useForm<FormValues>({ defaultValues: initialValues(members, meId, transaction) });
  const { control, register, setValue, getValues, handleSubmit, formState } = form;
  const values = useWatch({ control }) as FormValues;
  const items = useFieldArray({ control, name: "items", keyName: "fieldKey" });

  const draft = useMemo(() => toDraft(values), [values]);
  // Pratinjau memakai buildTransaction dari @tally/core — fungsi yang SAMA dengan server.
  const preview = useMemo(() => {
    try {
      return { ok: true as const, built: buildTransaction(draft, memberOrder) };
    } catch (error) {
      return { ok: false as const, message: isTallyError(error) ? error.message : "Periksa lagi isian di atas." };
    }
  }, [draft, memberOrder]);

  const subtotal = itemsSubtotal(values.items ?? []);
  const multiplier = values.splitMode === "itemized" && draft.total > 0 ? receiptChargesMultiplier({ subtotal, total: draft.total }) : null;

  function applyQuickEntry() {
    const title = getValues("title");
    if (getValues("total")) return;
    const parsed = parseQuickEntry(title);
    if (parsed.amount !== null) {
      setValue("total", String(parsed.amount));
      if (parsed.title) setValue("title", parsed.title);
    }
  }

  function applyScan(result: ScanReceiptResult) {
    const everyone = memberOrder;
    setScan(result);
    setValue("splitMode", "itemized");
    setValue("total", String(result.receipt.total));
    if (result.receipt.date) setValue("occurredAt", result.receipt.date);
    if (!getValues("title")) setValue("title", (result.receipt.merchant ?? "Struk belanja").slice(0, LIMITS.titleMax));
    if (getValues("category") === "lainnya") setValue("category", "makan");
    items.replace(
      result.receipt.items.length
        ? result.receipt.items.map((item) => {
            const nameWithQuantity = `${item.name} ×${item.quantity}`;
            return {
              key: newId(),
              name: item.quantity > 1 && nameWithQuantity.length <= LIMITS.titleMax ? nameWithQuantity : item.name,
              price: String(item.total),
              memberIds: everyone,
            };
          })
        : [{ key: newId(), name: "", price: "", memberIds: everyone }],
    );
  }

  async function onSubmit(v: FormValues) {
    setSubmitError(null);
    const d = toDraft(v);
    const base = {
      groupId,
      title: v.title.trim(),
      total: d.total,
      payers: d.payers,
      split: d.split,
      category: v.category,
      occurredAt: v.occurredAt || todayIso(),
      ...(v.note.trim() ? { note: v.note.trim() } : {}),
    };
    // Validasi klien memakai skema & logika yang sama dengan server (server tetap memvalidasi ulang).
    const parsed = addTransactionInputSchema.safeParse({ ...base, clientRequestId: requestId });
    if (!parsed.success) return setSubmitError(parsed.error.issues[0]?.message ?? "Periksa isian.");
    try {
      buildTransaction(d, memberOrder);
    } catch (error) {
      return setSubmitError(isTallyError(error) ? error.message : "Periksa isian.");
    }

    if (transaction) {
      try {
        await call("updateTransaction", { ...base, transactionId: transaction.id, expectedVersion: transaction.version });
        toast.success("Perubahan disimpan");
        router.push(`/groups/${groupId}/transaksi/${transaction.id}`, { transitionTypes: ["nav-back"] });
      } catch (error) {
        setSubmitError(toCallError(error).message);
      }
      return;
    }

    const result = await submitTransaction({ ...base, clientRequestId: requestId });
    if (result.status === "failed") return setSubmitError(result.error);
    toast.success(result.status === "queued" ? "Disimpan di perangkat — dikirim otomatis saat ada sinyal." : "Pengeluaran dicatat");
    router.push(`/groups/${groupId}`, { transitionTypes: ["nav-back"] });
  }

  const exactSum = Object.values(values.exactAmounts ?? {}).reduce((s, d) => s + digitsToAmount(d ?? ""), 0);
  const payerSum = (values.payerIds ?? []).reduce((s, id) => s + digitsToAmount(values.payerAmounts?.[id] ?? ""), 0);

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] lg:items-start"
      noValidate
    >
      {/*
       * Ponsel: satu kolom, urutan lewat `order-*`. Desktop: formulir di kiri, pratinjau bagian
       * tiap orang + tombol simpan di kanan (menempel saat digulir). Pembungkus `contents` di
       * ponsel membuat anak-anaknya ikut flex milik <form>.
       */}
      <div className="contents lg:flex lg:flex-col lg:gap-4">
        {/* Nominal & judul — dua hal yang paling sering diisi, paling atas. */}
        <section className="order-1 flex flex-col gap-4 rounded-card border border-brand-ink/20 bg-brand-soft p-5 sm:p-7">
          <div className="flex flex-col gap-2">
            <Label htmlFor="tx-total" className="text-sm text-muted-foreground">
              {values.splitMode === "itemized" ? "Total di struk (termasuk PB1 & service)" : "Jumlah"}
            </Label>
            <Controller
              control={control}
              name="total"
              render={({ field }) => (
                <AmountInput
                  id="tx-total"
                  size="lg"
                  value={field.value}
                  onValueChange={field.onChange}
                  placeholder={values.splitMode === "itemized" && subtotal ? String(subtotal) : "0"}
                  autoFocus={!editing}
                />
              )}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="tx-title" className="text-sm text-muted-foreground">
              Untuk apa?
            </Label>
            <Input
              id="tx-title"
              maxLength={LIMITS.titleMax}
              placeholder="mis. Nasi padang 85rb"
              autoComplete="off"
              enterKeyHint="done"
              {...register("title", { onBlur: applyQuickEntry })}
            />
            <p className="text-xs text-muted-foreground">Ketik satu kalimat seperti “Bensin 150rb” — nominalnya terisi otomatis.</p>
          </div>
          {!editing && <ReceiptScanButton groupId={groupId} onScanned={applyScan} />}
          <AnimatePresence>
            {scan && <ScanSummary result={scan} />}
          </AnimatePresence>
        </section>

        {/* Siapa membayar */}
        <Panel
          className="order-2"
          bodyClassName="@container"
          title="Dibayar oleh"
          action={
            <label className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              Beberapa orang
              <Controller
                control={control}
                name="multiPayer"
                render={({ field }) => <Switch checked={field.value} onCheckedChange={field.onChange} aria-label="Dibayar beberapa orang" />}
              />
            </label>
          }
        >
          <Controller
            control={control}
            name="payerIds"
            render={({ field }) => (
              <MemberChips
                ariaLabel="Pilih pembayar"
                members={members}
                selected={field.value}
                onChange={field.onChange}
                meId={meId}
                single={!values.multiPayer}
              />
            )}
          />
          <AnimatePresence initial={false}>
            {values.multiPayer && (values.payerIds?.length ?? 0) > 0 && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="mt-4 flex flex-col gap-3"
              >
                {(values.payerIds ?? []).map((id) => {
                  const m = membersById.get(id);
                  if (!m) return null;
                  return (
                    <Controller
                      key={id}
                      control={control}
                      name={`payerAmounts.${id}`}
                      render={({ field }) => (
                        <MemberAmountRow
                          member={m}
                          isSelf={id === meId}
                          ariaLabel={`Dibayar ${m.displayName}`}
                          value={field.value ?? ""}
                          onValueChange={field.onChange}
                        />
                      )}
                    />
                  );
                })}
                <RemainingHint target={draft.total} sum={payerSum} label="dibayar" />
              </motion.div>
            )}
          </AnimatePresence>
        </Panel>

        {/* Cara membagi */}
        <Panel className="order-3" bodyClassName="@container" title="Dibagi">
          <div className="flex flex-col gap-4">
            <Controller
              control={control}
              name="splitMode"
              render={({ field }) => (
                <Segmented
                  ariaLabel="Cara membagi"
                  value={field.value}
                  onChange={field.onChange}
                  options={SPLIT_OPTIONS}
                  className="*:basis-[28%] @[21rem]:*:basis-auto"
                />
              )}
            />
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={values.splitMode}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0, transition: { duration: DURATION.base, ease: EASE_OUT } }}
                exit={{ opacity: 0, transition: { duration: DURATION.fast } }}
                className="flex flex-col gap-3"
              >
                <p className="text-sm text-muted-foreground">{SPLIT_HELP[values.splitMode]}</p>

                {values.splitMode === "equal" && (
                  <>
                    <Controller
                      control={control}
                      name="equalIds"
                      render={({ field }) => (
                        <MemberChips ariaLabel="Dibagi ke" members={members} selected={field.value} onChange={field.onChange} meId={meId} />
                      )}
                    />
                    <div className="flex gap-2">
                      <Button type="button" size="xs" variant="ghost" onClick={() => setValue("equalIds", memberOrder)}>
                        <UsersRoundIcon /> Semua
                      </Button>
                    </div>
                  </>
                )}

                {values.splitMode === "specific" && (
                  <Controller
                    control={control}
                    name="specificId"
                    render={({ field }) => (
                      <MemberChips
                        ariaLabel="Ditanggung oleh"
                        members={members}
                        selected={[field.value]}
                        onChange={(ids) => field.onChange(ids[0] ?? "")}
                        meId={meId}
                        single
                      />
                    )}
                  />
                )}

                {values.splitMode === "exact" && (
                  <div className="flex flex-col gap-3">
                    {members.map((m) => (
                      <Controller
                        key={m.id}
                        control={control}
                        name={`exactAmounts.${m.id}`}
                        render={({ field }) => (
                          <MemberAmountRow
                            member={m}
                            isSelf={m.id === meId}
                            ariaLabel={`Bagian ${m.displayName}`}
                            value={field.value ?? ""}
                            onValueChange={field.onChange}
                          />
                        )}
                      />
                    ))}
                    <RemainingHint target={draft.total} sum={exactSum} label="terbagi" />
                  </div>
                )}

                {values.splitMode === "itemized" && (
                  <div className="flex flex-col gap-3">
                    <ul className="flex flex-col gap-3">
                      <AnimatePresence initial={false}>
                        {items.fields.map((field, index) => (
                          <motion.li
                            key={field.key}
                            layout
                            variants={listItem}
                            initial="initial"
                            animate="animate"
                            exit="exit"
                            className="flex flex-col gap-3 rounded-2xl bg-raised p-3"
                          >
                            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 md:grid-cols-[minmax(0,1fr)_9rem_auto]">
                              <div
                                className="receipt-item-name col-span-2 min-w-0 text-base md:col-span-1 md:text-sm"
                                data-value={values.items?.[index]?.name ?? ""}
                              >
                                <Textarea
                                  aria-label={`Nama item ${index + 1}`}
                                  placeholder="Nama item"
                                  rows={1}
                                  maxLength={LIMITS.titleMax}
                                  className="min-h-11 resize-none bg-card [overflow-wrap:anywhere]"
                                  {...register(`items.${index}.name`)}
                                />
                              </div>
                              <Controller
                                control={control}
                                name={`items.${index}.price`}
                                render={({ field: priceField }) => (
                                  <AmountInput
                                    value={priceField.value}
                                    onValueChange={priceField.onChange}
                                    aria-label={`Harga item ${index + 1}`}
                                  />
                                )}
                              />
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                aria-label={`Hapus item ${index + 1}`}
                                onClick={() => items.remove(index)}
                                disabled={items.fields.length === 1}
                              >
                                <Trash2Icon />
                              </Button>
                            </div>
                            <Controller
                              control={control}
                              name={`items.${index}.memberIds`}
                              render={({ field: whoField }) => (
                                <div role="group" aria-label={`Yang memesan item ${index + 1}`} className="flex flex-wrap gap-1.5">
                                  {members.map((m) => (
                                    <MemberChip
                                      key={m.id}
                                      member={m}
                                      meId={meId}
                                      selected={whoField.value.includes(m.id)}
                                      onToggle={() =>
                                        whoField.onChange(
                                          whoField.value.includes(m.id)
                                            ? whoField.value.filter((id) => id !== m.id)
                                            : [...whoField.value, m.id],
                                        )
                                      }
                                    />
                                  ))}
                                </div>
                              )}
                            />
                          </motion.li>
                        ))}
                      </AnimatePresence>
                    </ul>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="w-fit"
                      onClick={() => items.append({ key: newId(), name: "", price: "", memberIds: [] })}
                    >
                      <PlusIcon /> Tambah item
                    </Button>
                    <div className="flex flex-col gap-1 rounded-xl bg-muted px-4 py-3 text-sm">
                      <p className="flex justify-between">
                        <span className="text-muted-foreground">Subtotal item</span>
                        <Money value={subtotal} />
                      </p>
                      <p className="flex justify-between">
                        <span className="text-muted-foreground">
                          {draft.total >= subtotal ? "Pajak, service & biaya lain" : "Diskon"}
                        </span>
                        <Money value={Math.abs(draft.total - subtotal)} />
                      </p>
                      {multiplier !== null && Math.abs(multiplier - 1) > 0.0001 && (
                        <p className="text-xs text-muted-foreground">
                          Dibagi proporsional ke subtotal tiap orang (×{multiplier.toLocaleString("id-ID", { maximumFractionDigits: 3 })}).
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </Panel>

        {/* Detail tambahan */}
        <Panel className="order-5" title="Detail">
          <div className="flex flex-col gap-4">
            <Controller
              control={control}
              name="category"
              render={({ field }) => (
                <div role="radiogroup" aria-label="Kategori" className="flex flex-wrap gap-2">
                  {TRANSACTION_CATEGORIES.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      role="radio"
                      aria-checked={field.value === c.id}
                      onClick={() => field.onChange(c.id)}
                      className={cn(
                        "h-10 rounded-full border px-3.5 text-sm font-semibold transition-colors",
                        field.value === c.id ? "border-primary bg-brand-soft text-brand-ink" : "bg-card text-muted-foreground hover:bg-accent/50",
                      )}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              )}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label htmlFor="tx-date">Tanggal</Label>
                <Input id="tx-date" type="date" max={todayIso()} {...register("occurredAt")} />
              </div>
              <div className="flex flex-col gap-2 sm:col-span-2">
                <Label htmlFor="tx-note">Catatan (opsional)</Label>
                <Textarea id="tx-note" maxLength={LIMITS.noteMax} className="min-h-20 text-base" {...register("note")} />
              </div>
            </div>
          </div>
        </Panel>

        <AnimatePresence>
          {submitError && (
            <motion.p
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="order-6 rounded-xl bg-negative-soft px-4 py-3 text-sm font-medium text-negative-ink"
              role="alert"
            >
              {submitError}
            </motion.p>
          )}
        </AnimatePresence>

      </div>

      <div className="contents lg:sticky lg:top-6 lg:flex lg:flex-col lg:gap-4">
        {/* Pratinjau — hasil perhitungan yang sama persis dengan yang disimpan server. */}
        <Panel className="order-4 overflow-hidden border-t-4 border-t-primary bg-raised" title="Bagian tiap orang">
          {preview.ok ? (
            <ul className="flex flex-col divide-y divide-rule">
              {preview.built.splits.map((s) => {
                const m = membersById.get(s.memberId);
                return (
                  <li key={s.memberId} className="flex items-center gap-3 py-2.5">
                    {m && <MemberAvatar member={m} size="sm" />}
                    <span className="min-w-0 flex-1 text-[0.9375rem] [overflow-wrap:anywhere]">{s.memberId === meId ? "Kamu" : m?.displayName}</span>
                    <MoneyChange value={s.amount} signed={false} tone="neutral" showDelta={false} className="shrink-0 font-semibold" />
                  </li>
                );
              })}
              <li className="flex items-center justify-between border-t border-dashed border-input pt-3 text-sm">
                <span className="text-muted-foreground">Total</span>
                <span className="flex items-center gap-1.5 font-semibold text-positive">
                  <CheckCircle2Icon className="size-4" /> <Money value={preview.built.total} />
                </span>
              </li>
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">{draft.total > 0 ? preview.message : "Isi jumlahnya dulu untuk melihat bagian tiap orang."}</p>
          )}
        </Panel>

        {/* Bar simpan menempel di bawah (ponsel), di bawah pratinjau (desktop). */}
        <div className="pb-safe order-7 sticky bottom-0 z-20 -mx-4 flex flex-col gap-2 border-t bg-card px-4 pt-2.5 pb-3 lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0">
          <p className="text-center text-xs text-muted-foreground">Tetap tersimpan walau sinyal hilang — dikirim begitu online.</p>
          <Button type="submit" size="lg" className="w-full" disabled={formState.isSubmitting || !preview.ok}>
            {formState.isSubmitting && <Spinner />}
            {editing ? "Simpan perubahan" : "Simpan"}
            {preview.ok && <span className="money opacity-90">· {formatRupiah(preview.built.total)}</span>}
          </Button>
        </div>
      </div>
    </form>
  );
}

function MemberAmountRow({
  member,
  isSelf,
  ariaLabel,
  value,
  onValueChange,
}: {
  member: Member;
  isSelf: boolean;
  ariaLabel: string;
  value: string;
  onValueChange: (value: string) => void;
}) {
  const id = useId();

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-2.5 rounded-xl bg-raised p-3 @[22rem]:grid-cols-[minmax(0,1fr)_minmax(8rem,40%)] @[22rem]:gap-3">
      <Label htmlFor={id} className="min-w-0 gap-2.5">
        <MemberAvatar member={member} size="sm" />
        <span className="min-w-0 leading-snug [overflow-wrap:anywhere]">{isSelf ? "Kamu" : member.displayName}</span>
      </Label>
      <AmountInput id={id} value={value} onValueChange={onValueChange} aria-label={ariaLabel} className="min-w-0" />
    </div>
  );
}

function ScanSummary({ result }: { result: ScanReceiptResult }) {
  const { receipt, needsReview, issues, remainingToday } = result;
  const StatusIcon = needsReview ? TriangleAlertIcon : CheckCircle2Icon;
  const charges = [
    { label: "Pajak", amount: receipt.tax },
    { label: "Biaya layanan", amount: receipt.service },
    { label: "Biaya lain", amount: receipt.otherCharges },
    { label: "Diskon", amount: -receipt.discount },
  ];

  return (
    <motion.article
      aria-label="Hasil scan struk"
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0, transition: { duration: DURATION.base, ease: EASE_OUT } }}
      exit={{ opacity: 0 }}
      className="flex flex-col gap-3 rounded-xl border bg-card p-3.5 text-card-foreground sm:p-4"
    >
      <h2 className="flex items-center gap-2.5 text-sm font-bold">
        <span className={cn(
          "grid size-7 shrink-0 place-items-center rounded-full",
          needsReview ? "bg-warning-soft text-warning-ink" : "bg-positive-soft text-positive-ink",
        )}>
          <StatusIcon className="size-4" aria-hidden />
        </span>
        {needsReview ? "Periksa lagi hasil scan" : "Struk terbaca"}
      </h2>
      <dl className="flex flex-col gap-1.5 text-sm">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
          <dt className="text-muted-foreground">Subtotal</dt>
          <dd className="ml-auto font-medium"><Money value={receipt.subtotal} /></dd>
        </div>
        {charges.filter(({ amount }) => amount !== 0).map(({ label, amount }) => (
          <div key={label} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="ml-auto font-medium"><Money value={amount} /></dd>
          </div>
        ))}
        <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 border-t border-rule pt-2 font-bold">
          <dt>Total struk</dt>
          <dd className="ml-auto text-base text-primary"><Money value={receipt.total} /></dd>
        </div>
      </dl>
      {issues.length > 0 && (
        <ul className="list-disc rounded-lg bg-warning-soft py-2.5 pr-3.5 pl-7 text-xs leading-relaxed text-warning-ink">
          {issues.map((issue) => <li key={issue}>{issue}</li>)}
        </ul>
      )}
      <p className="text-xs text-muted-foreground">Sisa kuota scan hari ini · {remainingToday}</p>
    </motion.article>
  );
}

const SPLIT_HELP: Record<SplitMode, string> = {
  equal: "Dibagi sama rata. Sisa rupiah (bila ada) jatuh ke yang paling awal bergabung.",
  exact: "Isi berapa yang ditanggung tiap orang. Jumlahnya harus sama dengan total.",
  itemized: "Tiap item dibagi ke yang memesan; PB1, service, dan diskon dibagi proporsional ke subtotal masing-masing.",
  specific: "Satu orang menanggung seluruhnya, mis. dibayari tiket.",
  self: "Untuk dirinya sendiri — dicatat untuk riwayat, tidak menimbulkan utang.",
};

function RemainingHint({ target, sum, label }: { target: number; sum: number; label: string }) {
  const diff = target - sum;
  return (
    <p
      className={cn(
        "money rounded-xl px-3.5 py-2 text-sm font-medium",
        diff === 0 ? "bg-positive-soft text-positive-ink" : "bg-warning-soft text-warning-ink",
      )}
      role="status"
    >
      {diff === 0
        ? `Pas: ${formatRupiah(sum)} ${label} dari ${formatRupiah(target)}`
        : diff > 0
          ? `Kurang ${formatRupiah(diff)} — baru ${formatRupiah(sum)} ${label} dari ${formatRupiah(target)}`
          : `Lebih ${formatRupiah(-diff)} dari total ${formatRupiah(target)}`}
    </p>
  );
}

