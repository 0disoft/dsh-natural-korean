import { planCache } from "./cache.js";
import { delegation } from "./delegate.js";
import { read, type Input } from "../config.js";
import { migrateConfig, type Header, type ConfigV1 } from "./schema.js";
import { validator, compilePlan, resolveProfile } from "./engine.js";
export function runtime(config: Input) {
  const parents = delegation();
  const cache = planCache();
  const validateConfig = validator();
  let accepted: ConfigV1 | undefined,
    last: string | undefined,
    lastWasDocument = false,
    error = "";
  return (h: Header = {}) => {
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
    if (lastWasDocument !== isDocument || signature !== last) {
      lastWasDocument = isDocument;
      last = signature;
      try {
        const next = validateConfig(raw ? raw : migrateConfig(source));
        parents.clear();
        cache.refresh(next);
        accepted = next;
        error = "";
      } catch (e) {
        error =
          "설정 거부: " +
          (accepted ? "이전 설정 유지 · " : "지침 중지 · ") +
          (e instanceof Error ? e.message : "invalid");
      }
    }
    if (accepted && accepted.children !== "delegate")
      return { plan: cache.get(accepted, h), error };
    const profile = resolveProfile(
      accepted ?? migrateConfig({ enabled: false }),
      h,
    );
    if (
      accepted?.children === "delegate" &&
      profile.enabled &&
      !accepted.reset
    ) {
      const { chosen, notice } = parents.resolve(
        profile,
        h,
        accepted.childBudget,
      );
      const plan = compilePlan(chosen);
      if (!plan.errors.length) {
        parents.remember(chosen, h);
        return { plan, error: error || notice };
      }
      parents.remember(profile, h);
      return {
        plan: compilePlan(profile),
        error:
          "위임 예산 또는 규칙 충돌로 현재 범위만 적용합니다. " +
          plan.errors.join(", "),
      };
    }
    return { plan: compilePlan(profile), error };
  };
}
