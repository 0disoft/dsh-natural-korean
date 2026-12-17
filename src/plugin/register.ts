import { constants } from "node:os";
import { AsyncLocalStorage } from "node:async_hooks";
import { receipt } from "../v1/history.js";
import type { Context } from "@deepseek-ai/cordis";
import type {} from "@deepseek-ai/dsh-system-prompt";
import type { Input } from "../config.js";
import { SECTION } from "./section.js";
import { runtime } from "../v1/runtime.js";
import type { Header } from "../v1/schema.js";
import { inspect, renderPrompt } from "../v1/engine.js";
type Agent = { session: { header: Header } };
function failureKind(error: unknown) {
  if (!(error instanceof Error)) return "오류 유형 미상";
  const code = "code" in error && error.code;
  if (typeof code === "string" && Object.hasOwn(constants.errno, code))
    return code;
  if (error.message.startsWith("multiple complete prompt sections are active:"))
    return "전체 프롬프트 섹션 중복";
  if (
    [
      "AbortError",
      "TimeoutError",
      "TypeError",
      "RangeError",
      "SyntaxError",
    ].includes(error.name)
  )
    return error.name;
  return "Error";
}
export function apply(ctx: Context, config: Input = {}) {
  const current = runtime(config);
  type Diagnostic = { agent: Agent; result?: ReturnType<typeof current> };
  const diagnostics = new AsyncLocalStorage<Diagnostic>();
  ctx.effect(
    () =>
      ctx.systemPrompt.section({
        name: SECTION,
        order:
          ctx.systemPrompt.getSectionOrder("DEPLOYMENT_PERSONA_PREFIX") + 20,
        interpolate: false,
        text: (c) => {
          const { agent, session } = c as {
            agent?: Agent;
            session?: Agent["session"];
          };
          const header = agent?.session?.header ?? session?.header;
          const request = diagnostics.getStore();
          if (
            request &&
            (request.agent === agent || request.agent.session === session)
          ) {
            request.result ??= current(header, false);
            return renderPrompt(request.result.plan);
          }
          return renderPrompt(current(header).plan);
        },
      }),
    "한국어 문체",
  );
  ctx.inject(["commands"], (inner) => {
    const commands = inner.get("commands") as {
      register: (def: unknown) => () => void;
    };
    inner.effect(
      () =>
        commands.register({
          definitionId: "dsh-natural-korean",
          name: "natural-korean",
          description: "문체 실행 계획과 조립 확인",
          input: { hint: "summary | detail | cost | sources" },
          async handler({
            agent,
            rawInput = "",
          }: {
            agent: Agent;
            rawInput?: string;
          }) {
            const mode = rawInput.trim() || "summary";
            if (!["summary", "detail", "cost", "sources"].includes(mode))
              return {
                kind: "error",
                text: "summary | detail | cost | sources",
              };
            let stage = "시스템 프롬프트 조립";
            try {
              const request: Diagnostic = { agent };
              const assembly = await diagnostics.run(request, () =>
                ctx.systemPrompt.assemble({
                  agent,
                  scope: agent,
                } as Parameters<typeof ctx.systemPrompt.assemble>[0]),
              );
              stage = "실행 계획 조회";
              const { plan, error } =
                request.result ?? current(agent.session.header, false);
              stage = "진단 결과 생성";
              const report = inspect(plan, assembly);
              return {
                kind: "success",
                text: [
                  error,
                  {
                    assembled: "조립 확인",
                    disabled: "꺼짐",
                    invalid: "오류",
                    mismatch: "누락 또는 변경",
                    preview: "미리보기",
                  }[report.status],
                  "실제 전달 확인 불가",
                  "계획 " + receipt(plan).planId.slice(0, 16),
                  "rev " +
                    plan.revision +
                    " · " +
                    plan.used +
                    "/" +
                    plan.budget,
                  plan.costBasis,
                  "활성 규칙 " + plan.active.length + "개",
                  ...(mode === "detail" || mode === "sources"
                    ? Object.entries(plan.trace).map(
                        ([k, steps]) =>
                          k +
                          " · " +
                          steps
                            .map((step) =>
                              step.startsWith("clear:")
                                ? "상속 해제 (" + step.slice(6) + ")"
                                : step,
                            )
                            .join(" → ") +
                          (plan.sources[k] === undefined
                            ? " · 현재 해제됨"
                            : ""),
                      )
                    : []),
                  ...(mode === "detail" || mode === "cost"
                    ? plan.decisions.map(
                        (d) =>
                          d.id +
                          " · " +
                          (
                            {
                              selected: "적용",
                              budget: "예산 부족",
                              off: "해제",
                              style: "유형",
                              mode: "분량",
                              dependency: "선행 규칙",
                              conflict: "충돌",
                            } as Record<string, string>
                          )[d.reason] +
                          " · " +
                          d.cost,
                      )
                    : []),
                  mode === "summary"
                    ? "상세 detail · 비용 cost · 출처 sources"
                    : "",
                ]
                  .filter(Boolean)
                  .join("\n"),
              };
            } catch (error) {
              return {
                kind: "error",
                text:
                  "현재 지침을 확인할 수 없습니다. " +
                  stage +
                  " · " +
                  failureKind(error),
              };
            }
          },
        }),
      "한국어 문체 진단",
    );
  });
}
