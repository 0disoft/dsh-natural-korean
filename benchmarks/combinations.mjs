import { build } from "../dist/prompt/compiler.js";
import { presets } from "../dist/profiles/presets.js";
for (const mode of ["경량", "기본", "상세"])
  for (const style of Object.keys(presets.style))
    for (const tone of Object.keys(presets.tone))
      for (const length of Object.keys(presets.length))
        for (const format of Object.keys(presets.format))
          for (const emoji of Object.keys(presets.emoji)) {
            const { text, budget } = build({
              mode,
              style,
              tone,
              length,
              format,
              emoji,
            });
            console.log(JSON.stringify({ mode, text, budget }));
          }
