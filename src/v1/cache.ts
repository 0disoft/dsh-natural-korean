import { resolveExecution } from "./execution.js";
import { freeze, resolveProfile, type Plan } from "./engine.js";
import { type ConfigV1, type Header } from "./schema.js";
// Per instance. Never share between installations or delegated agent contexts.
export function planCache(limit = 128) {
  const entries = new Map<
    string,
    { header: Header; profile: string; plan: Plan }
  >();
  function key(h: Header) {
    return JSON.stringify([h.cwd, h.id, h.origin, h.agentPreset]);
  }
  function content(p: ReturnType<typeof resolveProfile>) {
    return JSON.stringify({ ...p, revision: 0 });
  }
  return {
    refresh(doc: ConfigV1) {
      for (const [id, entry] of entries) {
        if (
          doc.children === "delegate" ||
          content(resolveProfile(doc, entry.header)) !== entry.profile
        )
          entries.delete(id);
        else if (entry.plan.revision !== doc.revision)
          entry.plan = freeze({ ...entry.plan, revision: doc.revision });
      }
    },
    get(doc: ConfigV1, h: Header) {
      const header = {
        cwd: h.cwd,
        origin: h.origin,
        id: h.id && Object.hasOwn(doc.sessions, h.id) ? h.id : undefined,
        agentPreset:
          h.agentPreset && doc.tasks && Object.hasOwn(doc.tasks, h.agentPreset)
            ? h.agentPreset
            : undefined,
      };
      const id = key(header);
      let entry = entries.get(id);
      if (entry) entries.delete(id);
      else {
        const { profile, plan } = resolveExecution(doc, header);
        entry = {
          header,
          profile: content(profile),
          plan,
        };
      }
      entries.set(id, entry);
      if (entries.size > limit) entries.delete(entries.keys().next().value!);
      return entry.plan;
    },
  };
}
