"use client";

import { onIdTokenChanged, type User } from "firebase/auth";
import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { getFirebase } from "@/lib/firebase/client";

interface AuthState {
  /** null = belum masuk. */
  user: User | null;
  /** false sampai Firebase selesai memulihkan sesi dari penyimpanan peramban. */
  ready: boolean;
  /** Muat ulang data pengguna (mis. setelah akun tamu dihubungkan ke Google). */
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  // Penghitung versi agar komponen ikut dirender ulang walau objek User-nya sama.
  const [, setVersion] = useState(0);

  useEffect(() => {
    const { auth } = getFirebase();
    return onIdTokenChanged(auth, (next) => {
      setUser(next);
      setReady(true);
      setVersion((v) => v + 1);
    });
  }, []);

  const refreshUser = useCallback(async () => {
    const { auth } = getFirebase();
    await auth.currentUser?.reload();
    setUser(auth.currentUser);
    setVersion((v) => v + 1);
  }, []);

  const value = useMemo(() => ({ user, ready, refreshUser }), [user, ready, refreshUser]);
  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth(): AuthState {
  const context = use(AuthContext);
  if (!context) throw new Error("useAuth harus dipakai di dalam <AuthProvider>.");
  return context;
}
