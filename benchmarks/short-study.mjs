import assert from "node:assert/strict";
import { precisionInstruction } from "../client/precision.js";
import {
  validateConfig,
  previewContext,
  budgetPreview,
  receipt,
} from "../dist/index.js";

export const caps = { full: "", standard: "_280" };
export function shortStudy() {
  const subject = precisionInstruction("order", "subject");
  const groups = {
    baseline: [],
    order149: [precisionInstruction("order", "1.49")],
    subject: [subject],
    short: [
      {
        ...subject,
        text: "요청한 주어 기준으로 비교해 지정한 항목부터 쓰세요. 목록 순서는 명시한 경우만 따르세요.",
      },
    ],
  };
  return comparisonStudy(groups, subject.id);
}
export function positionStudy() {
  const subject = precisionInstruction("order", "subject");
  const candidate = {
    ...subject,
    text: "요청한 주어를 기준으로 항목마다 더 큰지, 작은지, 같은지 판단하세요. 각 항목의 위치를 지키고 목록 순서는 명시한 경우에만 따르세요.",
  };
  return matchedStudy(subject, "positions", candidate);
}
export function attributionStudy() {
  const subject = precisionInstruction("order", "subject");
  const candidate = {
    ...subject,
    text: "수치·대상을 짝짓고, 주어가 바뀌면 대소만 뒤집고 같음은 유지하세요. 지정한 조건에 맞는 항목부터 나머지 요청 항목까지 모두 쓰세요.",
  };
  return matchedStudy(subject, "attribution", candidate);
}
function matchedStudy(subject, name, candidate) {
  const study = comparisonStudy(
    { subject: [subject], [name]: [candidate] },
    subject.id,
  );
  for (const suffix of Object.values(caps)) {
    const control = study.delivery["subject" + suffix];
    assert.equal(control.status, "selected");
    assert.deepEqual(study.delivery[name + suffix], control);
  }
  return study;
}
function comparisonStudy(groups, instructionId) {
  const preview = (instructions, maxTokens) => {
    const config = validateConfig({
      schemaVersion: 1,
      instructions,
      budget: maxTokens ? { maxTokens } : undefined,
    });
    return { config, ...previewContext(config) };
  };
  const original = preview([]).plan;
  const fullBudget = Math.max(
    ...Object.values(groups).map((items) => {
      const { profile, plan } = preview(items);
      return budgetPreview(profile, plan).fullBudget;
    }),
  );
  const receipts = {},
    delivery = {},
    arms = [];
  for (const suffix of Object.values(caps)) {
    for (const [name, instructions] of Object.entries(groups)) {
      const id = name + suffix;
      const { config, plan } = preview(instructions, suffix ? 280 : fullBudget);
      const decision = plan.decisions.find(
        (d) => d.id === "instruction:" + instructionId,
      );
      const status = instructions.length ? decision?.reason : "baseline";
      assert.ok(status && !plan.errors.length);
      if (!suffix) {
        assert.deepEqual(plan.active, original.active);
        assert.equal(
          plan.text,
          [original.text, ...instructions.map((i) => i.text)].join("\n"),
        );
      }
      delivery[id] = {
        budget: plan.budget,
        used: plan.used,
        status,
        cost: decision?.cost ?? 0,
        omittedRules: original.active.filter(
          (rule) => !plan.active.includes(rule),
        ),
      };
      receipts[id] = receipt(plan);
      arms.push({ id, variant: "natural", config });
    }
  }
  return { receipts, delivery, arms };
}
