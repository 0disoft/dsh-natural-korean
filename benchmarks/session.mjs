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
  const pending = file + ".pending.json";
  const meta = file + ".meta.json",
    signature = JSON.stringify(settings, null, 2);
  if (existsSync(meta)) {
    if (readFileSync(meta, "utf8") !== signature)
      throw Error("모델, 지침 또는 입력이 달라졌습니다. 새 파일을 지정하세요.");
  } else {
    if (existsSync(file) || existsSync(pending))
      throw Error("실행 기록이 없는 결과 파일입니다.");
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
  // A durable single-answer record bridges the two independent renames.
  // Dry runs count it without mutating either file.
  const recoveryPending = existsSync(pending);
  function publish({ id, text, events }) {
    if (settings.plan) {
      observations[id] = {
        answer: digest(text),
        planId: settings.plan.planId,
        events,
      };
      if (!preview) checkpoint(sidecar, observations);
    }
    if (!preview) {
      checkpoint(file, { ...answers, [id]: text });
      unlinkSync(pending);
    }
    answers[id] = text;
  }
  for (const [id, text] of Object.entries(answers))
    assemblyStatus(observations[id], settings, text);
  if (recoveryPending) {
    const { entry, checksum } = JSON.parse(readFileSync(pending, "utf8"));
    if (
      checksum !== digest([signature, entry]) ||
      (Object.hasOwn(answers, entry.id) && answers[entry.id] !== entry.text)
    )
      throw Error("Pending answer does not match this run");
    publish(entry);
  }
  return {
    answers,
    recoveryPending: preview && recoveryPending,
    save(id, text, events = []) {
      if (preview) throw Error("미리보기 전용");
      if (existsSync(pending)) throw Error("Resume the pending answer first");
      if (Object.hasOwn(answers, id) && answers[id] !== text)
        throw Error("Cannot replace an existing answer");
      const entry = { id, text, events };
      checkpoint(pending, { entry, checksum: digest([signature, entry]) });
      publish(entry);
    },
  };
}
function checkpoint(file, data) {
  const tmp = file + "." + process.pid + ".tmp";
  const fd = openSync(tmp, "wx", 0o600);
  try {
    try {
      writeFileSync(fd, JSON.stringify(data, null, 2));
    } finally {
      closeSync(fd);
    }
    renameSync(tmp, file);
  } catch (error) {
    unlinkSync(tmp);
    throw error;
  }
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
