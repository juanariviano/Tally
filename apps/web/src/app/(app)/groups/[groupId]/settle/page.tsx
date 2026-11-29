"use client";

import { BellRingIcon, CheckIcon, ImageIcon, MessageCircleIcon, RotateCcwIcon, XIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { formatRupiah, isTransferParty, isZeroBalances, settleBalances, type Transfer } from "@tally/core";
import { EmptyState } from "@/components/feedback/states";
import { PageHeader, Panel } from "@/components/layout/page-header";
import { PageTransition } from "@/components/layout/page-transition";
import { ResponsiveSheet } from "@/components/layout/responsive-sheet";
import { MarkPaidSheet } from "@/components/settle/mark-paid-sheet";
import { ProofViewer } from "@/components/settle/proof-viewer";
import { TransferRow } from "@/components/settle/transfer-row";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useGroup, type Member, type Settlement } from "@/hooks/use-group";
import { usePaidSettlements } from "@/hooks/use-transactions";
import { formatDateTime } from "@/lib/dates";
import { call, toCallError } from "@/lib/firebase/callable";
import { newId } from "@/lib/ids";
import { listItem } from "@/lib/motion";

function whatsappLink(groupName: string, from: Member | undefined, to: Member | undefined, amount: number) {
  const paragraphs = [
    from ? `Hai ${from.displayName}!` : "Hai!",
    groupName ? `Ini pengingat transfer untuk grup “${groupName}”.` : "Ini pengingat transfer dari Tally.",
    [
      `*Nominal* — ${formatRupiah(amount)}`,
      `*Penerima* — ${to?.displayName ?? "anggota grup"}`,
    ].join("\n"),
  ];
  const method = to?.paymentMethods[0];
  if (method) {
    const heading = method.kind === "bank" ? "*Rekening tujuan*" : "*E-wallet tujuan*";
    const account = [heading, `${method.provider} ${method.accountNumber}`];
    if (method.accountName) account.push(`Atas nama ${method.accountName}`);
    paragraphs.push(account.join("\n"));
  }
  paragraphs.push("Kalau sudah transfer, buka Tally dan tekan *Lunasi*. Terima kasih!");
  const text = paragraphs.join("\n\n");
  return `https://wa.me/${from?.whatsAppPhone ?? ""}?text=${encodeURIComponent(text)}`;
}

export default function SettlePage() {
  const { groupId, group, membersById, memberOrder, me, isAdmin, summary, pending } = useGroup();
  const paid = usePaidSettlements(groupId, 30);
  const [paying, setPaying] = useState<{ settlement: Settlement; mode: "claim" | "receive" } | null>(null);
  const [reopening, setReopening] = useState<Settlement | null>(null);
  const [reopenNote, setReopenNote] = useState("");
  const [rejecting, setRejecting] = useState<Settlement | null>(null);
  const [rejectNote, setRejectNote] = useState("");
  const [proof, setProof] = useState<string | null>(null);
  const [confirmSettle, setConfirmSettle] = useState(false);
  const [settleRequestId, setSettleRequestId] = useState(() => newId());
  const [busy, setBusy] = useState<string | null>(null);
  const meId = me?.id ?? null;
  const open = group?.status === "open";
  const nameOf = (memberId: string) => (memberId === meId ? "kamu" : (membersById.get(memberId)?.displayName ?? "anggota"));
  /** Penerima, atau admin bila penerima belum punya akun (keputusan 1a; server memeriksa ulang). */
  const actsAsRecipient = (s: Settlement) => s.toMember === meId || (isAdmin && !membersById.get(s.toMember)?.uid);

  // Pratinjau settle up dihitung di klien dengan fungsi core yang sama dengan server.
  const preview = useMemo<{ transfers: Transfer[]; error: string | null }>(() => {
    if (!summary || isZeroBalances(summary.balances)) return { transfers: [], error: null };
    try {
      return { transfers: settleBalances(summary.balances, memberOrder), error: null };
    } catch {
      return { transfers: [], error: "Saldo belum bisa dihitung. Muat ulang halaman." };
    }
  }, [summary, memberOrder]);

  async function runSettleUp() {
    if (!summary) return;
    setBusy("settle");
    try {
      const result = await call("settleUp", { groupId, clientRequestId: settleRequestId, expectedSummaryVersion: summary.version });
      toast.success(`${result.transferCount} transfer dibuat. Transaksi baru masuk putaran berikutnya.`);
      setSettleRequestId(newId());
    } catch (error) {
      toast.error(toCallError(error).message);
    } finally {
      setBusy(null);
      setConfirmSettle(false);
    }
  }

  async function remind(s: Settlement) {
    setBusy(`remind-${s.id}`);
    try {
      const result = await call("sendSettlementReminder", { groupId, settlementId: s.id });
      const who = membersById.get(s.fromMember)?.displayName ?? "Anggota";
      if (!result.inApp) {
        toast.info(`${who} belum terhubung ke akun Tally. Kamu bisa pakai WhatsApp manual.`);
      } else {
        toast.success(`Notifikasi Tally tercatat untuk ${who}.`);
      }
    } catch (error) {
      toast.error(toCallError(error).message);
    } finally {
      setBusy(null);
    }
  }

  async function confirm(s: Settlement) {
    setBusy(`confirm-${s.id}`);
    try {
      await call("confirmSettlement", { groupId, settlementId: s.id });
      toast.success(`Transfer dari ${nameOf(s.fromMember)} dikonfirmasi. Lunas!`);
    } catch (error) {
      toast.error(toCallError(error).message);
    } finally {
      setBusy(null);
    }
  }

  async function reject() {
    if (!rejecting || !rejectNote.trim()) return;
    setBusy("reject");
    try {
      await call("rejectSettlement", { groupId, settlementId: rejecting.id, note: rejectNote.trim() });
      toast.success(`Ditolak. ${nameOf(rejecting.fromMember)} akan melihat alasannya.`);
      setRejecting(null);
      setRejectNote("");
    } catch (error) {
      toast.error(toCallError(error).message);
    } finally {
      setBusy(null);
    }
  }

  async function reopen() {
    if (!reopening || !reopenNote.trim()) return;
    setBusy("reopen");
    try {
      await call("reopenSettlement", { groupId, settlementId: reopening.id, note: reopenNote.trim() });
      toast.success("Transfer dibuka lagi");
      setReopening(null);
      setReopenNote("");
    } catch (error) {
      toast.error(toCallError(error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <PageTransition>
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Pelunasan"
          subtitle="Siapa transfer ke siapa. Bisa dilakukan kapan saja, tidak harus di akhir."
        />

        <Panel title={`Belum lunas${pending.length ? ` · ${pending.length}` : ""}`}>
          {pending.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {!isAdmin
                ? "Tidak ada transfer belum lunas yang perlu kamu bayar atau terima."
                : preview.transfers.length > 0
                  ? "Belum ada tagihan resmi. Saldo di “Putaran berjalan” di bawah baru menjadi tagihan setelah kamu menekan Settle up sekarang."
                  : "Tidak ada transfer yang menunggu."}
            </p>
          ) : (
            <ul className="-my-3 divide-y divide-rule">
              <AnimatePresence initial={false}>
                {pending.map((s) => {
                  const from = membersById.get(s.fromMember);
                  const to = membersById.get(s.toMember);
                  const claimed = s.status === "claimed";
                  const canRemind = !claimed && (s.toMember === meId || isAdmin);
                  const debtor = s.fromMember === meId;
                  const recipientSide = actsAsRecipient(s);
                  return (
                    <motion.li key={s.id} layout variants={listItem} initial="initial" animate="animate" exit="exit">
                      <TransferRow
                        from={from}
                        to={to}
                        amount={s.amount}
                        meId={meId}
                        meta={
                          <>
                            {claimed ? (
                              <span className="font-semibold text-warning-ink">
                                {debtor ? `Menunggu konfirmasi ${nameOf(s.toMember)}` : `${nameOf(s.fromMember)} bilang sudah transfer`}
                                {s.note ? ` · ${s.note}` : ""}
                              </span>
                            ) : (
                              <>
                                Putaran {s.roundNumber}
                                {s.rejectNote ? ` · ditolak ${nameOf(s.rejectedByMember ?? s.toMember)}: ${s.rejectNote}` : ""}
                                {s.reopenNote ? ` · dibuka lagi: ${s.reopenNote}` : ""}
                                {s.reminderCount > 0 ? ` · diingatkan ${s.reminderCount}×` : ""}
                              </>
                            )}
                          </>
                        }
                        actions={
                          <>
                            {s.hasProof && (isTransferParty(s, meId) || isAdmin) && (
                              <Button size="sm" variant="ghost" onClick={() => setProof(s.id)}>
                                <ImageIcon /> Bukti
                              </Button>
                            )}
                            {canRemind && (
                              <>
                                <Button size="sm" variant="ghost" asChild>
                                  <a href={whatsappLink(group?.name ?? "", from, to, s.amount)} target="_blank" rel="noreferrer">
                                    <MessageCircleIcon data-icon="inline-start" /> WhatsApp manual
                                  </a>
                                </Button>
                                <Button size="sm" variant="ghost" onClick={() => remind(s)} disabled={busy === `remind-${s.id}`}>
                                  {busy === `remind-${s.id}` ? <Spinner /> : <BellRingIcon />} Ingatkan
                                </Button>
                              </>
                            )}
                            {claimed && recipientSide && (
                              <>
                                <Button size="sm" variant="ghost" onClick={() => setRejecting(s)}>
                                  <XIcon /> Tolak
                                </Button>
                                <Button size="sm" onClick={() => confirm(s)} disabled={busy === `confirm-${s.id}`}>
                                  {busy === `confirm-${s.id}` ? <Spinner /> : <CheckIcon />} Konfirmasi
                                </Button>
                              </>
                            )}
                            {!claimed && debtor && (
                              <Button size="sm" variant="secondary" onClick={() => setPaying({ settlement: s, mode: "claim" })}>
                                Lunasi
                              </Button>
                            )}
                            {!claimed && !debtor && recipientSide && (
                              <Button size="sm" variant="secondary" onClick={() => setPaying({ settlement: s, mode: "receive" })}>
                                Tandai diterima
                              </Button>
                            )}
                          </>
                        }
                      />
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ul>
          )}
        </Panel>

        <Panel
          title="Putaran berjalan"
          action={preview.transfers.length > 0 ? <Badge variant="secondary">{preview.transfers.length} transfer</Badge> : undefined}
        >
          {preview.error ? (
            <p className="text-sm text-negative">{preview.error}</p>
          ) : preview.transfers.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada saldo baru sejak settle up terakhir.</p>
          ) : (
            <div className="flex flex-col gap-4">
              <p className="text-sm text-muted-foreground">
                Kalau di-settle sekarang, transfernya seperti ini. Tally mencocokkan yang paling berutang dengan yang paling
                berpiutang, jadi transfernya sedikit — paling banyak satu lebih sedikit dari jumlah orang yang terlibat.
              </p>
              <ul className="-my-3 divide-y divide-rule">
                {preview.transfers.map((t) => (
                  <li key={`${t.fromMember}-${t.toMember}`}>
                    <TransferRow from={membersById.get(t.fromMember)} to={membersById.get(t.toMember)} amount={t.amount} meId={meId} />
                  </li>
                ))}
              </ul>
              {open &&
                (isAdmin ? (
                  <Button onClick={() => setConfirmSettle(true)} className="w-full sm:w-fit">
                    Settle up sekarang
                  </Button>
                ) : (
                  <p className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">
                    Hanya admin grup yang bisa memulai settle up. Kabari admin bila sudah waktunya.
                  </p>
                ))}
            </div>
          )}
        </Panel>

        <Panel title="Sudah lunas">
          {paid.loading && !paid.data ? (
            <span className="block h-24 animate-pulse rounded-xl bg-muted" />
          ) : (paid.data?.length ?? 0) === 0 ? (
            <EmptyState title="Belum ada transfer yang lunas" className="border-none p-0" />
          ) : (
            <ul className="-my-3 divide-y divide-rule">
              <AnimatePresence initial={false}>
                {paid.data!.map((s) => (
                  <motion.li key={s.id} layout variants={listItem} initial="initial" animate="animate" exit="exit">
                    <TransferRow
                      from={membersById.get(s.fromMember)}
                      to={membersById.get(s.toMember)}
                      amount={s.amount}
                      meId={meId}
                      meta={`Lunas${s.markedAt ? ` · ${formatDateTime(s.markedAt.toDate())}` : ""}${
                        s.markedByMember ? ` · dikonfirmasi ${nameOf(s.markedByMember)}${s.confirmedByAdmin ? " (admin)" : ""}` : ""
                      }${s.note ? ` · ${s.note}` : ""}`}
                      actions={
                        <>
                          {s.hasProof && (isTransferParty(s, meId) || isAdmin) && (
                            <Button size="sm" variant="ghost" onClick={() => setProof(s.id)}>
                              <ImageIcon /> Bukti
                            </Button>
                          )}
                          {actsAsRecipient(s) && open && (
                            <Button size="sm" variant="ghost" onClick={() => setReopening(s)}>
                              <RotateCcwIcon /> Belum masuk?
                            </Button>
                          )}
                        </>
                      }
                    />
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </Panel>
      </div>

      <AlertDialog open={confirmSettle} onOpenChange={setConfirmSettle}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Settle up {preview.transfers.length} transfer?</AlertDialogTitle>
            <AlertDialogDescription>
              Semua transaksi sampai sekarang dikunci ke putaran ini dan saldo berjalan kembali nol. Transaksi baru masuk putaran
              berikutnya. Yang berutang menekan “Lunasi” setelah transfer, lalu penerima mengonfirmasi.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <ul className="flex flex-col gap-1 rounded-xl bg-muted px-4 py-3 text-sm">
            {preview.transfers.map((t) => (
              <li key={`${t.fromMember}-${t.toMember}`} className="flex justify-between gap-3">
                <span className="truncate">
                  {membersById.get(t.fromMember)?.displayName} → {membersById.get(t.toMember)?.displayName}
                </span>
                <span className="money font-semibold">{formatRupiah(t.amount)}</span>
              </li>
            ))}
          </ul>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                void runSettleUp();
              }}
              disabled={busy === "settle"}
            >
              {busy === "settle" && <Spinner />} Settle up
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {paying && (
        <MarkPaidSheet
          key={paying.settlement.id}
          groupId={groupId}
          settlement={paying.settlement}
          mode={paying.mode}
          from={membersById.get(paying.settlement.fromMember)}
          to={membersById.get(paying.settlement.toMember)}
          meId={meId}
          open
          onOpenChange={(value) => !value && setPaying(null)}
        />
      )}

      <ResponsiveSheet
        open={rejecting !== null}
        onOpenChange={(value) => !value && setRejecting(null)}
        title="Tolak pembayaran?"
        description={
          rejecting
            ? `${nameOf(rejecting.fromMember)} bilang sudah transfer ${formatRupiah(rejecting.amount)}. Tolak bila uangnya belum masuk — alasanmu akan dikirim ke ${nameOf(rejecting.fromMember)}.`
            : undefined
        }
      >
        <div className="flex flex-col gap-4 pb-2">
          <Textarea
            value={rejectNote}
            onChange={(e) => setRejectNote(e.target.value)}
            placeholder="mis. Belum ada transfer masuk di BCA per 12 Okt"
            className="min-h-24 text-base"
            aria-label="Alasan menolak"
          />
          <Button variant="destructive" onClick={reject} disabled={!rejectNote.trim() || busy === "reject"}>
            {busy === "reject" && <Spinner />} Tolak pembayaran
          </Button>
        </div>
      </ResponsiveSheet>

      <ResponsiveSheet
        open={reopening !== null}
        onOpenChange={(value) => !value && setReopening(null)}
        title="Uangnya belum masuk?"
        description="Transfer akan kembali berstatus belum lunas. Tulis alasannya supaya yang berutang tahu."
      >
        <div className="flex flex-col gap-4 pb-2">
          <Textarea
            value={reopenNote}
            onChange={(e) => setReopenNote(e.target.value)}
            placeholder="mis. Belum ada transfer masuk di BCA per 12 Okt"
            className="min-h-24 text-base"
            aria-label="Alasan membuka ulang"
          />
          <Button onClick={reopen} disabled={!reopenNote.trim() || busy === "reopen"}>
            {busy === "reopen" && <Spinner />} Buka lagi transfer ini
          </Button>
        </div>
      </ResponsiveSheet>

      {proof && <ProofViewer groupId={groupId} settlementId={proof} open onOpenChange={(value) => !value && setProof(null)} />}
    </PageTransition>
  );
}
