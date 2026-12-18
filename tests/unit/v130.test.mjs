import test from "node:test";
import assert from "node:assert/strict";
import { compilePlan, parseConfig, resolveProfile } from "../../dist/index.js";
import { full } from "../../benchmarks/datasets/full.mjs";
import { reviewFormat } from "../../benchmarks/format-review.mjs";

function plan(options) {
  const p = compilePlan(
    resolveProfile(parseConfig({ schemaVersion: 1, ...options })),
  );
  assert.deepEqual(p.errors, []);
  return p;
}
const review = (id, text) =>
  reviewFormat(
    full.find((row) => row.id === id),
    text,
  );

test("기본 및 적응형 상세에서 인사와 끝 질문을 지정된 분량 안에 배치한다", () => {
  const basic = plan({});
  assert.match(basic.text, /인사와 마지막 질문도 지정된 문장·문단 수/);
  assert.match(basic.text, /JSON 키·값·자료형/);
  const detailed = plan({ adaptive: true, defaults: { mode: "detailed" } });
  assert.match(detailed.text, /인사도 문장 수에 넣고 마지막 질문은 끝 문단에/);
  assert.match(detailed.text, /JSON 키·값·자료형/);
});
test("축약과 서식 지정 시 선택 규칙과 구조화 출력 조건을 구분한다", () => {
  const limited = plan({
    adaptive: true,
    budget: { maxTokens: 270, overflow: "reject" },
  });
  assert.match(limited.text, /지정 형식·개수 준수/);
  for (const format of ["minimal", "rich"]) {
    const p = plan({ defaults: { format } });
    assert.ok(!p.active.includes("formatting"));
    assert.match(p.text, /문장·문단 수/);
    assert.match(p.text, /JSON, YAML, CSV만 요청하면 설명·코드블록 금지/);
    if (format === "rich") assert.match(p.text, /지정 형식 우선/);
  }
});
test("말투와 업무 문항은 독립된 인사도 한 문장으로 센다", () => {
  const body = "참가를 신청합니다.\n\n절차를 안내해 주시겠습니까?";
  assert.deepEqual(review("ko-296", body), []);
  assert.deepEqual(review("ko-296", "안녕하세요. " + body), ["문장 3/2"]);
  assert.deepEqual(
    review(
      "ko-186-1",
      "안녕하세요. 감사합니다. 이번에는 어렵습니다. 양해 부탁드립니다.",
    ),
    ["문장 4/3"],
  );
});
test("칼럼은 제목을 제외하고 별도 문단으로 떨어진 끝 질문을 감지한다", () => {
  const body = "첫째.\r\n\r\n둘째.\r\n \r\n셋째.";
  for (const title of ["", "# 도서관\n\n", "**도서관**\n\n"]) {
    assert.deepEqual(
      review("ko-231-4", title + body + " 어떻게 생각하십니까?"),
      [],
    );
    assert.deepEqual(
      review("ko-231-4", title + body + "\n\n어떻게 생각하십니까?"),
      ["문단 4/3"],
    );
  }
  assert.deepEqual(review("ko-246-4", "한 문단뿐인가요?"), ["문단 1/3"]);
  assert.deepEqual(review("ko-231-4", body), ["마지막 물음표 확인"]);
  assert.deepEqual(review("ko-231-1", body), []);
});
test("09.01을 문자열 그대로 value에 넣고 JSON 외 출력을 배제한다", () => {
  const valid = '{"value":"09.01"}';
  assert.deepEqual(review("ko-286-4", valid), []);
  for (const text of [
    '{"key":"09.01"}',
    '{"value":9.01}',
    '{"value":"9.01"}',
    '{"value":"09.01","extra":1}',
    "설명\n" + valid,
    "```json\n" + valid + "\n```",
  ]) {
    assert.equal(review("ko-286-4", text).length, 1);
  }
});
