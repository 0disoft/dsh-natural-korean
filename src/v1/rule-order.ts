import { variants } from "./variants.js";
import { ids, meta, type Id } from "../rules/registry.js";
import type { Profile } from "./profile.js";
const ordered = [...ids].sort((a, b) => meta[b].priority - meta[a].priority);
export function ruleSequence(policy: Profile["policy"], validating: boolean) {
  const required = new Set(
    ordered.filter((id) => meta[id].required || policy[id] === "require"),
  );
  const neededBy = new Map<Id, Id>();
  for (const id of required)
    for (const parent of meta[id].requires ?? []) {
      const dependency = parent as Id;
      if (!required.has(dependency)) neededBy.set(dependency, id);
      required.add(dependency);
    }
  const sequence: Id[] = [];
  function enqueue(id: Id) {
    if (sequence.includes(id)) return;
    for (const dep of meta[id].requires ?? []) enqueue(dep as Id);
    sequence.push(id);
  }
  for (const id of ordered) if (required.has(id)) enqueue(id);
  const boundary = sequence.length;
  // Optional rules and preferred instructions follow all required dependencies.
  if (!validating) {
    for (const id of ordered) if (policy[id] === "prefer") enqueue(id);
    for (const id of ordered) enqueue(id);
  }
  return { required, neededBy, sequence, boundary };
}

type Price = (text: string, variant?: string) => number;
type Choice = [name: string, text: string];
const priority = { experiment: 0, detailed: 1, always: 2, fallback: 3 };
const selectionOrder = [...variants].sort(
  (a, b) => priority[a.when] - priority[b.when],
);

// Share the same fallback order with required-rule budget reservations.
function choices(id: Id, adaptive: boolean, mode?: string, preferred?: string) {
  const result: Choice[] = [];
  for (const { name, texts, when } of selectionOrder) {
    const text = texts[id];
    if (!text || (!adaptive && when !== "always")) continue;
    if (when === "detailed" && mode !== "상세") continue;
    if (when === "experiment" && name !== preferred) continue;
    if (name === preferred) result.unshift([name, text]);
    else result.push([name, text]);
  }
  return result;
}

export function chooseVariant(
  profile: Profile,
  id: Id,
  mode: string,
  must: boolean,
  available: number,
  price: Price,
) {
  const preferred =
    profile.adaptive && !must ? profile.experiment?.variants[id] : undefined;
  const options = choices(id, profile.adaptive, mode, preferred);
  return (
    options.find(([kind, text]) => price(text, kind) <= available) ??
    options.at(-1)!
  );
}

// Each slot holds the minimum price of required rules strictly after it.
export function reservations(sequence: Id[], boundary: number, price: Price) {
  const result: number[] = [];
  let total = 0;
  for (let i = boundary - 1; i >= 0; i--) {
    result[i] = total;
    const id = sequence[i];
    const [name, text] = choices(id, true).at(-1)!;
    total += price(text, name);
  }
  return result;
}
