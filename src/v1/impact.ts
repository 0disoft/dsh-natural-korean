import { comparisonLayers } from "./comparison.js";
import { axisKeys, contexts, type Member } from "./contexts.js";
import { compileText, renderKey } from "./planner.js";
import { fields, type ConfigV1, type Header } from "./schema.js";
import { resolveProfile, resolveScope, type Profile } from "./profile.js";
import { ids } from "../rules/registry.js";
type Effect = "output" | "settings" | "conditional" | "potential";
type Origin = "main" | "subagent";
type Detail = {
  origins: Origin[];
  effects: Partial<Record<Origin, Effect>>;
  fields: string[];
  rules: string[];
};
export type ImpactGroup = {
  paths: Member[];
  tasks: Member[];
  sessions: Member[];
  count: number;
  detail: Detail;
};

type RoleChange = {
  a: Profile;
  b: Profile;
  instructionOverrideChanged: boolean;
  child: boolean;
  limit: boolean;
  reset: boolean;
  effect: Effect;
};

// Config values are JSON data. Compare in declaration order, preserving
// the ordering of sources, rules and instruction arrays without serializing.
function equal(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  if (Array.isArray(a))
    return (
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((v, i) => equal(v, b[i]))
    );
  if (Array.isArray(b)) return false;
  const left = Object.entries(a),
    right = Object.entries(b);
  return (
    left.length === right.length &&
    left.every(([k, v], i) => right[i][0] === k && equal(v, right[i][1]))
  );
}

function compareRoles(before: ConfigV1, after: ConfigV1) {
  // Compare rendered text once per repeated input. Retain only a small local cache.
  const outputs = new Map<string, string>();
  function textOf(p: Profile) {
    if (outputs.size >= 128) return compileText(p);
    const key = renderKey(p);
    const hit = outputs.get(key);
    if (hit !== undefined) return hit;
    const text = compileText(p);
    if (key.length < 16384) outputs.set(key, text);
    return text;
  }
  const suspended = before.reset && after.reset;

  return (h: Header): RoleChange | undefined => {
    const { origin } = h;
    const left = resolveScope(before, h, suspended),
      right = resolveScope(after, h, suspended);
    const a = left.profile,
      b = right.profile;
    const child = !!origin && before.children !== after.children;
    const limit = !!origin && before.childBudget !== after.childBudget;
    const delegated =
      !!origin &&
      ((before.children === "delegate" && a.enabled && !before.reset) ||
        (after.children === "delegate" && b.enabled && !after.reset));
    const instructionOverrideChanged =
      (delegated && left.cleared !== right.cleared) ||
      (suspended && !equal(left.overwritten, right.overwritten));
    const same =
      !instructionOverrideChanged &&
      a.enabled === b.enabled &&
      a.budget === b.budget &&
      fields.every((k) => a.settings[k] === b.settings[k]) &&
      equal({ ...a, revision: 0 }, { ...b, revision: 0 });
    const reset = before.reset !== after.reset;
    if (!child && !limit && same && !reset) return;

    let effect: Effect;
    if ((!a.enabled && !b.enabled) || (same && limit && !child && !delegated))
      effect = "potential";
    else if (suspended) {
      const actualA = resolveProfile(before, h),
        actualB = resolveProfile(after, h);
      effect =
        textOf(actualA) !== textOf(actualB)
          ? "output"
          : child ||
              actualA.costModel !== actualB.costModel ||
              actualA.adaptive !== actualB.adaptive ||
              !equal(actualA.experiment, actualB.experiment)
            ? "settings"
            : "potential";
    } else if (delegated) effect = "conditional";
    else effect = !same && textOf(a) !== textOf(b) ? "output" : "settings";

    return { a, b, instructionOverrideChanged, child, limit, reset, effect };
  };
}

function collectChanges(
  change: RoleChange,
  fieldsChanged: Set<string>,
  rulesChanged: Set<string>,
) {
  const { a, b, child, limit, reset } = change;
  if (change.instructionOverrideChanged) fieldsChanged.add("instructions");
  if (reset) fieldsChanged.add("reset");
  for (const key of fields)
    if (
      a.settings[key] !== b.settings[key] ||
      a.sources[key] !== b.sources[key]
    )
      fieldsChanged.add(key);
  for (const key of ids)
    if (
      a.policy[key] !== b.policy[key] ||
      a.sources["rule:" + key] !== b.sources["rule:" + key]
    )
      rulesChanged.add(key);
  if (child) fieldsChanged.add("children");
  if (limit) fieldsChanged.add("childBudget");
  if (!equal(a.sources, b.sources) || !equal(a.trace, b.trace))
    fieldsChanged.add("sources");
  if (!equal(a.chain, b.chain)) fieldsChanged.add("chain");
  for (const key of [
    "instructions",
    "glossary",
    "glossaryPolicy",
    "budget",
    "enabled",
    "costModel",
    "adaptive",
    "experiment",
  ] as const)
    if (!equal(a[key], b[key])) fieldsChanged.add(key);
}

export function* impactSteps(
  before: ConfigV1,
  after: ConfigV1,
): Generator<ImpactGroup | undefined> {
  const compare = compareRoles(before, after);
  const sharedLocal =
    before.children === "local" &&
    after.children === "local" &&
    before.childBudget === after.childBudget;
  const roles = sharedLocal ? [undefined] : [undefined, "subagent"];
  function describe(header: Header): Detail | undefined {
    const { cwd, agentPreset, id } = header;
    const fieldsChanged = new Set<string>(),
      rulesChanged = new Set<string>(),
      origins: Origin[] = [],
      effects: Partial<Record<Origin, Effect>> = {};
    for (const origin of roles) {
      const change = compare({ cwd, id, agentPreset, origin });
      if (!change) continue;
      const role = origin ? "subagent" : "main";
      effects[role] = change.effect;
      collectChanges(change, fieldsChanged, rulesChanged);
      origins.push(role);
    }
    if (!origins.length) return;
    if (sharedLocal) {
      origins.push("subagent");
      effects.subagent = effects.main;
    }
    return {
      origins,
      effects,
      fields: [...fieldsChanged],
      rules: [...rulesChanged],
    };
  }
  const shapes = yield* comparisonLayers(before, after);
  const memo = new Map<string, Detail | undefined>();
  for (const group of contexts(before, after, shapes)) {
    if (!group) {
      yield undefined;
      continue;
    }
    const key =
      group.path.shape + ":" + group.task.shape + ":" + group.session.shape;
    // Once all three axes reach their last matching bucket, this key
    // cannot occur again. Leave room for later projects and sessions.
    const last =
      group.path.lastOfShape &&
      group.task.lastOfShape &&
      group.session.lastOfShape;
    let detail;
    if (memo.has(key)) {
      detail = memo.get(key);
      if (last) memo.delete(key);
    } else {
      detail = describe(group.header);
      if (!last && memo.size < 1024) memo.set(key, detail);
    }
    if (!detail) {
      yield undefined;
      continue;
    }
    const paths = group.path.members,
      tasks = group.task.members,
      sessions = group.session.members;
    yield {
      paths,
      tasks,
      sessions,
      count: paths.length * tasks.length * sessions.length,
      detail: {
        origins: [...detail.origins],
        effects: { ...detail.effects },
        fields: [...detail.fields],
        rules: [...detail.rules],
      },
    };
  }
}

export function* impactGroups(before: ConfigV1, after: ConfigV1) {
  for (const group of impactSteps(before, after)) if (group) yield group;
}
function row(group: ImpactGroup, path: Member, task: Member, session: Member) {
  const { origins, effects, fields, rules } = group.detail;
  return {
    scope:
      (path.key ?? "global") +
      (task.key ? " · task:" + task.key : "") +
      (session.key ? " · session:" + session.key : ""),
    origins: [...origins],
    effects: { ...effects },
    fields: [...fields],
    rules: [...rules],
  };
}
// Read a page in group order without expanding the preceding scopes.
export function impactPageContexts(
  groups: Iterable<ImpactGroup>,
  offset = 0,
  limit = 50,
) {
  if (
    !Number.isSafeInteger(offset) ||
    offset < 0 ||
    !Number.isSafeInteger(limit) ||
    limit < 1
  )
    throw Error("영향 목록 범위 오류");
  const rows = [];
  for (const group of groups) {
    if (offset >= group.count) {
      offset -= group.count;
      continue;
    }
    const { paths, tasks, sessions } = group;
    for (let i = offset; i < group.count; i++) {
      const pair = Math.floor(i / sessions.length);
      const path = paths[Math.floor(pair / tasks.length)],
        task = tasks[pair % tasks.length],
        session = sessions[i % sessions.length];
      rows.push({
        change: row(group, path, task, session),
        header: { cwd: path.key, agentPreset: task.key, id: session.key },
      });
      if (rows.length === limit) return rows;
    }
    offset = 0;
  }
  return rows;
}

export function impactPage(
  groups: Iterable<ImpactGroup>,
  offset = 0,
  limit = 50,
) {
  return impactPageContexts(groups, offset, limit).map(({ change }) => change);
}

export function impactDetails(before: ConfigV1, after: ConfigV1) {
  // Axis positions already encode the public document order. The context
  // limit bounds the largest possible slot even for a sparse edit.
  const tasks = axisKeys(before.tasks, after.tasks).length + 1;
  const sessions = axisKeys(before.sessions, after.sessions).length + 1;
  const rows: ReturnType<typeof row>[] = [];
  for (const group of impactGroups(before, after)) {
    for (const p of group.paths)
      for (const t of group.tasks) {
        const offset = (p.index * tasks + t.index) * sessions;
        for (const s of group.sessions)
          rows[offset + s.index] = row(group, p, t, s);
      }
  }
  return rows.filter(Boolean);
}

// Keep the compact API for callers that only need currently applicable changes.
export function impact(before: ConfigV1, after: ConfigV1) {
  return impactDetails(before, after).flatMap(
    ({ effects, origins, scope, fields, rules }) => {
      const active = origins.filter((role) => effects[role] !== "potential");
      return active.length
        ? [
            {
              scope,
              origins: active,
              fields: fields.filter(
                (key) =>
                  key !== "childBudget" ||
                  effects.subagent === "conditional" ||
                  before.children === "delegate" ||
                  after.children === "delegate",
              ),
              rules,
            },
          ]
        : [];
    },
  );
}
