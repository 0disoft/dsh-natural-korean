import { z } from "zod";

export const emptyRetryLimit = z.int().min(0).max(2).default(0);

export function callBudget(remaining, emptyRetries) {
  const retryCeiling = remaining * emptyRetries;
  return { retryCeiling, maximumCalls: remaining + retryCeiling };
}
