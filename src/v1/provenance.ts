// The current source and the append-only trace must change together.
type Provenance = {
  sources: Record<string, string>;
  trace: Record<string, string[]>;
};
export function provenance(base?: Provenance) {
  const sources: Provenance["sources"] = Object.assign(
    Object.create(null),
    base?.sources,
  );
  const trace: Provenance["trace"] = Object.assign(
    Object.create(null),
    base?.trace,
  );
  function record(
    key: string,
    source: string,
    action: "set" | "clear" = "set",
  ) {
    if (action === "clear") delete sources[key];
    else sources[key] = source;
    trace[key] = [
      ...(trace[key] ?? []),
      action === "clear" ? "clear:" + source : source,
    ];
  }
  return { sources, trace, record };
}
