import { createHash } from "node:crypto";
import {
  openSync,
  closeSync,
  unlinkSync,
  existsSync,
  readFileSync,
  writeFileSync,
  renameSync,
} from "node:fs";
export const digest = (x) =>
  createHash("sha256").update(JSON.stringify(x)).digest("hex");
export function resume(file, settings, preview = false) {
  const meta = file + ".meta.json",
    signature = JSON.stringify(settings, null, 2);
  if (existsSync(meta)) {
    if (readFileSync(meta, "utf8") !== signature)
      throw Error("모델, 지침 또는 입력이 달라졌습니다. 새 파일을 지정하세요.");
  } else {
    if (existsSync(file)) throw Error("실행 기록이 없는 결과 파일입니다.");
    if (!preview) {
      const fd = openSync(meta, "wx", 0o600);
      try {
        try {
          writeFileSync(fd, signature);
        } finally {
          closeSync(fd);
        }
      } catch (error) {
        unlinkSync(meta);
        throw error;
      }
    }
  }
  const answers = existsSync(file)
    ? JSON.parse(readFileSync(file, "utf8"))
    : {};
  const sidecar = file + ".assembly.json";
  const observations = existsSync(sidecar)
    ? JSON.parse(readFileSync(sidecar, "utf8"))
    : {};
  if (
    !answers ||
    typeof answers !== "object" ||
    Array.isArray(answers) ||
    Object.values(answers).some((x) => typeof x !== "string" || !x.trim())
  )
    throw Error("잘못된 응답 파일");
  for (const [id, text] of Object.entries(answers))
    assemblyStatus(observations[id], settings, text);
  return {
    answers,
    save(id, text, events = []) {
      if (preview) throw Error("미리보기 전용");
      if (settings.plan) {
        observations[id] = {
          answer: digest(text),
          planId: settings.plan.planId,
          events,
        };
        checkpoint(sidecar, observations);
      }
      answers[id] = text;
      checkpoint(file, answers);
    },
  };
}
function checkpoint(file, data) {
  const tmp = file + "." + process.pid + ".tmp";
  writeFileSync(tmp, JSON.stringify(data, null, 2), {
    flag: "wx",
    mode: 0o600,
  });
  renameSync(tmp, file);
}
export function assemblyStatus(record, meta, text) {
  if (!record || !meta.plan) return "unknown";
  if (record.answer !== digest(text) || record.planId !== meta.plan.planId)
    throw Error("응답과 조립 기록 불일치");
  if (!record.events.length) return "unknown";
  return record.events.every(
    (e) =>
      e.hash === meta.prompt &&
      (!e.model || e.model === meta.model) &&
      (!e.provider || e.provider === meta.provider),
  )
    ? "matched"
    : "mismatch";
}
