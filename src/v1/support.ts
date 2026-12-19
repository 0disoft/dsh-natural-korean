import { createRequire } from "node:module";
const version: string = createRequire(import.meta.url)(
  "../../package.json",
).version;
export const minorVersion = Number(version.split(".")[1]);
export const supports = {
  profiles: 3,
  budget: 4,
  delegation: 6,
  experiment: 7,
  contextual: 14,
  nuance: 24,
  glossary: 25,
  glossaryPolicy: 36,
};
export const priorVersions = [
  "0.10",
  "0.19",
  ...Array.from({ length: minorVersion }, (_, i) => "1." + i),
];
