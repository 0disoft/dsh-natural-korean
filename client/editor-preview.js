import { previewContext } from "../dist/v1/execution.js";
import { budgetPreview } from "../dist/v1/planner.js";

// These results live for one completed validation, never in the runtime cache.
export function editorPreview(valid, before, evaluate = previewContext) {
  const result = evaluate(valid);
  let saved, savedError;
  if (before) {
    try {
      saved = before === valid ? result : evaluate(before);
    } catch (error) {
      // A repaired draft remains reviewable even if the old document fails.
      savedError = error;
    }
  }
  const current = {
    ...result,
    budget: budgetPreview(result.profile, result.plan, saved?.plan),
  };
  function resolve(doc, header = {}, parent) {
    if (
      !parent &&
      Object.values(header).every((value) => value === undefined)
    ) {
      if (doc === valid) return current;
      if (before && doc === before) {
        if (savedError) throw savedError;
        return saved;
      }
    }
    return evaluate(doc, header, parent);
  }
  return { valid, ...current, resolve };
}
