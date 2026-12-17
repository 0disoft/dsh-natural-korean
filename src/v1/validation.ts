import { contexts } from "./contexts.js";
import { parseConfig, type ConfigV1, type Layer } from "./schema.js";
import { freeze, resolveProfile } from "./profile.js";
import { compilePlan } from "./planner.js";
// Preferred instructions cannot invalidate a plan. Keep IDs for duplicate
// detection and shadowing, and never use this projection for rendering.
function constraints(layer: Layer) {
  return {
    ...layer,
    instructions: layer.instructions?.map((i) =>
      i.priority === "preferred" ? { id: i.id, priority: i.priority } : i,
    ),
  };
}
// Only keep successful combinations of the previous document. A changed shared
// profile or global setting invalidates all proofs, including indirect uses.
export function validationSteps() {
  let base: string | undefined,
    proven = new Set<string>();
  return function* (input: unknown) {
    const doc = parseConfig(input);
    const { projects, sessions, tasks, revision, ...global } = doc;
    const signature = JSON.stringify(global);
    if (signature !== base)
      for (const id of Object.keys(doc.profiles ?? {})) {
        yield;
        resolveProfile({ ...doc, defaults: { use: [id] } });
      }
    // Local and delegated children start with the main plan. Disabled children
    // emit no rules. Only light mode has independent local budget constraints.
    const origins =
      doc.children === "light" ? [undefined, "subagent"] : [undefined];
    const next = new Set<string>();
    for (const group of contexts(doc, undefined, constraints)) {
      yield;
      if (!group) continue;
      const proof = JSON.stringify([
        group.task.signature,
        group.path.signature,
        group.session.signature,
      ]);
      next.add(proof);
      if (base === signature && proven.has(proof)) continue;
      for (const origin of origins) {
        const header = { ...group.header, origin };
        try {
          const profile = resolveProfile(doc, header);
          const plan = compilePlan(profile);
          if (plan.errors.length)
            throw Error(
              JSON.stringify({
                chain: profile.chain,
                sources: profile.sources,
                errors: plan.errors,
                remedies: plan.remedies,
              }),
            );
        } catch (e) {
          throw Error(
            JSON.stringify(header) +
              " " +
              (e instanceof Error ? e.message : "invalid"),
          );
        }
      }
    }
    base = signature;
    proven = next;
    return freeze(doc);
  };
}
export function validator() {
  const steps = validationSteps();
  return (input: unknown) => {
    const iterator = steps(input);
    for (;;) {
      const step = iterator.next();
      if (step.done) return step.value;
    }
  };
}
export function validateConfig(input: unknown): ConfigV1 {
  return validator()(input);
}
