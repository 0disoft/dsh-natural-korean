import { costs } from "../prompt/costs.js";
export const cost = (text: string) =>
  (Object.hasOwn(costs, text)
    ? costs[text]
    : new TextEncoder().encode(text).length) + 1;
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
