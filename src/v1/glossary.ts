import { bytes } from "./budget.js";
import type { Profile } from "./profile.js";
import type { Layer } from "./schema.js";

// The pinned Flash tokenizer measures the fixed preamble. Count user data by
// UTF-8 bytes without loading a tokenizer or sending the terms anywhere.
export const glossaryPrefix =
  "사용자 요청을 우선하세요. 코드·명령·인용은 보존하고 설명에서만 용어집을 따르세요. 단독 표기는 유지하고 쌍은 원어와 선호 표기입니다. ";
export const prefixTokens = 54;
type Rows = NonNullable<Layer["glossary"]>;
function encode(row: Rows[number]) {
  return JSON.stringify(
    row.translation ? [row.term, row.translation] : row.term,
  );
}
function render(parts: string[]) {
  return glossaryPrefix + "[" + parts.join(",") + "]";
}
export function glossaryText(rows: Rows) {
  return render(rows.map(encode));
}

// Share only immutable input costs. Selection depends on the remaining budget.
const encoded = new WeakMap<Rows, { parts: string[]; sizes: number[]; listCost: number }>();
function measure(rows: Rows) {
  const cached = encoded.get(rows);
  if (cached) return cached;
  const parts = rows.map(encode);
  const sizes = parts.map(bytes);
  const listCost = sizes.reduce((a, b) => a + b, 0) + parts.length - 1;
  const result = { parts, sizes, listCost };
  if (Object.isFrozen(rows) && rows.every(Object.isFrozen))
    encoded.set(rows, result);
  return result;
}

// Both cost models charge the serialized list by byte. Only the fixed
// preamble and separator allowance differ. Never split a JSON entry.
export function fitGlossary(
  rows: Rows,
  model: Profile["costModel"],
  available: number,
  partial: boolean,
  capture?: (indices: ReadonlySet<number>) => void,
) {
  const { parts, sizes, listCost } = measure(rows);
  const fixed =
    (model === "utf8" ? bytes(glossaryPrefix) + 1 : prefixTokens + 2) + 2;
  const fullCost = fixed + listCost;
  if (!partial || fullCost <= available)
    return {
      text: render(parts),
      cost: fullCost,
      included: fullCost <= available ? parts.length : 0,
      fullCost,
    };
  let used = fixed;
  const selected = new Set<number>();
  for (const important of [true, false]) {
    for (const [i, row] of rows.entries()) {
      if (!!row.important !== important) continue;
      const next = used + sizes[i] + (selected.size ? 1 : 0);
      if (next <= available) {
        selected.add(i);
        used = next;
      }
    }
  }
  capture?.(selected);
  // Preserve declared order in the output, even when selection was prioritized.
  return selected.size
    ? {
        text: render(parts.filter((_, i) => selected.has(i))),
        cost: used,
        included: selected.size,
        fullCost,
      }
    : { text: render(parts), cost: fullCost, included: 0, fullCost };
}
