import { failure, diagnosticsOf } from "./diagnostics.js";
import { contexts, affectedProfiles, affectedLayer } from "./contexts.js";
import { parseConfig, type ConfigV1, type Layer } from "./schema.js";
import { freeze, resolveProfile } from "./profile.js";
import { checkPlan } from "./planner.js";
// parseConfig has checked every glossary. Its optional allocation happens
// after required rules, so it cannot invalidate them. Keep instruction IDs
// for duplicate detection and shadowing. Never render from this projection.
function constraints(layer: Layer) {
  return {
    ...layer,
    glossary: undefined,
    glossaryPolicy: undefined,
    instructions: layer.instructions?.map((i) =>
      i.priority === "preferred" ? { id: i.id, priority: i.priority } : i,
    ),
  };
}
// Publish the profile graph and axis proofs together, only after a complete pass.
export function validationSteps() {
  function proofs() {
    return {
      tasks: new Set<string>(),
      paths: new Set<string>(),
      sessions: new Set<string>(),
    };
  }
  let previous: ConfigV1["profiles"],
    base: string | undefined,
    proven = proofs();
  return function* (input: unknown) {
    const doc = parseConfig(input);
    const { projects, sessions, tasks, revision, profiles, ...global } = doc;
    const prior = proven;
    const dirty = affectedProfiles(previous, profiles);
    const signature = JSON.stringify(global);
    const reuse = signature === base && !affectedLayer(doc.defaults, dirty);
    for (const id of Object.keys(profiles ?? {})) {
      if (reuse && !dirty.has(id)) continue;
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
    for (const group of contexts(doc, undefined, constraints, dirty)) {
      yield;
      if (!group) continue;
      const { task, path, session } = group;
      next.tasks.add(task.signature);
      next.paths.add(path.signature);
      next.sessions.add(session.signature);
      if (
        reuse &&
        !path.changed &&
        !task.changed &&
        !session.changed &&
        prior.tasks.has(task.signature) &&
        prior.paths.has(path.signature) &&
        prior.sessions.has(session.signature)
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
    previous = profiles;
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
