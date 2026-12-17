import { freeze, type Profile } from "./engine.js";
import { pathKey, type Header } from "./schema.js";
type Entry = {
  cwd: string;
  settings: Profile["settings"];
  required: string[];
  instructions: Profile["instructions"];
};
export function delegation() {
  const memory = new Map<string, Entry>();
  return {
    clear: () => memory.clear(),
    resolve(profile: Profile, h: Header, limit?: number) {
      let chosen = profile,
        notice = "";
      const cwd = h.cwd ? pathKey(h.cwd) : "";
      if (h.origin === "subagent") {
        const parent = h.parentSession && memory.get(h.parentSession);
        if (!parent || !cwd || parent.cwd !== cwd)
          notice = "부모 설정을 확인할 수 없어 현재 범위만 적용합니다.";
        else {
          const settings = { ...profile.settings },
            policy = { ...profile.policy },
            sources = { ...profile.sources };
          for (const key of Object.keys(parent.settings))
            if (!sources[key]) {
              settings[key] = parent.settings[key];
              sources[key] = "parent";
            }
          for (const key of parent.required) {
            if (policy[key] === "off")
              return {
                chosen: profile,
                notice:
                  "명시적 제외와 위임 규칙이 충돌해 현재 범위만 적용합니다.",
              };
            policy[key] = "require";
            sources["rule:" + key] = "parent";
          }
          const own = new Set(profile.instructions.map((i) => i.id));
          const instructions = [
            ...profile.instructions,
            ...parent.instructions.filter((i) => !own.has(i.id)),
          ];
          chosen = freeze({
            ...profile,
            settings,
            sources,
            policy,
            instructions,
            budget: Math.min(profile.budget, limit ?? profile.budget),
          });
        }
      }
      return { chosen, notice };
    },
    remember(profile: Profile, h: Header) {
      if (!h.id || !h.cwd) return;
      memory.set(h.id, {
        cwd: pathKey(h.cwd),
        settings: profile.settings,
        required: Object.keys(profile.policy).filter(
          (k) => profile.policy[k] === "require",
        ),
        instructions: profile.instructions.filter((i) => i.delegate),
      });
      if (memory.size > 128) memory.delete(memory.keys().next().value!);
    },
  };
}
