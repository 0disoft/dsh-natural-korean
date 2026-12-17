import assert from "node:assert/strict";
import pkg from "../package.json" with { type: "json" };
import hosts from "./test-hosts.json" with { type: "json" };
import versions from "./versions.json" with { type: "json" };
const version = /^\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?$/;
export function checkHosts(matrix = hosts, refs = versions) {
  assert.equal(pkg.engines.node, ">=22.18");
  assert.equal(pkg.engines.dsh, ">=0.2.2-rc.5");
  const minimum = pkg.engines.dsh.slice(2);
  assert.ok(matrix.includes(minimum), "최소 지원 호스트 누락");
  assert.ok(
    matrix.every((v) => version.test(v)) &&
      new Set(matrix).size === matrix.length,
    "호스트 버전 형식 또는 중복",
  );
  const [major, minor] = pkg.version.split(".").map(Number);
  const required = [
    "0.10",
    "0.19",
    ...Array.from({ length: minor }, (_, i) => major + "." + i),
  ];
  const missing = required.filter((v) => !/^[a-f0-9]{40}$/.test(refs[v] ?? ""));
  assert.deepEqual(
    missing,
    [],
    "전환 기준 누락 또는 오류 " + missing.join(", "),
  );
  assert.equal(
    new Set(required.map((v) => refs[v])).size,
    required.length,
    "전환 기준 커밋 중복",
  );
  return { minimum, registered: matrix, transitions: required.length };
}
export function candidates(tags, matrix = hosts) {
  assert.ok(version.test(tags.latest), "latest 확인 실패");
  const selected = [...new Set([tags.latest, tags.next].filter(Boolean))];
  assert.ok(
    selected.every((v) => version.test(v)),
    "후보 버전 형식 오류",
  );
  return selected.filter((v) => !matrix.includes(v));
}
if (import.meta.main) {
  const result = checkHosts();
  if (process.argv.includes("--registry")) {
    const res = await fetch("https://registry.npmjs.org/@deepseek-ai%2fdsh", {
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) throw Error("npm registry " + res.status);
    const { latest, next } = (await res.json())["dist-tags"];
    Object.assign(result, {
      latest,
      next,
      candidates: candidates({ latest, next }),
    });
  }
  console.log(JSON.stringify(result));
}
