import { compileText } from "../dist/v1/planner.js";
import { migrateConfig } from "../dist/v1/schema.js";
import { resolveProfile } from "../dist/v1/profile.js";

const baseline = migrateConfig({});
const baseProfile = resolveProfile(baseline);
export const defaultSettings = baseProfile.settings;
const defaultText = compileText(baseProfile);

// The host can materialize legacy defaults explicitly, including every rule.
function isDefault(doc, plan) {
  return Object.entries(doc).every(([key, value]) => {
    if (value === undefined || key === "revision") return true;
    switch (key) {
      case "defaults":
        return Object.entries(value).every(
          ([field, setting]) =>
            Object.hasOwn(defaultSettings, field) &&
            setting === defaultSettings[field],
        );
      case "rules":
        // A subset of preferred rules can reorder the prompt at the same cost.
        return (
          Object.values(value).every((v) => v === "prefer") &&
          (plan?.text ?? compileText(resolveProfile(doc))) === defaultText
        );
      case "instructions":
      case "unmapped":
        return value.length === 0;
      case "projects":
      case "sessions":
      case "profiles":
      case "tasks":
        return Object.keys(value).length === 0;
      default:
        return value === baseline[key];
    }
  });
}

export function settingsStatus({ pending, issue, draft, valid, plan }) {
  if (pending) return "checking";
  if (issue || !valid) return draft ? "invalidDraft" : "invalidSaved";
  if (draft) return valid.enabled ? "draftOn" : "draftOff";
  if (!valid.enabled) return "savedOff";
  if (valid.reset) return "temporaryDefaults";
  return isDefault(valid, plan) ? "automaticDefaults" : "savedOn";
}
