import { resolve, relative, isAbsolute, sep } from "node:path";
import { read, type Input } from "../config.js";
import { keys, presets } from "./presets.js";
export type Header = { id?: string; cwd?: string; origin?: string };
type MapOfSettings = Record<string, Input>;
function object(x: unknown): x is Input {
  return !!x && typeof x === "object" && !Array.isArray(x);
}
export function parseScopes(raw: string) {
  if (raw.length > 32768) throw Error("범위 설정은 32768자까지 가능합니다.");
  const root = JSON.parse(raw || "{}");
  if (
    !object(root) ||
    Object.keys(root).some((k) => !["projects", "sessions"].includes(k))
  )
    throw Error("projects 또는 sessions가 필요합니다.");
  function group(key: string) {
    const data = root[key] ?? {};
    if (!object(data)) throw Error(key);
    const out: MapOfSettings = Object.create(null);
    for (const [id, settings] of Object.entries(data)) {
      if (!id || !object(settings) || (key === "projects" && !isAbsolute(id)))
        throw Error("절대 경로나 대화 ID를 확인하세요.");
      for (const [k, v] of Object.entries(settings)) {
        if (
          (k === "extra" && typeof v === "string") ||
          (k === "mode" &&
            ["경량", "기본", "상세"].includes(String(v)) &&
            typeof v === "string") ||
          keys.some(
            (field) =>
              k === field &&
              typeof v === "string" &&
              Object.hasOwn(presets[field], v),
          )
        )
          continue;
        throw Error("허용되지 않는 범위 설정: " + k);
      }
      out[key === "projects" ? resolve(id) : id] = settings;
    }
    return out;
  }
  const projects = group("projects"),
    sessions = group("sessions");
  return {
    projects,
    sessions,
    paths: Object.keys(projects).sort((a, b) => b.length - a.length),
  };
}
export function createScope() {
  let last = "",
    maps = parseScopes("");
  return (base: Input, h: Header = {}) => {
    if (read(base, "reset") === true) base = { enabled: read(base, "enabled") };
    const raw = read(base, "scopes");
    if (typeof raw === "string" && last !== raw) {
      last = raw;
      try {
        maps = parseScopes(raw);
      } catch {
        maps = parseScopes("");
      }
    }
    const cwd = h.cwd;
    const project =
      cwd && isAbsolute(cwd)
        ? maps.paths.find((p) => {
            const rel = relative(p, cwd);
            return (
              rel !== ".." && !rel.startsWith(".." + sep) && !isAbsolute(rel)
            );
          })
        : undefined;
    const session = h.id ? maps.sessions[h.id] : undefined;
    const result = {
      ...base,
      ...(project ? maps.projects[project] : {}),
      ...session,
    };
    const child = read(base, "children");
    if (h.origin === "subagent") {
      if (child === "끄기") result.enabled = false;
      else if (child !== "동일") result.mode = "경량";
    }
    return {
      config: result,
      scope: session ? "대화" : project ? "프로젝트" : "전역",
    };
  };
}
