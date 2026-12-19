import {
  archiveChecksumInput,
  archiveKind,
  archivePayload,
  badArchive,
  prepareSettings,
} from "./import-settings.js";
import { impactGroups, impactPage } from "./impact.js";

import { createBundleSelector, usesNuance } from "./variants.js";
import { minorVersion, supports } from "./support.js";
import { bundleId, nuanceBundleId, fingerprint } from "./history.js";
import { parseConfig, type ConfigV1 } from "./schema.js";
import { validateConfig, freeze } from "./engine.js";
const bundleFor = createBundleSelector(bundleId, nuanceBundleId);

export function archiveConfig(input: unknown) {
  const document = validateConfig(input);
  const content = { bundleId: bundleFor(document), document };
  return freeze({
    kind: archiveKind,
    bundleId: content.bundleId,
    document,
    checksum: fingerprint(archiveChecksumInput(content)),
  });
}
export function restoreConfig(
  saved: ReturnType<typeof archiveConfig>,
  current?: ConfigV1,
) {
  if (
    saved.kind !== archiveKind ||
    saved.checksum !== fingerprint(archiveChecksumInput(saved))
  )
    throw Error("설정 백업 손상");
  if (saved.bundleId !== bundleFor(saved.document))
    throw Error(
      "일치하는 규칙 묶음이 필요합니다. 저장 당시 패키지를 복구하세요.",
    );
  const doc = validateConfig(saved.document);
  return current
    ? validateConfig({
        ...doc,
        revision: Math.max(doc.revision, current.revision) + 1,
      })
    : doc;
}
export function compatibleConfig(input: unknown, minor: number) {
  if (!Number.isInteger(minor) || minor < 0 || minor > minorVersion)
    throw Error("지원 대상 1.0 ~ 1." + minorVersion);
  const doc = structuredClone(validateConfig(input)),
    reasons: string[] = [];
  if (
    minor < supports.contextual &&
    Object.values(doc.experiment?.variants ?? {}).includes("contextual")
  )
    reasons.push("contextual");
  const layers = [
    doc.defaults,
    ...Object.values(doc.projects),
    ...Object.values(doc.sessions),
    ...Object.values(doc.profiles ?? {}),
  ];
  if (minor < supports.glossary && layers.some((l) => l.glossary !== undefined))
    reasons.push("glossary");
  if (
    minor < supports.glossaryPolicy &&
    layers.some(
      (l) =>
        l.glossaryPolicy !== undefined ||
        l.glossary?.some((row) => row.important !== undefined),
    )
  )
    reasons.push("glossaryPolicy");
  if (minor < supports.nuance && usesNuance(doc)) reasons.push("nuance");
  if (minor < supports.experiment && doc.experiment) reasons.push("experiment");
  if (
    minor < supports.delegation &&
    (doc.tasks || doc.childBudget || doc.children === "delegate")
  )
    reasons.push("delegation");
  if (minor < supports.budget) {
    if (doc.adaptive || doc.costModel === "utf8")
      reasons.push("adaptive/budget");
    delete doc.adaptive;
    delete doc.costModel;
  }
  if (
    minor < supports.profiles &&
    (doc.profiles ||
      [
        doc.defaults,
        ...Object.values(doc.projects),
        ...Object.values(doc.sessions),
      ].some((layer) => layer.use))
  )
    reasons.push("profiles");
  if (reasons.length)
    throw Error("손실 없이 내보낼 수 없습니다. " + reasons.join(", "));
  return parseConfig(doc);
}
export function checkArchive(
  saved: ReturnType<typeof archiveConfig>,
  current?: ConfigV1,
) {
  const base = {
    installedBundle: saved?.document ? bundleFor(saved.document) : bundleId,
    savedBundle:
      typeof saved?.bundleId === "string" &&
      /^[a-f0-9]{64}$/.test(saved.bundleId)
        ? saved.bundleId
        : null,
  };
  try {
    const restored = restoreConfig(saved, current);
    return { ...base, compatible: true, revision: restored.revision };
  } catch (e) {
    return {
      ...base,
      compatible: false,
      reason: e instanceof Error ? e.message : "복구 불가",
    };
  }
}

export function previewImport(saved: unknown, current: unknown) {
  const payload = archivePayload(saved);
  if (payload.checksum !== fingerprint(archiveChecksumInput(payload)))
    throw badArchive();
  const before = validateConfig(current);
  const { document, report } = prepareSettings(payload, before, bundleFor, [
    bundleId,
    nuanceBundleId,
  ]);
  const groups = [...impactGroups(before, document)];
  return freeze({
    document,
    report: {
      ...report,
      affected: groups.reduce((n, g) => n + g.count, 0),
      changes: impactPage(groups),
    },
  });
}
