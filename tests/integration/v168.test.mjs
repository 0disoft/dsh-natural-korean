import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  verifyRegistry,
  checkRelease,
} from "../../scripts/verify-published.mjs";
import pkg from "../../package.json" with { type: "json" };
const { name, version } = pkg;
const registry = "https://registry.npmjs.org/" + name;
const tarball = registry + "/-/" + name + "-" + version + ".tgz";
const bytes = Buffer.from("tested package");
const expected =
  "sha512-" + createHash("sha512").update(bytes).digest("base64");
const meta = (latest = version, dist = {}) =>
  Response.json({
    "dist-tags": { latest },
    versions: {
      [version]: {
        name,
        version,
        dist: { integrity: expected, tarball, ...dist },
      },
    },
  });
const missing = () => new Response(null, { status: 404 });
const listed = (v = version, n = name, type = "npm") => ({
  name: n,
  versions: [{ version: v, source: { type } }],
});
const index = (...plugins) => Response.json({ plugins });

test("Wait for npm latest and the exact archive URL without query parameters", async () => {
  const calls = [],
    pauses = [];
  const responses = [
    missing(),
    meta("0.0.0"),
    meta(),
    missing(),
    meta(),
    new Response(bytes),
  ];
  await verifyRegistry(expected, {
    request: async (url, opts) => {
      assert.equal(opts.redirect, "error");
      calls.push(url);
      return responses.shift();
    },
    wait: async (ms) => pauses.push(ms),
    log: () => {},
  });
  assert.deepEqual(calls, [
    registry,
    registry,
    registry,
    tarball,
    registry,
    tarball,
  ]);
  assert.deepEqual(pauses, [10000, 20000, 40000]);
});

test("Persistent archive 404 stops after ten minutes", async () => {
  let t = 0;
  await assert.rejects(
    verifyRegistry(expected, {
      request: async (url) => (url === registry ? meta() : missing()),
      wait: async (ms) => {
        t += ms;
      },
      now: () => t,
      log: () => {},
    }),
    /Timed out.*404/,
  );
  assert.equal(t, 600000);
});

test("A different integrity, archive or noncanonical URL stops before installation", async () => {
  for (const [first, pattern, count] of [
    [meta(version, { integrity: "sha512-wrong" }), /integrity/, 1],
    [meta(version, { tarball: tarball + "?bypass=1" }), /URL/, 1],
    [meta(), /Downloaded archive/, 2],
  ]) {
    let calls = 0,
      report;
    await assert.rejects(
      checkRelease({
        expected,
        request: async () => (++calls === 1 ? first : new Response("other")),
        install: () => assert.fail("must not install"),
        summary: (s) => {
          report = s;
        },
      }),
      pattern,
    );
    assert.equal(calls, count);
    assert.match(report, /Verification failed.*Market check not run/);
  }
});

test("A failed clean profile install fails verification and does not query the market", async () => {
  let report;
  await assert.rejects(
    checkRelease({
      expected,
      request: async (url) => (url === registry ? meta() : new Response(bytes)),
      install: async () => {
        throw Error("wrong version");
      },
      summary: (s) => {
        report = s;
      },
    }),
    /wrong version/,
  );
  assert.match(report, /failed during Clean Harness installation/);
});

test("Market status matches the package and npm version independently of install success", async () => {
  for (const [get, status] of [
    [() => index(listed()), /Listed on npm source/],
    [
      () => index(listed("1.50.0"), listed(version, name + "-fork")),
      /Pending.*1\.50\.0/,
    ],
    [() => index(listed(version, name, "github")), /Pending/],
    [() => index(), /Pending/],
    [() => index({ name, versions: [{ version }] }), /Lookup failed/],
    [
      () => index({ name, versions: [{ source: { type: "npm" } }] }),
      /Lookup failed/,
    ],
    [() => new Response("failed", { status: 503 }), /Lookup failed/],
    [() => Response.json({}), /Lookup failed/],
    [
      () => {
        throw Error("timeout");
      },
      /Lookup failed/,
    ],
  ]) {
    let installed = 0,
      report,
      queried = false;
    await checkRelease({
      expected,
      install: () => {
        installed++;
      },
      request: async (url) => {
        if (url === registry) return meta();
        if (url === tarball) return new Response(bytes);
        queried =
          installed === 1 &&
          url === "https://awesome-dsh-plugin.com/index.json";
        return get();
      },
      summary: (s) => {
        report = s;
      },
    });
    assert.ok(queried);
    assert.equal(installed, 1);
    assert.match(report, /install passed/);
    assert.match(report, status);
  }
});
