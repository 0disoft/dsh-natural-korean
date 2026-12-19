// Materialize two isolated plugin trees. Never edit the installed rule bundle.
import { cpSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { costs, nuanceCosts } from "../dist/prompt/costs.js";
import { rules } from "../dist/rules/registry.js";
import { preservation } from "./datasets/preservation.mjs";

export const candidate =
  "요약도 대상별 필수·선택·예외, 부정·조건·증감·비교 방향, 인용 코드 명령 수치 단위 송수신자 소유자 상태명 요청한 대비 유지. 부정·사실·약속 추가 금지. JSON/YAML/CSV만";
const root = resolve(import.meta.dirname, "..");
export async function prepare() {
  assert.equal(
    Buffer.byteLength(candidate),
    Buffer.byteLength(rules.preservation),
  );
  assert.equal(costs[rules.preservation], 74);
  mkdirSync(join(root, ".local"), { recursive: true });
  const dir = mkdtempSync(join(root, ".local", "preservation-"));
  const arms = [];
  const plans = [];
  for (const id of ["baseline", "candidate"]) {
    const base = join(dir, id);
    mkdirSync(base);
    for (const name of ["dist", "rules", "package.json"])
      cpSync(join(root, name), join(base, name), { recursive: true });
    if (id === "candidate") {
      writeFileSync(join(base, "rules", "preservation.md"), candidate + "\n");
      const updated = Object.fromEntries(
        Object.entries(costs).map(([text, n]) => [
          text === rules.preservation ? candidate : text,
          n,
        ]),
      );
      writeFileSync(
        join(base, "dist", "prompt", "costs.js"),
        "export const costs = " +
          JSON.stringify(updated) +
          ";\nexport const nuanceCosts = " +
          JSON.stringify(nuanceCosts) +
          ";\n",
      );
    }
    const entry = join(base, "dist", "index.js");
    const api = await import(pathToFileURL(entry));
    const plan = api.compilePlan(api.resolveProfile(api.migrateConfig({})));
    assert.deepEqual(plan.errors, []);
    plans.push({ plan, receipt: api.receipt(plan) });
    arms.push({ id, variant: "natural", entry });
  }
  const [a, b] = plans;
  assert.notEqual(a.receipt.bundleId, b.receipt.bundleId);
  assert.notEqual(a.receipt.contentHash, b.receipt.contentHash);
  assert.deepEqual(a.plan.decisions, b.plan.decisions);
  assert.equal(a.plan.text.replace(rules.preservation, candidate), b.plan.text);
  const limit = preservation.length;
  const config = {
    provider: "deepseek-official",
    model: "deepseek-flash",
    split: "preservation",
    limit,
    emptyRetries: 0,
    maxCalls: limit * arms.length,
    arms,
  };
  writeFileSync(join(dir, "plan.json"), JSON.stringify(config, null, 2));
  return dir;
}
if (import.meta.main) console.log(await prepare());
