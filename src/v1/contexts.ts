import { issue, failure } from "./diagnostics.js";
import { projectLayers } from "./profile.js";
import type { ConfigV1, Layer } from "./schema.js";

export type Member = { key: string | undefined; index: number };
type Bucket = { signature: string; members: Member[]; changed: boolean };
type Axis = "projects" | "tasks" | "sessions";
function union(a?: object, b?: object) {
  return [...new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})])];
}

// A project origin may change even if two layers have identical values.
// Assign paired source names local numbers, preserving equality across edits.
function* buckets(
  axis: Axis,
  keys: string[],
  before: ConfigV1,
  after: ConfigV1 | undefined,
  project: (l: Layer) => unknown,
) {
  const groups = new Map<string, Bucket>();
  const all = [undefined, ...keys];
  for (const [index, key] of all.entries()) {
    if (index % 32 === 0) yield;
    const names = new Map<string, number>();
    function signature(doc: ConfigV1) {
      if (key === undefined) return null;
      if (axis === "tasks")
        return doc.tasks && Object.hasOwn(doc.tasks, key)
          ? doc.tasks[key]
          : null;
      if (axis === "sessions")
        return Object.hasOwn(doc.sessions, key)
          ? project(doc.sessions[key])
          : null;
      return projectLayers(doc, key).map(([name, l]) => {
        if (!after) return project(l);
        if (!names.has(name)) names.set(name, names.size);
        return [names.get(name), project(l)];
      });
    }
    const a = JSON.stringify(signature(before)),
      b = after ? JSON.stringify(signature(after)) : a;
    const id = after ? JSON.stringify([a, b]) : a;
    let group = groups.get(id);
    if (!group) {
      group = { signature: id, members: [], changed: a !== b };
      groups.set(id, group);
    }
    group.members.push({ key, index });
  }
  return [...groups.values()];
}

export function* contexts(
  before: ConfigV1,
  after?: ConfigV1,
  project: (l: Layer) => unknown = (l) => l,
) {
  const paths = union(before.projects, after?.projects),
    tasks = union(before.tasks, after?.tasks),
    sessions = union(before.sessions, after?.sessions);
  const size = (paths.length + 1) * (tasks.length + 1) * (sessions.length + 1);
  if (size > (after ? 100000 : 20000))
    throw failure(
      after ? "영향 비교 조합 수 초과" : "적용 조합 수 초과",
      issue("scopeLimit", [], { count: size, max: after ? 100000 : 20000 }),
    );
  const projects = yield* buckets("projects", paths, before, after, project);
  const work = yield* buckets("tasks", tasks, before, after, project);
  const conversations = yield* buckets(
    "sessions",
    sessions,
    before,
    after,
    project,
  );
  const global = ({
    projects,
    sessions,
    tasks,
    revision,
    ...shared
  }: ConfigV1) => JSON.stringify(shared);
  const stable = after && global(before) === global(after);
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
