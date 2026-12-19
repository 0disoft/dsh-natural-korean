import { costs, nuanceCosts } from "../prompt/costs.js";
import { lightCosts } from "./light-costs.js";
import type { Profile } from "./profile.js";
export const budgetRange = Object.freeze({ min: 1, max: 65536 });
const encoder = new TextEncoder();
export const bytes = (text: string) => encoder.encode(text).length;
export const cost = (text: string) =>
  (Object.hasOwn(costs, text) ? costs[text] : bytes(text)) + 1;

export function instructionCost(
  model: Profile["costModel"],
  text: string,
  variant?: string,
  lightIndex?: number,
) {
  if (model === "utf8") return bytes(text) + 1;
  if (lightIndex !== undefined) return lightCosts[lightIndex] + 1;
  if (variant === "nuance" && Object.hasOwn(nuanceCosts, text))
    return nuanceCosts[text] + 1;
  return cost(text);
}
export const tokenizerInfo = {
  model: "deepseek-ai/DeepSeek-V4-Flash",
  sha256: "8f9f37ca37fdc4f5fd36d5cf4d3b0e8392edb4e894fd10cc0d70b4957c8633cf",
  measured: "2026-12-17",
} as const;
export function modelCost(model: string) {
  return [tokenizerInfo.model, "deepseek-flash", "flash-v4"].includes(model)
    ? "flash-v4"
    : "utf8";
}
