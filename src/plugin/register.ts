import { receipt } from "../v1/history.js";
import type { Context } from "@deepseek-ai/cordis";
import type {} from "@deepseek-ai/dsh-system-prompt";
import type { Input } from "../config.js";
import { SECTION } from "./section.js";
import { runtime } from "../v1/runtime.js";
import type { Header } from "../v1/schema.js";
import { inspect, renderPrompt } from "../v1/engine.js";
type Agent = { session: { header: Header } };
export function apply(ctx: Context, config: Input = {}) {
  const current = runtime(config);
  ctx.effect(
    () =>
      ctx.systemPrompt.section({
        name: SECTION,
        order:
          ctx.systemPrompt.getSectionOrder("DEPLOYMENT_PERSONA_PREFIX") + 20,
        interpolate: false,
        text: (c) =>
          renderPrompt(
            current((c as { agent?: Agent }).agent?.session?.header).plan,
          ),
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
          async handler({ agent }: { agent: Agent }) {
            try {
              const assembly = await ctx.systemPrompt.assemble({
                agent,
                scope: agent,
              } as Parameters<typeof ctx.systemPrompt.assemble>[0]);
              const { plan, error } = current(agent.session.header);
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
                  ...Object.entries(plan.trace).map(
                    ([k, steps]) => k + " · " + steps.join(" → "),
                  ),
                  ...plan.decisions.map((d) => d.id + " — " + d.reason),
                ]
                  .filter(Boolean)
                  .join("\n"),
              };
            } catch {
              return { kind: "error", text: "현재 지침을 확인할 수 없습니다." };
            }
          },
        }),
      "한국어 문체 진단",
    );
  });
}
