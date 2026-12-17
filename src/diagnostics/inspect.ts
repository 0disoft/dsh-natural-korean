import { type Input, read } from "../config.js";
import { type Header, createScope, parseScopes } from "../profiles/scope.js";
import { build, snapshot } from "../prompt/compiler.js";
import { SECTION } from "../plugin/register.js";
import { optional } from "../rules/registry.js";
export type Assembly = { sections: readonly { name: string; text: string }[] };
export function inspect(
  settings: Input = {},
  header: Header = {},
  assembly?: Assembly,
) {
  const { config, scope } = createScope()(settings, header);
  const plan = build(snapshot(config));
  const warnings: string[] = [];
  const raw = read(config, "scopes");
  if (typeof raw === "string")
    try {
      parseScopes(raw);
    } catch {
      warnings.push("범위 설정 오류로 전역 설정만 적용");
    }
  const disabled = read(config, "disabled");
  if (
    typeof disabled === "string" &&
    disabled
      .split(",")
      .some((x) => x.trim() && !optional.some((id) => id === x.trim()))
  )
    warnings.push("필수 규칙 또는 알 수 없는 규칙은 제외할 수 없습니다.");
  if (plan.truncated) warnings.push("추가 지침이 분량 한도를 넘었습니다.");
  const own = assembly?.sections.filter((s) => s.name === SECTION);
  const status = !assembly
    ? "확인 불가"
    : !plan.text && !own?.some((s) => s.text)
      ? "꺼짐"
      : own?.length === 1 && own[0].text === plan.text
        ? "조립 확인"
        : "누락 또는 변경";
  if (
    assembly?.sections.some(
      (s) => s.name !== SECTION && /fluent[-:]korean|soul/i.test(s.name),
    )
  )
    warnings.push("다른 문체 지침이 함께 등록돼 있습니다.");
  return {
    ...plan,
    scope,
    status,
    warnings,
    chars: [...plan.text].length,
    estimatedTokens: Math.ceil([...plan.text].length * 0.72),
  };
}
