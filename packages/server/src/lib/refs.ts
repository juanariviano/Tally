/** Satu tempat untuk semua path Firestore (lihat CLAUDE.md §6). */
import { db } from "./admin";

export const groupRef = (groupId: string) => db().collection("groups").doc(groupId);
export const membersCol = (groupId: string) => groupRef(groupId).collection("members");
export const invitesCol = (groupId: string) => groupRef(groupId).collection("invites");
export const transactionsCol = (groupId: string) => groupRef(groupId).collection("transactions");
export const historyCol = (groupId: string, transactionId: string) =>
  transactionsCol(groupId).doc(transactionId).collection("history");
export const summaryRef = (groupId: string) => groupRef(groupId).collection("summary").doc("balances");
export const roundsCol = (groupId: string) => groupRef(groupId).collection("rounds");
export const settlementsCol = (groupId: string) => groupRef(groupId).collection("settlements");
export const remindersCol = (groupId: string) => groupRef(groupId).collection("reminders");
/** Foto bukti bayar, satu dokumen per transfer (ADR 0009). */
export const settlementProofRef = (groupId: string, settlementId: string) =>
  groupRef(groupId).collection("settlementProofs").doc(settlementId);

export const userRef = (uid: string) => db().collection("users").doc(uid);
export const devicesCol = (uid: string) => userRef(uid).collection("devices");
export const notificationsCol = (uid: string) => userRef(uid).collection("notifications");

/** Koleksi khusus server (rules menolak semua akses klien). */
export const rateLimitRef = (key: string) => db().collection("rateLimits").doc(key);
export const deletedGroupsCol = () => db().collection("deletedGroups");
