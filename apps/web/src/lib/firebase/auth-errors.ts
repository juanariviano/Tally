/** Pesan Bahasa Indonesia untuk kode error Firebase Auth yang paling sering muncul. */
const MESSAGES: Record<string, string> = {
  "auth/invalid-credential": "Email atau kata sandi salah.",
  "auth/invalid-email": "Format email tidak valid.",
  "auth/user-not-found": "Akun dengan email ini belum terdaftar.",
  "auth/wrong-password": "Email atau kata sandi salah.",
  "auth/email-already-in-use": "Email ini sudah terdaftar. Coba masuk.",
  "auth/weak-password": "Kata sandi minimal 6 karakter.",
  "auth/too-many-requests": "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.",
  "auth/network-request-failed": "Tidak ada koneksi internet.",
  "auth/popup-closed-by-user": "Jendela masuk ditutup sebelum selesai.",
  "auth/cancelled-popup-request": "Jendela masuk ditutup sebelum selesai.",
  "auth/popup-blocked": "Peramban memblokir jendela masuk. Izinkan pop-up lalu coba lagi.",
  "auth/credential-already-in-use": "Akun Google ini sudah dipakai akun Tally lain.",
  "auth/provider-already-linked": "Akun ini sudah terhubung.",
  "auth/requires-recent-login": "Masuk ulang dulu untuk melakukan ini.",
  "auth/operation-not-allowed": "Metode masuk ini belum diaktifkan di Firebase Console.",
  "auth/admin-restricted-operation": "Masuk sebagai tamu belum diaktifkan di Firebase Console.",
  "auth/unauthorized-domain":
    "Domain ini belum diizinkan untuk login. Tambahkan di Firebase Console → Authentication → Settings → Authorized domains.",
};

export function authErrorMessage(error: unknown): string {
  const code = (error as { code?: string })?.code ?? "";
  return MESSAGES[code] ?? "Gagal masuk. Coba lagi.";
}

export function authErrorCode(error: unknown): string {
  return (error as { code?: string })?.code ?? "";
}
