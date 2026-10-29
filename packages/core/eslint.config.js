import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(js.configs.recommended, ...tseslint.configs.recommended, {
  rules: {
    // core tidak boleh bergantung pada apa pun di luar dirinya (kecuali zod).
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          { group: ["firebase", "firebase/*", "firebase-admin", "firebase-admin/*", "firebase-functions", "firebase-functions/*"], message: "packages/core harus murni: jangan impor Firebase." },
          { group: ["next", "next/*", "react", "react-dom"], message: "packages/core harus murni: jangan impor Next.js/React." },
        ],
      },
    ],
  },
});
