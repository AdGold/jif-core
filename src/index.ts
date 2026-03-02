export * from "./schema";
export { validateJIF } from "./validate";
export type { ValidationResult, ValidationError } from "./validate";
export { fillJIF, generateThrows } from "./fill";
export type { GeneratedThrow } from "./fill";

import { JIFSchema, JIF } from "./schema";

export function parseJIF(input: unknown): { success: true; data: JIF } | { success: false; errors: string[] } {
  const result = JIFSchema.safeParse(input);
  if (result.success) {
    return { success: true, data: result.data };
  }
  const errors = result.error.errors.map(e => `${e.path.join(".")}: ${e.message}`);
  return { success: false, errors };
}
