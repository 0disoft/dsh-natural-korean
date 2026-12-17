import { costs } from "../prompt/costs.js";
export const cost = (text: string) =>
  (Object.hasOwn(costs, text)
    ? costs[text]
    : new TextEncoder().encode(text).length) + 1;
