import { z } from "zod";
import { ApiError } from "./errors";

/**
 * (c) Validasi input dengan skema Zod bersama dari `@tally/core`.
 * Gagal → `invalid-argument` dengan pesan pertama dan detail per field untuk form.
 */
export function parseInput<S extends z.ZodType>(schema: S, data: unknown): z.output<S> {
  const result = schema.safeParse(data);
  if (!result.success) {
    const flat = z.flattenError(result.error);
    const message = result.error.issues[0]?.message ?? "Input tidak valid.";
    throw new ApiError("invalid-argument", message, {
      fieldErrors: flat.fieldErrors,
      formErrors: flat.formErrors,
    });
  }
  return result.data;
}
