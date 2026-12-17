import { parseConfig } from "./schema.js";
import { freeze, resolveProfile, type Profile } from "./profile.js";
import { compilePlan } from "./planner.js";
export function validateConfig(input: unknown) {
  const doc = parseConfig(input);
  for (const id of Object.keys(doc.profiles ?? {}))
    resolveProfile({ ...doc, defaults: { use: [id] } });
  const contexts = [{}, ...Object.keys(doc.projects).map((cwd) => ({ cwd }))];
  const tasks = [undefined, ...Object.keys(doc.tasks ?? {})];
  const sessions = [undefined, ...Object.keys(doc.sessions)];
  if (contexts.length * sessions.length * tasks.length > 20000)
    throw Error("적용 조합 수 초과");
  for (const agentPreset of tasks)
    for (const ctx of contexts)
      for (const id of sessions)
        for (const origin of [undefined, "subagent"]) {
          const profile = resolveProfile(doc, {
            ...ctx,
            id,
            origin,
            agentPreset,
          });
          const plan = compilePlan(profile);
          if (plan.errors.length)
            throw Error(
              JSON.stringify({
                ctx,
                agentPreset,
                chain: profile.chain,
                sources: profile.sources,
                id,
                origin,
                errors: plan.errors,
                remedies: plan.remedies,
              }),
            );
        }
  return freeze(doc);
}
