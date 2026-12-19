import { keys, preference } from "../profiles/presets.js";
import { labels } from "./schema.js";
const fields = keys.map((k) => Object.keys(labels[k]));
const titles = {
  tone: "말투",
  style: "유형",
  length: "길이",
  format: "서식",
  emoji: "이모지",
};
export function light(settings: Record<string, string>) {
  let index = 0;
  const segments: string[] = [];
  keys.forEach((k, i) => {
    const value = settings[k];
    index = index * fields[i].length + fields[i].indexOf(value);
    const local = (labels[k] as Record<string, string>)[value];
    if (preference(k, local)) segments.push(titles[k] + " " + local);
  });
  return { index, text: segments.join(" · ") };
}
export function lightSamples() {
  return keys
    .reduce<Record<string, string>[]>(
      (rows, k, i) =>
        rows.flatMap((r) => fields[i].map((v) => ({ ...r, [k]: v }))),
      [{}],
    )
    .map(light);
}

const prefixes = Object.values(titles).map((title) => title + " ");
export function mayBeLightPreference(text: string) {
  return prefixes.some((prefix) => text.startsWith(prefix));
}
