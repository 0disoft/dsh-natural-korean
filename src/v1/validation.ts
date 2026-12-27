import { instructionCost } from "./budget.js";
import { failure, diagnosticsOf } from "./diagnostics.js";
import { contexts, affectedProfiles, globalState } from "./contexts.js";
import { parseConfig, type ConfigV1, type Layer } from "./schema.js";
import { freeze, resolveProfile } from "./profile.js";
import { checkPlan } from "./planner.js";
// Only checkPlan may use this projection. It stops after required rules;
// optional glossary entries and preferred text cannot invalidate the plan.
function constraints(
  layer: Layer,
  repeated?: Set<string>,
  model: ConfigV1["costModel"] = "flash-v4",
) {
  return {
    ...layer,
    glossary: undefined,
    glossaryPolicy: undefined,
    instructions: layer.instructions?.map((i) => {
      // Unique IDs never shadow another row. Only their required cost
      // affects validation. Keep a slot so an explicit clear stays distinct.
      if (repeated && !repeated.has(i.id))
        return i.priority === "required" ? instructionCost(model, i.text) : null;
      if (i.priority === "required") return i;
      return { id: i.id, priority: i.priority };
    }),
  };
}

function* validationProjection(doc: ConfigV1) {
  if (doc.reset || doc.children === "delegate") return constraints;
  const projects = Object.values(doc.projects);
  const sessions = Object.values(doc.sessions);
  // Avoid an index for small drafts. Scan in batches like contexts.buckets.
  if (projects.length + sessions.length < 32) return constraints;
  const seen = new Set<string>();
  const repeated = new Set<string>();
  let scanned = 0;
  for (const layers of [
    [doc, doc.defaults],
    Object.values(doc.profiles ?? {}),
    projects,
    sessions,
  ]) {
    for (const layer of layers) {
      if (++scanned % 32 === 0) yield;
      for (const { id } of layer.instructions ?? []) {
        if (seen.has(id)) repeated.add(id);
        else seen.add(id);
      }
    }
  }
  return (layer: Layer) => constraints(layer, repeated, doc.costModel);
}

// Publish the profile graph and axis proofs together, only after a complete pass.
export function validationSteps(metrics?: { groups: number; checks: number }) {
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
    const { profiles } = doc;
    const prior = proven;
    const dirty = affectedProfiles(previous, profiles);
    const { signature, reuse } = globalState(doc, base, dirty);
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
    const projection = yield* validationProjection(doc);
    for (const group of contexts(doc, undefined, projection, dirty)) {
      yield;
      if (!group) continue;
      if (metrics) metrics.groups++;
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
          if (metrics) metrics.checks++;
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
