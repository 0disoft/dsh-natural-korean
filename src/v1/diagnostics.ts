import { budgetRange } from "./budget.js";
import { ZodError } from "zod";

export type Diagnostic = {
  code:
    | "scopeLimit"
    | "invalid"
    | "invalidJson"
    | "invalidField"
    | "rangeField"
    | "duplicateTerm"
    | "absolute"
    | "duplicatePath"
    | "missingProfile"
    | "profileCycle"
    | "profileConflict"
    | "duplicateInstruction"
    | "budgetRule"
    | "blockedRule"
    | "wrongStyle"
    | "wrongFormat"
    | "parentInvalid"
    | "parentRule"
    | "parentFallback"
    | "unavailable"
    | "badArchive"
    | "limit";
  path: (string | number)[];
  ruleId?: string;
  params: Record<string, string | number>;
};

export function issue(
  code: Diagnostic["code"],
  path: Diagnostic["path"] = [],
  params: Diagnostic["params"] = {},
  ruleId?: string,
): Diagnostic {
  return { code, path, params, ...(ruleId ? { ruleId } : {}) };
}
export function failure(message: string, ...diagnostics: Diagnostic[]) {
  return Object.assign(new Error(message), { diagnostics });
}
// Keep the original exception types and messages for existing consumers.
export function diagnosticsOf(error: unknown): Diagnostic[] {
  if (
    error instanceof Error &&
    "diagnostics" in error &&
    Array.isArray(error.diagnostics)
  )
    return error.diagnostics;
  if (error instanceof SyntaxError) return [issue("invalidJson")];
  if (error instanceof ZodError)
    return error.issues.flatMap((i) => {
      const path = i.path.map((k) => (typeof k === "number" ? k : String(k)));
      if (i.code === "unrecognized_keys")
        return i.keys.map((k) => issue("invalidField", [...path, k]));
      if (
        (path.length === 1 && path[0] === "childBudget") ||
        (path.at(-2) === "budget" && path.at(-1) === "maxTokens")
      )
        return [issue("rangeField", path, { ...budgetRange })];
      if (i.code === "custom" && path.at(-1) === "glossary")
        return [issue("duplicateTerm", path)];
      return [issue("invalidField", path)];
    });
  return [issue("invalid")];
}
