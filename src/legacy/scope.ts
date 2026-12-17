import { resolve, dirname, isAbsolute } from "node:path";
import { read, type Input } from "../config.js";
import { keys, presets } from "../profiles/presets.js";
export type Header = { id?: string; cwd?: string; origin?: string };
type MapOfSettings = Record<string, Input>;
function object(x: unknown): x is Input {
  return !!x && typeof x === "object" && !Array.isArray(x);
}
function valid(k: string, v: unknown) {
  return (
    typeof v === "string" &&
    (k === "extra" ||
      (k === "mode" && ["기본", "경량", "상세"].includes(v)) ||
      keys.some((key) => key === k && Object.hasOwn(presets[key], v)))
  );
}
export function parseScopes(raw: string, strict = true) {
  const warnings: string[] = [];
  function warn(message: string) {
    if (strict) throw Error(message);
    warnings.push(message);
  }
  let root: Input = {};
  try {
    if (raw.length > 32768) throw Error();
    const parsed = JSON.parse(raw || "{}");
    if (!object(parsed)) throw Error();
    root = parsed;
  } catch {
    warn("범위 설정 JSON과 길이(32768자)를 확인하세요.");
  }
  if (Object.keys(root).some((k) => !["projects", "sessions"].includes(k)))
    warn("projects와 sessions만 지원합니다.");
  function group(key: string) {
    const out: MapOfSettings = Object.create(null);
    const data = root[key] ?? {};
    if (!object(data)) {
      warn(key + " 객체를 확인하세요.");
      return out;
    }
    for (const [i, [id, settings]] of Object.entries(data).entries()) {
      const location = key + "[" + (i + 1) + "]";
      if (!id || !object(settings) || (key === "projects" && !isAbsolute(id))) {
        warn(location + " 경로나 설정 오류");
        continue;
      }
      const values: Input = {};
      for (const [k, v] of Object.entries(settings)) {
        if (valid(k, v)) values[k] = v;
        else warn(location + " " + k + " 설정 오류");
      }
      if (Object.keys(values).length)
        out[key === "projects" ? resolve(id) : id] = values;
    }
    return out;
  }
  const projects = group("projects"),
    sessions = group("sessions");
  return {
    projects,
    sessions,
    warnings,
  };
}
export function createScope() {
  let previousPath: string | undefined, previousProject: string | undefined;
  let last = "",
    maps = parseScopes("");
  return (base: Input, h: Header = {}) => {
    if (read(base, "reset") === true) base = { enabled: read(base, "enabled") };
    const raw = read(base, "scopes") ?? "";
    if (typeof raw === "string" && last !== raw) {
      last = raw;
      previousPath = undefined;
      previousProject = undefined;
      maps = parseScopes(raw, false);
    }
    const cwd = h.cwd;
    let project = cwd === previousPath ? previousProject : undefined;
    if (cwd !== previousPath && cwd && isAbsolute(cwd)) {
      let current = resolve(cwd);
      while (true) {
        if (Object.hasOwn(maps.projects, current)) {
          project = current;
          break;
        }
        const parent = dirname(current);
        if (parent === current) break;
        current = parent;
      }
    }
    previousPath = cwd;
    previousProject = project;
    const session = h.id ? maps.sessions[h.id] : undefined;
    const local = project ? maps.projects[project] : {};
    const config = { ...base, ...local, ...session };
    const sources: Record<string, string> = Object.fromEntries(
      [...keys, "mode", "extra"].map((k) => [
        k,
        session && Object.hasOwn(session, k)
          ? "대화"
          : Object.hasOwn(local, k)
            ? "프로젝트"
            : "전역",
      ]),
    );
    if (h.origin === "subagent") {
      const child = read(base, "children");
      if (child === "끄기") {
        config.enabled = false;
        sources.enabled = "하위 에이전트";
      } else if (child !== "동일") {
        config.mode = "경량";
        sources.mode = "하위 에이전트";
      }
    }
    const warnings = [...maps.warnings];
    for (const k of [...keys, "mode", "extra"]) {
      const value = read(config, k);
      if (value !== undefined && !valid(k, value)) {
        warnings.push(k + " 기본값 적용");
        delete config[k];
      }
    }
    return {
      config,
      scope: session ? "대화" : project ? "프로젝트" : "전역",
      sources,
      warnings,
    };
  };
}
