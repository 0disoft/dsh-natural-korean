import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync, renameSync } from "node:fs";
export const digest = (x) =>
  createHash("sha256").update(JSON.stringify(x)).digest("hex");
export function resume(file, settings) {
  const meta = file + ".meta.json",
    signature = JSON.stringify(settings, null, 2);
  if (existsSync(meta)) {
    if (readFileSync(meta, "utf8") !== signature)
      throw Error("모델, 지침 또는 입력이 달라졌습니다. 새 파일을 지정하세요.");
  } else {
    if (existsSync(file)) throw Error("실행 기록이 없는 결과 파일입니다.");
    writeFileSync(meta, signature, { flag: "wx", mode: 0o600 });
  }
  const answers = existsSync(file)
    ? JSON.parse(readFileSync(file, "utf8"))
    : {};
  return {
    answers,
    save(id, text) {
      answers[id] = text;
      const tmp = file + "." + process.pid + ".tmp";
      writeFileSync(tmp, JSON.stringify(answers, null, 2), {
        flag: "wx",
        mode: 0o600,
      });
      renameSync(tmp, file);
    },
  };
}
