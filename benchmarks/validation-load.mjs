import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

export function validationLoad() {
  const axis = (count, prefix) =>
    Object.fromEntries(
      Array.from({ length: count }, (_, i) => [
        prefix + i,
        {
          instructions: [
            { id: prefix.at(-1) + i, priority: "preferred", text: "표현" + i },
          ],
        },
      ]),
    );
  return {
    schemaVersion: 1,
    projects: axis(499, "/p"),
    sessions: axis(39, "s"),
  };
}

// Use a fresh process for each sample, with an optional checkout for comparisons.
if (import.meta.main) {
  const { validator } = await import(
    pathToFileURL(resolve(process.argv[2] ?? ".", "dist/v1/validation.js"))
  );
  const large = validationLoad();
  const small = {
    schemaVersion: 1,
    projects: {
      "/demo": {
        tone: "polite",
        instructions: [{ id: "p", priority: "preferred", text: "문장" }],
      },
    },
    sessions: { s: { length: "short" } },
  };
  const time = (fn) => {
    const start = performance.now();
    fn();
    return performance.now() - start;
  };
  const check = validator();
  const cold = time(() => check(large));
  const edits = Array.from({ length: 9 }, (_, i) => {
    large.projects["/p1"].tone = i % 2 ? "formal" : "casual";
    return time(() => check(large));
  });
  const validateSmall = () => validator()(small);
  for (let i = 0; i < 1500; i++) validateSmall();
  const samples = Array.from({ length: 2000 }, () => time(validateSmall));
  console.log(
    JSON.stringify({
      cold,
      editMedian: edits.sort((a, b) => a - b)[4],
      smallP95: samples.sort((a, b) => a - b)[1899],
    }),
  );
}
