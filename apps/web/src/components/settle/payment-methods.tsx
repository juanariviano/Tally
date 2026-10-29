"use client";

import { CopyIcon } from "lucide-react";
import { toast } from "sonner";
import type { PaymentMethod } from "@tally/core";
import { Button } from "@/components/ui/button";

/** Rekening bank / e-wallet penerima, dengan tombol salin nomor (bank & e-wallet lokal). */
export function PaymentMethodsList({ methods, ownerName }: { methods: PaymentMethod[]; ownerName: string }) {
  if (methods.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        {ownerName} belum menambahkan rekening atau e-wallet. Tanyakan langsung, atau minta dia mengisinya di halaman Anggota.
      </p>
    );
  }
  return (
    <ul className="flex flex-col gap-2">
      {methods.map((method) => (
        <li
          key={`${method.provider}-${method.accountNumber}`}
          className="flex items-center justify-between gap-3 rounded-xl bg-raised px-3.5 py-2.5"
        >
          <span className="min-w-0">
            <span className="block text-sm font-semibold">
              {method.provider}
              <span className="font-normal text-muted-foreground"> · {method.kind === "bank" ? "Bank" : "E-wallet"}</span>
            </span>
            <span className="money block truncate text-[0.9375rem]">{method.accountNumber}</span>
            {method.accountName && <span className="block truncate text-xs text-muted-foreground">a.n. {method.accountName}</span>}
          </span>
          <Button
            size="sm"
            variant="ghost"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(method.accountNumber.replace(/\s|-/g, ""));
                toast.success(`Nomor ${method.provider} disalin`);
              } catch {
                toast.error("Gagal menyalin. Salin manual ya.");
              }
            }}
          >
            <CopyIcon /> Salin
          </Button>
        </li>
      ))}
    </ul>
  );
}
