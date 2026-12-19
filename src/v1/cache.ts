import { nearestProject } from "./profile.js";
import { resolveExecution } from "./execution.js";
import {
  compilePlan,
  renderKey,
  freeze,
  resolveProfile,
  type Plan,
  type Profile,
} from "./engine.js";
import { type ConfigV1, type Header } from "./schema.js";
// Per instance. Never share between installations or delegated agent contexts.
export function planCache(limit = 128) {
  const entries = new Map<
    string,
    { header: Header; profile: Profile; plan: Plan }
  >();
  function key(h: Header) {
    return JSON.stringify([h.cwd, h.id, h.origin, h.agentPreset]);
  }
  let recent: { key: string; plan: Plan } | undefined;
  function compile(p: Profile) {
    const key = renderKey(p);
    const { sources, trace, chain, revision } = p;
    const plan =
      recent?.key === key
        ? Object.freeze({ ...recent.plan, sources, trace, chain, revision })
        : compilePlan(p);
    if (!plan.errors.length) recent = { key, plan };
    return plan;
  }
  function content(p: Profile) {
    return JSON.stringify({ ...p, revision: 0 });
  }
  let lastPath: string | undefined, project: string | undefined;
  return {
    refresh(doc: ConfigV1) {
      recent = undefined;
      lastPath = project = undefined;
      for (const [id, entry] of entries) {
        if (
          doc.children === "delegate" ||
          content(resolveProfile(doc, entry.header)) !== content(entry.profile)
        )
          entries.delete(id);
        else if (entry.plan.revision !== doc.revision)
          entry.plan = freeze({ ...entry.plan, revision: doc.revision });
      }
    },
    get(doc: ConfigV1, h: Header) {
      if (lastPath !== h.cwd) {
        project = nearestProject(doc, h.cwd);
        lastPath = h.cwd;
      }
      const header = {
        cwd: project,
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
        const { profile, plan } = resolveExecution(
          doc,
          header,
          undefined,
          false,
          compile,
        );
        entry = {
          header,
          profile,
          plan,
        };
      }
      entries.set(id, entry);
      if (entries.size > limit) entries.delete(entries.keys().next().value!);
      return entry.plan;
    },
  };
}
