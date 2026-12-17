import { optional } from "../dist/rules/registry.js";
import { inspect } from "../dist/diagnostics/inspect.js";
const config = { style: "개발", mode: "상세" };
const plan = inspect(config);
console.log(
  JSON.stringify(
    {
      baseline: "",
      all: plan.text,
      ...Object.fromEntries(
        plan.active
          .filter((id) => optional.includes(id))
          .map((disabled) => [disabled, inspect({ ...config, disabled }).text]),
      ),
    },
    null,
    2,
  ),
);
