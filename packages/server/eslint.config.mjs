import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["lib/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      // Server berjalan dengan hak Admin SDK; SDK klien tidak boleh terbawa ke sini, dan
      // firebase-functions tidak dipakai lagi sejak pindah ke Vercel (ADR 0009).
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: ["firebase/*", "firebase"], message: "Server memakai firebase-admin, bukan SDK klien." },
            { group: ["firebase-functions", "firebase-functions/*"], message: "Pakai lib/errors & lib/logger (ADR 0009)." },
          ],
        },
      ],
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", ignoreRestSiblings: true },
      ],
    },
  },
);
