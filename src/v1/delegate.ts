import { issue, type Diagnostic } from "./diagnostics.js";
import { provenance } from "./provenance.js";
import { defaultBudget, freeze, type Profile } from "./profile.js";
import { pathKey, type Header } from "./schema.js";
type Entry = {
  cwd: string;
  settings: Profile["settings"];
  required: string[];
  instructions: Profile["instructions"];
};
export function delegation(capacity = 128) {
  const memory = new Map<string, Entry>();
  return {
    clear: () => memory.clear(),
    resolve(
      profile: Profile,
      h: Header,
      limit?: number,
      touch = true,
      cleared = false,
    ) {
      const diagnostics: Diagnostic[] = [];
      let chosen = profile,
        notice = "";
      const cwd = h.cwd ? pathKey(h.cwd) : "";
      if (h.origin === "subagent") {
        const parent = h.parentSession && memory.get(h.parentSession);
        if (h.parentSession === h.id || !parent || !cwd || parent.cwd !== cwd) {
          diagnostics.push(issue("unavailable", ["parent"]));
          notice = "부모 설정을 확인할 수 없어 현재 범위만 적용합니다.";
        } else {
          if (touch) {
            memory.delete(h.parentSession!);
            memory.set(h.parentSession!, parent);
          }
          const { sources, trace, record } = provenance(profile);
          const settings = { ...profile.settings },
            policy = { ...profile.policy };
          for (const key of Object.keys(parent.settings))
            if (!sources[key]) {
              settings[key] = parent.settings[key];
              record(key, "parent");
            }
          for (const key of parent.required) {
            if (policy[key] === "off")
              return {
                chosen: profile,
                diagnostics: [
                  issue(
                    "parentRule",
                    [profile.sources["rule:" + key], "rules"],
                    {},
                    key,
                  ),
                ],
                notice:
                  "위임 필수 규칙 " +
                  key +
                  " · " +
                  profile.sources["rule:" + key] +
                  "에서 제외해 현재 범위만 적용합니다.",
              };
            policy[key] = "require";
            record("rule:" + key, "parent");
          }
          const instructions = [...profile.instructions];
          for (const instruction of parent.instructions) {
            const key = "instruction:" + instruction.id;
            // A local assignment or explicit clear takes precedence over delegation.
            if (cleared || Object.hasOwn(trace, key)) continue;
            instructions.push(instruction);
            record(key, "parent");
          }
          const budget = sources.budget
            ? profile.budget
            : defaultBudget(settings.mode);
          if (limit !== undefined && limit < budget) {
            record("budget", "childBudget");
          }
          chosen = freeze({
            ...profile,
            settings,
            trace,
            sources,
            policy,
            instructions,
            budget: Math.min(budget, limit ?? budget),
          });
        }
      }
      return { chosen, notice, diagnostics };
    },
    remember(profile: Profile, h: Header) {
      if (!h.id) return;
      memory.delete(h.id);
      if (!h.cwd) return;
      memory.set(h.id, {
        cwd: pathKey(h.cwd),
        settings: profile.settings,
        required: Object.keys(profile.policy).filter(
          (k) => profile.policy[k] === "require",
        ),
        instructions: profile.instructions.filter((i) => i.delegate),
      });
      if (memory.size > capacity) memory.delete(memory.keys().next().value!);
    },
  };
}
