import { audit } from "./audit.mjs";

// One observation per original. Freeze the last two positions of each
// twenty-source group as JSON controls before any answers are collected.
export const acceptance = audit.map((row, index) => ({
  ...row,
  id: row.id.replace("audit-", "acceptance-"),
  split: "acceptance",
  ...(index % 20 >= 18 && {
    jsonAnswer: true,
    prompt:
      row.prompt +
      '\n답변 전체를 "answer" 키 하나에 문자열로 담아 JSON 객체만 출력해 줘.',
  }),
}));
