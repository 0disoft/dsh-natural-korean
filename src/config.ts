import { presets, type Key } from "./profiles/presets.js";
function choice(key: Key, label: string) {
  const values = Object.keys(presets[key]);
  return z
    .union(values)
    .default(key === "style" ? "일반" : values[0])
    .description(label)
    .volatile();
}
import z from "@deepseek-ai/schemastery";
import { optional, meta } from "./rules/registry.js";
export const Config = z.object({
  previousDocument: z
    .string()
    .default("")
    .description("직전 설정 백업")
    .volatile(),
  document: z
    .string()
    .default("")
    .description("한국어 문체 설정 문서 v1")
    .volatile(),
  ...Object.fromEntries(
    optional.map((id) => [
      "rule_" + id,
      z.boolean().default(true).description(meta[id].label).volatile(),
    ]),
  ),
  reset: z
    .boolean()
    .default(false)
    .description("사용자 설정을 무시하고 기본값 사용")
    .volatile(),
  disabled: z
    .string()
    .default("")
    .description("제외할 선택 규칙 ID (쉼표 구분)")
    .volatile(),
  scopes: z
    .string()
    .default("")
    .description("프로젝트·대화별 설정 JSON (projects, sessions)")
    .volatile(),
  children: z
    .union(["경량", "동일", "끄기"])
    .default("경량")
    .description("하위 에이전트")
    .volatile(),
  mode: z
    .union(["기본", "경량", "상세"])
    .default("기본")
    .description("문체 지침 분량")
    .volatile(),
  tone: choice("tone", "말투"),
  length: choice("length", "답변 길이"),
  style: choice("style", "문서 유형"),
  format: choice("format", "서식"),
  emoji: choice("emoji", "이모지"),
  extra: z
    .string()
    .default("")
    .description("추가 문체 지침 (경량 60자, 기본 160자, 상세 500자)")
    .volatile(),
  enabled: z
    .boolean()
    .default(true)
    .description("한국어 문체 지침 사용")
    .volatile(),
});
export type Input = Record<string, unknown>;
export function read(config: Input, key: string) {
  const field = config[key] as { get?: () => unknown } | undefined;
  return typeof field?.get === "function" ? field.get() : field;
}
