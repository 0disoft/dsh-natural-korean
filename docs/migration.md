# Configuration, migration and recovery

[한국어](migration.ko.md)

## Start with a scoped configuration

The web editor accepts a versioned JSON document. Replace the example path and session ID with your own. Values in a scope override the profiles listed in its `use` array.

```json
{
  "schemaVersion": 1,
  "adaptive": true,
  "budget": {"maxTokens": 340},
  "defaults": {"tone": "polite", "style": "technical"},
  "rules": {"grammar": "require", "discourse": "prefer"},
  "profiles": {"reviewer": {"style": "review", "rules": {"review": "require"}}},
  "projects": {"/work/example": {"use": ["reviewer"], "inheritance": "merge"}},
  "sessions": {"sample": {"length": "short"}},
  "children": "local"
}
```

Choose `inherit`, `prefer`, `require` or `off` for each optional rule. Requiring a rule reserves its place in the prompt. If the required text cannot fit, validation rejects the change. Check the child budget too.

## Move from 0.x

Keep the previous package and a backup of the full host profile. Pass only the plugin’s JSON settings to the CLI. Use the installed `natural-korean` command or run `node dist/diagnostics/cli.js` from a built checkout. The CLI prints to standard output unless you specify a new output file.

```sh
natural-korean migrate old.json --out next.json
natural-korean validate next.json
natural-korean preview next.json --cwd /work/example --session sample
natural-korean export-profile next.json --cwd /work/example --out profile.json
natural-korean archive next.json --out backup.json
natural-korean receipt next.json --out plan.json
natural-korean replay next.json --with plan.json
natural-korean diff next.json --with edited.json
natural-korean restore backup.json --with edited.json --out restored.json
natural-korean compat next.json --target 1.0 --out compatible.json
```

Review `unmapped` IDs and the preview for each project. Paste the validated document into **Configuration (JSON)** and apply it. The CLI leaves the active host profile untouched. A versioned document takes precedence over legacy fields.

Legacy `rule_*` values map to `prefer` or `off`. The disabled list wins. Migrated projects use replacement inheritance to retain the closest project match. Legacy child settings use local resolution. The old `extra` field becomes a required instruction. Correct malformed scopes first and adjust the budget on a separate copy if needed.

## Recover settings

**Load previous settings** restores a draft for review. An archive contains the complete configuration, bundle ID and checksum. Keep the matching package separately. Restore requires the same rule bundle. With `--with`, the new revision exceeds both source revisions. The checksum detects accidental edits and provides no signature.

Compatibility export stops when the target cannot represent a feature. Contextual variants require 1.14 or later, nuance variants require 1.24 and glossaries require 1.25. To return to 0.x, restore the original package and original profile together.

## Public API

```js
import { validateConfig, resolveProfile, compilePlan, renderPrompt, inspect } from 'dsh-natural-korean'
const config = validateConfig({schemaVersion: 1})
const profile = resolveProfile(config, {cwd: '/work', id: 'sample'})
const plan = compilePlan(profile)
const text = renderPrompt(plan)
const report = inspect(plan)
```

Use `parseConfig` for input and path checks. Use `validateConfig` to check resolved combinations and child settings. The exported JSON schema covers structure. Runtime checks also enforce dependencies and costs. Pass the actual assembly to `inspect` as a second argument to detect mismatches. Delivery remains unknown.

## Task profiles and diagnostics

```sh
natural-korean bind-task next.json --task reviewer --profile reviewer --out bound.json
natural-korean preview bound.json --task reviewer --origin subagent
natural-korean share-preview bound.json --task reviewer
natural-korean unbind-task bound.json --task reviewer --out unbound.json
natural-korean check-archive backup.json --with next.json
```

Check the archive’s compatibility and reason before restoring. A receipt contains hashes and metadata. Replay requires matching settings, scope and rule bundle. Previews may contain personal text.

Run `natural-korean impact next.json --with edited.json` to compare registered contexts. The API function `impactDetails(before, after)` distinguishes changes to output, effective settings, inactive options and conditional delegation. The shorter `impact` result excludes purely potential changes.

Use `natural-korean diff next.json --with edited.json --cwd /work/example` for one scope. It reports changes in membership, content, cost, source, order, variant and reason. It exposes instruction IDs while omitting their text and hashes. The trace records cleared inheritance with a `clear:` prefix.

## Glossaries and delegation

```json
{
  "schemaVersion": 1,
  "children": "delegate",
  "projects": {
    "/work/example": {
      "glossary": [
        { "term": "Codex" },
        { "term": "Repository", "translation": "저장소" }
      ]
    }
  },
  "sessions": { "main": { "tone": "formal" } }
}
```

Omit `translation` to preserve a term verbatim. A more specific list replaces the inherited list. An empty list clears it. Terms are case-sensitive and must be unique after trimming. Each list accepts up to 64 entries. A term or translation can contain up to 100 UTF-16 code units and cannot be empty or contain newlines or control characters.

Save the example as `config.json` and put `{"id":"main","cwd":"/work/example"}` in `parent.json`.

```sh
natural-korean preview config.json --cwd /work/example --session child --origin subagent --parent parent.json
natural-korean receipt config.json --cwd /work/example --session child --origin subagent --parent parent.json --out child.json
natural-korean replay config.json --cwd /work/example --session child --origin subagent --parent parent.json --with child.json
natural-korean share-preview config.json --cwd /work/example --include-glossary yes
natural-korean export-profile config.json --cwd /work/example --include-glossary yes --out shared.json
```

Use `agentPreset` in the parent file and `--task` for the child. The preview resolves one top-level parent with a matching working directory. A child resolves its own project glossary. A parent-only session glossary stays with the parent.

Profile exports exclude personal instructions, paths and glossary entries by default. Inspect the preview before sharing. The API function `previewContext(doc, header, parent)` returns the profile, plan and any notice.

## Glossary allocation in 1.36

Schema version 1 remains valid. Set `glossaryPolicy` on defaults, a profile, project or session. It inherits independently of the list. Required rules, dependencies and personal instructions retain their existing precedence.

- `all` (default) includes the entire list before optional style rules if it fits.
- `styleFirst` considers optional rules first, then includes the entire list if it fits.
- `priority` tries entries marked `"important": true` first, then other entries. Within each group it scans in list order, skipping entries too large for the remaining budget. The prompt retains the original order of selected entries.

For example, use `{"glossaryPolicy":"priority","glossary":[{"term":"Codex","important":true},{"term":"Repository","translation":"저장소"}]}` as a project layer. Use the settings preview for the relevant project, task and session before saving. The CLI preview includes `glossaryUsage` for a nonempty active list. The API `budgetPreview(profile, plan, previousPlan?)` compares active rules with an optional saved plan for the same context. Its `additional` estimate covers the full eligible plan, including adaptive variants. It can exceed the cost of restoring one rule. The maximum configurable budget is 65,536.

Sharing excludes the policy and terms unless glossary export is enabled. For 1.35 and earlier, restore the prior backup or remove both new fields and review the default allocation. Lossless compatibility export rejects either field.

## Import settings across bundles in 1.39

Choose **Import settings** in the web panel. Paste an archive created by the CLI or review the host’s previous local snapshot. Compare the saved and proposed global settings, active rules, budget and affected scopes. Check the excluded keys and removed scopes. **Replace draft** discards unsaved edits and loads the proposed document into the editor. **Apply settings** commits the replacement and saves the previous configuration. **Reload** discards the draft.

For the CLI, provide the current schema v1 document with `--with`. Review the first command’s output before running the second.

```sh
natural-korean import-preview backup.json --with current.json
natural-korean import-settings backup.json --with current.json --out imported.json
```

The second command creates a new document. It never applies settings to a running host. The revision exceeds both input revisions. Keep the original archive for exact restoration.

External archives require the v1 envelope and a valid checksum. The host’s internal previous snapshot has no checksum and can only be reviewed through the separate local control. Across bundles, experiment choices and unavailable rule overrides are excluded and listed by path. Previously unmapped keys remain visible. Other invalid settings, including missing profiles or insufficient required budget, block import. Both previews use the installed rules and cannot reconstruct historical output. Use the original package for strict restore or replay.

The JavaScript function `previewImport(archive, current)` returns `{ document, report }`. The report includes before and after values, exclusions, removed scopes, the affected count and up to 50 affected contexts. The CLI preview omits the document. Treat reports as private because they may contain project paths and session identifiers. Call `diagnosticsOf(error)` for validation codes, paths, optional rule IDs and message parameters. The original exception messages and preview notice strings remain available.
