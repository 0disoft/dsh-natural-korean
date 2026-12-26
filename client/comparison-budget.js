import { previewContext } from "../dist/v1/execution.js";
import { budgetPreview } from "../dist/v1/planner.js";
import { precisionOption } from "./precision.js";

export function chooseComparison(list, version) {
  return selectVersion(list, version, precisionOption("order", list));
}

function selectVersion(list, version, option) {
  if (option.blocked || option.version === version) return list;
  if (version === null) return option.toggle();
  if (!option.versions.includes(version) || option.conflicts.includes(version))
    return list;
  const selected = option.selected
    ? option
    : precisionOption("order", option.toggle());
  return selected.switchVersion(version);
}

export function comparisonBudgets(checked, evaluate = previewContext) {
  const { valid, plan: previous } = checked;
  if (!previous.enabled || valid.reset) return [];
  const list = valid.instructions ?? [];
  const option = precisionOption("order", list);
  if (option.blocked) return [];
  return [null, ...option.versions]
    .filter((v) => !option.conflicts.includes(v))
    .map((version) => {
      const current = version === option.version;
      const instructions = selectVersion(list, version, option);
      const { profile, plan } = current
        ? checked
        : evaluate({ ...valid, instructions });
      const { lost, omitted, fullBudget, additional } =
        current && checked.budget
          ? checked.budget
          : budgetPreview(profile, plan, previous);
      const status = globalInstructionStatus(
        profile,
        plan,
        option.id,
        version !== null,
      );
      return {
        version,
        status,
        current,
        used: plan.used,
        budget: plan.budget,
        // The selected row compares against itself, not the saved document.
        lost: current ? [] : lost,
        omitted,
        fullBudget,
        additional,
      };
    });
}

// Identical text can come from a more specific layer. Only provenance
// tells us whether editing this global slot will affect the prompt.
export function globalInstructionStatus(profile, plan, id, selected) {
  const key = "instruction:" + id;
  const source = profile.sources[key];
  if (!selected && !source) return "disabled";
  if (source !== "global") return "comparisonOverride";
  return plan.decisions.some((d) => d.id === key && d.reason === "selected")
    ? "precisionIncluded"
    : "precisionOmitted";
}
