import assert from "node:assert/strict";
import pkg from "../package.json" with { type: "json" };
export function packageLinks(manifest = pkg) {
  const url = "https://github.com/0disoft/dsh-natural-korean";
  assert.equal(manifest.repository.type, "git");
  assert.equal(manifest.repository.url, "git+" + url + ".git");
  assert.equal(manifest.homepage, url + "#readme");
  assert.equal(manifest.bugs.url, url + "/issues");
  for (const k of [
    "dsh-plugin",
    "deepseek-harness",
    "korean",
    "natural-korean",
    "writing-style",
    "system-prompt",
    "localization",
  ])
    assert.ok(manifest.keywords.includes(k), k);
  return [url, manifest.bugs.url];
}
if (import.meta.main) {
  for (const url of packageLinks()) {
    const response = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(20000),
    });
    console.log(url, response.status);
    await response.body?.cancel();
    if (response.status !== 200) process.exitCode = 1;
  }
}
