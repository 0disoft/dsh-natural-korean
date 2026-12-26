import { failure, issue } from "./diagnostics.js";
import { provenance } from "./provenance.js";
import {
  fields,
  pathKey,
  type ConfigV1,
  type Layer,
  type Header,
} from "./schema.js";
export function freeze<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    for (const item of Object.values(value)) freeze(item);
    Object.freeze(value);
  }
  return value;
}
// Only the nearest configured project and its ancestors can affect local
// execution. Delegated execution still needs the exact working directory.
export function nearestProject(doc: ConfigV1, cwd?: string) {
  if (!cwd) return;
  // parseConfig already canonicalizes all project keys.
  if (Object.hasOwn(doc.projects, cwd)) return cwd;
  return findProject(doc, pathKey(cwd));
}
function findProject(doc: ConfigV1, path: string) {
  for (let p: string | undefined = path; p; p = parentPath(p)) {
    if (Object.hasOwn(doc.projects, p)) return p;
  }
}
function parentPath(path: string) {
  if (path.endsWith("/")) return;
  const parent = path.slice(0, path.lastIndexOf("/"));
  return !parent || /^[A-Z]:$/.test(parent) ? parent + "/" : parent;
}
export function projectLayers(doc: ConfigV1, cwd?: string) {
  const chain: LayerChain = [];
  let key = nearestProject(doc, cwd);
  while (key) {
    const layer = doc.projects[key];
    chain.unshift(["project:" + key, layer]);
    if (layer.inheritance === "replace") break;
    const parent = parentPath(key);
    key = parent ? findProject(doc, parent) : undefined;
  }
  return chain;
}
export function defaultBudget(mode: string) {
  return mode === "light" ? 120 : mode === "detailed" ? 500 : 280;
}
type LayerChain = [string, Layer][];

function scopeLayers(doc: ConfigV1, h: Header): LayerChain {
  const chain: LayerChain = [
    [
      "global",
      { rules: doc.rules, instructions: doc.instructions, budget: doc.budget },
    ],
    ["defaults", doc.defaults],
  ];
  const baseLength = chain.length;
  chain.push(...projectLayers(doc, h.cwd));
  if (h.agentPreset && doc.tasks && Object.hasOwn(doc.tasks, h.agentPreset))
    chain.push(["task:" + h.agentPreset, { use: [doc.tasks[h.agentPreset]] }]);
  if (h.id && Object.hasOwn(doc.sessions, h.id)) {
    const layer = doc.sessions[h.id];
    if (layer.inheritance === "replace") chain.splice(baseLength);
    chain.push(["session:" + h.id, layer]);
  }
  return chain;
}

function expandProfiles(
  profiles: ConfigV1["profiles"],
  chain: LayerChain,
): LayerChain {
  if (!chain.some(([, layer]) => layer.use?.length)) return chain;
  const expanded: LayerChain = [];
  for (const [source, layer] of chain) {
    const seen = new Set<string>(),
      stack = new Set<string>(),
      fixed = new Map<string, string>();
    function include(id: string) {
      const def =
        profiles && Object.hasOwn(profiles, id) ? profiles[id] : undefined;
      if (!def)
        throw failure(
          "프로필 없음 " + id,
          issue("missingProfile", [source, "use"], { name: id }),
        );
      if (stack.has(id) || stack.size >= 32)
        throw failure(
          "프로필 순환 또는 깊이 초과 " + id,
          issue("profileCycle", ["profiles", id, "use"], { name: id }),
        );
      if (seen.has(id)) return;
      stack.add(id);
      for (const item of def.use ?? []) include(item);
      for (const [key, state] of Object.entries(def.rules ?? {})) {
        if (state !== "require" && state !== "off") continue;
        if (
          fixed.has(key) &&
          fixed.get(key) !== state &&
          (!layer.rules?.[key] || layer.rules[key] === "inherit")
        )
          throw failure(
            "프로필 규칙 충돌 " + key,
            issue("profileConflict", [source, "rules"], {}, key),
          );
        fixed.set(key, state);
      }
      expanded.push(["profile:" + id, def]);
      stack.delete(id);
      seen.add(id);
    }
    for (const id of layer.use ?? []) include(id);
    expanded.push([source, layer]);
  }
  return expanded;
}

export function resolveProfile(doc: ConfigV1, h: Header = {}) {
  return resolveScope(doc, h).profile;
}

export function resolveScope(
  doc: ConfigV1,
  h: Header,
  inspectSuspended = false,
) {
  // Paused documents may contain duplicates. Compare even the overwritten
  // values, but never allow them into an executable profile.
  const paused = inspectSuspended && doc.reset;
  if (paused) doc = { ...doc, reset: false };
  const overwritten: NonNullable<Layer["instructions"]> = [];
  let cleared = false;
  const { sources, trace, record } = provenance();
  const expanded = expandProfiles(doc.profiles, scopeLayers(doc, h));
  const settings: Record<string, string> = {
    tone: "auto",
    length: "auto",
    style: "general",
    format: "auto",
    emoji: "auto",
    mode: "standard",
  };
  const policy: Record<string, string> = Object.create(null);
  const instructions = new Map<
    string,
    NonNullable<Layer["instructions"]>[number]
  >();
  let glossary: Layer["glossary"];
  let glossaryPolicy: Layer["glossaryPolicy"];
  let max: number | undefined;
  for (const [source, layer] of doc.reset ? [] : expanded) {
    for (const key of fields)
      if (layer[key] !== undefined) {
        settings[key] = layer[key]!;
        record(key, source);
      }
    for (const [id, state] of Object.entries(layer.rules ?? {}))
      if (state && state !== "inherit") {
        policy[id] = state;
        record("rule:" + id, source);
      }
    if (layer.budget) {
      max = layer.budget.maxTokens;
      record("budget", source);
    }
    if (layer.glossaryPolicy !== undefined) {
      glossaryPolicy = layer.glossaryPolicy;
      record("glossaryPolicy", source);
    }
    if (layer.glossary) {
      const rows = layer.glossary;
      glossary =
        Object.isFrozen(rows) && rows.every(Object.isFrozen)
          ? rows
          : rows.map((row) => ({ ...row }));
      record("glossary", source, glossary.length ? "set" : "clear");
    }
    if (layer.instructions) {
      const seen = new Set<string>();
      if (!layer.instructions.length) {
        if (source !== "global") cleared = true;
        for (const id of instructions.keys())
          record("instruction:" + id, source, "clear");
        instructions.clear();
      }
      for (const item of layer.instructions) {
        if (seen.has(item.id) && paused)
          overwritten.push(instructions.get(item.id)!);
        else if (seen.has(item.id))
          throw failure(
            "중복 지침 " + item.id,
            issue("duplicateInstruction", [source, "instructions"], {
              name: item.id,
            }),
          );
        seen.add(item.id);
        instructions.set(item.id, item);
        record("instruction:" + item.id, source);
      }
    }
  }
  let enabled = doc.enabled;
  if (h.origin === "subagent") {
    if (doc.children === "off") {
      enabled = false;
      record("enabled", "child");
    }
    if (doc.children === "light") {
      settings.mode = "light";
      record("mode", "child");
    }
  }
  const budget = max ?? defaultBudget(settings.mode);
  const profile = freeze({
    experiment:
      !doc.reset && doc.experiment
        ? structuredClone(doc.experiment)
        : undefined,
    adaptive: !doc.reset && (doc.adaptive ?? false),
    costModel: doc.reset ? "flash-v4" : (doc.costModel ?? "flash-v4"),
    revision: doc.revision,
    enabled,
    settings,
    policy,
    sources,
    trace,
    chain: doc.reset ? [] : expanded.map(([k]) => k),
    instructions: [...instructions.values()].map((x) => ({ ...x })),
    ...(glossary?.length ? { glossary } : {}),
    ...(glossaryPolicy ? { glossaryPolicy } : {}),
    budget,
  });
  return { profile, cleared, overwritten };
}
export type Profile = ReturnType<typeof resolveProfile>;
export function exportProfile(
  profile: Profile,
  withInstructions = false,
  withGlossary = false,
) {
  return {
    ...profile.settings,
    rules: { ...profile.policy },
    budget: { maxTokens: profile.budget, overflow: "reject" },
    ...(withGlossary &&
    (profile.glossary || profile.trace.glossary?.at(-1)?.startsWith("clear:"))
      ? { glossary: profile.glossary ?? [] }
      : {}),
    ...(withGlossary && profile.glossaryPolicy
      ? { glossaryPolicy: profile.glossaryPolicy }
      : {}),
    ...(withInstructions ? { instructions: profile.instructions } : {}),
  };
}
export function sharePreview(profile: Profile, withGlossary = false) {
  return {
    excluded: {
      projectPaths: true,
      sessionIds: true,
      instructions: profile.instructions.length,
      glossary: withGlossary ? 0 : (profile.glossary?.length ?? 0),
    },
    profile: exportProfile(profile, false, withGlossary),
  };
}
