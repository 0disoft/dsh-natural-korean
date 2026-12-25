import { resolveExecution } from "./execution.js";
import { planCache } from "./cache.js";
import { delegation } from "./delegate.js";
import { read, type Input } from "../config.js";
import { migrateConfig, type Header, type ConfigV1 } from "./schema.js";
import { validator } from "./engine.js";
export function runtime(config: Input) {
  const parents = delegation();
  const cache = planCache();
  const validateConfig = validator();
  let accepted: ConfigV1 | undefined,
    last: string | undefined,
    lastWasDocument = false,
    error = "";
  function rejected(e: unknown) {
    return (
      "설정 거부: " +
      (accepted ? "이전 설정 유지 · " : "지침 중지 · ") +
      (e instanceof Error ? e.message : "invalid") +
      " · 설정 문서를 수정한 뒤 다시 적용하세요."
    );
  }
  return (h: Header = {}, remember = true) => {
    const raw = read(config, "document");
    const source =
      raw ||
      Object.fromEntries(
        Object.keys(config)
          .filter((k) => k !== "document" && k !== "previousDocument")
          .map((k) => [k, read(config, k)]),
      );
    // Keep the mode separate so cache hits can compare the original string directly.
    const isDocument = typeof raw === "string" && raw.length > 0;
    const signature = isDocument ? raw : JSON.stringify(source);
    const changed = lastWasDocument !== isDocument || signature !== last;
    if (!remember) {
      // Reading a draft for diagnostics must not replace the last good document,
      // clear live parents or move a session in the LRU.
      let doc = accepted,
        problem = error;
      let memory = parents;
      if (changed) {
        try {
          doc = validator()(raw ? raw : migrateConfig(source));
          memory = delegation();
          problem = "";
        } catch (e) {
          problem = rejected(e);
        }
      }
      const { plan, notice } = resolveExecution(
        doc ?? migrateConfig({ enabled: false }),
        h,
        memory,
      );
      return { plan, error: [problem, notice].filter(Boolean).join(" ") };
    }
    if (changed) {
      lastWasDocument = isDocument;
      last = signature;
      try {
        const next = validateConfig(raw ? raw : migrateConfig(source));
        parents.clear();
        cache.refresh(next);
        accepted = next;
        error = "";
      } catch (e) {
        error = rejected(e);
      }
    }
    if (accepted && accepted.children !== "delegate")
      return { plan: cache.get(accepted, h), error };
    const { plan, notice } = resolveExecution(
      accepted ?? migrateConfig({ enabled: false }),
      h,
      parents,
      remember,
    );
    return { plan, error: [error, notice].filter(Boolean).join(" ") };
  };
}
