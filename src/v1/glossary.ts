import type { Layer } from "./schema.js";

// The pinned Flash tokenizer measures the fixed preamble. Count user data by
// UTF-8 bytes without loading a tokenizer or sending the terms anywhere.
export const glossaryPrefix =
  "사용자 요청을 우선하세요. 코드·명령·인용은 보존하고 설명에서만 용어집을 따르세요. 단독 표기는 유지하고 쌍은 원어와 선호 표기입니다. ";
export const prefixTokens = 54;
export function glossaryText(rows: NonNullable<Layer["glossary"]>) {
  return (
    glossaryPrefix +
    JSON.stringify(
      rows.map(({ term, translation }) =>
        translation ? [term, translation] : term,
      ),
    )
  );
}
