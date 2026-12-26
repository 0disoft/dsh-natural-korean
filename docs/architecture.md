# How a prompt is assembled

[한국어](architecture.ko.md)

## From editor to runtime

The web editor in `client/panel.js` checks the current revision and saves the serialized configuration and its predecessor in a single mutation. The host stores the current JSON string in the plugin’s `document` field. The runtime uses the last valid configuration. If the first load fails, it returns no instructions and reports the error through the diagnostic command.

| Step | Module under `src/v1/` | Responsibility |
| --- | --- | --- |
| Parse | `schema.ts` | Validate IDs and input shapes, normalize absolute paths and convert legacy settings. Paths are lexical and do not resolve symlinks. |
| Resolve | `profile.ts` | Merge global settings, defaults, projects from parent to child, task profiles and sessions. Apply linked profiles in order before direct overrides. |
| Plan | `planner.ts`, `rule-order.ts`, `budget.ts` | Reserve space for required rules and dependencies. In adaptive mode, select variants that leave room for outstanding requirements. Use `glossary.ts` to allocate the full glossary before or after optional rules, or fit whole entries by priority. Validation, rendering and previews share the mandatory cost calculation. |
| Execute | `execution.ts`, `delegate.ts` | Resolve the current context and optional same-directory parent. Fall back to local settings on conflicts or insufficient child budget. |
| Inspect | `history.ts`, `revisions.ts` | Compare plans, create text-free receipts and restore compatible backups. |

A repeated instruction ID replaces its inherited value. An empty instructions array clears inherited items. The validator checks up to 20,000 scope and task combinations including defaults. Required and excluded rules that conflict need an explicit resolution.

## Limits and isolation

The per-instance cache reuses up to 128 equivalent scope results. It holds no conversation text. Delegation can reference the most recent 128 parent sessions. The parent must have run first. Only personal instructions marked `delegate: true` can pass from a parent, while a child independently resolves global and project settings.

The web editor groups equivalent contexts and processes validation and impact analysis in roughly 6 ms slices. Individual JSON parses and context calculations can take longer. New input cancels stale analysis. A validated draft can be saved while impact counts are still being computed. The web UI warns above 100,000 impact combinations and paginates results in groups of 50.

## Preview lifetime

After validation, `client/editor-preview.js` prepares one global result for the current document and, when editing, one for the saved document. The editor shares them through React context only while that validation is current. For each distinct scope or explicit parent, `editorContext` follows the same resolution path as `previewContext`. It captures glossary indices from the final allocation only for the editor. A scoped comparison reuses its current row and evaluates alternatives on demand. Only the selected layer is patched in the original draft. These views do not share a runtime cache or parent history.

The review compares the draft to the saved document. The comparison table compares each option to the current draft. Its selected row can reuse the draft cost and omissions, but always loses zero rules relative to itself.

## Incremental validation and impact analysis

`contexts.ts` follows reverse profile references from edited, removed or added definitions. A changed dependency of the defaults invalidates every scope. Otherwise the validator checks affected project chains, task bindings and sessions plus new combinations. Each pass snapshots the previous successful proofs. Failed and cancelled passes publish nothing.

`comparison.ts` assigns a comparison key to unchanged, unique single-line instruction text based on its byte cost. It keeps the actual text for edits, repeated strings, built-in wording and multiline inputs. Only the result of comparing two scopes is reusable. The renderer always receives actual instructions. Exact groups still determine page order and membership. The per-comparison cache holds at most 1,024 effect summaries.

Local cache keys use the nearest configured project. A settings refresh clears the last directory lookup and rechecks existing plans. Delegation bypasses this cache. All planning paths use the same required-rule order and adaptive reservation calculation.

## Diagnostics

`src/plugin/register.ts` uses request-local storage to associate an assembly with its plan. Diagnostics leave parent history unchanged. They can detect a missing or replaced section, but cannot verify model delivery. The CLI and web preview can simulate one parent from explicit input without touching live history.

The [upstream review](upstream.md) runs separately from the build. Legacy code under `src/legacy` is used for compatibility tests and excluded from the published runtime.
