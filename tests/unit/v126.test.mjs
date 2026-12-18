import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  languageOf,
  dictionaries,
  localized,
  optionLabels,
} from "../../client/dictionary.js";
import { recommendations } from "../../client/preferences.js";
import { labels } from "../../dist/v1/schema.js";
import { meta } from "../../dist/rules/registry.js";
import { checkHosts, candidates } from "../../scripts/check-hosts.mjs";
import { packageLinks } from "../../scripts/check-public.mjs";
import pkg from "../../package.json" with { type: "json" };
test("언어 선택, 사전 키와 설정·문체·규칙 표시 이름 완전성", () => {
  assert.equal(languageOf("zh-Hans"), "zh");
  assert.equal(languageOf("KO_kr"), "ko");
  assert.equal(languageOf("fr-CA"), "fr");
  assert.equal(languageOf("es_MX"), "es");
  assert.equal(languageOf("hi-IN"), "hi");
  assert.equal(languageOf("it"), "en");
  const keys = Object.keys(dictionaries.ko).sort();
  for (const [lang, dict] of Object.entries(dictionaries)) {
    assert.deepEqual(Object.keys(dict).sort(), keys);
    const t = (id) => dict[id];
    for (const text of Object.values(dict)) assert.ok(text.length);
    for (const opts of Object.values(labels)) {
      const names = optionLabels(t, opts);
      assert.deepEqual(Object.keys(names), Object.keys(opts));
      if (lang !== "ko")
        assert.doesNotMatch(Object.values(names).join(""), /[가-힣]/);
    }
    if (lang !== "ko")
      for (const name of [
        ...Object.values(meta).map((m) => m.label),
        ...Object.values(recommendations).map((v) => v.name),
      ])
        assert.notEqual(localized(t, name), name);
  }
  for (const file of [
    "glossary",
    "impact",
    "instructions",
    "scopes",
    "panel",
  ]) {
    const source = readFileSync(
      new URL("../../client/" + file + ".js", import.meta.url),
      "utf8",
    );
    for (const [, id] of source.matchAll(/\bt\("([^"]+)"\)/g))
      assert.ok(keys.includes(id), file + " " + id);
  }
});
test("최소 호스트, 전환 기준 및 최신 후보를 별도로 검사", () => {
  const result = checkHosts();
  assert.equal(result.minimum, "0.2.2-rc.5");
  assert.throws(() => checkHosts([]), /최소/);
  assert.throws(() => checkHosts(result.registered, {}), /전환 기준/);
  assert.deepEqual(candidates({ latest: result.minimum, next: "3.4.5-rc.1" }), [
    "3.4.5-rc.1",
  ]);
  assert.deepEqual(candidates({ latest: "3.4.5", next: "3.4.5" }), ["3.4.5"]);
  assert.throws(() => candidates({ latest: "invalid" }));
});
test("패키지 진입점, 외부 연결 및 타입 선언", () => {
  assert.equal(pkg.exports["."].types, pkg.types);
  assert.equal(pkg.exports["."].default, pkg.main);
  assert.ok(readFileSync(pkg.types, "utf8").includes("ConfigV1"));
  assert.equal(packageLinks().length, 2);
  assert.throws(() => packageLinks({ ...pkg, keywords: [] }));
});
