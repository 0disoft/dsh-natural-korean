import { previewContext } from "../dist/v1/execution.js";
import { budgetPreview } from "../dist/v1/planner.js";
import { precisionOption } from "./precision.js";

export function chooseComparison(list, version) {
  const option = precisionOption("order", list);
  if (option.blocked || option.version === version) return list;
  if (version === null) return option.toggle();
  if (!option.versions.includes(version) || option.conflicts.includes(version))
    return list;
  const selected = option.selected
    ? option
    : precisionOption("order", option.toggle());
  return selected.switchVersion(version);
}

export function comparisonBudgets({ valid, plan: previous }) {
  if (!previous.enabled || valid.reset) return [];
  const list = valid.instructions ?? [];
  const option = precisionOption("order", list);
  if (option.blocked) return [];
  return [null, ...option.versions]
    .filter((v) => !option.conflicts.includes(v))
    .map((version) => {
      const instructions = chooseComparison(list, version);
      const { profile, plan } = previewContext({ ...valid, instructions });
      const { lost, omitted, fullBudget, additional } = budgetPreview(
        profile,
        plan,
        previous,
      );
      const candidate = instructions.find((i) => i.id === option.id);
      const effective =
        candidate &&
        profile.instructions.some(
          (i) =>
            i.id === candidate.id &&
            i.text === candidate.text &&
            i.priority === candidate.priority,
        );
      const decision = plan.decisions.find(
        (d) => d.id === "instruction:" + option.id,
      );
      const status = !candidate
        ? "disabled"
        : !effective
          ? "comparisonOverride"
          : decision?.reason === "selected"
            ? "precisionIncluded"
            : "precisionOmitted";
      return {
        version,
        status,
        current: version === option.version,
        used: plan.used,
        budget: plan.budget,
        lost,
        omitted,
        fullBudget,
        additional,
      };
    });
}
