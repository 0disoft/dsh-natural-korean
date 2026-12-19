// Materialize two isolated plugin trees. Never edit the installed rule bundle.
import { cpSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { costs, nuanceCosts } from "../dist/prompt/costs.js";
import { rules } from "../dist/rules/registry.js";

const root = resolve(import.meta.dirname, "..");
export async function preparePair({
  rule,
  candidate,
  split,
  limit,
  document,
  baseline = root,
  changes = { [rule]: candidate },
}) {
  const substitutions = new Map();
  for (const [name, replacement] of Object.entries(changes)) {
    const original = rules[name];
    assert.equal(Buffer.byteLength(replacement), Buffer.byteLength(original));
    assert.ok(costs[original] > 0);
    substitutions.set(original, replacement);
  }
  mkdirSync(join(root, ".local"), { recursive: true });
  const dir = mkdtempSync(join(root, ".local", split + "-"));
  const arms = [];
  const plans = [];
  const configPath = join(dir, "config.json");
  if (document) writeFileSync(configPath, JSON.stringify(document, null, 2));
  for (const id of ["baseline", "candidate"]) {
    const base = join(dir, id);
    mkdirSync(base);
    for (const name of ["dist", "rules", "package.json"])
      cpSync(
        join(id === "baseline" ? baseline : root, name),
        join(base, name),
        { recursive: true },
      );
    if (id === "candidate") {
      for (const [name, replacement] of Object.entries(changes))
        writeFileSync(join(base, "rules", name + ".md"), replacement + "\n");
      const updated = Object.fromEntries(
        Object.entries(costs).map(([text, n]) => [
          substitutions.get(text) ?? text,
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
    const plan = api.compilePlan(
      api.resolveProfile(
        document ? api.validateConfig(document) : api.migrateConfig({}),
      ),
    );
    assert.deepEqual(plan.errors, []);
    plans.push({ plan, receipt: api.receipt(plan) });
    arms.push({
      id,
      variant: "natural",
      entry,
      ...(document ? { config: configPath } : {}),
    });
  }
  const [a, b] = plans;
  assert.notEqual(a.receipt.bundleId, b.receipt.bundleId);
  assert.notEqual(a.receipt.contentHash, b.receipt.contentHash);
  assert.deepEqual(a.plan.decisions, b.plan.decisions);
  let expected = a.plan.text;
  for (const [name, replacement] of Object.entries(changes)) {
    assert.ok(a.plan.active.includes(name), "Inactive rule " + name);
    expected = expected.replace(rules[name], replacement);
  }
  assert.equal(expected, b.plan.text);
  writeFileSync(
    join(dir, "receipts.json"),
    JSON.stringify(
      Object.fromEntries(arms.map((arm, i) => [arm.id, plans[i].receipt])),
      null,
      2,
    ),
  );
  const config = {
    provider: "deepseek-official",
    model: "deepseek-flash",
    split,
    limit,
    emptyRetries: 0,
    maxCalls: limit * arms.length,
    arms,
  };
  writeFileSync(join(dir, "plan.json"), JSON.stringify(config, null, 2));
  return dir;
}
