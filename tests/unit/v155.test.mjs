import test from "node:test";
import assert from "node:assert/strict";
import { previewContext, validateConfig } from "../../dist/index.js";
import {
  precisionCatalog,
  precisionInstruction,
} from "../../client/precision.js";
import {
  precisionSummary,
  scopedOption,
} from "../../client/scoped-precision.js";

const config = (data) =>
  validateConfig({ schemaVersion: 1, budget: { maxTokens: 1000 }, ...data });
function summary(doc, header, parent) {
  return precisionSummary(
    previewContext(doc, header, parent),
    doc,
    header,
    parent,
  );
}
const order = (items) => scopedOption("order", items);
test("local templates change one slot and restore inheritance without clearing the list", () => {
  const other = { id: "personal", text: "private" };
  for (const [key, { templates }] of Object.entries(precisionCatalog)) {
    let items = [other];
    for (const v of Object.keys(templates)) {
      items = scopedOption(key, items).choose(v);
      assert.deepEqual(items, [other, precisionInstruction(key, v)]);
      assert.equal(scopedOption(key, items).choose(v), items);
    }
    assert.deepEqual(scopedOption(key, items).choose(""), [other]);
    assert.equal(scopedOption(key, items.slice(1)).choose(""), undefined);
  }
});
test("manual edits, duplicates, full lists and explicit clears survive shortcut actions", () => {
  const item = precisionInstruction("order", "list");
  for (const items of [
    [],
    [item, item],
    [{ ...item, text: "private" }],
    [{ ...item, priority: "required" }],
    [{ ...item, delegate: true }],
    [{ ...item, id: "other" }],
    Array.from({ length: 64 }, (_, i) => ({ id: String(i), text: "private" })),
  ]) {
    assert.ok(order(items).blocked);
    for (const v of ["", "combined"])
      assert.equal(order(items).choose(v), items);
  }
  const conflict = [
    item,
    { ...precisionInstruction("order", "subject"), id: "other" },
  ];
  assert.equal(order(conflict).choose("subject"), conflict);
});
test("project and session overrides resolve independently and restore the preceding text", () => {
  const cwd = "/report",
    id = "meeting",
    header = { cwd, id };
  const project = order().choose("subject"),
    session = order().choose("combined");
  const draft = (p, s) =>
    config({
      instructions: order().choose("list"),
      projects: { [cwd]: { instructions: p } },
      sessions: { [id]: { instructions: s } },
    });
  const doc = draft(project, session);
  for (const [d, h, source, version] of [
    [doc, {}, "global", "list"],
    [doc, { cwd }, "project", "subject"],
    [doc, header, "session", "combined"],
    [draft(project, order(session).choose("")), header, "project", "subject"],
    [draft(order(project).choose("")), header, "global", "list"],
  ]) {
    assert.deepEqual(summary(d, h), [
      { key: "order", source, version, status: "selected" },
    ]);
    assert.ok(
      previewContext(d, h).plan.text.includes(
        precisionInstruction("order", version).text,
      ),
    );
  }
  assert.deepEqual(summary(draft(project, []), header), [
    { key: "order", source: "session", status: "precisionCleared" },
  ]);
});
test("scope summaries distinguish budget omissions, local copies and parent-only instructions without private text", () => {
  const parent = { cwd: "/demo", id: "private" },
    child = { cwd: parent.cwd, id: "child", origin: "subagent" };
  const item = precisionInstruction("order", "combined");
  const make = (row, extra) =>
    config({
      children: "delegate",
      sessions: { private: { instructions: [row] } },
      ...extra,
    });
  assert.deepEqual(summary(make(item), child, parent), [
    { key: "order", source: "parent", status: "precisionNotDelegated" },
  ]);
  assert.deepEqual(
    summary(make(item, { instructions: [item] }), child, parent),
    [
      {
        key: "order",
        source: "global",
        version: "combined",
        status: "selected",
      },
      { key: "order", source: "parent", status: "precisionNotDelegated" },
    ],
  );
  const custom = { ...item, delegate: true, text: "private" };
  assert.deepEqual(summary(make(custom), child, parent), [
    { key: "order", source: "parent", version: null, status: "selected" },
  ]);
  assert.deepEqual(
    summary(make(item, { budget: { maxTokens: 100 } }), parent),
    [
      {
        key: "order",
        source: "session",
        version: "combined",
        status: "budget",
      },
    ],
  );
});
