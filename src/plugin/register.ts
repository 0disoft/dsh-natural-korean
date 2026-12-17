import { createScope, type Header } from "../profiles/scope.js";
import type { Context } from "@deepseek-ai/cordis";
import type {} from "@deepseek-ai/dsh-system-prompt";
import type { Input } from "../config.js";
import { createCompiler } from "../prompt/compiler.js";
import { SECTION } from "./section.js";
import { inspect } from "../diagnostics/inspect.js";
export function apply(ctx: Context, config: Input = {}) {
  const compile = createCompiler();
  const select = createScope();
  ctx.effect(
    () =>
      ctx.systemPrompt.section({
        name: SECTION,
        order:
          ctx.systemPrompt.getSectionOrder("DEPLOYMENT_PERSONA_PREFIX") + 20,
        interpolate: false,
        text: (context) =>
          compile(
            select(
              config,
              (context as { agent?: { session?: { header?: Header } } }).agent
                ?.session?.header,
            ).config,
          ),
      }),
    "한국어 문체",
  );
  ctx.inject(["commands"], (inner) => {
    const commands = inner.get("commands") as {
      register: (command: unknown) => () => void;
    };
    inner.effect(
      () =>
        commands.register({
          definitionId: "dsh-natural-korean",
          name: "natural-korean",
          description: "현재 대화의 한국어 문체 지침 확인",
          async handler({ agent }: { agent: { session: { header: Header } } }) {
            try {
              const assembly = await ctx.systemPrompt.assemble({
                scope: agent,
                agent,
              } as Parameters<typeof ctx.systemPrompt.assemble>[0]);
              const info = inspect(config, agent.session.header, assembly);
              return {
                kind: "success",
                text: [
                  info.status,
                  info.scope +
                    " · " +
                    info.chars +
                    "자 · 약 " +
                    info.estimatedTokens +
                    "토큰",
                  info.active.join(", "),
                  ...Object.entries(info.sources).map(
                    ([key, value]) => key + " — " + value,
                  ),
                  ...info.warnings,
                ].join("\n"),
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
