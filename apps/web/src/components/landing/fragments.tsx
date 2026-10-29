import { CameraIcon, CheckIcon, CopyIcon } from "lucide-react";
import { formatRupiah, formatRupiahSigned } from "@tally/core";
import { MemberAvatar } from "@/components/members/member-avatar";

/*
 * Potongan antarmuka Tally yang asli (dibangun dari komponen yang sama dengan aplikasi),
 * dipakai sebagai "gambar" di landing page. Data contoh dijumlah dari barisnya sendiri.
 */

const TRIP = [
  { name: "Juan", order: 0, value: 1_337_500 },
  { name: "Citra", order: 2, value: 412_000 },
  { name: "Budi", order: 1, value: -655_000 },
  { name: "Dewi", order: 3, value: -1_094_500 },
];
// Jumlah semua saldo = 0 (invarian 3).
console.assert(TRIP.reduce((s, p) => s + p.value, 0) === 0, "fragmen saldo harus berjumlah nol");

export function QuickEntryFragment() {
  return (
    <div data-ui className="flex flex-col gap-3 rounded-[1.5rem] bg-card p-5" aria-hidden>
      <div className="flex h-16 items-center gap-2 rounded-lg border border-input px-3.5">
        <span className="text-xl font-semibold text-muted-foreground">Rp</span>
        <span className="money text-[1.75rem] font-semibold tracking-[-0.02em]">150.000</span>
      </div>
      <div className="flex h-11 items-center rounded-lg border border-input px-3.5 text-[0.9375rem]">Bensin 150rb</div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex h-9 items-center gap-1.5 rounded-full bg-secondary px-3.5 text-sm font-semibold text-secondary-foreground">
          <CameraIcon className="size-4" /> Scan struk
        </span>
        <span className="text-xs text-muted-foreground">atau foto struknya, AI yang membaca</span>
      </div>
    </div>
  );
}

export function BalancesFragment() {
  const max = Math.max(...TRIP.map((p) => Math.abs(p.value)));
  return (
    <div data-ui className="flex flex-col gap-3.5 rounded-[1.5rem] bg-card p-5" aria-hidden>
      <p className="text-sm font-semibold">Saldo grup · Liburan Bali</p>
      {TRIP.map((p) => (
        <div key={p.name} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1.5">
          <span className="flex items-center gap-2.5 text-sm font-medium">
            <MemberAvatar member={{ displayName: p.name, order: p.order }} size="xs" />
            {p.name}
          </span>
          <span className={`money text-right text-sm font-semibold ${p.value > 0 ? "text-positive" : "text-negative"}`}>
            {formatRupiahSigned(p.value)}
          </span>
          <span className="col-span-2 grid h-1.5 grid-cols-2">
            <span className="flex justify-end overflow-hidden rounded-l-full bg-muted">
              {p.value < 0 && <span className="h-full rounded-l-full bg-negative" style={{ width: `${(Math.abs(p.value) / max) * 100}%` }} />}
            </span>
            <span className="overflow-hidden rounded-r-full bg-muted">
              {p.value > 0 && <span className="block h-full rounded-r-full bg-positive" style={{ width: `${(p.value / max) * 100}%` }} />}
            </span>
          </span>
        </div>
      ))}
    </div>
  );
}

export function TransferFragment() {
  return (
    <div data-ui className="flex flex-col gap-3 rounded-[1.5rem] bg-card p-5" aria-hidden>
      <div className="flex items-center gap-3">
        <MemberAvatar member={{ displayName: "Dewi", order: 3 }} size="sm" />
        <span className="flex-1 text-[0.9375rem] font-semibold">
          Dewi <span className="font-normal text-muted-foreground">ke</span> Juan
        </span>
        <span className="money text-[0.9375rem] font-semibold">{formatRupiah(1_094_500)}</span>
      </div>
      <div className="flex items-center justify-between rounded-xl bg-raised px-3.5 py-2.5">
        <span>
          <span className="block text-sm font-semibold">BCA</span>
          <span className="money block text-[0.9375rem]">8730 123 456</span>
        </span>
        <span className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-semibold">
          <CopyIcon className="size-4" /> Salin
        </span>
      </div>
      <span className="inline-flex h-10 w-fit items-center gap-1.5 self-end rounded-full bg-positive-soft px-4 text-sm font-semibold text-positive-ink">
        <CheckIcon className="size-4" /> Lunas
      </span>
    </div>
  );
}
