import { labels } from "../dist/v1/schema.js";
import {
  parseConfig,
  resolveProfile,
  compilePlan,
  renderPrompt,
} from "../dist/index.js";
for (const adaptive of [false, true])
  for (const mode of Object.keys(labels.mode))
    for (const style of Object.keys(labels.style))
      for (const tone of Object.keys(labels.tone))
        for (const length of Object.keys(labels.length))
          for (const format of Object.keys(labels.format))
            for (const emoji of Object.keys(labels.emoji)) {
              const plan = compilePlan(
                resolveProfile(
                  parseConfig({
                    schemaVersion: 1,
                    adaptive,
                    defaults: { mode, style, tone, length, format, emoji },
                  }),
                ),
              );
              console.log(
                JSON.stringify({
                  mode,
                  adaptive,
                  text: renderPrompt(plan),
                  budget: plan.budget,
                }),
              );
            }
