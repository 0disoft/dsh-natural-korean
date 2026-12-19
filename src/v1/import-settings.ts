import { optional } from "../rules/registry.js";
import { failure, issue } from "./diagnostics.js";
import { validateConfig } from "./validation.js";
import { freeze, resolveProfile } from "./profile.js";
import { compilePlan } from "./planner.js";
import type { ConfigV1 } from "./schema.js";

export const archiveKind = "natural-korean/archive-v1";

type ArchiveContent = { bundleId: unknown; document: unknown };

export function archiveChecksumInput({ bundleId, document }: ArchiveContent) {
  return [bundleId, document];
}

export function badArchive() {
  return failure("설정 백업 손상", issue("badArchive"));
}
function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
export function archivePayload(raw: unknown) {
  if (
    !object(raw) ||
    raw.kind !== archiveKind ||
    typeof raw.checksum !== "string"
  )
    throw badArchive();
  return {
    bundleId: raw.bundleId,
    document: raw.document,
    checksum: raw.checksum,
  };
}

// The caller verifies external archives first. The host's internal undo snapshot
// is already local and has no checksum. Neither path invokes historical rules.
export function prepareSettings(
  saved: ArchiveContent,
  current: ConfigV1,
  bundleFor: (doc: ConfigV1) => string,
  knownBundles: readonly string[],
) {
  if (
    !saved ||
    typeof saved.bundleId !== "string" ||
    !/^[a-f0-9]{64}$/.test(saved.bundleId) ||
    !object(saved.document) ||
    saved.document.schemaVersion !== 1
  )
    throw badArchive();
  const raw = structuredClone(saved.document);
  const excluded: string[] = [];
  // Old experiment choices refer to a different text bundle. Do not silently
  // discard invalid values from a current-bundle backup.
  const known = knownBundles.includes(saved.bundleId);
  if (!known) {
    if (Object.hasOwn(raw, "experiment")) {
      excluded.push("experiment");
      delete raw.experiment;
    }
    function prune(layer: unknown, path: string[]) {
      if (!object(layer) || !object(layer.rules)) return;
      for (const id of Object.keys(layer.rules)) {
        if (optional.some((k) => k === id)) continue;
        excluded.push([...path, "rules", id].join("."));
        delete layer.rules[id];
      }
    }
    prune(raw, []);
    prune(raw.defaults, ["defaults"]);
    for (const group of ["projects", "sessions", "profiles"]) {
      const table = raw[group];
      if (object(table))
        for (const [id, layer] of Object.entries(table))
          prune(layer, [group, id]);
    }
  }
  const incoming = validateConfig(raw);
  const revision = Math.max(current.revision, incoming.revision) + 1;
  if (!Number.isSafeInteger(revision))
    throw failure("설정 버전 한도", issue("limit", ["revision"]));
  const document = freeze({ ...incoming, revision });
  const installedBundle = bundleFor(document);
  if (known && saved.bundleId !== installedBundle) throw badArchive();
  const summary = (doc: ConfigV1) => {
    const profile = resolveProfile(doc),
      plan = compilePlan(profile);
    return {
      enabled: plan.enabled,
      settings: profile.settings,
      budget: plan.budget,
      used: plan.used,
      costModel: plan.costModel,
      active: plan.active,
      terms: plan.glossaryUsage?.included ?? 0,
    };
  };
  const removed: string[] = [];
  for (const group of ["projects", "sessions", "profiles", "tasks"] as const) {
    for (const id of Object.keys(current[group] ?? {}))
      if (!Object.hasOwn(document[group] ?? {}, id))
        removed.push(group + "." + id);
  }
  return freeze({
    draft: incoming,
    document,
    report: {
      savedBundle: saved.bundleId,
      installedBundle,
      bundleChanged: saved.bundleId !== installedBundle,
      excluded,
      unmapped: document.unmapped ?? [],
      removed,
      revision,
      before: summary(current),
      after: summary(document),
    },
  });
}
