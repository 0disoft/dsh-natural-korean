import { parseConfig, type ConfigV1, type Layer } from "./schema.js";
import { freeze, resolveProfile, projectLayers } from "./profile.js";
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
function representatives(keys: string[], data: (key: string) => unknown) {
  const map = new Map<string, string | undefined>([["", undefined]]);
  for (const k of keys) map.set(JSON.stringify(data(k)), k);
  return map;
}
// Only keep successful combinations of the previous document. A changed shared
// profile or global setting invalidates all proofs, including indirect uses.
export function validator() {
  let base: string | undefined,
    proven = new Set<string>();
  return (input: unknown) => {
    const doc = parseConfig(input);
    const { projects, sessions, tasks, revision, ...global } = doc;
    const signature = JSON.stringify(global);
    const n = (x?: object) => 1 + Object.keys(x ?? {}).length;
    if (n(projects) * n(sessions) * n(tasks) > 20000)
      throw Error("적용 조합 수 초과");
    if (signature !== base)
      for (const id of Object.keys(doc.profiles ?? {}))
        resolveProfile({ ...doc, defaults: { use: [id] } });
    const paths = representatives(Object.keys(projects), (k) =>
      projectLayers(doc, k).map(([, l]) => constraints(l)),
    );
    const work = representatives(Object.keys(tasks ?? {}), (k) => tasks![k]);
    const conversations = representatives(Object.keys(sessions), (k) =>
      constraints(sessions[k]),
    );
    const next = new Set<string>();
    for (const [t, agentPreset] of work)
      for (const [p, cwd] of paths)
        for (const [s, id] of conversations) {
          const proof = JSON.stringify([t, p, s]);
          next.add(proof);
          if (base === signature && proven.has(proof)) continue;
          for (const origin of [undefined, "subagent"]) {
            const header = { cwd, id, origin, agentPreset };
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
export function validateConfig(input: unknown): ConfigV1 {
  return validator()(input);
}
