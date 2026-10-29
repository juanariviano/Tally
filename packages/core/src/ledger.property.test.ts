/**
 * Invarian 7, 8, dan 9 diuji pada fungsi ledger murni yang SAMA dengan yang dipanggil
 * Cloud Functions di dalam transaksi Firestore. Urutan operasi dibuat acak oleh fast-check:
 * tambah, ubah, hapus transaksi, settle up, klaim lunas (yang berutang), konfirmasi/tolak/terima
 * (penerima), buka ulang, tutup grup. Status transfer: pending → claimed → paid (aturan produk 2).
 */
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { computeBalances, normalizeBalances, sumBalances } from "./balances";
import {
  applySettlementStatusChange,
  applySettlementsCreated,
  applySettleUp,
  applyTransactionAdded,
  applyTransactionDeleted,
  applyTransactionUpdated,
  canCloseGroup,
  emptySummary,
  isTransactionLocked,
  settlementTransition,
  type GroupCounters,
  type SettlementAction,
  type SummaryState,
} from "./ledger";
import type { SettlementStatus } from "./docs";
import { buildTransaction, type BuiltTransaction } from "./split";
import { TallyError } from "./errors";
import { arbMemberIds, arbTransactionInput, type ArbTransactionInput } from "./testing/arbitraries";

type Op =
  | { kind: "add"; input: ArbTransactionInput }
  | { kind: "update"; pick: number; input: ArbTransactionInput }
  | { kind: "delete"; pick: number }
  | { kind: "settle" }
  | { kind: "transition"; action: SettlementAction; pick: number }
  | { kind: "close" };

const ACTIONS: SettlementAction[] = ["claim", "confirm", "reject", "receive", "reopen"];

function arbOps(members: string[]): fc.Arbitrary<Op[]> {
  const tx = arbTransactionInput(members, 5_000_000);
  const pick = fc.nat({ max: 1_000 });
  return fc.array(
    fc.oneof(
      { weight: 5, arbitrary: tx.map((input): Op => ({ kind: "add", input })) },
      { weight: 2, arbitrary: fc.tuple(pick, tx).map(([p, input]): Op => ({ kind: "update", pick: p, input })) },
      { weight: 2, arbitrary: pick.map((p): Op => ({ kind: "delete", pick: p })) },
      { weight: 1, arbitrary: fc.constant<Op>({ kind: "settle" }) },
      {
        weight: 4,
        arbitrary: fc.tuple(fc.constantFrom(...ACTIONS), pick).map(([action, p]): Op => ({ kind: "transition", action, pick: p })),
      },
      { weight: 1, arbitrary: fc.constant<Op>({ kind: "close" }) },
    ),
    { maxLength: 60 },
  );
}

interface StoredTx {
  seq: number;
  tx: BuiltTransaction;
  deleted: boolean;
}

function expectTallyError(run: () => unknown) {
  expect(run).toThrowError(TallyError);
}

describe("invarian ledger (fast-check, urutan operasi acak)", () => {
  it("invarian 7, 8, 9 bertahan setelah urutan acak tambah/ubah/hapus/settle/lunas/buka ulang/tutup", () => {
    fc.assert(
      fc.property(
        arbMemberIds.chain((members) => arbOps(members).map((ops) => ({ members, ops }))),
        ({ members, ops }) => {
          let summary: SummaryState = emptySummary();
          let group: GroupCounters = { status: "open", pendingCount: 0 };
          const txs: StoredTx[] = [];
          const settlements: { status: SettlementStatus }[] = [];

          for (const op of ops) {
            switch (op.kind) {
              case "add": {
                if (group.status === "closed") break; // server menolak di policies (assertGroupOpen)
                const built = buildTransaction(op.input, members);
                const result = applyTransactionAdded(summary, built);
                summary = result.summary;
                txs.push({ seq: result.seq, tx: built, deleted: false });
                break;
              }
              case "update": {
                if (txs.length === 0 || group.status === "closed") break;
                const target = txs[op.pick % txs.length]!;
                const next = buildTransaction(op.input, members);
                if (target.deleted || isTransactionLocked(target.seq, summary)) {
                  if (!target.deleted) {
                    expectTallyError(() => applyTransactionUpdated(summary, target.tx, next, target.seq));
                  }
                  break;
                }
                summary = applyTransactionUpdated(summary, target.tx, next, target.seq);
                target.tx = next;
                break;
              }
              case "delete": {
                if (txs.length === 0 || group.status === "closed") break;
                const target = txs[op.pick % txs.length]!;
                if (target.deleted) break;
                if (isTransactionLocked(target.seq, summary)) {
                  expectTallyError(() => applyTransactionDeleted(summary, target.tx, target.seq));
                  break;
                }
                summary = applyTransactionDeleted(summary, target.tx, target.seq);
                target.deleted = true;
                break;
              }
              case "settle": {
                if (group.status === "closed") break;
                if (Object.values(summary.balances).every((v) => v === 0)) {
                  expectTallyError(() => applySettleUp(summary, members));
                  break;
                }
                const result = applySettleUp(summary, members);
                summary = result.summary;
                group = applySettlementsCreated(group, result.transfers.length);
                for (let i = 0; i < result.transfers.length; i++) settlements.push({ status: "pending" });
                break;
              }
              case "transition": {
                // Transfer mana pun boleh dipilih; transisi yang tidak sah HARUS ditolak tanpa mengubah apa pun.
                if (settlements.length === 0) break;
                const target = settlements[op.pick % settlements.length]!;
                let next: SettlementStatus;
                try {
                  next = settlementTransition(target.status, op.action);
                } catch (error) {
                  expect(error).toBeInstanceOf(TallyError);
                  break;
                }
                if (group.status === "closed") {
                  // Grup tertutup hanya berisi transfer paid; membuka ulang ditolak.
                  expectTallyError(() => applySettlementStatusChange(group, target.status, next));
                  break;
                }
                group = applySettlementStatusChange(group, target.status, next);
                target.status = next;
                break;
              }
              case "close": {
                const check = canCloseGroup(group, summary);
                if (check.ok) group = { ...group, status: "closed" };
                break;
              }
            }

            // Invarian 8: summary tersimpan == hitung ulang dari transaksi terbuka yang tidak dihapus.
            const open = txs.filter((t) => !t.deleted && !isTransactionLocked(t.seq, summary)).map((t) => t.tx);
            expect(normalizeBalances(summary.balances)).toEqual(normalizeBalances(computeBalances(open)));
            // Invarian 3 pada summary.
            expect(sumBalances(summary.balances)).toBe(0);
            // Invarian 9: pendingCount == jumlah settlement yang BELUM lunas (pending + menunggu konfirmasi).
            expect(group.pendingCount).toBe(settlements.filter((s) => s.status !== "paid").length);
            // Invarian 7: grup closed tidak punya transfer yang belum lunas.
            if (group.status === "closed") {
              expect(settlements.every((s) => s.status === "paid")).toBe(true);
            }
          }
        },
      ),
      { numRuns: 500 },
    );
  });
});

describe("canCloseGroup", () => {
  it("menolak bila masih ada transfer pending atau saldo yang belum di-settle", () => {
    const summary = emptySummary();
    expect(canCloseGroup({ status: "open", pendingCount: 2 }, summary)).toEqual({ ok: false, reason: "pending_transfers" });
    expect(
      canCloseGroup({ status: "open", pendingCount: 0 }, { ...summary, balances: { a: 5, b: -5 } }),
    ).toEqual({ ok: false, reason: "unsettled_balances" });
    expect(canCloseGroup({ status: "closed", pendingCount: 0 }, summary)).toEqual({ ok: false, reason: "already_closed" });
    expect(canCloseGroup({ status: "open", pendingCount: 0 }, summary)).toEqual({ ok: true });
  });
});

describe("settlementTransition (aturan produk 2: klaim → konfirmasi penerima)", () => {
  it("alur normal: belum lunas → klaim → konfirmasi → lunas", () => {
    expect(settlementTransition("pending", "claim")).toBe("claimed");
    expect(settlementTransition("claimed", "confirm")).toBe("paid");
  });

  it("penolakan mengembalikan ke belum lunas; penerima boleh langsung menerima (mis. tunai)", () => {
    expect(settlementTransition("claimed", "reject")).toBe("pending");
    expect(settlementTransition("pending", "receive")).toBe("paid");
    expect(settlementTransition("claimed", "receive")).toBe("paid");
    expect(settlementTransition("paid", "reopen")).toBe("pending");
  });

  it("menolak transisi yang tidak sah dengan pesan yang bisa ditampilkan", () => {
    for (const [status, action] of [
      ["pending", "confirm"],
      ["pending", "reject"],
      ["claimed", "claim"],
      ["paid", "claim"],
      ["paid", "confirm"],
      ["paid", "reject"],
      ["paid", "receive"],
      ["pending", "reopen"],
      ["claimed", "reopen"],
    ] as const) {
      expect(() => settlementTransition(status, action)).toThrowError(
        expect.objectContaining({ code: "invalid_transition", message: expect.any(String) }),
      );
    }
  });

  it("penghitung pendingCount hanya berubah saat masuk/keluar status paid", () => {
    const open: GroupCounters = { status: "open", pendingCount: 2 };
    expect(applySettlementStatusChange(open, "pending", "claimed").pendingCount).toBe(2);
    expect(applySettlementStatusChange(open, "claimed", "pending").pendingCount).toBe(2);
    expect(applySettlementStatusChange(open, "claimed", "paid").pendingCount).toBe(1);
    expect(applySettlementStatusChange(open, "paid", "pending").pendingCount).toBe(3);
  });
});
