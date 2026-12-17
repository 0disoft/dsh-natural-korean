import { read, type Input } from "../config.js";
import { migrateConfig, type Header, type ConfigV1 } from "./schema.js";
import { validateConfig, compilePlan, resolveProfile } from "./engine.js";
export function runtime(config: Input) {
  let accepted: ConfigV1 | undefined,
    last: string | undefined,
    error = "";
  return (h: Header = {}) => {
    const raw = read(config, "document");
    const source =
      raw ||
      Object.fromEntries(
        Object.keys(config)
          .filter((k) => k !== "document")
          .map((k) => [k, read(config, k)]),
      );
    const signature = JSON.stringify(source);
    if (signature !== last) {
      last = signature;
      try {
        const next = validateConfig(raw ? raw : migrateConfig(source));
        accepted = next;
        error = "";
      } catch (e) {
        error = "설정 거부: " + (e instanceof Error ? e.message : "invalid");
      }
    }
    const profile = resolveProfile(
      accepted ?? migrateConfig({ enabled: false }),
      h,
    );
    return { plan: compilePlan(profile), error };
  };
}
