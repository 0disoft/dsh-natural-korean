import test from "node:test";
import assert from "node:assert/strict";
import pkg from "dsh-natural-korean/package.json" with { type: "json" };
test("DSH가 패키지 이름으로 언어별 제목과 설명을 읽을 수 있다", async () => {
  for (const [lang, title] of Object.entries({
    en: "Natural Korean",
    ko: "자연스러운 한국어",
    zh: "自然韩语",
  })) {
    const {
      default: { meta },
    } = await import(pkg.name + "/locale/" + lang + ".json", {
      with: { type: "json" },
    });
    assert.equal(meta.title, title);
    assert.ok(meta.description.trim());
    if (lang === "ko") assert.equal(meta.description, pkg.description);
  }
});
