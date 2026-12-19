import { costs, nuanceCosts } from "../prompt/costs.js";
import { bytes } from "./budget.js";
import { glossaryPrefix } from "./glossary.js";
import { mayBeLightPreference } from "./light.js";
import type { ConfigV1, Layer } from "./schema.js";

// A comparison returns *whether* the outputs differ, never their text.
// Renaming an unchanged, unique instruction line on both sides preserves
// equality if the cost is unchanged and no other line can have that value.
// Preserve literal inputs for edits, repeated lines, and built-in wording.
export function* comparisonLayers(before: ConfigV1, after: ConfigV1) {
  const ambiguous = new Set<string>();
  let count = 0;
  for (const doc of [before, after]) {
    const seen = new Set<string>();
    for (const table of [
      [doc, doc.defaults],
      Object.values(doc.profiles ?? {}),
      Object.values(doc.projects),
      Object.values(doc.sessions),
    ]) {
      for (const layer of table) {
        if (++count % 64 === 0) yield;
        for (const { text } of layer.instructions ?? []) {
          if (text.includes("\n")) {
            // A multiline block can render identically to separate instructions
            // joined by the planner. Keep its constituent lines literal too.
            if (!ambiguous.has(text)) {
              ambiguous.add(text);
              for (const line of text.split("\n")) ambiguous.add(line);
            }
            continue;
          }
          if (seen.has(text)) ambiguous.add(text);
          seen.add(text);
        }
      }
    }
  }
  const substitutions = new WeakMap<Layer, object>();
  for (const axis of ["projects", "sessions"] as const) {
    for (const [key, a] of Object.entries(before[axis])) {
      if (++count % 64 === 0) yield;
      const b = after[axis][key];
      if (
        !a.instructions?.length ||
        !b?.instructions ||
        a.instructions.every((item) => ambiguous.has(item.text))
      )
        continue;
      if (JSON.stringify(a.instructions) !== JSON.stringify(b.instructions))
        continue;
      const instructions = a.instructions.map((item) => {
        const { text } = item;
        if (
          ambiguous.has(text) ||
          Object.hasOwn(costs, text) ||
          Object.hasOwn(nuanceCosts, text) ||
          text.startsWith(glossaryPrefix) ||
          mayBeLightPreference(text)
        )
          return item;
        return { ...item, text: { bytes: bytes(text) } };
      });
      substitutions.set(a, { ...a, instructions });
      substitutions.set(b, { ...b, instructions });
    }
  }
  return (layer: Layer) => substitutions.get(layer) ?? layer;
}
