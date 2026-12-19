import { compact, extended, contextual, nuance } from "./variants.js";
import { ids, meta, rules, type Id } from "../rules/registry.js";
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

export function chooseVariant(
  profile: Profile,
  id: Id,
  mode: string,
  must: boolean,
  available: number,
  price: (text: string, variant?: string) => number,
) {
  const variants: [string, string][] = [["standard", rules[id]]];
  if (profile.adaptive) {
    if (mode === "상세" && extended[id])
      variants.unshift(["detailed", extended[id]]);
    if (compact[id]) variants.push(["compact", compact[id]]);
  }
  const candidate = profile.experiment?.variants[id];
  if (profile.adaptive && !must && candidate) {
    if (candidate === "contextual" || candidate === "nuance") {
      const text = (candidate === "nuance" ? nuance : contextual)[id];
      if (text) variants.unshift([candidate, text]);
    }
    variants.sort(
      ([a], [b]) => Number(b === candidate) - Number(a === candidate),
    );
  }
  return (
    variants.find(([kind, text]) => text && price(text, kind) <= available) ??
    variants.at(-1)!
  );
}

// Each slot holds the minimum price of required rules strictly after it.
export function reservations(
  sequence: Id[],
  boundary: number,
  price: (text: string) => number,
) {
  const result: number[] = [];
  let total = 0;
  for (let i = boundary - 1; i >= 0; i--) {
    result[i] = total;
    const id = sequence[i];
    total += price(compact[id] ?? rules[id]);
  }
  return result;
}
