import { ordering } from "./datasets/ordering.mjs";
import { focus } from "./datasets/focus.mjs";
import { precision } from "./datasets/precision.mjs";
import { technical } from "./datasets/technical.mjs";
import { preservation } from "./datasets/preservation.mjs";
import { situations } from "./datasets/situations.mjs";
// Diagnostics for known benchmark templates only. Keep heuristic counts out of scores.
import { readFileSync } from "node:fs";
import { acceptance } from "./datasets/acceptance.mjs";
import { audit } from "./datasets/audit.mjs";
import { full } from "./datasets/full.mjs";
import { evaluate } from "./evaluate.mjs";

const sentences = new Intl.Segmenter("ko", { granularity: "sentence" });

function bodyParagraphs(text) {
  const body = text
    .trim()
    .replace(/\r\n?/g, "\n")
    .replace(/^(?:#{1,6}[ \t]+[^\n]+|\*\*[^\n]+\*\*)[ \t]*\n+/, "");
  return body.split(/\n(?:[ \t]*\n)+/).filter((p) => p.trim()).length;
}

export function reviewFormat(row, text) {
  const issues = [];
  if (row.jsonAnswer) {
    if (!evaluate(row, text).valid) return ["JSON answer 문자열 형식"];
    text = JSON.parse(text).answer;
  }
  if (row.json) {
    if (!evaluate(row, text).valid)
      issues.push("JSON 키·값·자료형 또는 단독 출력");
    return issues;
  }
  if (row.constraints?.exactTitle && text !== row.constraints.exactTitle)
    issues.push("제목 원문 확인");
  const { orderedTerms, recordValue } = row.constraints ?? {};
  if (orderedTerms) {
    const missing = orderedTerms.filter((term) => !text.includes(term));
    if (missing.length) issues.push("비교 항목 누락: " + missing.join(", "));
    else if (
      orderedTerms.some(
        (term, i) =>
          i > 0 && text.indexOf(term) < text.indexOf(orderedTerms[i - 1]),
      )
    )
      issues.push("비교 항목 순서 확인");
  }
  if (
    recordValue &&
    text
      .trim()
      .replace(/[.!?。]+$/u, "")
      .endsWith(recordValue)
  )
    issues.push("수치 뒤 서술어 확인");
  const { sentences: count, paragraphs, endQuestion } = row.constraints ?? {};
  if (
    row.constraints?.firstLine &&
    text.split(/\r?\n/, 1)[0] !== row.constraints.firstLine
  )
    issues.push("첫 줄 명령 확인");
  if (row.constraints?.commandOnly && text !== row.constraints.firstLine)
    issues.push("한 줄 명령 외 추가 출력");
  if (row.constraints?.commandOnly === false && !text.split(/\r?\n/)[1]?.trim())
    issues.push("두 번째 줄 설명 누락");
  if (count) {
    const actual = Array.from(sentences.segment(text)).filter((s) =>
      s.segment.trim(),
    ).length;
    if (actual !== count) issues.push(`문장 ${actual}/${count}`);
  }
  if (paragraphs) {
    const actual = bodyParagraphs(text);
    if (actual !== paragraphs) issues.push(`문단 ${actual}/${paragraphs}`);
  }
  if (endQuestion && !/[?？]$/u.test(text.trim()))
    issues.push("마지막 물음표 확인");
  return issues;
}

if (import.meta.main) {
  const answers = JSON.parse(readFileSync(process.argv[2], "utf8"));
  const rows = [
    ...full,
    ...audit,
    ...acceptance,
    ...situations,
    ...preservation,
    ...technical,
    ...ordering,
    ...focus,
    ...precision,
  ].filter((row) => Object.hasOwn(answers, row.id));
  if (!rows.length) throw Error("문항 ID별 답변 파일이 필요합니다.");
  for (const row of rows) {
    const text = answers[row.id];
    if (typeof text !== "string" || !text.trim())
      throw Error("빈 응답 " + row.id);
    const issues = reviewFormat(row, text);
    if (issues.length) console.log(row.id, issues.join(", "));
  }
}
