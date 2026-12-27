import { nearestProject } from "../dist/v1/profile.js";
import { pathKey } from "../dist/v1/schema.js";
import { editorContext } from "../dist/v1/execution.js";
import { budgetPreview } from "../dist/v1/planner.js";
import { scopedOption } from "./scoped-precision.js";

// Project paths in the validated document are canonical. Keep the user's
// original spelling and untouched fields when writing to the JSON draft.
export function candidateTargets(valid, header) {
  const project = nearestProject(valid, header.cwd);
  const targets = [];
  if (
    project &&
    (!header.id || valid.sessions[header.id]?.inheritance !== "replace")
  )
    targets.push({ group: "projects", id: project });
  if (header.id && Object.hasOwn(valid.sessions, header.id))
    targets.push({ group: "sessions", id: header.id });
  return targets;
}

export function candidatePatch(doc, { group, id }, version) {
  const table = doc[group];
  const key =
    group === "projects" && !Object.hasOwn(table, id)
      ? Object.keys(table).find((k) => pathKey(k) === id)
      : id;
  if (key === undefined || !Object.hasOwn(table, key))
    throw Error("Unknown scope");
  const layer = { ...table[key] };
  const items = scopedOption("order", layer.instructions).choose(version);
  if (items === undefined) delete layer.instructions;
  else layer.instructions = items;
  return { [group]: { ...table, [key]: layer } };
}

export function scopedCandidates(
  { valid, header, parent, base },
  target,
  evaluate = editorContext,
) {
  if (!base.plan.enabled || valid.reset) return [];
  const { group, id } = target;
  if (
    !candidateTargets(valid, header).some(
      (t) => t.group === group && t.id === id,
    )
  )
    return [];
  const option = scopedOption("order", valid[group][id].instructions);
  if (option.blocked) return [];
  const local = (group === "projects" ? "project:" : "session:") + id;
  return ["", ...option.versions]
    .filter((v) => v === option.value || !option.conflicts.includes(v))
    .map((version) => {
      const current = version === option.value;
      const after = current
        ? valid
        : { ...valid, ...candidatePatch(valid, target, version) };
      const result = current ? base : evaluate(after, header, parent);
      const { profile, plan } = result;
      const key = "instruction:" + option.id;
      const source = profile.sources[key];
      const decision = plan.decisions.find((d) => d.id === key);
      const status = plan.errors.length
        ? "invalidPlan"
        : !source
          ? "disabled"
          : decision?.reason === "selected"
            ? "selected"
            : "budget";
      return {
        version,
        current,
        after,
        result,
        source,
        effective: source
          ? scopedOption("order", profile.instructions).value
          : undefined,
        status,
        overridden: !!version && source !== local,
        used: plan.used,
        budget: plan.budget,
        ...budgetPreview(profile, plan, base.plan),
      };
    });
}
