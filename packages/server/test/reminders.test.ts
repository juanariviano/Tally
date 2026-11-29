import { Timestamp } from "firebase-admin/firestore";
import { beforeEach, expect, it, vi } from "vitest";
import { markNotificationReadHandler } from "../src/handlers/notifications";
import { markSettlementPaidHandler, sendSettlementReminderHandler } from "../src/handlers/settlements";
import { notificationsCol, settlementsCol } from "../src/lib/refs";
import { sendPush } from "../src/services/notify";
import { runScheduledReminders } from "../src/services/reminders";
import { expectCode, req, setupGroupWithTransfers, transferFrom } from "./helpers";

vi.mock(import("../src/services/notify"), async (importOriginal) => ({
  ...await importOriginal(),
  sendPush: vi.fn(),
}));

beforeEach(() => {
  vi.mocked(sendPush).mockReset().mockResolvedValue(1);
});

it("manual dan cron bersamaan hanya mengingatkan transfer pending sekali", async () => {
  const g = await setupGroupWithTransfers();
  const s = await transferFrom(g, "Budi");
  const claimed = await transferFrom(g, "Carol");
  const input = { groupId: g.groupId, settlementId: s.id };
  await markSettlementPaidHandler(req("carol", { groupId: g.groupId, settlementId: claimed.id }));
  const due = Timestamp.fromMillis(Date.now() - 1000);
  await settlementsCol(g.groupId).doc(s.id).update({ nextReminderAt: due });
  await settlementsCol(g.groupId).doc(claimed.id).update({ nextReminderAt: due });
  await expectCode(sendSettlementReminderHandler(req("dina", input)), "permission-denied");
  const results = await Promise.allSettled([sendSettlementReminderHandler(req("alice", input)), runScheduledReminders()]);
  expect(results[1]?.status).toBe("fulfilled");
  expect(sendPush).toHaveBeenCalledTimes(1);
  expect(sendPush).toHaveBeenCalledWith("budi", expect.objectContaining({ data: input }));
  expect((await transferFrom(g, "Budi")).reminderCount).toBe(1);
  expect((await transferFrom(g, "Carol")).reminderCount).toBe(0);
  const inbox = await notificationsCol("budi").get();
  expect(inbox.size).toBe(2); // transfer baru + pengingat
  const notice = inbox.docs.find((doc) => String(doc.get("title")).startsWith("Pengingat"))!;
  await expectCode(markNotificationReadHandler(req("dina", { notificationId: notice.id })), "not-found");
  await markNotificationReadHandler(req("budi", { notificationId: notice.id }));
  expect((await notice.ref.get()).get("readAt")).toBeInstanceOf(Timestamp);
  expect((await notificationsCol("alice").get()).size).toBe(1); // klaim pembayaran Carol
});

it("tetap menyimpan notifikasi Tally ketika pengiriman push gagal", async () => {
  const g = await setupGroupWithTransfers();
  const s = await transferFrom(g, "Budi");
  vi.mocked(sendPush).mockRejectedValueOnce(new Error("FCM gagal"));
  const result = await sendSettlementReminderHandler(req("alice", { groupId: g.groupId, settlementId: s.id }));
  expect(result).toEqual({ inApp: true, push: 0 });
  expect((await notificationsCol("budi").get()).size).toBe(2);
});
