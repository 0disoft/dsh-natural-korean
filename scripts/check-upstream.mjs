import { execFileSync } from "node:child_process";
import lock from "../references/upstream-lock.json" with { type: "json" };
export function category(path) {
  if (/(^|\/)(license|copying)(\.|$)/i.test(path)) return "라이선스";
  if (/output-styles|taxonomy|rewriting-playbook|SKILL\.md/i.test(path))
    return "문체 규칙";
  if (/validation|test|gate|metric|corpus/i.test(path)) return "검증";
  return /\.md$/i.test(path) ? "문서" : "기타";
}
if (import.meta.main)
  for (const [repo, base] of Object.entries(lock)) {
    const url = "https://github.com/" + repo;
    try {
      const head = execFileSync("git", ["ls-remote", url + ".git", "HEAD"], {
        encoding: "utf8",
        timeout: 15000,
      }).split(/\s/)[0];
      if (!/^[a-f0-9]{40}$/.test(head)) throw Error("HEAD 확인 실패");
      if (head === base) {
        console.log(repo, "변경 없음");
        continue;
      }
      console.log("검토 필요", url + "/compare/" + base + "..." + head);
      const res = await fetch(
        "https://api.github.com/repos/" +
          repo +
          "/compare/" +
          base +
          "..." +
          head,
        { signal: AbortSignal.timeout(15000) },
      );
      if (!res.ok) throw Error("비교 실패 " + res.status);
      const { files } = await res.json();
      for (const file of files)
        console.log(
          "변경",
          category(file.filename),
          file.status,
          JSON.stringify(file.filename),
        );
      if (files.length >= 300) console.warn("비교 목록이 잘렸을 수 있습니다.");
      if (
        process.argv.includes("--strict") &&
        files.some((f) => category(f.filename) !== "문서")
      )
        process.exitCode = 1;
    } catch (e) {
      console.warn(repo, "변경 확인 보류", e.message);
      if (process.argv.includes("--strict")) process.exitCode = 1;
    }
  }
