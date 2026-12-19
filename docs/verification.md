# Verification

[Detailed historical reports and evaluation procedures in Korean](verification.ko.md)

## Run the checks

From a checkout, install dependencies with `npm ci`. Run `npm test` to compile the package, build the browser client and run the tests. Use `npm run transitions` with the full Git history to exercise prior configurations. The commit pins in `scripts/versions.json` identify the original implementations.

- `npm run check-hosts -- --registry` compares npm distribution tags with the test matrix. The matrix does not set a compatibility ceiling.
- `npm run check-public` checks anonymous access to the source and issue tracker.
- `npm pack` followed by `npm run check-types` tests the archive in an external TypeScript project.
- `node scripts/web.mjs <dsh-cli-path> <archive>` installs the package in an isolated profile and exercises the settings panel in Chrome. It checks draft preservation across all six interface languages.
- `npm run verify -- <cli-paths...>` expects one CLI entry point for each host in `scripts/test-hosts.json`.

## Version 1.36

With the same two terms as in 1.35, style-first allocation keeps all six active rules at 280 units and omits both terms. At 372 units both the rules and glossary fit. Priority allocation tests cover exact and one-unit-short budgets in both cost models, including escaped characters and multi-byte terms.

The 10,368 personal-instruction combinations produced byte-identical output to 1.35. Maximum measured Flash counts remain 117, 274 and 490 for light, standard and detailed modes. This comparison measures prompt assembly only.

## Version 1.38

The pinned Flash tokenizer measured the same individual costs for all ten revised strings as in 1.37. Across 10,368 combinations with and without a preferred personal instruction, replacing those strings in the previous prompts reproduced the new prompts and planned costs. Maximum measured lengths were 117, 274 and 490 tokens for light, standard and detailed mode. The UTF-8 byte lengths of the ten strings stayed the same or decreased. Under a custom byte budget a shorter string can make space for an additional rule.

The development-only situations split contains 12 paired sources. A two-round preflight compared the default 1.38 and 1.37 plan IDs on Harness 0.3.0-rc.4. It scheduled 96 requests with zero retries and generated no answers. These checks establish prompt behavior only. Blind preferences, loss rates on the historical holdout and performance on the independent audit remain unmeasured for this release.

## Version 1.37

The [benchmark protocol](https://github.com/0disoft/dsh-natural-korean/blob/main/benchmarks/README.md) separates the 200-source audit from development, the 330-item holdout and the 112 counterexamples. Freeze the candidate, comparator, model, rubric and review plan before running the audit. Keep outcomes private until review closes. The source prompts are public and can be read by developers. Retire the split from independent use once its results inform tuning.

The two-round sample preflight on Harness 0.3.0-rc.4 planned 256 generation requests with no retries. The preflight made no model requests. Synthetic reviews exercise reversal detection and confidence intervals. Version 1.37 changes evaluation tooling only and makes no new claim about model quality.

## Version 1.35

With the default budget of 280, adding the project glossary entries `Codex` and `Repository → 저장소` uses 92 units and displaces both discourse and translation guidance. In 1.35 the mandatory preservation rule still covers sender, recipient, owner, status and requested contrast. The glossary allocation policy is unchanged.

We compared 10,368 configurations against 1.34, including both adaptive settings and a preferred personal instruction. The planned costs and the rendered prompts matched after substituting the three revised rule texts. The pinned Flash tokenizer measured maxima of 117, 274 and 490 tokens in light, standard and detailed modes. The mandatory pair costs 87 Flash tokens before separators, or 89 budget units including them.

The tests exercise prompt assembly and replay. They do not measure whether a model follows the revised instructions. Use the original package for receipts and archives tied to the earlier bundle.

## Version 1.33

The [1.33.1 CI run](https://github.com/0disoft/dsh-natural-korean/actions/runs/50295326302) covered Linux, macOS and Windows. The host matrix included 0.2.2-rc.5, 0.3.0-rc.2 and 0.3.0-rc.3. We also checked installation, removal and web settings on Linux with 0.3.0-rc.4.

Across 10,368 combinations, replacing the three revised strings in the 1.32 output reproduced the 1.33 prompts and planned costs. Standard discourse, extended discourse and translation guidance retained their respective Flash costs of 47, 69 and 56 tokens.

## Version 1.32 comparison

On December 18, 2026, we generated fresh answers in three conditions using DeepSeek Flash with thinking disabled and a 2,048-token output limit. Each condition ran in a separate session. The 1,326 requests covered 112 counterexamples and 330 holdout prompts. Two baseline answers and one Fluent Korean answer reached the limit.

| Set | Comparator | Natural Korean wins | Ties | Losses |
| --- | --- | ---: | ---: | ---: |
| Counterexamples | Host defaults | 64 | 27 | 21 |
| Counterexamples | Fluent Korean | 52 | 30 | 30 |
| Holdout | Host defaults | 129 | 134 | 67 |
| Holdout | Fluent Korean | 113 | 140 | 77 |

One AI evaluator reviewed shuffled answers, using excerpts for longer responses. The holdout contains variants of 90 source prompts. Prior evaluations informed development. These results describe one run and cannot establish general superiority.

## Rule removal experiment

Among the 255 holdout prompts with no previous loss, 64 newly lost to at least one comparator. These came from 46 source prompts. We ran two rounds of the full prompt and six single-rule removals for 896 responses. We examined wording and format indicators for all 64 prompts and reviewed complete answers blind to the removed rule for 22 prompts.

Several removals improved the same contrast example. Removing translation guidance changed the payment status from on hold to pending in both rounds. No rule showed sufficiently consistent harm to justify removing it. These runs evaluated 1.32. They do not establish answer quality for later releases.
