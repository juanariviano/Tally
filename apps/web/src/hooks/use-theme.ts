"use client";

import { useCallback, useSyncExternalStore } from "react";

export type ThemePreference = "system" | "light" | "dark";
type Resolved = "light" | "dark";

const STORAGE_KEY = "tally-theme";
const listeners = new Set<() => void>();

/**
 * Dijalankan sebagai skrip inline di <head> (lihat app/layout.tsx) sebelum halaman dilukis,
 * supaya tidak ada kilatan tema terang saat pengguna memilih tema gelap.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("${STORAGE_KEY}");var d=t==="dark"||(t!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.theme=d?"dark":"light";}catch(e){}})()`;

function readPreference(): ThemePreference {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === "light" || value === "dark" ? value : "system";
  } catch {
    return "system";
  }
}

function applyTheme(preference: ThemePreference) {
  const dark =
    preference === "dark" ||
    (preference === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
}

function subscribe(callback: () => void) {
  listeners.add(callback);
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const onChange = () => {
    applyTheme(readPreference());
    callback();
  };
  media.addEventListener("change", onChange);
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(callback);
    media.removeEventListener("change", onChange);
    window.removeEventListener("storage", onChange);
  };
}

function getSnapshot(): string {
  return `${readPreference()}:${document.documentElement.dataset.theme === "dark" ? "dark" : "light"}`;
}

export function useTheme() {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, () => "system:light");
  const [theme, resolvedTheme] = snapshot.split(":") as [ThemePreference, Resolved];

  const setTheme = useCallback((preference: ThemePreference) => {
    try {
      if (preference === "system") localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, preference);
    } catch {
      // localStorage tidak tersedia (mode privat) — tema tetap berlaku untuk sesi ini.
    }
    applyTheme(preference);
    listeners.forEach((listener) => listener());
  }, []);

  return { theme, resolvedTheme, setTheme };
}
