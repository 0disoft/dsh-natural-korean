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

## Version 1.40

We compared the 1.39.0 package with the local build on Linux and Node 26.15.1. For each workload we alternated versions over five runs per version. Each cell below is the median of the five run medians, with three synchronous measurements per run. The same 99 projects and 49 sessions plus defaults yield 5,000 combinations.

| Operation | 1.39.0 (ms) | 1.40.0 (ms) |
| --- | ---: | ---: |
| Expand changes with repeated instructions | 7.82 | 7.02 |
| Expand changes with distinct instructions | 615.37 | 13.49 |
| Expand changes with distinct instructions, glossaries and linked profiles | 671.77 | 55.60 |
| Revalidate a shared profile edit in the linked workload | 8.23 | 3.95 |

The distinct-instruction workload changes the default response length while keeping unique single-line personal instructions in place. Its full comparison ranged from 472 to 1,044 ms on 1.39 and from 10.5 to 22.1 ms on 1.40. Workstation load varied. The same speedup should not be assumed for multiline text or edits to the instructions themselves. These figures measure JavaScript execution outside the browser.

The local runtime benchmark made 2,000 lookups per scenario in a separate alternating series. With 0, 100 and 500 projects the median of five P95 measurements for new paths was 0.0053, 0.0218 and 0.0180 ms respectively. Repeated-path P95 was 0.0042, 0.0037 and 0.0016 ms. The 100-project repeated case was slower than the previous 0.0025 ms. These are local observations, not latency guarantees. Paths beyond the configured projects use the default scope.

The Chrome test also pastes all 5,000 personalized combinations into a fresh editor. This includes validation and creation of new scopes. It reports the first visible impact count, final summary, worst frame interval and longest observed task of at least 50 ms.

Across 10,368 combinations the rendered prompts and costs matched 1.39 byte for byte. A separate local comparison checked impact rows and group order across 200 pairs of configurations and compared 400 receipts with the prior package.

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

## Version 1.41

One AI reviewer reread 40 technical and 25 summary pairs from the previous DeepSeek Flash comparison of v1.40 and v1.32. The sides were randomized again and the votes recorded before decoding. The reviewer had seen earlier results and some examples. This was a reassessment of saved answers, with no new generations or independent validation.

| v1.40 versus v1.32 | Prior wins / ties / losses | Full review | Changed votes |
|---|---|---|---|
| Technical | 9 / 18 / 13 | 14 / 11 / 15 | 26 |
| Summary | 3 / 16 / 6 | 3 / 15 / 7 | 1 |

The other 377 pairs were left untouched. Review coverage and judgment may both affect the difference. The v1.40 answer to `ko-206-4` still reversed a mandatory condition, while the v1.32 answer to `ko-196-4` reversed a decrease. Neither result establishes a prompt effect. See the [blind review procedure](../benchmarks/README.md#record-evidence-for-a-blind-vote).

## Version 1.46

Run `NK_SETTINGS_SAMPLES=100 node scripts/web.mjs <dsh-cli-path> <archive>` with a local package to measure settings review. The browser replaces the JSON draft, alternating short and long defaults across projects with distinct glossaries. After four warmups per size, a DOM observer records when the scope summary appears, when the first page contains up to 50 rows after opening the summary, and when the final count appears. The count can arrive before the rows. These times include editing and validation but exclude display refresh.

Run `node benchmarks/settings.mjs` after building to measure synchronous cancellation in Node. Each trial stops a 500-project comparison at its first progress update and runs a replacement to completion. The peak counts refer to groups in the largest replacement snapshot, not heap allocations.

On Linux with headless Chrome and Harness 0.3.0-rc.4, we ran two isolated profiles in alternating blocks (ABBA, BAAB), pooling four blocks of 25 measured edits per size and version. A is 1.45.0 and B is 1.46.0. Values are nearest-rank p95 in milliseconds.

| Projects | First page A | First page B | Final count A | Final count B |
| ---: | ---: | ---: | ---: | ---: |
| 0 | 18.0 | 16.3 | 17.6 | 15.6 |
| 100 | 35.3 | 33.8 | 32.9 | 30.4 |
| 500 | 101.4 | 62.2 | 112.9 | 118.1 |

At 500 projects the first page arrived 38.7% sooner at p95. Final count p95 rose 4.6%, while its median fell from 88.3 to 79.9 ms. Timing varies with workstation load and the point at which an analysis slice ends. The first-page result does not imply faster completion for every draft.

On Node 26.15.1, cancellation p95 was under 0.02 ms in each batch of 100 trials. Peak group counts were 1, 101 and 501, including the global scope. No cancelled comparison published a stale update.

## Version 1.47

**Decision pending. The installed defaults remain unchanged.** We found a synthetic protocol rehearsal in the available local audit records. Its provider and model were both marked `test`, and all 200 votes were ties. We found no recorded model evaluation or tuning run on those sources. Local records cannot establish whether they were used elsewhere.

The [adoption protocol](../benchmarks/README.md#default-adoption-review-for-147) preserves all 200 sources and adds a JSON output constraint to 20 of them. A dry run on Harness 0.3.0-rc.4 verified distinct plan IDs for the 1.40.0 package and a candidate combining the two default-rule changes. Both selected the same six rules with identical allocation decisions. The plan allows one round of 400 official Flash requests and zero retries. The preflight sent zero requests and did not check authentication.

Synthetic integration checks exercise the review and scoring workflow only. There are no live scores, independent votes or measured quality gains for this candidate yet.

## Version 1.48

The three precision options use ordinary preferred instructions. Existing profiles need no migration. The controls start off. A custom instruction with the same ID and different text, priority or delegation setting is preserved. A project or session can still clear or override inherited instructions. The global preview cannot promise delivery in every scope.

The default Flash budget is 280 units. Preferred instructions can displace optional rules or be omitted under that cap. The settings panel lists budget omissions and offers an explicit increase to fit the full global plan. That increase can also restore other eligible instructions and remains after removing an option. Use the advanced budget field to return to the mode default.

The following measurements use the default style, no glossary and a common cap of 696 units. The planner conservatively prices personal text by UTF-8 size. The measured column counts only the assembled Korean guidance with the pinned Flash tokenizer.

| Options | Planner units used | Measured tokens |
| --- | ---: | ---: |
| Off | 280 | 274 |
| Roles | 407 | 310 |
| Comparison order | 417 | 312 |
| Complete sentences | 432 | 319 |
| All three | 696 | 393 |

All eight combinations were exercised under both cost models with an inherited budget and a project clearing its instructions. A five-arm preflight on Harness 0.3.0-rc.4 matched the prepared plan IDs. The [development protocol](../benchmarks/README.md#precision-options-in-148) made no model calls. Response quality for these options has not been measured.

## Version 1.49

The existing 280-unit default and all six default rules stay in place. Both revised instructions are opt-in. The settings panel recognizes the exact 1.48 templates and lets users switch each independently. Edited instructions retain their text. The regression suite checks the original 1.48 receipt with all three options at a cap of 696, then changes one instruction and switches it back.

The focus preflight on Harness 0.3.0-rc.4 matched all six prepared plan IDs at a common cap of 694. The counts below use the same tokenizer and scope as the 1.48 table. The combined arm excludes roles.

| Instruction | Planner units used | Measured tokens |
| --- | ---: | ---: |
| Off | 280 | 274 |
| Comparison order 1.48 | 417 | 312 |
| Comparison order 1.49 | 415 | 313 |
| Complete sentences 1.48 | 432 | 319 |
| Complete sentences 1.49 | 432 | 318 |
| Both revised instructions | 567 | 357 |

The preflight made no model calls. Actual response quality for the revised wording remains unmeasured.

## Version 1.50

Comparison templates use the same preferred instruction slot. Switching preserves the item's position, other instructions and the budget. The unchanged v1.49 template is still selected when enabling comparison order. Saving an explicit v1.50 choice stores its Korean text.

The Harness 0.3.0-rc.4 preflight matched five plan IDs at a common cap of 607. All arms retained the six default rules. Measurements cover the rendered guidance alone using the pinned Flash tokenizer.

| Comparison option | Planner units used | Measured tokens |
| --- | ---: | ---: |
| Off | 280 | 274 |
| Version 1.49 | 415 | 313 |
| Required terms | 423 | 310 |
| Comparison subject | 464 | 322 |
| Both | 607 | 358 |

The preflight made no model calls. Prompt assembly and token counts do not establish an improvement in answer quality.

## Version 1.53

The [offline ordering workflow](../benchmarks/README.md#offline-ordering-review-in-153) reproduces the saved v1.50 single-reviewer development run. Each row below covers 12 source questions in three list conditions. The four controls are separate.

| Arm | Order / 36 | Facts / 36 | Both / 36 | Controls / 4 |
| --- | ---: | ---: | ---: | ---: |
| Default | 11 | 31 | 11 | 3 |
| v1.49 | 18 | 32 | 16 | 3 |
| Required terms | 10 | 32 | 10 | 3 |
| Comparison subject | 17 | 34 | 17 | 3 |
| Both instructions | 15 | 30 | 15 | 3 |

Comparison subject had five wins, four losses and 27 ties against v1.49 on joint success. The original run used a common budget of 607. A single run on reused prompts does not establish a general quality advantage. The archived judgments did not include semantic omission labels. Replaying the data did not generate new responses.

## Version 1.54

Validation can group single-use preferred instruction IDs because they cannot duplicate another item or replace an inherited required instruction. The index spans global settings, defaults, profiles, projects and sessions. Repeated IDs, required entries, list lengths and explicit clears retain their validation semantics. Reset, delegated and small configurations retain the original grouping. The index never feeds runtime rendering or impact comparison.

On Node 26.15.1 under Linux, ten independent processes per revision ran on the same CPU with alternating order. The [validation benchmark](../benchmarks/README.md#validation-scaling-in-154) recorded these medians in milliseconds.

| Workload | v1.53 | v1.54 |
| --- | ---: | ---: |
| Initial validation, 20,000 combinations with unique IDs | 338.94 | 21.08 |
| Single-project edit on the same fixture | 7.92 | 4.39 |
| Small configuration p95 | 0.0753 | 0.0625 |

The large fixture has four validation groups and eight plan checks including light children. Adding the required override, clear and nested profile in sequence gives 6, 9 and 16 groups respectively. The 20,000 validation and 100,000 impact limits are unchanged. These synthetic measurements do not predict response generation speed.

## Version 1.55

The scoped editor writes ordinary preferred instructions with delegation off. The last local removal omits the field. An explicit empty list still clears all inherited instructions. The tests in `tests/unit/v155.test.mjs` exercise global, project and session precedence, edited entries, budget omissions and parent delegation. Review summaries use catalog identifiers and source categories without copying private text, paths or session names. The full context preview still displays the actual prompt.

The browser check in `scripts/web.mjs` changes a project template twice, confirms a single local entry, restores the original draft by inheritance and verifies a parent-only exclusion in the child comparison.

## Version 1.56

The [short comparison study](../benchmarks/README.md#short-comparison-study-in-156) uses one experimental instruction outside the editor catalog. All eight dry-run plan IDs matched the prepared receipts on Harness 0.3.0-rc.3. No model responses were collected. These are estimated instruction costs and plan selections, not measured response quality.

| Setting | Instruction cost | Total at cap 464 | Total at cap 280 | Default rules omitted at 280 |
| --- | ---: | ---: | ---: | --- |
| Default | 0 | 280 | 280 | None |
| v1.49 | 135 | 415 | 272 | grammar, translationese, formatting |
| Comparison subject | 184 | 464 | 273 | grammar, discourse, translationese, formatting |
| Short candidate | 125 | 405 | 272 | discourse, translationese, formatting |

Each requested instruction was selected at both caps. With a cap of 280 the shorter alternative also retains the grammar rule, so an observed difference there could reflect both wording and rule selection.

## Version 1.57

The settings panel displays 20 fixed Korean examples. Browser checks cycle through all four scenarios for each preset and compare the draft before and after. The selector is local to the panel. The prompt and serialized settings do not contain the examples.

The [workplace protocol](../benchmarks/README.md#workplace-wording-in-157) was dry-run on Harness 0.3.0-rc.3 with 12 private prompts. Both plan IDs matched the prepared receipts for each of three isolated trials. Synthetic votes test consensus and regression handling. No live generations or independent human reviews were performed. The shipping rules remain unchanged and no naturalness gain is claimed.

## Version 1.58

The [three-item study](../benchmarks/README.md#three-item-order-in-158) compares the current subject guidance with a single experimental ordering clause. Each instruction costs 184 estimated units. At 464, both plans include every default rule. At 280, both use 273 units and omit grammar, discourse, translationese and formatting. The four dry-run plan IDs matched the receipts on Harness 0.3.0-rc.3.

Synthetic blind votes exercise all-correct sequences, swapped final positions, omissions and new reversals. Replaying the saved 1.56 review reproduced its original report. The two new settings examples are written in advance and do not modify the draft. No new Flash responses were collected and the candidate has no measured quality gain.

## Version 1.59

The [subject and number study](../benchmarks/README.md#subject-and-number-attribution-in-159) compares the current control with a single experimental clause. Both cost 184 estimated units. Both use 464 at the full cap and 273 at the standard cap of 280. All four dry-run plan IDs matched their receipts on Harness 0.3.0-rc.3.

A synthetic 192-answer CLI review checks pair counts, separate caps and an ambiguous assignment that blocks eligibility. The saved 1.56 review and the 1.58 synthetic review reproduce their prior reports. Browser checks switch the subject in both directions and verify the settings draft remains unchanged. The preview is a fixed example. No live model calls or quality claims are part of this change.

## Version 1.60

The [incident notice experiment](../benchmarks/README.md#incident-notices-in-160) dry-ran two business-style comparisons on Harness 0.3.0-rc.3. All four plan IDs matched their receipts. Both versions used 260 estimated units at a cap of 280 and 345 at a cap of 400. The business clause was selected in all plans. Only isolated copies contain the proposed wording.

Synthetic reviews exercise omissions, unsupported actions, tentative versus confirmed times, adjudication and budget mismatches. The browser check toggles both facts independently in all five style examples and confirms the settings draft is unchanged. No new live generations or independent human reviews were performed.

## Version 1.61

The [request study](../benchmarks/README.md#reader-and-channel-in-161) uses 12 tasks, each with four combinations of recipient and medium. All four dry-run plan IDs matched the prepared receipts on Harness 0.3.0-rc.3. The business, grammar and preservation rules were active at both budgets. Tests verify that a loss in one group cannot be hidden by a positive overall margin and that adjudication preserves agreed error flags.

The settings checks cover all 20 written request examples and verify that recipient and channel changes do not modify the draft. No live model generation or independent human review was performed for this version.

## Version 1.62

The [stage report study](../benchmarks/README.md#stage-reports-in-162) preflight matched both arms at each budget on Harness 0.3.0-rc.3. The tests exercise swapped teams and timestamps, changed status labels, a checkpoint mistaken for an event, mixed budgets and inconsistent adjudication. Synthetic judgments verify scoring only.

The browser checks switch between the count summary and ten written approval examples without changing the draft. No live generation or independent review was performed.

## Version 1.63

The [rewrite study](../benchmarks/README.md#workplace-rewrites-in-163) preflight on Harness 0.3.0-rc.3 matched all four plan IDs. The rule is active at a cap of 400 for business and report styles. Synthetic reviews exercise mixed styles, conflicting adjudication, invented actors, changed progress and lost repetition. No live generation or human review was performed.

The browser checks switch between completed and planned work across five presets and confirm the settings draft remains unchanged.

## Version 1.64

The [candidate suite](../benchmarks/README.md#candidate-suite-in-164) checked ten trials on Harness 0.3.0-rc.3. All 24 plan IDs matched their receipts. The full call estimate is 1,344 with retries disabled.

An offline integration test creates synthetic answers and review files for every trial. It checks a full-budget win alongside a standard-budget failure, missing adjudication, a changed answer, a duplicate condition and edited configuration. The suite leaves unrelated decisions visible when a review fails verification. No live model generation or human review was performed.
