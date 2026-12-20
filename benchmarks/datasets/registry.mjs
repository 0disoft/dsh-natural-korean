import { rewrites } from "./rewrites.mjs";
import { reports } from "./reports.mjs";
import { workplaceRows } from "./workplace.mjs";
import { full, previousFull, legacyFull } from "./full.mjs";
import { contrast, legacyContrast } from "./contrast.mjs";
import { audit } from "./audit.mjs";
import { acceptance } from "./acceptance.mjs";
import { situations } from "./situations.mjs";
import { preservation } from "./preservation.mjs";
import { technical } from "./technical.mjs";
import { ordering } from "./ordering.mjs";
import { orderingShort } from "./ordering-short.mjs";
import { positions } from "./positions.mjs";
import { attribution } from "./attribution.mjs";
import { notices } from "./notices.mjs";
import { requests } from "./requests.mjs";
import { focus } from "./focus.mjs";
import { precision } from "./precision.mjs";
import { digest } from "../session.mjs";

// Preserve source order and row objects: existing metadata hashes the complete array.
const partition = (rows, split) => rows.filter((r) => r.split === split);
export const splits = {
  development: { rows: partition(full, "development") },
  holdout: { rows: partition(full, "holdout") },
  contrast: { rows: contrast },
  audit: { rows: audit, complete: "audit" },
  acceptance: { rows: acceptance, complete: "audit" },
  situations: { rows: situations, complete: "situation pairs" },
  preservation: { rows: preservation, complete: "preservation pairs" },
  technical: { rows: technical, complete: "technical comparison" },
  ordering: { rows: ordering, complete: "ordering comparison" },
  orderingShort: { rows: orderingShort, complete: "short comparison" },
  positions: { rows: positions, complete: "three-item ordering" },
  attribution: { rows: attribution, complete: "subject attribution" },
  notices: { rows: notices, complete: "incident notices" },
  rewrites: { rows: rewrites, complete: "workplace rewrites" },
  reports: { rows: reports, complete: "stage reports" },
  requests: { rows: requests, complete: "reader and channel comparisons" },
  focus: { rows: focus, complete: "focus comparison" },
  precision: { rows: precision, complete: "precision comparison" },
};
export { full };
const additional = Object.entries(splits)
  .filter(([name]) => name !== "development" && name !== "holdout")
  .map(([, s]) => s.rows);
export const currentRows = [full, ...additional].flat();
if (process.env.NK_WORKPLACE_FILE) {
  const rows = workplaceRows(process.env.NK_WORKPLACE_FILE, currentRows);
  splits.workplace = { rows, complete: "workplace comparison" };
  currentRows.push(...rows);
}
const byHash = new Map(
  [
    ...Object.values(splits),
    { rows: full },
    { rows: legacyContrast },
    ...[previousFull, legacyFull].flatMap((rows) =>
      [rows, partition(rows, "development"), partition(rows, "holdout")].map(
        (rows) => ({ rows }),
      ),
    ),
  ].map((s) => [digest(s.rows), s]),
);

function checkCount({ rows, complete }, n) {
  if (complete && n !== rows.length) throw Error("Incomplete " + complete);
  if (!Number.isSafeInteger(n) || n < 1 || n > rows.length)
    throw Error("평가 집합과 요청 개수를 확인하세요.");
  return rows;
}
export function selectDataset(split, n) {
  if (!split) return checkCount({ rows: full }, n);
  if (!Object.hasOwn(splits, split)) throw Error("Unknown split");
  return checkCount(splits[split], n);
}
export function verifyDataset(hash, ids) {
  const definition = byHash.get(hash);
  if (!definition) throw Error("데이터셋 불일치");
  const rows = checkCount(definition, ids.length);
  const allowed = new Set(rows.map((row) => row.id));
  if (ids.some((id) => !allowed.has(id))) throw Error("데이터셋 불일치");
}
