import {
  precisionCatalog,
  precisionInstruction,
  precisionOption,
} from "./precision.js";
import { resolveProfile } from "../dist/v1/profile.js";

export function scopedOption(key, items) {
  const list = Array.isArray(items) ? items : [];
  const option = precisionOption(key, list);
  const blocked = option.blocked || (items !== undefined && !list.length);
  const value = option.selected
    ? (option.version ?? precisionCatalog[key].initial)
    : "";
  return {
    ...option,
    blocked,
    value,
    choose(target) {
      if (blocked || target === value) return items;
      if (target === "") {
        const rest = option.toggle();
        // An empty list would clear all inherited instructions.
        return rest.length ? rest : undefined;
      }
      if (
        !option.versions.includes(target) ||
        option.conflicts.includes(target)
      )
        return items;
      return option.selected
        ? option.switchVersion(target)
        : [...list, precisionInstruction(key, target)];
    },
  };
}

// Only catalog keys and source kinds cross into the review summary.
export function precisionSummary({ profile, plan }, doc, header, parent) {
  const rows = [];
  const delegated =
    parent &&
    header.origin === "subagent" &&
    doc.children === "delegate" &&
    plan.enabled &&
    !doc.reset
      ? resolveProfile(doc, parent).instructions
      : [];
  for (const [key, { initial }] of Object.entries(precisionCatalog)) {
    const option = precisionOption(key, profile.instructions);
    const id = "instruction:" + option.id;
    const source = profile.sources[id];
    const cleared = profile.trace[id]?.at(-1);
    const excluded = delegated.some(
      (row) => row.id === option.id && !row.delegate,
    );
    if (source) {
      rows.push({
        key,
        source: source.split(":")[0],
        version: option.selected ? (option.version ?? initial) : null,
        status: plan.enabled
          ? (plan.decisions.find((d) => d.id === id)?.reason ?? "skipped")
          : "disabled",
      });
    } else if (cleared?.startsWith("clear:")) {
      rows.push({
        key,
        source: cleared.split(":")[1],
        status: "precisionCleared",
      });
    }
    if (excluded)
      rows.push({ key, source: "parent", status: "precisionNotDelegated" });
  }
  return rows;
}
