import { pathToFileURL } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  existsSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
  readFileSync,
} from "node:fs";
import { hostVersion } from "../../benchmarks/host-schema.mjs";
import { contrast } from "../../benchmarks/datasets/contrast.mjs";
import { evaluate } from "../../benchmarks/evaluate.mjs";
import { digest, resume } from "../../benchmarks/session.mjs";
import {
  compilePlan,
  diagnosticsOf,
  resolveProfile,
  validateConfig,
  receipt,
} from "../../dist/index.js";
const run = (...args) =>
  execFileSync(process.execPath, args, { encoding: "utf8", stdio: "pipe" });
function temp(fn) {
  const dir = mkdtempSync(join(tmpdir(), "nk-test-"));
  try {
    return fn((...parts) => join(dir, ...parts));
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
}
const write = (p, x) => writeFileSync(p, JSON.stringify(x));
const read = (p) => JSON.parse(readFileSync(p, "utf8"));
test("모의 반례 평가에서 원문 회귀, 블라인드 투표 및 본문 변경 검출", () =>
  temp((path) => {
    const plan = receipt(
      compilePlan(resolveProfile(validateConfig({ schemaVersion: 1 }))),
    );
    const a = path("base"),
      b = path("new"),
      dir = path("review");
    const data = Object.fromEntries(contrast.map((r) => [r.id, r.prompt]));
    const meta = {
      host: "test",
      model: "synthetic",
      provider: "test",
      dataset: digest(contrast),
    };
    write(a, data);
    write(b, data);
    write(a + ".meta.json", { ...meta, variant: "base", prompt: null });
    write(b + ".meta.json", {
      ...meta,
      variant: "natural",
      plan,
      prompt: plan.contentHash,
    });
    run("benchmarks/regression.mjs", a, b);
    const blind = ["benchmarks/blind.mjs", a, b, dir];
    for (const name of ["rows.json", "protocol.json"]) {
      failWrite(join(dir, name), ...blind);
      assert.equal(existsSync(dir), false);
      assert.deepEqual(read(a), data);
      assert.deepEqual(read(b), data);
    }
    run(...blind);
    const snapshot = () =>
      ["key.json", "rows.json", "protocol.json"].map((name) =>
        readFileSync(join(dir, name), "utf8"),
      );
    const completed = snapshot();
    assert.throws(() => run(...blind), /EEXIST/);
    assert.deepEqual(snapshot(), completed);
    const rows = read(path("review", "rows.json"));
    for (const row of rows) {
      row.vote = "tie";
      row.criteria.meaning = "tie";
    }
    const score = () => JSON.parse(run("benchmarks/score.mjs", dir));
    write(path("review", "rows.json"), rows);
    assert.equal(score().criteria.meaning[0].ties, 112);
    rows[0].A = "변경";
    write(path("review", "rows.json"), rows);
    assert.throws(score);
    data[contrast[0].id] = "변경";
    write(b, data);
    assert.throws(() => run("benchmarks/regression.mjs", a, b));
  }));
test("작업 연결, 공유용 출력, 복구 검사와 두 자리 버전 변환", () =>
  temp((path) => {
    const cli = (...args) =>
      JSON.parse(run("dist/diagnostics/cli.js", ...args));
    const doc = path("config"),
      bound = path("bound");
    write(doc, { schemaVersion: 1, profiles: { a: { tone: "casual" } } });
    write(bound, cli("bind-task", doc, "--task", "t", "--profile", "a"));
    assert.equal(
      cli("share-preview", bound, "--task", "t").profile.tone,
      "casual",
    );
    assert.equal(cli("compat", bound, "--target", "1.18").tasks.t, "a");
    assert.deepEqual(cli("unbind-task", bound, "--task", "t").tasks, {});
    write(path("b"), cli("archive", bound));
    assert.equal(cli("check-archive", path("b")).compatible, true);
  }));
test("모의 호스트 응답을 저장할 때 첫 줄의 로그 들여쓰기를 유지한다", () =>
  temp((path) => {
    const cli = path("host.mjs");
    const out = path("answers.json");
    const i = contrast.findIndex((r) => r.keep[0]?.startsWith("  42"));
    assert.ok(i > 0);
    const row = contrast[i];
    writeFileSync(
      cli,
      'console.log(process.argv.includes("--version") ? "test" : process.argv.includes("--dump-config") ? "{}" : process.argv.at(-1).split("\\n").at(-1))',
    );
    const collect = (limit) =>
      execFileSync(
        process.execPath,
        ["benchmarks/run.mjs", cli, "base", String(limit), out],
        {
          env: { ...process.env, NK_SPLIT: "contrast", NK_VALIDATE_ONLY: "0" },
        },
      );
    collect(1);
    write(
      out,
      Object.fromEntries(contrast.slice(0, i).map((r) => [r.id, "완료"])),
    );
    collect(i + 1);
    const text = read(out)[row.id];
    assert.equal(text, row.keep[0]);
    assert.deepEqual(evaluate(row, text).missing, []);
  }));
test("check-archive는 --out 지정 시 새 파일만 만들고 기존 파일은 보호한다", () =>
  temp((path) => {
    const cli = (...args) => run("dist/diagnostics/cli.js", ...args);
    const doc = path("doc"),
      backup = path("backup"),
      out = path("result");
    write(doc, { schemaVersion: 1, revision: 4 });
    cli("archive", doc, "--out", backup);
    const args = ["check-archive", backup, "--with", doc];
    const expected = JSON.parse(cli(...args));
    assert.equal(expected.revision, 5);
    assert.equal(cli(...args, "--out", out), "");
    assert.deepEqual(read(out), expected);
    assert.throws(() => cli(...args, "--out", out), /EEXIST/);
    assert.deepEqual(read(out), expected);
  }));

function failWrite(target, ...args) {
  assert.throws(
    () =>
      execFileSync(
        process.execPath,
        ["--import", "./tests/helpers/partial-write.mjs", ...args],
        {
          env: { ...process.env, NK_TEST_PARTIAL_WRITE: target },
          stdio: "pipe",
        },
      ),
    (error) => {
      assert.equal(error.status, 1);
      assert.match(error.stderr.toString(), /ENOSPC after partial write/);
      return true;
    },
  );
}

test("CLI 백업 일부 쓰기 실패 후 원본을 유지하고 같은 경로로 재시도한다", () =>
  temp((path) => {
    const doc = path("config.json");
    const out = path("archive.json");
    const original = validateConfig({ schemaVersion: 1, revision: 9 });
    write(doc, original);
    const cli = "dist/diagnostics/cli.js";
    const args = [cli, "archive", doc, "--out", out];
    failWrite(out, ...args);
    assert.equal(existsSync(out), false);
    assert.deepEqual(read(doc), original);
    run(...args);
    assert.deepEqual(JSON.parse(run(cli, "restore", out)), original);
  }));

test("평가 메타데이터 부분 쓰기 실패 후 같은 조건으로 저장하고 재개한다", () =>
  temp((path) => {
    const file = path("answers.json");
    const meta = file + ".meta.json";
    const settings = { model: "synthetic", provider: "test", variant: "base" };
    failWrite(
      meta,
      "--input-type=module",
      "--eval",
      'import { resume } from "./benchmarks/session.mjs"; resume(process.argv[1], JSON.parse(process.argv[2]));',
      file,
      JSON.stringify(settings),
    );
    assert.equal(existsSync(meta), false);
    assert.equal(existsSync(file), false);
    resume(file, settings).save("ko-1", "첫 답변");
    assert.deepEqual(read(meta), settings);
    assert.deepEqual(resume(file, settings).answers, { "ko-1": "첫 답변" });
    assert.throws(() => resume(file, { ...settings, model: "other" }), /모델/);
    assert.deepEqual(read(meta), settings);
    assert.deepEqual(read(file), { "ko-1": "첫 답변" });
  }));

test("Reserved record names cannot silently disappear from settings or task bindings", () =>
  temp((path) => {
    for (const group of ["projects", "sessions", "profiles", "tasks"]) {
      const value = group === "tasks" ? "review" : { tone: "formal" };
      const input = { schemaVersion: 1, [group]: { ["__proto__"]: value } };
      for (const raw of [input, JSON.stringify(input)]) {
        assert.throws(
          () => validateConfig(raw),
          (error) => {
            const [diagnostic] = diagnosticsOf(error);
            assert.equal(diagnostic.code, "invalidField");
            assert.deepEqual(diagnostic.path, [group, "__proto__"]);
            return true;
          },
        );
      }
    }
    const doc = path("source"),
      output = path("bound");
    write(doc, { schemaVersion: 1, profiles: { review: { tone: "formal" } } });
    assert.throws(
      () =>
        run(
          "dist/diagnostics/cli.js",
          "bind-task",
          doc,
          "--task",
          "__proto__",
          "--profile",
          "review",
          "--out",
          output,
        ),
      /tasks\.__proto__/,
    );
    assert.equal(existsSync(output), false);
  }));

test("Host version lookup times out on a stalled CLI and preserves normal version output", () =>
  temp((path) => {
    const cli = path("version.mjs");
    writeFileSync(
      cli,
      'process.on("SIGTERM", () => {}); setInterval(() => {}, 1000);',
    );
    assert.throws(() => hostVersion(cli, 1000), { code: "ETIMEDOUT" });
    writeFileSync(
      cli,
      'if (process.argv[2] === "--version") console.log("0.3.0-rc.4");',
    );
    assert.equal(hostVersion(cli), "0.3.0-rc.4");
  }));

test("Web verification reports a server that exits before publishing its URL", () =>
  temp((path) => {
    const cli = path("host.mjs");
    writeFileSync(
      cli,
      `
      if (process.argv[2] === "web") {
        if (process.platform === "win32") process.exit(17);
        process.kill(process.pid, "SIGTERM");
      }
    `,
    );
    assert.throws(
      () =>
        execFileSync(
          process.execPath,
          ["scripts/web.mjs", cli, path("fixture.tgz")],
          {
            timeout: 30000,
            encoding: "utf8",
            stdio: "pipe",
          },
        ),
      (error) => {
        assert.equal(error.status, 1);
        assert.ok(
          error.stderr.includes(
            "DSH 시작 실패 " +
              (process.platform === "win32" ? "17" : "SIGTERM"),
          ),
        );
        assert.doesNotMatch(error.stderr, /시간 초과/);
        return true;
      },
    );
  }));

test("Web verification keeps the login token out of failed navigation and page logs", () =>
  temp((path) => {
    const cli = path("host.mjs");
    const setup = path("browser.mjs");
    const url = "http://127.0.0.1:1234/?token=fixture-secret_42";
    writeFileSync(
      cli,
      `
      if (process.argv[2] === "web") {
        console.log("dsh web: ${url}");
        setInterval(() => {}, 1000);
      }
    `,
    );
    writeFileSync(
      setup,
      `
      import { chromium } from "${import.meta.resolve("playwright-core")}";
      chromium.launch = async () => ({
        close() {},
        newPage: async () => ({
          setDefaultTimeout() {},
          on(event, report) {
            if (event === "pageerror") report(Error("page ${url}"));
          },
          async goto(actual) {
            if (actual !== "${url}") throw Error("Login URL changed");
            throw Object.assign(Error("navigation failed " + actual), { log: [actual] });
          },
        }),
      });
    `,
    );
    assert.throws(
      () =>
        run("--import", pathToFileURL(setup).href, "scripts/web.mjs", cli, path("fixture.tgz")),
      (error) => {
        assert.equal(error.status, 1);
        assert.match(error.stderr, /web error page .*token=\[redacted\]/);
        assert.match(error.stderr, /navigation failed .*token=\[redacted\]/);
        assert.doesNotMatch(error.stdout + error.stderr, /fixture-secret/);
        return true;
      },
    );
  }));

test("A failed browser close still stops a stalled host and removes its profile", () =>
  temp((path) => {
    const cli = path("host.mjs");
    const setup = path("browser.mjs");
    const marker = path("started.json");
    const expired = path("expired");
    writeFileSync(
      cli,
      `
      import { writeFileSync } from "node:fs";
      if (process.argv[2] === "web") {
        process.on("SIGTERM", () => {});
        writeFileSync(${JSON.stringify(marker)}, JSON.stringify(process.cwd()));
        console.log("dsh web: http://127.0.0.1:1234/test");
        setTimeout(() => writeFileSync(${JSON.stringify(expired)}, "not stopped"), 10000);
      }
    `,
    );
    writeFileSync(
      setup,
      `
      import { chromium } from "${import.meta.resolve("playwright-core")}";
      chromium.launch = async () => ({
        newPage: async () => { throw Error("page creation failed") },
        close: async () => { throw Error("browser close failed") },
      });
    `,
    );
    assert.throws(
      () =>
        run("--import", pathToFileURL(setup).href, "scripts/web.mjs", cli, path("fixture.tgz")),
      (error) => {
        assert.equal(error.status, 1);
        assert.match(error.stderr, /page creation failed/);
        assert.match(error.stderr, /browser close failed/);
        return true;
      },
    );
    assert.equal(existsSync(read(marker)), false);
    assert.equal(existsSync(expired), false);
  }));

test("Direct runs reject invalid call limits and count potential retries", () =>
  temp((path) => {
    const cli = path("host.mjs");
    const out = path("answers.json");
    const marker = path("called");
    writeFileSync(
      cli,
      `import { writeFileSync } from "node:fs";
       if (process.argv.includes("--version")) console.log("test");
       else if (process.argv.includes("--dump-config")) console.log("{}");
       else {
         writeFileSync(${JSON.stringify(marker)}, "called");
         console.log("answer");
       }`,
    );
    const collect = (cap) =>
      execFileSync(
        process.execPath,
        ["benchmarks/run.mjs", cli, "base", "1", out],
        {
          stdio: "pipe",
          env: {
            ...process.env,
            NK_SPLIT: "contrast",
            NK_VALIDATE_ONLY: "0",
            NK_EMPTY_RETRIES: "1",
            NK_MAX_CALLS: cap,
          },
        },
      );
    for (const cap of ["1O", "Infinity", "-1", "2.5"])
      assert.throws(() => collect(cap), /Invalid NK_MAX_CALLS/);
    assert.throws(() => collect("1"), /실행 한도 초과/);
    assert.equal(existsSync(marker), false);
    collect("2");
    assert.deepEqual(Object.values(read(out)), ["answer"]);
  }));
