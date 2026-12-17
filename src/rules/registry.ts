import { readFileSync } from "node:fs";
export type Rule = {
  label: string;
  priority: number;
  required?: boolean;
  source: string;
  modes?: string[];
  styles?: string[];
  requires?: string[];
  conflicts?: string[];
};
const normal = ["기본", "상세"];
export const catalog = {
  review: {
    label: "리뷰 근거",
    styles: ["리뷰"],
    modes: normal,
    priority: 94,
    source: "internal",
    requires: ["technical"],
  },
  commit: {
    label: "커밋과 PR",
    styles: ["커밋"],
    modes: normal,
    priority: 94,
    source: "internal",
    requires: ["technical"],
  },
  error: {
    label: "오류 분석",
    styles: ["오류"],
    modes: normal,
    priority: 94,
    source: "internal",
    requires: ["technical"],
  },
  report: {
    label: "진행 보고",
    styles: ["보고"],
    modes: normal,
    priority: 94,
    source: "internal",
    requires: ["technical"],
  },
  business: {
    label: "업무 표현",
    styles: ["업무"],
    modes: normal,
    priority: 92,
    source: "internal",
  },
  writing: {
    label: "글의 흐름",
    styles: ["글쓰기"],
    modes: normal,
    priority: 92,
    source: "internal",
  },
  core: {
    label: "질문 의도와 언어",
    priority: 100,
    required: true,
    source: "internal",
  },
  preservation: {
    label: "원문과 조건 보존",
    priority: 99,
    required: true,
    source: "internal",
  },
  technical: {
    label: "개발 용어 보존",
    priority: 95,
    styles: ["개발", "리뷰", "커밋", "오류", "보고"],
    source: "internal",
    requires: ["preservation"],
  },
  grammar: {
    label: "조사와 어미",
    priority: 90,
    modes: normal,
    source: "snflkd/fluent-korean",
  },
  translationese: {
    label: "번역투 개선",
    priority: 85,
    modes: normal,
    source: "snflkd/fluent-korean",
  },
  discourse: {
    label: "반복 표현 완화",
    priority: 88,
    modes: normal,
    source: "epoko77-ai/im-not-ai",
  },
  formatting: {
    label: "서식 절제",
    priority: 70,
    modes: normal,
    conflicts: ["format"],
    source: "internal",
  },
  detail: {
    label: "문단 구성",
    priority: 65,
    modes: ["상세"],
    source: "internal",
  },
} satisfies Record<string, Rule>;
export type Id = keyof typeof catalog;
export const ids = Object.keys(catalog) as Id[];
export const meta: Record<Id, Rule> = catalog;
export const optional = ids.filter((id) => !meta[id].required);
export const rules = Object.freeze(
  Object.fromEntries(
    ids.map((id) => [
      id,
      readFileSync(
        new URL("../../rules/" + id + ".md", import.meta.url),
        "utf8",
      ).trim(),
    ]),
  ) as Record<Id, string>,
);
import { validateGraph } from "./graph.js";
validateGraph(meta);
