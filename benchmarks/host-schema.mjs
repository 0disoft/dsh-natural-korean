import assert from "node:assert/strict";
export function hostSchema(run) {
  let schema;
  try {
    schema = run("--dump-config-schema");
  } catch (e) {
    if (
      e.status !== 1 ||
      !e.stderr.trim() ||
      !e.stderr
        .trim()
        .split(/\r?\n/)
        .every((line) =>
          /^dsh: warning: \[\/\d+\] config\/skillsUrls\/items: transform callback validation and normalization are not executed or projected$/.test(
            line,
          ),
        )
    )
      throw e;
    schema = e.stdout;
    assert.ok(JSON.parse(schema).type);
  }
  return schema;
}
