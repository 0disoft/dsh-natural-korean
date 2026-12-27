import {
  closeSync,
  openSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { acceptance } from "./datasets/acceptance.mjs";
import { preparePair } from "./rule-pair.mjs";
import { candidate } from "./preservation.mjs";
import { candidates } from "./technical.mjs";
import { decodeReview, identity } from "./protocol.mjs";
import { digest } from "./session.mjs";
import { evaluate } from "./evaluate.mjs";
import { readBlindRatings, readReview } from "./score.mjs";
import { trends } from "./trends.mjs";

const dataset =
  "22d6ea74e0e499bb442875eee75b123fbb2c570731200f725e23036d920d9482";
const plans = {
  candidate: "9ecb267355313a17d32b00c00ce1c7b4e57806f5d1d2defb3e8766042ce87730",
  baseline: "53ac1ade43381f37bf1861a198542d49bef9b076bdc2fc7178e5647fb6b41d43",
};
const read = (dir, file) => JSON.parse(readFileSync(join(dir, file), "utf8"));

export async function prepareAcceptance(baseline) {
  if (!baseline || read(baseline, "package.json").version !== "1.40.0")
    throw Error("Provide an extracted 1.40.0 package");
  if (digest(acceptance) !== dataset) throw Error("Audit changed");
  const dir = await preparePair({
    baseline,
    split: "acceptance",
    limit: 200,
    changes: {
      preservation: candidate,
      discourse: candidates.default.candidate,
    },
  });
  const receipts = read(dir, "receipts.json");
  for (const [arm, id] of Object.entries(plans))
    if (receipts[arm].planId !== id) throw Error("Frozen plan changed: " + arm);
  return dir;
}

const files = ["first.json", "second.json", "consensus.json"];
// This step runs without access to the key. Preserve both original votes.
function blindReview(dir) {
  const template = read(dir, "rows.json");
  const ids = new Map(template.map((row) => [row.id, identity(row)]));
  const judgments = [];
  const { ratings } = readBlindRatings(dir, files);
  const signatures = ratings.map((rows) => {
    if (rows.length !== 200 || new Set(rows.map((row) => row.id)).size !== 200)
      throw Error("Expected 200 distinct votes per file");
    for (const row of rows) {
      if (
        identity(row) !== ids.get(row.id) ||
        !["A", "B", "tie"].includes(row.vote) ||
        decodeReview(row, "A").coverage !== "full"
      )
        throw Error("Incomplete blind review: " + row.id);
    }
    judgments.push(
      new Map(
        rows.map((row) => [
          row.id,
          [row.vote, reversal(row, "A"), reversal(row, "B")],
        ]),
      ),
    );
    return digest(rows);
  });
  let disagreements = 0;
  for (const id of ids.keys()) {
    const [left, right, resolved] = judgments.map((map) => map.get(id));
    if (left.some((v, k) => v !== right[k])) disagreements++;
    if (left.some((v, k) => v === right[k] && v !== resolved[k]))
      throw Error("Consensus changed an agreed judgment: " + id);
  }
  return { signatures, disagreements };
}
export function lock(dir) {
  const data = JSON.stringify(blindReview(dir).signatures);
  const path = join(dir, "locked.json");
  const fd = openSync(path, "wx", 0o600);
  try {
    try {
      writeFileSync(fd, data);
    } finally {
      closeSync(fd);
    }
  } catch (error) {
    try {
      unlinkSync(path);
    } catch (cleanup) {
      throw new AggregateError([error, cleanup], "Could not roll back vote lock");
    }
    throw error;
  }
}

function reversal(row, side) {
  return row.review.findings.some(
    (f) => f.kind === "reversal" && f.side === side,
  );
}
export function gate({ margin95, candidate, baseline }) {
  return (
    margin95[0] > 0 &&
    candidate.reversals <= baseline.reversals &&
    candidate.protectedPassed >= baseline.protectedPassed &&
    candidate.jsonPassed >= baseline.jsonPassed
  );
}
export function report(dir) {
  const { signatures, disagreements } = blindReview(dir);
  if (digest(signatures) !== digest(read(dir, "locked.json")))
    throw Error("Votes changed after lock");
  const { protocol, raters, rows, key, checksum } = readReview(dir, files);
  const final = raters[2];
  const meta = protocol.metadata;
  if (
    !checksum ||
    meta.some(
      (m, i) =>
        m.variant !== "natural" ||
        m.provider !== "deepseek-official" ||
        m.model !== "deepseek-flash" ||
        m.dataset !== dataset ||
        m.host !== "0.3.0-rc.4" ||
        m.plan.planId !== [plans.candidate, plans.baseline][i] ||
        !m.experiment ||
        m.experiment !== meta[0].experiment ||
        m.questions !== digest(acceptance.map((r) => r.id).sort()) ||
        m.round !== undefined ||
        m.rounds !== undefined,
    )
  )
    throw Error("Expected frozen single-round candidate and baseline");
  const { margin, margin95, items } = trends({
    current: [{ dir, files: [files[2]] }],
  });
  if (items.length !== 200 || items.some((r) => r.unverified.length))
    throw Error("Unverified assembly");
  const answers = new Map(rows.map((r) => [r.id, r]));
  const counts = () => ({ reversals: 0, protectedPassed: 0, jsonPassed: 0 });
  const candidate = counts(),
    baseline = counts();
  for (const row of final) {
    const answer = answers.get(row.id);
    for (const [side, totals] of [
      ["first", candidate],
      ["second", baseline],
    ]) {
      const label = key[row.id];
      const text = answer[side === "first" ? label : label === "A" ? "B" : "A"];
      const check = evaluate(row, text);
      if (reversal(row, side)) totals.reversals++;
      if (row.keep.length && !check.missing.length && check.valid)
        totals.protectedPassed++;
      if (row.jsonAnswer && check.valid) totals.jsonPassed++;
    }
  }
  const result = {
    sources: items.length,
    disagreements,
    margin,
    margin95,
    protectedTotal: final.filter((r) => r.keep.length).length,
    jsonTotal: final.filter((r) => r.jsonAnswer).length,
    candidate,
    baseline,
  };
  return { ...result, eligible: gate(result) };
}
if (import.meta.main) {
  const [mode, dir] = process.argv.slice(2);
  if (mode === "prepare") console.log(await prepareAcceptance(dir));
  else if (mode === "lock") lock(dir);
  else if (mode === "report") console.log(JSON.stringify(report(dir), null, 2));
  else throw Error("Use prepare <baseline>, lock <review> or report <review>");
}
