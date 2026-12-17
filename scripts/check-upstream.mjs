import { execFileSync } from "node:child_process";
import lock from "../references/upstream-lock.json" with { type: "json" };
for (const [repo, base] of Object.entries(lock)) {
  const url = "https://github.com/" + repo;
  const head = execFileSync("git", ["ls-remote", url + ".git", "HEAD"], {
    encoding: "utf8",
    timeout: 20000,
  }).split(/\s/)[0];
  if (!/^[a-f0-9]{40}$/.test(head)) throw Error(repo);
  console.log(
    repo,
    head === base ? "변경 없음" : url + "/compare/" + base + "..." + head,
  );
  if (head !== base) process.exitCode = 1;
}
