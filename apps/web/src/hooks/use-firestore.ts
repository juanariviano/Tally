"use client";

/**
 * Hook listener Firestore (onSnapshot) generik.
 *
 * Biaya: setiap dokumen yang terkirim ke listener dihitung sebagai 1 pembacaan; perubahan
 * berikutnya hanya menghitung dokumen yang berubah. Karena itu semua query koleksi di Tally
 * selalu memakai filter grup + `limit`. Saat offline, data dilayani dari cache lokal.
 *
 * Pola state: hasil disimpan bersama `key` yang menghasilkannya. Bila `key` berubah, status
 * "memuat" diturunkan saat render (key berbeda) — tanpa setState sinkron di dalam effect,
 * dan data milik key lama (mis. grup lain) tidak pernah ikut tampil.
 */
import {
  onSnapshot,
  type DocumentData,
  type DocumentReference,
  type FirestoreError,
  type Query,
} from "firebase/firestore";
import { useEffect, useState } from "react";

export type WithId<T> = T & { id: string };

interface Snapshot<T> {
  key: string | null;
  data: T;
  error: FirestoreError | null;
  fromCache: boolean;
}

export interface SnapshotState<T> {
  data: T;
  error: FirestoreError | null;
  loading: boolean;
  /** true bila data saat ini berasal dari cache lokal (belum terkonfirmasi server). */
  fromCache: boolean;
}

/** Dokumen tunggal. `data`: undefined = memuat, null = tidak ada. */
export function useDocument<T>(
  ref: DocumentReference<DocumentData> | null,
  key: string | null,
): SnapshotState<WithId<T> | null | undefined> {
  const [snapshot, setSnapshot] = useState<Snapshot<WithId<T> | null | undefined>>({
    key: null,
    data: undefined,
    error: null,
    fromCache: false,
  });

  useEffect(() => {
    if (!ref || !key) return;
    return onSnapshot(
      ref,
      (snap) =>
        setSnapshot({
          key,
          data: snap.exists() ? ({ id: snap.id, ...(snap.data() as T) } as WithId<T>) : null,
          error: null,
          fromCache: snap.metadata.fromCache,
        }),
      (error) => setSnapshot({ key, data: null, error, fromCache: false }),
    );
    // `key` mewakili identitas ref (objek ref baru dibuat setiap render).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (snapshot.key !== key) return { data: undefined, error: null, loading: true, fromCache: false };
  return { data: snapshot.data, error: snapshot.error, loading: false, fromCache: snapshot.fromCache };
}

/**
 * Query koleksi. Selalu gunakan `limit` untuk koleksi yang bisa membesar.
 * `family`: key yang sama "jenisnya" (mis. halaman berikutnya dari daftar yang sama) —
 * data lama tetap ditampilkan selama halaman baru dimuat, supaya daftar tidak berkedip.
 */
export function useCollection<T>(
  query: Query<DocumentData> | null,
  key: string | null,
  family?: string,
): SnapshotState<WithId<T>[] | undefined> {
  const [snapshot, setSnapshot] = useState<Snapshot<WithId<T>[] | undefined> & { family?: string }>({
    key: null,
    data: undefined,
    error: null,
    fromCache: false,
  });

  useEffect(() => {
    if (!query || !key) return;
    return onSnapshot(
      query,
      (snap) =>
        setSnapshot({
          key,
          family,
          data: snap.docs.map((d) => ({ id: d.id, ...(d.data() as T) })),
          error: null,
          fromCache: snap.metadata.fromCache,
        }),
      (error) => setSnapshot({ key, family, data: [], error, fromCache: false }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (snapshot.key !== key) {
    const keepPrevious = family !== undefined && snapshot.family === family;
    return { data: keepPrevious ? snapshot.data : undefined, error: null, loading: true, fromCache: false };
  }
  return { data: snapshot.data, error: snapshot.error, loading: false, fromCache: snapshot.fromCache };
}
