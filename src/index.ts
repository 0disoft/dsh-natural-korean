import { Config } from "./config.js";
import { apply } from "./plugin/register.js";
export { Config, apply };
export const name = "natural-korean";
export const inject = ["systemPrompt"];
export default { name, inject, Config, apply };
export {
  parseConfig,
  migrateConfig,
  type ConfigV1,
  type Header,
  type Layer,
} from "./v1/schema.js";
export {
  resolveProfile,
  compilePlan,
  budgetPreview,
  renderPrompt,
  validateConfig,
  inspect,
  type Plan,
  type Profile,
} from "./v1/engine.js";
export {
  impact,
  impactDetails,
  impactGroups,
  impactPage,
  type ImpactGroup,
} from "./v1/engine.js";
export { exportProfile } from "./v1/engine.js";
export {
  bundleId,
  receipt,
  replay,
  diffPlans,
  type Receipt,
} from "./v1/history.js";
export {
  archiveConfig,
  restoreConfig,
  compatibleConfig,
} from "./v1/revisions.js";
export { modelCost, tokenizerInfo } from "./v1/budget.js";
export { checkArchive } from "./v1/revisions.js";
export { sharePreview } from "./v1/profile.js";
export { previewContext } from "./v1/execution.js";
export { diagnosticsOf, type Diagnostic } from "./v1/diagnostics.js";
export { previewImport } from "./v1/revisions.js";
