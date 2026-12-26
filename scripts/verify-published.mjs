import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, readFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import pkg from "../package.json" with { type: "json" };

const registry = "https://registry.npmjs.org/" + pkg.name;
const market = "https://awesome-dsh-plugin.com/index.json";
const version = pkg.version;
const file = pkg.name + "-" + version + ".tgz";
const integrity = (bytes) =>
  "sha512-" + createHash("sha512").update(bytes).digest("base64");

async function read(url, request, timeout, binary = false) {
  const response = await request(url, {
    redirect: "error",
    signal: AbortSignal.timeout(timeout),
  });
  if (!response.ok) {
    await response.body?.cancel();
    if (response.status === 404) return undefined;
    throw new Error("HTTP " + response.status + " at " + url);
  }
  return binary ? response.bytes() : response.json();
}

export async function verifyRegistry(
  expected,
  { request = fetch, wait = sleep, now = Date.now, log = console.log } = {},
) {
  const deadline = now() + 600_000;
  let delay = 10_000;
  const timeout = () => Math.max(1, Math.min(30_000, deadline - now()));
  let pending = "npm metadata";
  while (now() < deadline) {
    const meta = await read(registry, request, timeout());
    const manifest = meta?.versions?.[version];
    pending = "npm metadata for " + version;
    if (manifest) {
      assert.equal(manifest.name, pkg.name);
      assert.equal(manifest.version, version);
      assert.equal(
        manifest.dist.integrity,
        expected,
        "Registry integrity differs from the tested build",
      );
      const url = manifest.dist.tarball;
      assert.equal(
        url,
        registry + "/-/" + file,
        "Unexpected registry archive URL",
      );
      pending = "npm latest tag";
      if (meta["dist-tags"]?.latest === version) {
        // Request the exact URL pnpm uses, including any cached 404.
        const bytes = await read(url, request, timeout(), true);
        if (bytes !== undefined) {
          assert.equal(
            integrity(bytes),
            expected,
            "Downloaded archive differs from the tested build",
          );
          return;
        }
        pending = "npm archive (HTTP 404)";
      }
    }
    const pause = Math.min(delay, deadline - now());
    if (pause <= 0) break;
    log("Waiting for " + pending + " (" + pause / 1000 + "s)");
    await wait(pause);
    delay = Math.min(delay * 2, 60_000);
  }
  throw new Error("Timed out after 10 minutes waiting for " + pending);
}

export async function marketStatus(request = fetch) {
  try {
    const index = await read(market, request, 30_000);
    assert.ok(Array.isArray(index?.plugins));
    const entry = index.plugins.find((p) => p.name === pkg.name);
    if (!entry) return "Pending (entry not listed)";
    assert.ok(Array.isArray(entry.versions));
    const versions = [];
    for (const item of entry.versions) {
      assert.ok(typeof item.source?.type === "string" && item.source.type);
      if (item.source.type !== "npm") continue;
      assert.ok(typeof item.version === "string" && item.version.trim());
      versions.push(item.version);
    }
    if (versions.includes(version))
      return "Listed on npm source (" + version + ")";
    const previous = versions.find(
      (v) => typeof v === "string" && /^\d+\.\d+\.\d+$/.test(v),
    );
    return previous
      ? "Pending (index shows " + previous + ")"
      : "Pending (version not listed)";
  } catch {
    return "Lookup failed";
  }
}

export async function checkRelease({
  expected,
  install,
  request = fetch,
  summary,
}) {
  let stage = "npm metadata and archive";
  try {
    await verifyRegistry(expected, { request });
    stage = "Clean Harness installation";
    await install();
  } catch (error) {
    summary("Verification failed during " + stage + ". Market check not run.");
    throw error;
  }
  summary(
    "npm latest and archive verified. Clean Harness install passed for `" +
      pkg.name +
      "@" +
      version +
      "`.\n\nPlugin market — " +
      (await marketStatus(request)),
  );
}

if (import.meta.main) {
  assert.equal(process.env.GITHUB_REF_NAME, "v" + version);
  const expected = process.env.BUILD_INTEGRITY || integrity(readFileSync(file));
  await checkRelease({
    expected,
    install: () =>
      execFileSync(
        process.execPath,
        ["scripts/smoke.mjs", process.argv[2], "--registry"],
        { stdio: "inherit" },
      ),
    summary: (message) => {
      console.log(message);
      if (process.env.GITHUB_STEP_SUMMARY)
        appendFileSync(
          process.env.GITHUB_STEP_SUMMARY,
          "## Natural Korean v" + version + "\n\n" + message + "\n",
        );
    },
  });
}
