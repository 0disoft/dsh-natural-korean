import { rewriteExamples } from "../client/rewrite-examples.js";
import { reportExamples } from "../client/report-examples.js";
import { requestExample } from "../client/request-examples.js";
import { examples, outageExample } from "../client/style-examples.js";
import {
  precisionCatalog,
  precisionInstruction,
  guidance,
  previousGuidance,
  comparisonVariants,
} from "../client/precision.js";
import { workload } from "../benchmarks/personalized.mjs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { recommendations } from "../client/preferences.js";
import { chromium } from "playwright-core";
import { once } from "node:events";
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
const cwd = mkdtempSync(join(tmpdir(), "nk-browser-"));
const env = {
  ...process.env,
  HOME: cwd,
  USERPROFILE: cwd,
  DSH_HOME: join(cwd, "dsh"),
};
const cli = resolve(process.argv[2]);
// Playwright includes navigation URLs in both the stack and the call log.
function redactWebToken(text) {
  return text.replace(/([?&]token=)[^&#\s"']+/gi, "$1[redacted]");
}

function reportFailure(error) {
  // Never let Node print the original error's nested Playwright log fields.
  console.error(redactWebToken(error?.stack ?? String(error)));
  process.exitCode = 1;
}

async function stopServer(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  const exited = once(child, "exit");
  child.kill();
  const deadline = setTimeout(() => child.kill("SIGKILL"), 2000);
  try {
    await exited;
  } finally {
    clearTimeout(deadline);
  }
}

let server, browser;
try {
  execFileSync(
    process.execPath,
    [cli, "plugin", "--profile", "web", "add", resolve(process.argv[3])],
    { cwd, env, timeout: 90000 },
  );
  server = spawn(
    process.execPath,
    [cli, "web", "--no-open", "--host", "127.0.0.1", "--port", "0"],
    { cwd, env },
  );
  let log = "";
  for (const stream of [server.stdout, server.stderr])
    stream.on("data", (chunk) => (log += chunk));
  for (
    let i = 0;
    i < 1200 &&
    !log.includes("dsh web: http") &&
    server.exitCode === null &&
    server.signalCode === null;
    i++
  )
    await sleep(100);
  const url = log.match(/dsh web: (http:\/\/127\.0\.0\.1:\d+\/\S+)/)?.[1];
  if (!url || server.signalCode !== null || server.exitCode !== null)
    throw Error(
      "DSH 시작 실패 " +
        (server.signalCode ?? server.exitCode ?? "시간 초과") +
        " " +
        redactWebToken(log).slice(-500),
    );
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const page = await browser.newPage({
    locale: "en-US",
    viewport: { width: 1400, height: 1000 },
  });
  page.on("pageerror", (e) =>
    console.error("web error", redactWebToken(e.message).slice(0, 300)),
  );
  page.setDefaultTimeout(60000);
  await page.goto(url);
  await page.getByRole("button", { name: "Continue" }).first().click();
  const start = page.getByRole("button", { name: "Add API Key", exact: true });
  await start.waitFor();
  await page.keyboard.press("Escape");
  await start.waitFor({ state: "hidden" });

  const openSettings = async () => {
    await page
      .getByRole("button", { name: "Account menu", exact: true })
      .click();
    await page.getByRole("menuitem", { name: "Settings", exact: true }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Natural Korean", exact: true })
      .click();
    await page
      .locator('[role="dialog"] [data-nk-panel] select[data-nk-language]')
      .waitFor();
  };
  const closeSettings = async () => {
    await page.keyboard.press("Escape");
    await page
      .locator('[role="dialog"] [data-nk-panel]')
      .waitFor({ state: "hidden" });
  };
  await openSettings();
  const panel = page.locator('[role="dialog"] [data-nk-panel]');
  await panel.locator("select[data-nk-language]").selectOption("ko");
  await panel.getByRole("heading", { name: "한국어 문체 설정" }).waitFor();
  await panel.getByRole("combobox", { name: "말투", exact: true }).waitFor();
  const stateLine = panel.locator(".nk-state");
  const ko = JSON.parse(readFileSync("locale/ko.json", "utf8")).ui;
  await stateLine.filter({ hasText: ko.automaticDefaults }).waitFor();
  await panel
    .locator(".nk-session")
    .filter({ hasText: "/natural-korean" })
    .waitFor();
  await panel.locator(".nk-usage").filter({ hasText: ko.tokenUsage }).waitFor();
  const originalTheme = await page.evaluate(() =>
    document.body.getAttribute("data-ds-dark-theme"),
  );
  for (const dark of [false, true]) {
    // Read a single live DOM snapshot even when the host remounts on theme changes.
    const controls = await panel.evaluate((root, value) => {
      document.body.toggleAttribute("data-ds-dark-theme", value);
      return Array.from(root.querySelectorAll("select, option"), (node) => {
        const { color, backgroundColor, colorScheme } = getComputedStyle(node);
        return {
          color,
          backgroundColor,
          colorScheme,
          disabled: node.matches(":disabled"),
        };
      });
    }, dark);
    assert.ok(controls.length > 10);
    for (const { color, backgroundColor, colorScheme, disabled } of controls) {
      assert.equal(colorScheme, dark ? "dark" : "light");
      assert.notEqual(color, backgroundColor);
      assert.notEqual(backgroundColor, "rgba(0, 0, 0, 0)");
      if (!disabled) {
        const luminance = (rgb) =>
          rgb
            .match(/\d+/g)
            .slice(0, 3)
            .map((n) => Number(n) / 255)
            .map((v) =>
              v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4,
            )
            .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
        const fg = luminance(color),
          bg = luminance(backgroundColor);
        assert.ok((Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05) >= 4.5);
        assert.equal(fg > bg, dark);
      }
    }
  }
  if (process.env.NK_SETTINGS_CAPTURE) {
    for (const code of ["en", "es", "fr", "zh", "hi", "ko"]) {
      await panel.locator("select[data-nk-language]").selectOption(code);
      const { ui } = JSON.parse(
        readFileSync("locale/" + code + ".json", "utf8"),
      );
      await panel
        .getByRole("heading", { name: ui.heading, exact: true })
        .waitFor();
      await panel.evaluate((element) => {
        element.parentElement.scrollTop = 0;
      });
      await page.locator('[role="dialog"]:has([data-nk-panel])').screenshot({
        path: join(
          process.env.NK_SETTINGS_CAPTURE,
          "settings-" + code + ".png",
        ),
      });
    }
  }
  await page.evaluate((previous) => {
    if (previous === null) document.body.removeAttribute("data-ds-dark-theme");
    else document.body.setAttribute("data-ds-dark-theme", previous);
  }, originalTheme);
  const enabled = panel.getByRole("checkbox", { name: ko.enable, exact: true });
  await enabled.uncheck();
  await stateLine.filter({ hasText: ko.draftOff }).waitFor();
  await panel
    .locator("section.nk-scope-row .nk-snapshots")
    .first()
    .waitFor({ timeout: 5000 });
  await panel.getByRole("button", { name: ko.reload, exact: true }).click();
  await stateLine.filter({ hasText: ko.automaticDefaults }).waitFor();
  assert.equal(await enabled.isChecked(), true);
  const initialSettings = JSON.parse(
    await panel.locator("details textarea").last().inputValue(),
  );
  await closeSettings();
  console.log(
    "Verified Settings navigation and dropdown colors in both themes",
  );
  await page.getByText("Plugins", { exact: true }).first().click();
  const icon = readFileSync("icon.svg", "base64");
  const image = page
    .locator('img[src="data:image/svg+xml;base64,' + icon + '"]')
    .first();
  await image.waitFor({ state: "visible" });
  await image.evaluate((element) => element.decode());
  console.log("목록 아이콘 표시 확인");
  const navigation = page.getByRole("navigation", {
    name: "Plugin navigation",
  });
  const splitView = await navigation.isVisible();
  const back = page.getByRole("button", { name: "Back to plugins" });
  if (splitView) {
    await navigation
      .getByRole("button", { name: "Natural Korean", exact: true })
      .click();
    await page
      .locator('[data-plugin-detail="dsh-natural-korean"]')
      .getByRole("heading", { name: "Natural Korean", exact: true })
      .waitFor();
  } else {
    await page.getByRole("button", { name: "View Natural Korean" }).click();
    await page.getByText("Natural Korean", { exact: true }).first().waitFor();
    await back.waitFor();
  }
  assert.equal(await page.locator("[data-nk-panel]").count(), 0);
  await openSettings();
  assert.equal(await page.locator("[data-nk-panel]").count(), 1);
  assert.equal(await panel.count(), 1);
  await closeSettings();
  assert.equal(await page.locator("[data-nk-panel]").count(), 0);
  if (!splitView) await back.click();
  console.log("Verified the editor appears only in Settings");
  await openSettings();
  const language = page.locator("select[data-nk-language]");
  await language.selectOption("en");
  await page.getByRole("heading", { name: "Korean writing style" }).waitFor();
  await page
    .getByRole("combobox", { name: "Style preset", exact: true })
    .selectOption("friendly");
  const draftText = () => page.locator("details textarea").last().inputValue();
  const snapshot = await draftText();
  await page
    .getByRole("combobox", { name: "Example scenario", exact: true })
    .selectOption("colleague");
  await language.selectOption("zh");
  await page.getByRole("heading", { name: "韩语写作风格" }).waitFor();
  assert.equal(await draftText(), snapshot);
  await page.getByRole("combobox", { name: "推荐风格", exact: true }).waitFor();
  for (const code of ["zh", "hi", "es", "fr"]) {
    const { ui } = JSON.parse(readFileSync("locale/" + code + ".json", "utf8"));
    await language.selectOption(code);
    await page
      .getByRole("heading", { name: ui.heading, exact: true })
      .waitFor();
    await stateLine.filter({ hasText: ui.draftOn }).waitFor();
    assert.equal(await draftText(), snapshot);
    assert.equal(
      await page
        .getByRole("combobox", { name: ui.preset, exact: true })
        .inputValue(),
      "friendly",
    );
    assert.equal(
      await page
        .getByRole("combobox", { name: ui.sampleScene, exact: true })
        .inputValue(),
      "colleague",
    );
    await page
      .getByText(examples.colleague.answers.friendly, { exact: true })
      .waitFor();
    for (const [label, expected] of [
      [ui.sampleReader, "colleague"],
      [ui.sampleChannel, "chat"],
    ]) {
      assert.equal(
        await page
          .getByRole("combobox", { name: label, exact: true })
          .inputValue(),
        expected,
      );
    }
    await page
      .getByRole("heading", { name: ui.advanced, exact: true })
      .waitFor();
    await page.getByRole("combobox", { name: ui.style, exact: true }).waitFor();

    assert.equal(
      await page.evaluate(() =>
        localStorage.getItem("dsh-natural-korean.ui-language"),
      ),
      code,
    );
  }
  await language.selectOption("ko");
  await page
    .getByRole("combobox", { name: "예시 상황", exact: true })
    .selectOption("maintenance");
  assert.equal(await draftText(), snapshot);
  await page
    .getByRole("button", { name: "다시 불러오기", exact: true })
    .click();
  await page
    .getByText(recommendations.natural.example, { exact: true })
    .waitFor();
  if (process.env.NK_CAPTURE)
    await language
      .locator("xpath=../../..")
      .screenshot({ path: process.env.NK_CAPTURE });
  console.log("Verified draft preservation across six interface languages");
  const precisionPanel = page.locator(".nk-precision");
  const draftBeforePreview = await draftText();
  const picker = precisionPanel.locator(".nk-picker");
  await picker.getByRole("button", { name: /두 지침 함께/ }).click();
  await picker.locator("dd").filter({ hasText: "607" }).waitFor();
  for (const code of ["en", "fr", "hi", "es", "zh", "ko"]) {
    await language.selectOption(code);
    const overflow = await panel.evaluate((root) => {
      const previous = root.style.width;
      const extra = [320, 360].map((width) => {
        root.style.width = width + "px";
        return root.scrollWidth - root.clientWidth;
      });
      root.style.width = previous;
      return extra;
    });
    assert.deepEqual(overflow, [0, 0], code + " narrow settings width");
  }
  assert.equal(await draftText(), draftBeforePreview);
  await picker.getByRole("button", { name: ko.useDraft, exact: true }).click();
  await picker
    .getByRole("button", { name: ko.comparisonCurrent, exact: true })
    .waitFor();
  assert.equal(
    JSON.parse(await draftText()).instructions[0].text,
    comparisonVariants.combined,
  );
  assert.equal(JSON.parse(await draftText()).budget, undefined);
  await panel.getByRole("button", { name: ko.reload, exact: true }).click();
  await stateLine.filter({ hasText: ko.automaticDefaults }).waitFor();
  assert.equal(await draftText(), draftBeforePreview);
  await precisionPanel
    .getByRole("button", { name: ko.allRows, exact: true })
    .click();
  await precisionPanel.getByRole("table").waitFor();
  const originalViewport = page.viewportSize();
  await page.setViewportSize({ width: 1100, height: 560 });
  await panel
    .locator(".nk-jump")
    .getByRole("button", { name: ko.jumpScope, exact: true })
    .click();
  await panel
    .locator('.nk-jump [aria-current="location"]')
    .filter({ hasText: ko.jumpScope })
    .waitFor({ timeout: 5000 });
  await page.setViewportSize(originalViewport);
  for (const [key, label] of [
    ["stepScope", "jumpScope"],
    ["stepReview", "jumpReview"],
    ["stepBasic", "jumpBasic"],
    ["precisionTitle", "jumpPrecision"],
  ]) {
    const { ui } = JSON.parse(readFileSync("locale/ko.json", "utf8"));
    await page
      .locator(".nk-jump")
      .getByRole("button", { name: ui[label], exact: true })
      .click();
    await panel
      .locator('.nk-jump button[aria-current="location"]')
      .filter({ hasText: ui[label] })
      .waitFor({ timeout: 5000 });
    assert.ok(
      await page
        .locator('[data-nk-target="' + key + '"]')
        .evaluate(
          (el) =>
            document.activeElement === el &&
            el.getBoundingClientRect().top >= 0,
        ),
    );
  }
  for (const code of ["en", "fr", "zh", "hi", "es", "ko"]) {
    const { ui } = JSON.parse(readFileSync("locale/" + code + ".json", "utf8"));
    await language.selectOption(code);
    const table = page.getByRole("table", {
      name: ui.comparisonPreview,
    });
    await table.getByText(ui.comparisonFull, { exact: true }).waitFor();
    assert.equal(await table.locator("tbody tr").count(), 6);
    const dimensions = await panel.evaluate((root) => {
      const width = root.style.width;
      root.style.width = "360px";
      const table = root.querySelector(".nk-budget-table");
      const wrap = table.parentElement;
      const result = [
        wrap.scrollWidth,
        wrap.clientWidth,
        table.querySelectorAll("tbody td[data-label]").length,
      ];
      root.style.width = width;
      return result;
    });
    assert.equal(
      dimensions[0],
      dimensions[1],
      code + " narrow comparison width",
    );
    assert.equal(dimensions[2], 24);
    const attribution = page
      .locator("h5")
      .and(page.getByText(ui.comparisonAttribution, { exact: true }));

    const demo = attribution.locator("..");
    const swap = demo.getByRole("button", {
      name: ui.comparisonSwap,
      exact: true,
    });
    const output = demo.locator('[aria-live="polite"]');
    const initial = await output.innerText();
    assert.match(
      initial,
      /가반의 신청자는 32명으로 나반의 28명보다 4명 많고, 정원은 두 반 모두 30명/,
    );
    await swap.click();
    assert.match(
      await output.innerText(),
      /나반의 신청자는 28명으로 가반의 32명보다 4명 적고, 정원은 두 반 모두 30명/,
    );
    assert.equal(await draftText(), draftBeforePreview);
    await swap.click();
    assert.equal(await output.innerText(), initial);

    const positions = page
      .locator("h5")
      .and(page.getByText(ui.comparisonPositions, { exact: true }));

    const examplesPanel = positions.locator("..");
    for (const label of [ui.comparisonByCondition, ui.comparisonByList]) {
      await examplesPanel.getByText(label, { exact: true }).waitFor();
    }
    assert.match(
      await examplesPanel.innerText(),
      /교사 수가 같고, 학생은 더 적으며, 교실은 더 많습니다/,
    );
    assert.match(
      await examplesPanel.innerText(),
      /교실이 더 많고, 교사 수는 같으며, 학생은 더 적습니다/,
    );

    const subject = table
      .getByRole("row")
      .filter({ hasText: ui.comparison_subject });
    assert.ok(
      (await subject.innerText()).includes(ui.comparison_subject + " · v1.50"),
    );
    await subject
      .getByText(precisionCatalog.order.templates.subject.example, {
        exact: true,
      })
      .waitFor();

    assert.match(await subject.innerText(), /464/);
    assert.ok((await subject.innerText()).includes(ui.precisionIncluded));
    const combined = table
      .getByRole("row")
      .filter({ hasText: ui.comparison_combined });
    assert.match(await combined.innerText(), /607/);
    assert.ok((await combined.innerText()).includes(ui.precisionOmitted));
    assert.equal(await draftText(), draftBeforePreview);
  }

  assert.equal(await draftText(), draftBeforePreview);

  await precisionPanel
    .getByRole("button", { name: /선택 · .*비교 기준 판단/ })
    .click();
  await precisionPanel
    .getByText(comparisonVariants.subject, { exact: true })
    .waitFor();
  assert.equal(JSON.parse(await draftText()).budget, undefined);
  await precisionPanel
    .getByRole("button", { name: "선택 · 꺼짐", exact: true })
    .click();
  await precisionPanel.getByRole("table").getByText("현재 선택").waitFor();
  assert.deepEqual(JSON.parse(await draftText()).instructions, []);

  await precisionPanel.locator("table").waitFor();
  const checks = precisionPanel.getByRole("checkbox");
  assert.equal(await checks.count(), 3);
  for (let i = 0; i < 3; i++) {
    assert.equal(await checks.nth(i).isChecked(), false);
    await checks.nth(i).check();
  }
  const versions = precisionPanel.getByRole("combobox");
  assert.equal(await versions.count(), 2);
  for (const [index, key] of ["order", "sentence"].entries()) {
    for (const [version, templates] of [
      ["1.48", previousGuidance],
      ["1.49", guidance],
    ]) {
      await versions.nth(index).selectOption(version);
      await precisionPanel.getByText(templates[key], { exact: true }).waitFor();
      assert.equal(
        JSON.parse(await draftText()).instructions[index + 1].text,
        templates[key],
      );
    }
  }
  for (const [variant, text] of Object.entries(comparisonVariants)) {
    await versions.first().selectOption(variant);
    await precisionPanel.getByText(text, { exact: true }).waitFor();
    await precisionPanel
      .locator("small")
      .filter({ has: page.locator("span") })
      .getByText(precisionCatalog.order.templates[variant].example, {
        exact: true,
      })
      .waitFor();
    const draft = JSON.parse(await draftText());
    assert.equal(draft.instructions[1].text, text);
    assert.equal(draft.budget, undefined);
  }
  const fit = precisionPanel.locator(".nk-fit");
  await fit.waitFor();
  const cap = Number((await fit.innerText()).match(/\d+/)[0]);
  const beforeFit = JSON.parse(await draftText());
  assert.equal(beforeFit.instructions.length, 3);
  assert.equal(beforeFit.budget, undefined);
  await fit.click();
  await fit.waitFor({ state: "detached" });
  await precisionPanel
    .locator("[role=status]")
    .filter({ hasText: "전역 미리보기에 포함됨" })
    .nth(2)
    .waitFor();
  assert.equal(JSON.parse(await draftText()).budget.maxTokens, cap);
  for (let i = 0; i < 3; i++) await checks.nth(i).uncheck();
  assert.deepEqual(JSON.parse(await draftText()).instructions, []);
  await page
    .getByRole("button", { name: "다시 불러오기", exact: true })
    .click();
  await page.waitForFunction(
    () =>
      !JSON.parse(
        [...document.querySelectorAll("details textarea")].at(-1).value,
      ).budget,
  );
  console.log("Verified opt-in Korean guidance, explicit budget and removal");
  const tone = page.getByRole("combobox", { name: "말투", exact: true });
  const box = (name) => page.getByRole("combobox", { name, exact: true });
  async function chooseScope(key) {
    const group = panel.getByRole("group", { name: ko.scope, exact: true });
    const option = group.getByRole("button", {
      name: ko[key === "defaults" ? "basic" : key],
      exact: true,
    });
    await option.click();
    assert.equal(await option.getAttribute("aria-pressed"), "true");
  }
  const preset = box("추천 문체");
  await box("비용 기준").waitFor();
  await page.locator(".nk-usage").waitFor();
  const originalStyleDraft = await draftText();
  await panel.getByRole("button", { name: ko.nextStyle, exact: true }).click();
  await panel
    .getByText(recommendations.friendly.example, { exact: true })
    .waitFor();
  assert.equal(await draftText(), originalStyleDraft);
  await panel.getByRole("button", { name: ko.prevStyle, exact: true }).click();
  await panel
    .getByText(recommendations.natural.example, { exact: true })
    .waitFor();
  assert.equal(await draftText(), originalStyleDraft);
  await panel
    .getByRole("button", { name: ko.nextStyle, exact: true })
    .press("Enter");
  await panel.locator(".nk-sample .nk-btn-primary").press("Enter");
  assert.equal(await preset.inputValue(), "friendly");
  assert.equal(await tone.inputValue(), "polite");
  for (const [id, { values, example }] of Object.entries(recommendations)) {
    await preset.selectOption(id);
    assert.equal(await tone.inputValue(), values.tone);
    assert.equal(await box("답변 길이").inputValue(), values.length);
    await page.getByText(example, { exact: true }).waitFor();
    const draft = await draftText();
    for (const [scene, sample] of Object.entries(examples)) {
      await box("예시 상황").selectOption(scene);
      await page
        .getByText("“" + sample.question + "”", { exact: true })
        .waitFor();
      await page.getByText(sample.answers[id], { exact: true }).waitFor();
      if (scene === "colleague") {
        const reader = box("예시 수신자"),
          channel = box("전달 방식");
        assert.equal(await reader.inputValue(), "colleague");
        assert.equal(await channel.inputValue(), "chat");
        for (const [to, via] of [
          ["partner", "chat"],
          ["colleague", "email"],
          ["partner", "email"],
        ]) {
          await reader.selectOption(to);
          await channel.selectOption(via);
          const sample = requestExample(id, to, via);
          await page
            .getByText("“" + sample.question + "”", { exact: true })
            .waitFor();
          await page.getByText(sample.answer, { exact: true }).waitFor();
          assert.equal(await draftText(), draft);
        }
      }
      if (scene === "rewrite") {
        const status = box("작업 상태");
        assert.equal(await status.inputValue(), "completed");
        for (const state of ["planned", "completed"]) {
          await status.selectOption(state);
          const item = rewriteExamples[state];
          await page
            .getByText("“" + item.question + "”", { exact: true })
            .waitFor();
          await page.getByText(item.answers[id], { exact: true }).waitFor();
          assert.equal(await draftText(), draft);
        }
      }
      if (scene === "inspection") {
        const stage = box("보고 예시");
        assert.equal(await stage.inputValue(), "counts");
        for (const [value, report] of Object.entries(reportExamples)) {
          await stage.selectOption(value);
          await page
            .getByText("“" + report.question + "”", { exact: true })
            .waitFor();
          await page.getByText(report.answers[id], { exact: true }).waitFor();
          assert.equal(await draftText(), draft);
        }
        await stage.selectOption("counts");
        await page.getByText(sample.answers[id], { exact: true }).waitFor();
      }
      if (scene === "outage") {
        const options = page.getByRole("group", {
          name: "예시 요청에 포함할 사실",
          exact: true,
        });
        const investigation = options.getByRole("checkbox", {
          name: "원인 조사 중",
          exact: true,
        });
        const followUp = options.getByRole("checkbox", {
          name: "복구 후 재공지 예정",
          exact: true,
        });
        for (const [investigating, notify] of [
          [true, false],
          [true, true],
          [false, true],
          [false, false],
        ]) {
          await investigation.setChecked(investigating);
          await followUp.setChecked(notify);
          const example = outageExample(id, {
            investigation: investigating,
            followUp: notify,
          });
          await page
            .getByText("“" + example.question + "”", { exact: true })
            .waitFor();
          await page.getByText(example.answer, { exact: true }).waitFor();
          assert.equal(await draftText(), draft);
        }
      }
      assert.equal(await draftText(), draft);
    }
    await box("예시 상황").selectOption("maintenance");
  }
  await tone.selectOption("casual");
  assert.equal(await preset.inputValue(), "");
  await page
    .getByRole("button", { name: "다시 불러오기", exact: true })
    .click();
  console.log("추천 문체 5개, 예시와 사용자 지정 확인");
  const advanced = page
    .locator("summary")
    .filter({ hasText: "설정 문서 (JSON)" });
  await advanced.click();
  const editor = page
    .locator("details")
    .filter({ has: advanced })
    .locator("textarea");
  if (process.env.NK_SETTINGS_SAMPLES) {
    const { measureSettings } = await import("../benchmarks/settings.mjs");
    await measureSettings(editor, Number(process.env.NK_SETTINGS_SAMPLES));
  }
  await chooseScope("defaults");
  await editor.fill(
    JSON.stringify({
      schemaVersion: 1,
      defaults: {
        glossaryPolicy: "priority",
        glossary: Array.from({ length: 50 }, (_, i) => ({ term: "name" + i })),
      },
    }),
  );
  const termEditor = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "용어집", exact: true }) })
    .last();
  const omittedOnly = termEditor.getByLabel("누락된 용어만 보기", {
    exact: true,
  });
  await omittedOnly.check();
  const visibleTerms = termEditor.getByLabel("원어", { exact: true });
  assert.equal(await visibleTerms.count(), 34);
  assert.equal(await visibleTerms.first().inputValue(), "name16");
  // A promoted row disappears from this view immediately after validation.
  await termEditor
    .getByRole("group", { name: "용어 17 · 예산 부족으로 누락", exact: true })
    .getByLabel("중요 용어", { exact: true })
    .click();
  await omittedOnly.waitFor();
  const promoted = JSON.parse(await editor.inputValue()).defaults.glossary;
  assert.deepEqual(
    promoted.filter((row) => row.important).map((row) => row.term),
    ["name16"],
  );
  await termEditor
    .locator("legend")
    .filter({ hasText: "용어 16 · 예산 부족으로 누락" })
    .waitFor();
  assert.equal(await visibleTerms.first().inputValue(), "name15");
  await omittedOnly.uncheck();
  assert.equal(await visibleTerms.count(), 50);
  console.log("Verified glossary filtering and original edit indices");
  const shareTerms = page.getByLabel(ko.include, { exact: true });
  const profileOutput = page.locator("fieldset textarea[readonly]");
  for (const defaults of [{ glossary: [] }, { glossaryPolicy: "priority" }]) {
    await editor.fill(JSON.stringify({ schemaVersion: 1, defaults }));
    await shareTerms.waitFor();
    assert.equal(await shareTerms.isChecked(), false);
    const excluded = JSON.parse(await profileOutput.inputValue());
    assert.equal(excluded.glossary, undefined);
    assert.equal(excluded.glossaryPolicy, undefined);
    await shareTerms.check();
    const exported = JSON.parse(await profileOutput.inputValue());
    assert.deepEqual(exported.glossary, defaults.glossary);
    assert.equal(exported.glossaryPolicy, defaults.glossaryPolicy);
  }
  await editor.fill(JSON.stringify({ schemaVersion: 1 }));
  await stateLine.filter({ hasText: ko.draftOn }).waitFor();
  await profileOutput.waitFor({ state: "attached" });
  assert.equal(await shareTerms.count(), 0);
  console.log("Verified opt-in sharing of glossary clears and standalone policies");
  for (const [rawPath, alias, action] of [
    ["/work/./", "/work", "추가"],
    ["c:\\dev", "C:/dev", "복제"],
  ]) {
    const layer = { tone: "casual" };
    const raw = JSON.stringify({
      schemaVersion: 1,
      projects: { [rawPath]: layer },
    });
    await editor.fill(raw);
    await chooseScope("projects");
    await box("편집 대상").selectOption(rawPath);
    await panel.getByRole("button", { name: ko.preview, exact: true }).click();
    assert.equal(await box(ko.previewProject).inputValue(), alias);
    assert.equal(await editor.inputValue(), raw);
    await box(ko.previewProject).selectOption("");
    const path = page.getByLabel("새 프로젝트 절대경로", { exact: true });
    await path.fill(alias);
    const submit = page.getByRole("button", { name: action, exact: true });
    await submit.click();
    await page
      .getByRole("alert")
      .filter({ hasText: ko.different })
      .waitFor({ timeout: 5000 });
    assert.equal(await editor.inputValue(), raw);
    assert.equal(await box("편집 대상").inputValue(), rawPath);
    await path.fill(alias + "/sub");
    await submit.click();
    assert.deepEqual(JSON.parse(await editor.inputValue()).projects, {
      [rawPath]: layer,
      [alias + "/sub"]: action === "복제" ? layer : {},
    });
    await chooseScope("defaults");
  }
  console.log(
    "Verified normalized project duplicates leave the draft unchanged",
  );
  const override = precisionInstruction("order", "list");
  await editor.fill(
    JSON.stringify({
      schemaVersion: 1,
      defaults: { instructions: [override], glossary: [{ term: "Codex" }] },
      projects: { "/isolated": {} },
      sessions: { isolated: { inheritance: "replace" } },
    }),
  );
  const overridden = precisionPanel.getByText("다른 설정이 우선함", {
    exact: true,
  });
  await overridden.first().waitFor();
  assert.equal(await overridden.count(), 6);
  await box("확인할 프로젝트").selectOption("/isolated");
  const excludedProject = page.getByRole("button", {
    name: "프로젝트 · /isolated",
    exact: true,
  });
  await excludedProject.waitFor();
  await box("확인할 세션").selectOption("isolated");
  await excludedProject.waitFor({ state: "detached" });
  await page
    .getByRole("button", { name: "세션 · isolated", exact: true })
    .click();
  await page
    .getByRole("table", { name: "범위별 비교 지침 검토" })
    .getByText(/기본 설정 · 필수 표현과 순서 구분/)
    .waitFor();
  await box("확인할 세션").selectOption("");
  await box("확인할 프로젝트").selectOption("");
  console.log("Verified effective sources and replacement session isolation");
  const badReference = { toString: "draft" };
  const malformedFields = JSON.stringify({
    schemaVersion: 1,
    defaults: { tone: badReference, glossary: [{ term: badReference }] },
    instructions: [{ id: "personal", text: badReference }],
    budget: { maxTokens: badReference },
    childBudget: badReference,
  });
  await editor.fill(malformedFields);
  await stateLine.filter({ hasText: ko.invalidDraft }).waitFor();
  await panel.locator("[data-nk-issue]").filter({ hasText: "tone" }).waitFor();
  assert.equal(await editor.inputValue(), malformedFields);
  assert.ok(await editor.isEditable());
  assert.ok(await panel.getByRole("button", { name: ko.apply, exact: true }).isDisabled());
  const brokenLinks = JSON.stringify({
    schemaVersion: 1,
    defaults: { use: [badReference] },
    tasks: { review: badReference },
  });
  await editor.fill(brokenLinks);
  await panel.getByText(JSON.stringify(badReference), { exact: true }).waitFor();
  await panel
    .getByText("review → " + JSON.stringify(badReference), { exact: true })
    .waitFor();
  assert.equal(await editor.inputValue(), brokenLinks);
  assert.ok(await editor.isEditable());
  const invalidDraft = JSON.stringify({ schemaVersion: 1, profiles: null });
  await editor.fill(invalidDraft);
  await page.locator("pre").filter({ hasText: "설정을 확인하세요." }).waitFor();
  assert.equal(await editor.inputValue(), invalidDraft);
  await editor.press("ControlOrMeta+End");
  await page.keyboard.press("Backspace");
  const alert = panel.locator("[data-nk-issue]");
  await alert.filter({ hasText: ko.invalidJson }).waitFor();
  assert.ok(await editor.evaluate((el) => el === el.ownerDocument.activeElement));
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText('{"schemaVersion":1}');
  await stateLine.filter({ hasText: ko.draftOn }).waitFor();
  assert.ok(await editor.isVisible());
  assert.ok(await editor.evaluate((el) => el === el.ownerDocument.activeElement));
  await editor.fill(invalidDraft);
  await alert.filter({ hasText: ko.invalidField }).waitFor();
  await panel.locator(".nk-error-link").click();
  assert.ok(
    await panel
      .locator("[data-nk-issue]")
      .evaluate((el) => el === document.activeElement),
  );
  assert.ok(await editor.isEditable());
  for (const code of ["en", "fr", "zh", "es", "hi", "ko"]) {
    await language.selectOption(code);
    const { ui } = JSON.parse(readFileSync("locale/" + code + ".json", "utf8"));
    await stateLine.filter({ hasText: ui.invalidDraft }).waitFor();
    await page.locator("pre").filter({ hasText: ui.invalidField }).waitFor();
    assert.equal(await draftText(), invalidDraft);
  }
  const bundleId = "a".repeat(64);
  const document = {
    schemaVersion: 1,
    revision: 8,
    defaults: { tone: "formal" },
    rules: { retired: "prefer" },
  };
  const checksum = createHash("sha256")
    .update(JSON.stringify([bundleId, document]))
    .digest("hex");
  const backup = JSON.stringify({
    kind: "natural-korean/archive-v1",
    bundleId,
    document,
    checksum,
  });
  await page.getByText("설정 가져오기", { exact: true }).click();
  await page.getByLabel("백업 JSON", { exact: true }).fill(backup);
  await page
    .getByRole("button", { name: "가져오기 검토", exact: true })
    .click();
  await page.getByText(/제외되는 설정 · rules.retired/).waitFor();
  assert.equal(await editor.inputValue(), invalidDraft);
  await page.getByRole("button", { name: "초안 교체", exact: true }).click();
  const imported = JSON.parse(await editor.inputValue());
  assert.equal(imported.defaults.tone, "formal");
  assert.deepEqual(imported.rules, {});
  await language.selectOption("en");
  await page
    .getByText("Imported into the editor. Apply to save.", { exact: true })
    .waitFor();
  await language.selectOption("ko");
  await page.getByText("설정 가져오기", { exact: true }).click();
  console.log(
    "Verified translated diagnostics, import review and unsaved draft",
  );

  const scopeDraft = JSON.stringify({
    schemaVersion: 1,
    adaptive: true,
    children: "delegate",
    childBudget: 1,
    sessions: {
      main: { instructions: [precisionInstruction("order", "list")] },
    },
    projects: { "/demo": { budget: { maxTokens: 100 } } },
  });
  if (!(await editor.isVisible())) await advanced.click();
  await editor.fill(scopeDraft);
  const affected = page
    .locator("[data-nk-impact]")
    .filter({ hasText: "변경되는 범위" });
  await affected.waitFor({ timeout: 8000 });
  const scope = page
    .locator("summary")
    .filter({ hasText: /^\/demo · (?!session:main)/ });
  await scope.click({ timeout: 5000 });
  const row = scope.locator("..");
  for (const code of ["ko", "en", "fr", "zh", "es", "hi", "ko"]) {
    await language.selectOption(code);
    const { ui } = JSON.parse(readFileSync("locale/" + code + ".json", "utf8"));
    await row
      .getByText(ui.extraBudget.replace("{count}", "180"), { exact: true })
      .waitFor({ timeout: 4000 });
    const text = await row.innerText();
    for (const expected of [
      ui.ruleShortened,
      ui.variant_standard + " → " + ui.variant_compact,
      ui.budget,
      ui.ruleRemoved,
    ])
      assert.ok(text.includes(expected), expected + " missing in " + text);
  }
  await row.getByRole("combobox").selectOption("subagent");
  await row.getByLabel("부모 세션 ID").fill("main");
  await row.getByText(/위임 조건이 맞지 않아/).waitFor({ timeout: 4000 });
  await row
    .getByText(/비교 순서 유지 · 부모 에이전트 · 자식 에이전트에 위임하지 않음/)
    .waitFor({ timeout: 4000 });
  assert.equal(await editor.inputValue(), scopeDraft);
  await scope.click();
  console.log(
    "Verified scoped rule changes, localized budget estimates and delegated fallback",
  );

  const large = {
    schemaVersion: 1,
    defaults: { length: "short" },
    projects: Object.fromEntries(
      Array.from({ length: 199 }, (_, i) => [
        "/root/p" + i,
        { tone: "polite" },
      ]),
    ),
    sessions: Object.fromEntries(
      Array.from({ length: 49 }, (_, i) => ["s" + i, {}]),
    ),
  };
  const measureEdit = (input, count) =>
    editor.evaluate(
      (el, { value, count }) =>
        new Promise((resolve, reject) => {
          const root = el.closest("section");
          let longest = 0,
            firstUpdateMs,
            frames = 0,
            worstFrameMs = 0,
            prior = performance.now();
          const start = performance.now();
          const observer = new PerformanceObserver((entries) => {
            for (const e of entries.getEntries())
              if (e.startTime >= start) longest = Math.max(longest, e.duration);
          });
          observer.observe({ entryTypes: ["longtask"] });
          const timeout = setTimeout(() => {
            observer.disconnect();
            reject(Error("영향 요약 시간 초과"));
          }, 10000);
          const tick = () => {
            const now = performance.now();
            worstFrameMs = Math.max(worstFrameMs, now - prior);
            prior = now;
            frames++;
            const summary = [...root.querySelectorAll("[data-nk-impact]")].find(
              (s) => s.textContent.includes("변경되는 범위"),
            );
            if (summary) firstUpdateMs ??= now - start;
            if (
              !summary?.textContent.includes(count + "곳") ||
              summary.textContent.includes("계산 중")
            ) {
              requestAnimationFrame(tick);
              return;
            }
            const summaryMs = performance.now() - start;
            clearTimeout(timeout);
            requestAnimationFrame(() => {
              observer.disconnect();
              resolve({
                firstUpdateMs,
                summaryMs,
                longest,
                frames,
                worstFrameMs,
              });
            });
          };
          Object.getOwnPropertyDescriptor(
            HTMLTextAreaElement.prototype,
            "value",
          ).set.call(el, value);
          el.dispatchEvent(new Event("input", { bubbles: true }));
          requestAnimationFrame(tick);
        }),
      { value: JSON.stringify(input), count },
    );
  const timing = await measureEdit(large, 10000);
  console.log("1만 조합 입력 후 요약과 50ms 이상 장기 작업(ms)", timing);
  const largeSummary = page
    .locator("[data-nk-impact]")
    .filter({ hasText: "10000곳" });
  await largeSummary.waitFor();
  const nextPage = page.getByRole("button", { name: "다음 범위", exact: true });
  await nextPage.click();
  await nextPage.click();
  await page
    .getByRole("navigation", { name: "변경 범위 페이지" })
    .filter({ hasText: /101–150/ })
    .waitFor();
  await page
    .getByRole("button", { name: "다시 불러오기", exact: true })
    .click();
  await largeSummary.waitFor({ state: "detached" });
  const personalized = await measureEdit(
    { ...workload("nested"), defaults: { length: "short" } },
    5000,
  );
  console.log("Personalized 5,000-context edit (ms)", personalized);
  await page
    .getByRole("button", { name: "다시 불러오기", exact: true })
    .click();
  await page
    .locator("[data-nk-impact]")
    .filter({ hasText: "5000곳" })
    .waitFor({ state: "detached" });
  await page
    .getByText(recommendations.natural.example, { exact: true })
    .waitFor();
  await preset.selectOption("friendly");
  await page
    .getByText(recommendations.friendly.example, { exact: true })
    .waitFor();

  assert.equal(await box("문서 유형").inputValue(), "general");
  const impact = page
    .locator("[data-nk-impact]")
    .filter({ hasText: "변경되는 범위" });
  await impact.waitFor();
  await page
    .getByText(/global · 기본 · 지침 변경/)
    .first()
    .waitFor();

  const toneChange = panel
    .locator(".nk-diff tr[data-changed]")
    .filter({ hasText: ko.tone })
    .first();
  await toneChange.waitFor();
  assert.deepEqual(await toneChange.locator("td").allTextContents(), [
    "자동",
    "해요체",
  ]);
  console.log("활성 지침 변경 표시 확인");
  await page
    .getByRole("heading", { name: "프로젝트·세션·프로필 편집", exact: true })
    .waitFor();
  await chooseScope("defaults");
  await page.getByRole("button", { name: "지침 추가", exact: true }).click();
  await page.getByLabel("지침 이름", { exact: true }).fill("personal");
  await page
    .getByRole("textbox", { name: "지침 내용", exact: true })
    .fill("짧게");
  await page.getByLabel("하위 에이전트 위임 허용").check();
  const personal = page.getByRole("textbox", {
    name: "개인 지침 (선택)",
    exact: true,
  });
  assert.equal(await personal.inputValue(), "짧게");
  await page.getByText(/선호 지침으로 저장합니다/).waitFor();
  await personal.fill("간결하게");
  assert.equal(
    await page
      .getByRole("textbox", { name: "지침 내용", exact: true })
      .inputValue(),
    "간결하게",
  );
  assert.ok(await page.getByLabel("하위 에이전트 위임 허용").isChecked());
  await chooseScope("projects");
  await page.getByLabel("새 프로젝트 절대경로").fill("/sample");
  await page.getByRole("button", { name: "추가", exact: true }).click();
  const scopedOptions = page.getByText("이 범위의 선택 지침", { exact: true });
  await scopedOptions.waitFor();
  const localOrder = box("범위 비교 순서 유지");
  const localDraft = () => editor.inputValue().then(JSON.parse);
  const initialDraft = await localDraft();
  await localOrder.selectOption("list");
  await localOrder.selectOption("subject");
  const modified = await localDraft();
  assert.deepEqual(modified.projects["/sample"].instructions, [
    {
      id: "nk-precision-order",
      text: comparisonVariants.subject,
      priority: "preferred",
      delegate: false,
    },
  ]);
  assert.deepEqual(modified.instructions, initialDraft.instructions);
  await localOrder.selectOption("");
  assert.deepEqual(await localDraft(), initialDraft);
  await localOrder.selectOption("subject");
  await page.getByRole("button", { name: "지침 삭제", exact: true }).click();
  assert.deepEqual(await localDraft(), initialDraft);
  const { previewContext, validateConfig } = await import("../dist/index.js");
  const projectInstructions = async () =>
    previewContext(validateConfig(await localDraft()), { cwd: "/sample" })
      .profile.instructions;
  assert.deepEqual(
    (await projectInstructions()).map((item) => item.id),
    ["personal"],
  );
  await page
    .getByRole("button", { name: "상위 지침 비우기", exact: true })
    .click();
  assert.deepEqual((await localDraft()).projects["/sample"].instructions, []);
  assert.deepEqual(await projectInstructions(), []);
  await page
    .getByRole("button", { name: "상위 지침 상속", exact: true })
    .click();
  assert.deepEqual(await localDraft(), initialDraft);
  console.log(
    "Verified local deletion preserves inheritance and explicit clear blocks it",
  );
  await scopedOptions.waitFor();
  await page
    .getByRole("combobox", { name: "범위 말투", exact: true })
    .selectOption("casual");
  await page.getByRole("heading", { name: "용어집", exact: true }).waitFor();
  await page.getByRole("button", { name: "용어 추가", exact: true }).click();
  await page.getByLabel("원어", { exact: true }).fill("Repository");
  await box("표기 방식").selectOption("translate");
  await page.getByLabel("선호 표현", { exact: true }).fill("저장소");
  await box("용어집 배정 방식").selectOption("priority");
  const important = page.getByLabel("중요 용어", { exact: true });
  await important.check();
  await page
    .getByText(/용어집 [01]\/1개 적용/)
    .first()
    .waitFor();
  const project = JSON.parse(await editor.inputValue()).projects["/sample"];
  assert.equal(project.glossaryPolicy, "priority");
  assert.equal(project.glossary[0].important, true);
  await important.uncheck();
  await box("용어집 배정 방식").selectOption("");
  await chooseScope("profiles");
  await page.getByLabel("새 이름").fill("review");
  await page.getByRole("button", { name: "추가", exact: true }).click();
  await box("범위 문서 유형").selectOption("review");
  await page.getByRole("heading", { name: "작업 프리셋 연결" }).waitFor();
  await page.getByLabel("작업 이름").fill("reviewer");
  await box("연결할 프로필").selectOption("review");
  await page
    .getByRole("heading", { name: "적용 결과 미리보기", exact: true })
    .waitFor();
  await page
    .getByRole("combobox", { name: "확인할 프로젝트" })
    .selectOption("/sample");
  await box("확인할 작업").selectOption("reviewer");
  await page
    .locator("fieldset pre")
    .filter({ hasText: "반말로" })
    .filter({ hasText: "코드 리뷰" })
    .waitFor();
  await page.getByText(/경로, 세션 ID, 개인 지침/).waitFor();
  await page.getByLabel("용어집 포함", { exact: true }).waitFor();
  await page.locator("summary").filter({ hasText: "공유용 프로필" }).click();
  const shared = JSON.parse(
    await page.locator("fieldset textarea[readonly]").inputValue(),
  );
  if (
    shared.tone !== "casual" ||
    shared.style !== "review" ||
    shared.instructions ||
    shared.glossary
  )
    throw Error("공유용 프로필 확인 실패");
  await page.locator("fieldset pre").filter({ hasText: "저장소" }).waitFor();
  await page.getByLabel("용어집 포함", { exact: true }).check();
  const included = JSON.parse(
    await page.locator("fieldset textarea[readonly]").inputValue(),
  );
  assert.deepEqual(included.glossary, [
    { term: "Repository", translation: "저장소" },
  ]);
  assert.equal(included.instructions, undefined);
  await box("하위 에이전트").selectOption("delegate");
  await box("에이전트 유형").selectOption("subagent");
  await page.getByText(/부모 설정을 확인할 수 없어/).waitFor();
  await page.getByLabel("부모 세션 ID").fill("main");
  await page.getByLabel("부모 작업 절대경로").fill("/sample");
  await page
    .getByText(/부모 설정을 확인할 수 없어/)
    .waitFor({ state: "detached" });
  await box("에이전트 유형").selectOption("");
  await box("하위 에이전트").selectOption("light");
  console.log("용어집 비용과 선택 공유, 부모 미리보기 확인");
  await page
    .getByRole("heading", { name: "프로젝트·세션·프로필 편집", exact: true })
    .waitFor();

  const previewProject = page.getByRole("button", {
    name: "프로젝트 · /sample",
    exact: true,
  });
  const reviewCandidate = page.getByRole("button", {
    name: /^후보 보기 · 비교 기준 판단/,
  });
  const applyCandidate = page.getByRole("button", {
    name: "초안에 반영 · /sample",
    exact: true,
  });
  const unmodified = await editor.inputValue();
  await previewProject.click();
  await reviewCandidate.click();
  await applyCandidate.waitFor();
  assert.equal(await editor.inputValue(), unmodified);
  await page.getByRole("button", { name: "비교 닫기", exact: true }).click();
  await applyCandidate.waitFor({ state: "detached" });
  assert.equal(await editor.inputValue(), unmodified);
  await previewProject.click();
  await reviewCandidate.click();
  await applyCandidate.click();
  const proposed = JSON.parse(unmodified);
  proposed.projects["/sample"].instructions = [
    precisionInstruction("order", "subject"),
  ];
  assert.deepEqual(await localDraft(), proposed);
  await previewProject.waitFor();
  console.log("Verified scoped comparison, cancellation and draft isolation");
  await preset.selectOption("developer");
  await preset.selectOption("friendly");
  const draft = JSON.parse(await editor.inputValue());
  assert.equal(
    draft.instructions.find((x) => x.id === "personal").delegate,
    true,
  );
  assert.equal(draft.projects["/sample"].tone, "casual");
  assert.equal(draft.tasks.reviewer, "review");
  console.log("범위와 개인 지침 보존 확인");
  await page.getByRole("button", { name: "설정 적용", exact: true }).click();
  const saved = () =>
    readFileSync(
      join(env.DSH_HOME, "profiles", "web", "cordis.patch.yml"),
      "utf8",
    ).includes("polite");
  for (let i = 0; i < 150 && !saved(); i++) await sleep(100);
  if (!saved()) throw Error("말투 변경이 프로필에 저장되지 않았습니다.");
  await closeSettings();
  await openSettings();
  await tone.waitFor();
  for (let i = 0; i < 100 && (await tone.inputValue()) !== "polite"; i++)
    await sleep(100);
  if ((await tone.inputValue()) !== "polite") throw Error("설정 미반영");
  if (
    (await page
      .getByRole("textbox", { name: "개인 지침 (선택)", exact: true })
      .inputValue()) !== "간결하게"
  )
    throw Error("개인 지침 저장 실패");
  assert.equal(await preset.inputValue(), "friendly");
  await page.getByText(/선호 지침으로 저장합니다/).waitFor();
  await stateLine.filter({ hasText: ko.savedOn }).waitFor();
  const persisted = JSON.parse(await editor.inputValue());
  const normalized = validateConfig(draft);
  assert.deepEqual(persisted, {
    ...normalized,
    revision: Math.max(initialSettings.revision, normalized.revision) + 1,
  });
  assert.deepEqual(persisted.projects["/sample"].glossary, included.glossary);
  assert.deepEqual(
    persisted.projects["/sample"].instructions,
    proposed.projects["/sample"].instructions,
  );
  console.log("문체 변경 확인");
  await page.getByRole("button", { name: "이전 설정 불러오기" }).click();
  await stateLine.filter({ hasText: ko.draftOn }).waitFor();
  assert.deepEqual(await localDraft(), initialSettings);
  if ((await tone.inputValue()) !== "auto") throw Error("복귀 미리보기 실패");
  await page.getByRole("button", { name: "설정 적용", exact: true }).click();
  // The host can remount the editor on save. Check the committed revision
  // and reopen Settings instead of relying on a transient status message.
  await page.waitForFunction((revision) => {
    const box = [...document.querySelectorAll("details")]
      .find(
        (el) =>
          el.querySelector(":scope > summary")?.textContent ===
          "설정 문서 (JSON)",
      )
      ?.querySelector("textarea");
    return box && JSON.parse(box.value).revision === revision + 1;
  }, persisted.revision);
  await closeSettings();
  await openSettings();
  await tone.waitFor();
  const restored = JSON.parse(await editor.inputValue());
  assert.equal(restored.revision, persisted.revision + 1);
  assert.equal(restored.projects["/sample"], undefined);
  assert.deepEqual(restored, {
    ...initialSettings,
    revision: persisted.revision + 1,
  });
  assert.equal(await tone.inputValue(), "auto");
  console.log("이전 설정 복귀 확인");
  // Restoring must back up the displaced document, not the restore draft.
  await panel.getByRole("button", { name: ko.restore, exact: true }).click();
  await stateLine.filter({ hasText: ko.draftOn }).waitFor();
  assert.deepEqual(await localDraft(), persisted);
  await panel.getByRole("button", { name: ko.reload, exact: true }).click();
  await stateLine.filter({ hasText: ko.automaticDefaults }).waitFor();
  assert.deepEqual(await localDraft(), restored);
  console.log("Verified complete settings and backup rotation after restore");
  await sleep(1000);
} catch (error) {
  reportFailure(error);
} finally {
  try {
    await browser?.close();
  } catch (error) {
    reportFailure(error);
  }
  try {
    await stopServer(server);
  } finally {
    rmSync(cwd, { recursive: true, force: true, maxRetries: 4 });
  }
}
