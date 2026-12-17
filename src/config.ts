import z from "@deepseek-ai/schemastery";
export const Config = z.object({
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
