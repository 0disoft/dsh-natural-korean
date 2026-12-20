import { reportTemplate } from "./report-review.mjs";
import { requestTemplate, rewriteTemplate } from "./request-review.mjs";
import { noticeTemplate } from "./notice-review.mjs";
import { assemblyStatus, digest } from "./session.mjs";
import { axes, identity, reviewRows, verifyPair } from "./protocol.mjs";
import { randomInt } from "node:crypto";
import {
  existsSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  openSync,
  closeSync,
  unlinkSync,
  rmdirSync,
} from "node:fs";
import { join } from "node:path";
import { meaningChecks } from "./evaluate.mjs";
import { compare } from "./compare.mjs";
const read = (p) => JSON.parse(readFileSync(p, "utf8"));
const [first, second, dir] = process.argv.slice(2);
const sources = [first, second].map(read);
const subset = reviewRows(sources[0], { template: true });
if (
  !subset.length ||
  sources.some((a) => Object.keys(a).length !== subset.length)
)
  throw Error("동일한 평가 문항이 필요합니다.");
for (const answers of sources) compare(subset, answers);
const metadata = [first, second].map((f) => read(f + ".meta.json"));
verifyPair(
  metadata,
  subset.map((r) => r.id),
);
const key = {};
const rows = subset.map(({ id, prompt, constraints, review, split }) => {
  const a = randomInt(2);
  const flags = () => ({
    sender: null,
    status: null,
    quantity: null,
    ...(split === "notices" ? noticeTemplate() : {}),
    ...(split === "rewrites" ? rewriteTemplate() : {}),
    ...(split === "reports" ? reportTemplate() : {}),
    ...(split === "requests" ? requestTemplate() : {}),
  });
  key[id] = a ? "B" : "A";
  return {
    id,
    prompt,
    A: sources[a][id],
    B: sources[1 - a][id],
    ...(constraints ? { meaningChecks: meaningChecks({ constraints }) } : {}),
    review,
    ...(["workplace", "notices", "requests", "reports", "rewrites"].includes(
      split,
    )
      ? {
          errors: {
            A: flags(),
            B: flags(),
          },
        }
      : {}),
    vote: "",
    criteria: Object.fromEntries(axes.map((k) => [k, ""])),
  };
});
const assembly = [first, second].map((file, index) => {
  const path = file + ".assembly.json";
  const records = existsSync(path) ? read(path) : {};
  return Object.fromEntries(
    subset.map(({ id }) => [
      id,
      assemblyStatus(records[id], metadata[index], sources[index][id]),
    ]),
  );
});
const protocol = {
  metadata: metadata.map(({ options, ...rest }) => rest),
  assembly,
  identities: Object.fromEntries(rows.map((r) => [r.id, identity(r)])),
};
mkdirSync(dir, { mode: 0o700 });
const created = [];
try {
  for (const [name, data] of Object.entries({
    key,
    rows,
    protocol: { ...protocol, checksum: digest({ key, protocol }) },
  })) {
    const path = join(dir, name + ".json");
    const fd = openSync(path, "wx", 0o600);
    created.push(path);
    try {
      writeFileSync(fd, JSON.stringify(data, null, 2));
    } finally {
      closeSync(fd);
    }
  }
} catch (error) {
  for (const path of created) unlinkSync(path);
  rmdirSync(dir);
  throw error;
}
