import { failure, diagnosticsOf } from "./diagnostics.js";
import { contexts } from "./contexts.js";
import { parseConfig, type ConfigV1, type Layer } from "./schema.js";
import { freeze, resolveProfile } from "./profile.js";
import { checkPlan } from "./planner.js";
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
  function proofs() {
    return {
      tasks: new Set<string>(),
      paths: new Set<string>(),
      sessions: new Set<string>(),
    };
  }
  let base: string | undefined,
    proven = proofs();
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
    // With no comparison document, contexts visits the full Cartesian product.
    // Publish its three axes only after every combination has succeeded.
    const next = proofs();
    for (const group of contexts(doc, undefined, constraints)) {
      yield;
      if (!group) continue;
      const { task, path, session } = group;
      next.tasks.add(task.signature);
      next.paths.add(path.signature);
      next.sessions.add(session.signature);
      if (
        base === signature &&
        proven.tasks.has(task.signature) &&
        proven.paths.has(path.signature) &&
        proven.sessions.has(session.signature)
      )
        continue;
      for (const origin of origins) {
        const header = { ...group.header, origin };
        try {
          const profile = resolveProfile(doc, header);
          const plan = checkPlan(profile);
          if (plan.errors.length)
            throw failure(
              JSON.stringify({
                chain: profile.chain,
                sources: profile.sources,
                errors: plan.errors,
                remedies: plan.remedies,
              }),
              ...plan.diagnostics,
            );
        } catch (e) {
          throw failure(
            JSON.stringify(header) +
              " " +
              (e instanceof Error ? e.message : "invalid"),
            ...diagnosticsOf(e).map((d) => ({
              ...d,
              params: {
                ...d.params,
                ...(header.cwd ? { cwd: header.cwd } : {}),
                ...(header.id ? { session: header.id } : {}),
                ...(header.agentPreset ? { task: header.agentPreset } : {}),
                ...(origin ? { origin } : {}),
              },
            })),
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
