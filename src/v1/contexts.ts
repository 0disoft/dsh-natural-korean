import { issue, failure } from "./diagnostics.js";
import { projectLayers } from "./profile.js";
import type { ConfigV1, Layer } from "./schema.js";

export type Member = { key: string | undefined; index: number };
type Bucket = {
  shape: number;
  lastOfShape: boolean;
  signature: string;
  members: Member[];
  changed: boolean;
};
type Axis = "projects" | "tasks" | "sessions";
export function axisKeys(a?: object, b?: object) {
  return [...new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})])];
}

// Follow reverse links, including removals and now-missing dependencies.
// Cycles are diagnosed by the normal profile resolver, never by recursion here.
export function affectedProfiles(
  before: ConfigV1["profiles"],
  after: ConfigV1["profiles"],
) {
  const changed = new Set<string>(),
    parents = new Map<string, string[]>();
  for (const id of axisKeys(before, after)) {
    const old = before?.[id],
      next = after?.[id];
    if (JSON.stringify(old) !== JSON.stringify(next)) changed.add(id);
    for (const dep of next?.use ?? []) {
      const links = parents.get(dep) ?? [];
      links.push(id);
      parents.set(dep, links);
    }
  }
  for (const id of changed)
    for (const parent of parents.get(id) ?? []) changed.add(parent);
  return changed;
}
export function affectedLayer(layer: Layer, changed: Set<string>) {
  return layer.use?.some((id) => changed.has(id)) ?? false;
}

function globalSignature(doc: ConfigV1) {
  const { projects, sessions, tasks, revision, profiles, ...shared } = doc;
  return JSON.stringify(shared);
}

export function globalState(
  doc: ConfigV1,
  previous: string | undefined,
  dirty: Set<string>,
) {
  const signature = globalSignature(doc);
  const reuse = signature === previous && !affectedLayer(doc.defaults, dirty);
  return { signature, reuse };
}

// A project origin may change even if two layers have identical values.
// Assign paired source names local numbers, preserving equality across edits.
function* buckets(
  axis: Axis,
  keys: string[],
  before: ConfigV1,
  after: ConfigV1 | undefined,
  project: (l: Layer) => unknown,
  dirty: Set<string>,
) {
  const groups = new Map<string, Bucket>();
  const shapes = new Map<string, Bucket>();
  const all = [undefined, ...keys];
  for (const [index, key] of all.entries()) {
    if (index % 32 === 0) yield;
    const names = new Map<string, number>();
    let affected = false;
    let replacements: Map<Layer, unknown> | undefined;
    function layerKey(layer: Layer) {
      if (affectedLayer(layer, dirty)) affected = true;
      const value = project(layer);
      if (!after) return value;
      if (value !== layer) (replacements ??= new Map()).set(layer, value);
      return layer;
    }
    function signature(doc: ConfigV1) {
      if (key === undefined) return null;
      if (axis === "tasks") {
        const id =
          doc.tasks && Object.hasOwn(doc.tasks, key) ? doc.tasks[key] : null;
        if (id && dirty.has(id)) affected = true;
        return id;
      }
      if (axis === "sessions")
        return Object.hasOwn(doc.sessions, key)
          ? layerKey(doc.sessions[key])
          : null;
      return projectLayers(doc, key).map(([name, l]) => {
        if (!after) return layerKey(l);
        if (!names.has(name)) names.set(name, names.size);
        return [names.get(name), layerKey(l)];
      });
    }
    const left = signature(before),
      right = after ? signature(after) : left;
    const a = JSON.stringify(left),
      b = after ? JSON.stringify(right) : a;
    const id = after ? JSON.stringify([a, b]) : a;
    let group = groups.get(id);
    if (!group) {
      // Keep exact membership and page order. Only the effect calculation
      // can use the less specific paired key.
      const shapeKey = replacements
        ? JSON.stringify(
            [left, right],
            (_, value) => replacements?.get(value) ?? value,
          )
        : id;
      const previous = shapes.get(shapeKey);
      if (previous) previous.lastOfShape = false;
      group = {
        shape: previous?.shape ?? shapes.size,
        lastOfShape: true,
        signature: id,
        members: [],
        changed: a !== b,
      };
      shapes.set(shapeKey, group);
      groups.set(id, group);
    }
    if (affected) group.changed = true;
    group.members.push({ key, index });
  }
  return [...groups.values()];
}

export function* contexts(
  before: ConfigV1,
  after?: ConfigV1,
  project: (l: Layer) => unknown = (l) => l,
  dirty = after
    ? affectedProfiles(before.profiles, after.profiles)
    : new Set<string>(),
) {
  const paths = axisKeys(before.projects, after?.projects),
    tasks = axisKeys(before.tasks, after?.tasks),
    sessions = axisKeys(before.sessions, after?.sessions);
  const size = (paths.length + 1) * (tasks.length + 1) * (sessions.length + 1);
  if (size > (after ? 100000 : 20000))
    throw failure(
      after ? "영향 비교 조합 수 초과" : "적용 조합 수 초과",
      issue("scopeLimit", [], { count: size, max: after ? 100000 : 20000 }),
    );
  const projects = yield* buckets(
    "projects",
    paths,
    before,
    after,
    project,
    dirty,
  );
  const work = yield* buckets("tasks", tasks, before, after, project, dirty);
  const conversations = yield* buckets(
    "sessions",
    sessions,
    before,
    after,
    project,
    dirty,
  );
  const stable =
    after && globalState(before, globalSignature(after), dirty).reuse;
  const edited = stable
    ? conversations.filter((g) => g.changed)
    : conversations;
  for (const path of projects) {
    yield;
    for (const task of work) {
      const selected =
        stable && !path.changed && !task.changed ? edited : conversations;
      for (const session of selected) {
        const header = {
          cwd: path.members[0].key,
          agentPreset: task.members[0].key,
          id: session.members[0].key,
        };
        yield { path, task, session, header };
      }
    }
  }
}
