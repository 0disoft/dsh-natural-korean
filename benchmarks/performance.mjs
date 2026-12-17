import { createCompiler } from "../dist/prompt/compiler.js";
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
    JSON.stringify({ mode, chars: text.length, p95ms: times[9500], text }),
  );
}
