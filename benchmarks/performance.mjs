import { createCompiler, build } from "../dist/prompt/compiler.js";
const f = createCompiler();
for (const mode of ["경량", "기본", "상세"]) {
  const s = { mode },
    text = f(s);
  const times = Array.from({ length: 10000 }, () => {
    const t = performance.now();
    f(s);
    return performance.now() - t;
  }).sort((a, b) => a - b);
  console.log(
    JSON.stringify({
      mode,
      budget: build(s).budget,
      chars: text.length,
      p95ms: times[9500],
      text,
    }),
  );
}
import { createScope } from "../dist/profiles/scope.js";
import { resolve } from "node:path";
for (const n of [0, 100, 500]) {
  const c = {
    scopes: JSON.stringify({
      projects: Object.fromEntries(
        Array.from({ length: n }, (_, i) => [
          resolve("/p" + i),
          { tone: "해요체" },
        ]),
      ),
    }),
  };
  for (const changing of [false, true]) {
    const scope = createScope(),
      compile = createCompiler();
    if (scope(c).warnings.length) throw Error("잘못된 성능 평가 설정");
    const times = Array.from({ length: 2000 }, (_, i) => {
      const header = { cwd: resolve("outside" + (changing ? i : 0)) };
      const start = performance.now();
      compile(scope(c, header).config);
      return performance.now() - start;
    }).sort((a, b) => a - b);
    console.error({ projects: n, changing, p95ms: times[1900] });
  }
}
