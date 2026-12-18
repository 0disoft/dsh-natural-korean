import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import {
  languages,
  dictionaries,
  languageOf,
} from "../../client/dictionary.js";

test("Every language has the same settings fields and interpolation variables", () => {
  const variables = (s) => (s.match(/\{\w+\}/g) || []).sort();
  assert.deepEqual(Object.keys(languages).sort(), [
    "en",
    "es",
    "fr",
    "hi",
    "ko",
    "zh",
  ]);
  assert.deepEqual(
    Object.keys(dictionaries).sort(),
    Object.keys(languages).sort(),
  );
  for (const [code, ui] of Object.entries(dictionaries)) {
    assert.equal(languageOf(code), code);
    for (const [key, value] of Object.entries(dictionaries.en)) {
      assert.ok(ui[key]?.trim(), code + "." + key);
      assert.deepEqual(variables(ui[key]), variables(value), code + "." + key);
    }
  }
});

test("Translated READMEs retain installation commands, navigation and local resources", () => {
  const load = (path) =>
    readFileSync(new URL("../../" + path, import.meta.url), "utf8");
  const english = load("README.md");
  const commands = (text) => text.match(/^```sh[\s\S]*?^```$/gm);
  for (const code of Object.keys(languages)) {
    const name =
      code === "en"
        ? "README.md"
        : "README." + (code === "zh" ? "zh-Hans" : code) + ".md";
    const text = load(name);
    assert.equal(text.split("\n")[2], english.split("\n")[2]);
    assert.ok(text.split("\n")[2].includes("(" + name + ")"));
    assert.deepEqual(commands(text), commands(english));
    assert.ok(text.includes("docs/images/settings-" + code + ".png"));
    for (const [, href] of text.matchAll(/\]\(([^)]+)\)/g)) {
      if (!href.startsWith("https://"))
        assert.ok(existsSync(new URL("../../" + href, import.meta.url)), href);
    }
  }
});
