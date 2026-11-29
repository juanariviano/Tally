"use client";

import { ArrowLeftRightIcon, CheckIcon, ChevronRightIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { formatRupiah, settleBalances } from "@tally/core";
import { MemberAvatar } from "@/components/members/member-avatar";
import { Money } from "@/components/money/money";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Balances } from "@tally/core";
import type { Member, Settlement } from "@/hooks/use-group";
import { PaymentMethodsList } from "./payment-methods";
import { isParty } from "./transfer-row";

/**
 * Satu langkah berikutnya untukku di grup ini, urut dari yang butuh tindakanku:
 * konfirmasi transfer masuk → bayar → menunggu penerima → menunggu pengirim → pratinjau settle up.
 * Hanya menampilkan data; aksi tulis tetap lewat MarkPaidSheet / halaman Settle up (API server).
 */
export function NextTransferCard({
  groupId,
  me,
  pending,
  membersById,
  members,
  balances,
  myPosition,
  onPay,
  onReceive,
}: {
  groupId: string;
  me: Member | null;
  pending: Settlement[];
  membersById: Map<string, Member>;
  members: Member[];
  balances: Balances | undefined;
  myPosition: number;
  onPay: (settlement: Settlement) => void;
  onReceive: (settlement: Settlement) => void;
}) {
  const settleHref = `/groups/${groupId}/settle`;
  const name = (id: string) => (id === me?.id ? "Kamu" : (membersById.get(id)?.displayName ?? "Anggota"));

  if (!me) return null;
  // `pending` sudah terurut dari nominal terbesar (GroupProvider).
  const mine = pending.filter((s) => isParty(s, me.id));
  const toConfirm = mine.filter((s) => s.toMember === me.id && s.status === "claimed");
  const toPay = mine.filter((s) => s.fromMember === me.id && s.status === "pending");
  const awaiting = mine.filter((s) => s.fromMember === me.id && s.status === "claimed");
  const owed = mine.filter((s) => s.toMember === me.id && s.status === "pending");

  if (toConfirm[0]) {
    const s = toConfirm[0];
    return (
      <Card title="Perlu kamu konfirmasi" badge={toConfirm.length > 1 ? `1 dari ${toConfirm.length}` : undefined}>
        <PartyRow member={membersById.get(s.fromMember)} label={`${name(s.fromMember)} bilang sudah transfer`} amount={s.amount} />
        <p className="text-sm text-pretty text-muted-foreground">Cek mutasi rekeningmu, lalu konfirmasi atau tolak dengan alasan.</p>
        <Button asChild>
          <Link href={settleHref} transitionTypes={["nav-tab"]}>
            <CheckIcon /> Cek &amp; konfirmasi
          </Link>
        </Button>
      </Card>
    );
  }

  if (toPay[0]) {
    const s = toPay[0];
    const recipient = membersById.get(s.toMember);
    const then = toPay[1];
    return (
      <Card title="Transfer berikutnya" badge={toPay.length > 1 ? `1 dari ${toPay.length}` : undefined} raised>
        <PartyRow member={recipient} label={`Ke ${name(s.toMember)}`} amount={s.amount} large />
        <PaymentMethodsList methods={(recipient?.paymentMethods ?? []).slice(0, 1)} ownerName={recipient?.displayName ?? "Penerima"} />
        <Button variant="strong" onClick={() => onPay(s)}>
          <CheckIcon /> Sudah transfer · Lunasi
        </Button>
        {then ? (
          <FooterLink href={settleHref}>
            Lalu <strong className="money text-foreground">{formatRupiah(then.amount)}</strong> ke {name(then.toMember)}
          </FooterLink>
        ) : (
          <p className="text-center text-xs text-muted-foreground">{name(s.toMember)} mengonfirmasi setelah uangnya masuk. Bukti bayar opsional.</p>
        )}
      </Card>
    );
  }

  if (awaiting[0]) {
    const s = awaiting[0];
    return (
      <Card title="Menunggu konfirmasi">
        <PartyRow member={membersById.get(s.toMember)} label={`Ke ${name(s.toMember)}`} amount={s.amount} />
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <Badge variant="warning">Menunggu {name(s.toMember)}</Badge>
          Kamu sudah menandai transfer ini lunas.
        </p>
        <FooterLink href={settleHref}>Lihat semua transfer</FooterLink>
      </Card>
    );
  }

  if (owed[0]) {
    const s = owed[0];
    return (
      <Card title="Akan kamu terima" badge={owed.length > 1 ? `1 dari ${owed.length}` : undefined}>
        <PartyRow member={membersById.get(s.fromMember)} label={`Dari ${name(s.fromMember)}`} amount={s.amount} />
        <p className="text-sm text-pretty text-muted-foreground">
          {name(s.fromMember)} belum menandai transfer ini. Sudah terima tunai atau transfer? Tandai saja.
        </p>
        <Button variant="secondary" onClick={() => onReceive(s)}>
          Tandai diterima
        </Button>
      </Card>
    );
  }

  // Belum ada putaran yang menunggu: tunjukkan apa yang terjadi bila di-settle sekarang.
  let preview: { fromMember: string; toMember: string; amount: number } | undefined;
  if (myPosition !== 0 && balances) {
    try {
      preview = settleBalances(balances, members.map((m) => m.id)).find((t) => isParty(t, me.id));
    } catch {
      preview = undefined;
    }
  }

  return (
    <Card title="Transfer berikutnya">
      {preview ? (
        <>
          <PartyRow
            member={membersById.get(preview.fromMember === me.id ? preview.toMember : preview.fromMember)}
            label={preview.fromMember === me.id ? `Ke ${name(preview.toMember)}` : `Dari ${name(preview.fromMember)}`}
            amount={preview.amount}
          />
          <p className="text-sm text-pretty text-muted-foreground">Perkiraan bila grup di-settle sekarang. Admin bisa settle up kapan saja.</p>
        </>
      ) : (
        <p className="text-sm text-pretty text-muted-foreground">Tidak ada transfer yang menunggu. Saldo putaran berjalan bisa di-settle kapan saja.</p>
      )}
      <Button asChild variant="secondary">
        <Link href={settleHref} transitionTypes={["nav-tab"]}>
          <ArrowLeftRightIcon data-icon="inline-start" aria-hidden /> Buka pelunasan
        </Link>
      </Button>
    </Card>
  );
}

function Card({ title, badge, raised, children }: { title: string; badge?: string; raised?: boolean; children: ReactNode }) {
  return (
    <section
      aria-label={title}
      className={
        raised
          ? "flex flex-col gap-3.5 rounded-card border bg-card p-4.5 shadow-[0_12px_32px_-18px_rgb(23_6_100/0.18)] lg:p-5"
          : "flex flex-col gap-3.5 rounded-card border bg-card p-4.5 lg:p-5"
      }
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[0.9375rem] font-bold">{title}</h2>
        {badge && <Badge variant="neutral">{badge}</Badge>}
      </div>
      {children}
    </section>
  );
}

function PartyRow({ member, label, amount, large }: { member: Member | undefined; label: string; amount: number; large?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      {member ? <MemberAvatar member={member} size="md" /> : <span className="size-10 rounded-full bg-muted" />}
      <span className="min-w-0 flex-1 truncate text-[0.9375rem] font-bold">{label}</span>
      <Money value={amount} className={large ? "text-[1.375rem] font-bold tracking-[-0.02em]" : "text-[0.9375rem] font-bold"} />
    </div>
  );
}

function FooterLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      transitionTypes={["nav-tab"]}
      className="flex min-h-9 items-center gap-1.5 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
    >
      <span className="flex-1">{children}</span>
      <ChevronRightIcon className="size-4" />
    </Link>
  );
}
