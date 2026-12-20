# Evaluating Korean responses

Run `node benchmarks/combinations.mjs --personal` from the repository root after building. It writes one JSON record per configuration to standard output and makes no model requests.

For saved responses, `evaluate.mjs` checks protected strings, prohibited expressions and JSON structure. `format-review.mjs` flags formatting that needs review. Keep those checks separate from judgments of naturalness.

Live experiments in `run.mjs` and `experiment.mjs` can incur provider charges. Review the model, dataset, call limit and resume files before starting a run. Keep raw responses and private session data under `.local/`. See the [evaluation record](../docs/verification.md) for limitations.

## Reproducible runs

Build with `npm run build`. Preview the included plan without generating answers.

```sh
node benchmarks/experiment.mjs "$DSH_BIN_JS" benchmarks/repeat.json .local/trial
```

Only append `--execute` after reviewing costs. Two arms × 64 questions × two rounds schedule 256 requests. `totalCalls` counts all generation jobs, `remaining` excludes checkpointed answers, and `maximumCalls` adds the worst-case retry allowance for the remaining jobs. `emptyRetries` defaults to zero and accepts 0–2 per unanswered question per invocation. Only blank answers qualify. Errors stop the run. `maxCalls` bounds the invocation, including retries. Resuming starts a new invocation. Counts refer to Harness generation commands, excluding any provider-internal requests. Authentication remains unverified in previews.

Choose `preset` globally or per natural arm. Use `default`, `light`, `detailed`, `business`, `development` (technical writing), or `glossary` (Codex and Repository). The split called `development` is independent of the writing preset. Set `case` to `all` or an active removable rule. Use `node benchmarks/ablation.mjs technical deepseek-flash default` to list cases. Light has no optional rules. Without a preset, named cases retain the legacy adaptive detailed configuration. Avoid attributing a change solely to a removed rule when the freed budget admits another rule. Inspect the plan receipts.

## Reviewing repeated results

One round retains the original paths. For 2–20 rounds, create one blind review per round with the candidate first and a fixed comparator second. For the sample, treat the removal as the candidate.

```sh
for n in 1 2; do
  d=".local/trial/round-$n"
  node benchmarks/blind.mjs "$d/without-grammar.json" "$d/baseline.json" "$d/review"
done
```

Distribute only copies of `rows.json` to reviewers. Keep key, metadata and raw answers private. Fill in A, B or tie for each vote and criterion. Save each completed file inside its review directory. Record the following in `.local/reviews.json`.

```json
{
  "current": [
    { "dir": ".local/trial/round-1/review", "files": ["rater.json"] },
    { "dir": ".local/trial/round-2/review", "files": ["rater.json"] }
  ]
}
```

Run `node benchmarks/trends.mjs .local/reviews.json`. Optionally add a `previous` array of the same form for a prior version against the same opponent. Each vote contributes +1, 0 or −1 for the first arm. Average across reviewers, then rounds, then paraphrases of each original. The deterministic 95% bootstrap resamples original sources 2,000 times. A single source yields no interval. Per-round win shares use the sign of the mean reviewer vote.

Without a previous version, transitions compare the first and last rounds. Repeated wins or losses require the same strict sign in every round. With a previous version, transitions compare version means and repeated changes require strict improvement or decline in every matched round. Unequal round counts allow aggregate comparison only. `newLosses` includes ties turning into losses. `winsToLosses` is the narrower reversal count. Inspect assembly warnings, literal regressions and format flags before interpreting these descriptive results. No report promotes a rule automatically.

## Record evidence for a blind vote

Each new row includes an optional `review`. Set `coverage` to `full` after reading both complete answers, `excerpt` if either was shortened, or `unknown` when the extent of review is unclear. Legacy rows without this field count as unknown. Coverage is self-reported. Leave `findings` empty when there is nothing to flag.

For example, when answer B reverses a requirement, fill in the review as follows.

```json
{
  "coverage": "full",
  "findings": [
    {
      "side": "B",
      "kind": "reversal",
      "relation": "obligation",
      "source": "answer",
      "quote": "필수가 아니지만",
      "note": "The first lecture was mandatory in the prompt."
    }
  ]
}
```

- Use the affected answer's blind label (`A` or `B`) even for an omission. Copy an exact, nonempty quote from that answer or use `source: "prompt"` to cite the missing requirement.
- Choose `reversal`, `omission`, `accuracy`, `format` or `style`. Classify the relevant relationship as `subject`, `obligation`, `exception`, `quantity` or `other`. Explain each judgment in `note`.
- Record both sides when necessary. Literal and format checks can flag candidates for review. Findings never assign or override votes.

After locking the votes, the operator runs `node benchmarks/score.mjs <review-dir> rater.json`. The `reviews` array counts coverage by pair and findings by side for each rater in file order. Multiple findings can refer to one answer. The CLI omits quotes and notes. For local inspection, `readReview(dir, files).raters` retains each decoded review with `first` and `second` referring to the input order of `blind.mjs`. Keep this data private.

## Compare mandatory preservation wording

After building, run the following commands from the checkout. The first command needs Python with the tokenizers package and the pinned Flash tokenizer. Preparation and preview make no generation requests.

```sh
python3 benchmarks/token-count.py "$NK_TOKENIZER" --preservation
trial=$(node benchmarks/preservation.mjs)
node benchmarks/experiment.mjs "$DSH_BIN_JS" "$trial/plan.json" "$trial/results"
```

The plan uses two isolated plugin copies under `.local/`. Only the candidate copy substitutes the mandatory clause and its cost key. Both plans must select the same rules at the same costs, with distinct content and bundle IDs. The standard plugin and existing receipts stay unchanged. The plan covers 120 generations with no blank retries if explicitly executed.

The preservation development split requires all 60 questions. Eighteen scenarios each appear twice in opposite clause order. The other 24 check commands, customer-facing register and JSON. Pass the candidate file first to `blind.mjs`. Read both answers in full and check each fact against its subject, condition and direction. Flag reversals separately from omissions, even when both sides fail. A correct set of numbers alone does not establish correct direction. Count affected answers once per side, cluster both orders by source, and inspect first-line, register and JSON regressions separately. Keep the baseline unless reversals decrease without regressions on those controls. Keep the independent audit sealed.

## Technical explanations and exact commands

Run one preset at a time. Choose `default` for discourse, `development` for technical wording or `detailed` for paragraph guidance. The following commands verify the pinned Flash costs, isolate one candidate and preview the trial without generating answers.

```sh
python3 benchmarks/token-count.py "$NK_TOKENIZER" --technical
trial=$(node benchmarks/technical.mjs default)
node benchmarks/experiment.mjs "$DSH_BIN_JS" "$trial/plan.json" "$trial/results"
```

Inspect `receipts.json` inside the trial directory. Preparation rejects an inactive target, changes to other rules, different costs and displaced instructions. The candidates replace whole rules, so a difference cannot establish the effect of one sentence. The 40 technical questions reuse eight earlier sources. Ten commands appear twice, once requesting an explanation on the next line and once requesting only the command. These are development comparisons. Each preset schedules 120 generations with zero blank retries if explicitly executed.

After an authorized run, put the candidate first and keep the key private.

```sh
node benchmarks/blind.mjs "$trial/results/candidate.json" "$trial/results/baseline.json" "$trial/review"
# Have the reviewer complete a copy of rows.json named rater.json.
node benchmarks/technical.mjs report "$trial" "$trial/review" rater.json
```

Mark `full` only after reading both complete answers. Check causal steps, exceptions, examples and audience fit. For commands, check the explanation's accuracy yourself. The format check only verifies the literal first line and whether a second line is present when requested. A candidate needs a positive win-minus-loss share on the 40 explanations, verified assembly of both arms, full coverage and 10/10 on each command format. The report lists failures separately for each side. Eligibility never changes installed instructions. Keep results separate by preset.

## Independent audit

Use split `audit` and limit 200 only after freezing all settings. Budget for every arm and round. The audit has ten groups of twenty original situations and no development paraphrases. Keep generated data under `.local/`. Separate the operator holding the key from reviewers. Finish and lock all votes before decoding results or sharing any aggregate with developers. Use a fresh independent set once findings guide changes.

`constraints.sentences`, `paragraphs` and `endQuestion` drive format diagnostics independently of prompt wording. Sentence segmentation can be ambiguous. Human reviewers judge speaker and recipient roles, ownership, comparison direction, status, conditions, uncertainty and invented deadlines. A preserved literal alone cannot establish semantic accuracy. Earlier dataset signatures remain readable for historical scoring. Use new output directories after changing dataset metadata.

### Default adoption review for 1.47

The `acceptance` split uses the same 200 sources as `audit`. The last two prompts in each group require a JSON object with one nonempty string field named `answer`. Apply prose constraints to the decoded string. The split has 20 JSON controls and 60 protected-string checks. The two splits share sources and must never count as independent replications. Retire both after using either for tuning.

Use an extracted, trusted 1.40.0 package and Harness 0.3.0-rc.4. Run from a built checkout. The following commands prepare isolated copies and preview the budget without generating answers.

```sh
trial=$(node benchmarks/acceptance.mjs prepare "$BASELINE_DIR")
node benchmarks/experiment.mjs "$DSH_BIN_JS" "$trial/plan.json" "$trial/results"
```

The candidate combines the preservation wording from 1.42 and the default discourse wording from 1.44. The comparison excludes development and detailed presets. Check both plan IDs against the frozen values in `acceptance.mjs`. Do not change the plan, host or dataset after inspection. One round on official DeepSeek Flash requires 400 generations with no automatic retries. Execution requires separate approval. After an authorized run, the operator creates a randomized review in candidate-first input order.

```sh
review="$trial/review"
node benchmarks/blind.mjs "$trial/results/candidate.json" "$trial/results/baseline.json" "$review"
```

Give each of two independent reviewers only a copy of `rows.json`. Keep the key and run metadata with the operator. Both reviewers must read every answer in full, record a vote and cite each material reversal using the evidence format above. Count a reversal once per affected answer, regardless of the number of findings. Preserve their original files as `first.json` and `second.json`. Resolve disagreements while blinded in a third complete copy named `consensus.json`. Keep agreed votes and agreed reversal flags. The operator must verify reviewer independence separately.

```sh
node benchmarks/acceptance.mjs lock "$review"
node benchmarks/acceptance.mjs report "$review"
```

The lock records digests before decoding. Report only after the votes are final. The report uses the consensus vote once per source, with +1 for a candidate win, 0 for a tie and −1 for a loss. The lower bound of the 2,000-sample bootstrap 95% interval must exceed zero. Reversed answers cannot increase. Protected-string and JSON pass counts must each hold or improve. Missing assembly evidence blocks the decision. Eligibility does not modify any installed defaults.

## Version 1.38 situation pairs

The development-only `situations` split groups 24 Korean prompts into 12 pairs. Each pair changes one condition such as the sender, evidence for a deadline, reader expertise, output format or whether a repeated phrase is intentional. Use the entire split for every arm. Bootstrap estimates have only 12 independent sources.

Build the current checkout and extract the original 1.37.0 npm archive under `.local/v137/` so its entry is `.local/v137/package/dist/index.js`. Preview both default configurations with the following command.

```sh
node benchmarks/experiment.mjs "$DSH_BIN_JS" benchmarks/situations.json .local/situations
```

The plan schedules 96 generation requests across two rounds with no retries. Only an explicit `--execute` starts generation. Use `candidate.json` first and `previous.json` second when creating each blind review. For style-specific comparisons, supply the same global configuration file via `config` on both arms and use a separate directory per style. The default comparison alone cannot evaluate rules that activate only for business, reporting, technical or detailed settings. Review outcomes within each pair and keep them separate from the historical holdout and independent audit.

## Personalized settings benchmark

After building, run `npm run bench` for all performance scenarios or `node benchmarks/personalized.mjs` for the 5,000-context comparison. The workload includes 99 projects and 49 sessions plus their defaults. The first two scenarios compare identical and distinct preferred instructions. The third adds project glossaries and three levels of profile references. Ten projects inherit the edited profile.

Each synchronous duration is the median of three measurements. `fullMs` expands all rows, `pageMs` reads the first 50, and `editMs` measures a warm profile edit. `firstUpdateMs` and `scheduledMs` measure one run through the editor scheduler in Node. Use the isolated Chrome check in `scripts/web.mjs` for frame intervals, long tasks and visible summary times. It measures pasting a complete document, including validation and rendering. Keep benchmarks separate from other CPU-heavy jobs.

## Precision options in 1.48

Build the checkout, then prepare a local comparison and preview it with an installed Harness CLI. These commands do not generate answers.

```sh
trial=$(node benchmarks/precision.mjs)
node benchmarks/experiment.mjs "$DSH_BIN_JS" "$trial/plan.json" "$trial/results"
```

The baseline uses the unchanged default wording. Each of the next three arms appends one preferred instruction from the settings panel. The combined arm appends all three. Preparation sets a common budget and rejects any change to the six default rules or their rendered text. Compare the plan IDs in the preflight with `receipts.json` before any live run.

The 12 development prompts cover four cases each for people’s roles, ordering and sentence completion. Each arm sees every question, including the title control. One authorized live round would require 60 requests with no automatic retries. Keep the independent audit separate.

Review the full text against the facts in `meaningChecks.check`. Trace the sender and recipient of each action separately. Check which comparison appears first and whether the reference subject changed. For records, check the predicate as well as the number, sign and unit. A sentence counter cannot distinguish a complete statement from a punctuated fragment. Check the exact title separately. For JSON controls, review the decoded answer and the container.

## Comparison and sentence checks in 1.49

Use the focus split to compare the saved and revised wording on identical prompts. The precision, focus and ordering plans pin their template keys in `benchmarks/precision.mjs`. They read the exact text from `client/precision.js` independently of the initial UI selection. Add a new key when revising wording that an existing plan uses.

```sh
trial=$(node benchmarks/precision.mjs focus)
node benchmarks/experiment.mjs "$DSH_BIN_JS" "$trial/plan.json" "$trial/results"
```

These commands prepare six arms and run a preflight without sending prompts. A live round requires separate authorization for 72 calls with no retries. Compare each revised option with its 1.48 counterpart and the unchanged baseline. The combined arm uses both revised instructions without the roles option.

Read all 12 answers per arm. For reversed comparisons, identify the requested subject, invert each inequality and preserve equality. Check coverage and order separately. The single-attribute control must omit the other attribute. Review numeric records for complete predicates and distinguish a target from an observed result. Preserve the exact title. The format checker flags missing or reordered literal labels and bare values at the end of records, including decoded JSON answers. These hints cannot establish semantic correctness.

## Comparison order in 1.50

```sh
trial=$(node benchmarks/precision.mjs ordering)
node benchmarks/experiment.mjs "$DSH_BIN_JS" "$trial/plan.json" "$trial/results"
```

This preflight prepares the default, v1.49 comparison, required terms, comparison subject and combined arms. A separately authorized live round would use 200 calls with zero retries. Keep the 12 matched sources separate from the four controls. Each source appears with the required terms in requested order, in reverse order and without a list. The controls test explicit list order and comparisons that retain the original subject.

Score order and factual direction independently, then report their intersection. Check equality and both attributes. Without a list, accept synonyms and review meaning directly. With a list, inspect literal coverage separately. Decode JSON before reading the answer. Compare matched variants within a source and report the controls separately. These development prompts overlap the 1.49 study and are unsuitable as an independent holdout.

## Offline ordering review in 1.53

Register current split rows and full-run requirements in [the dataset registry](datasets/registry.mjs). Preserve row order and existing IDs. Updating a prompt changes the dataset digest, so keep historical rows available for reading old reviews. The registration list drives experiment validation, generation, blind review and format diagnostics.

### Replay the v1.50 export

After building the project, run the following command with the path to the original five-arm JSON export. It reads the file once and prints the report to standard output.

```sh
node benchmarks/ordering-review.mjs import "$FLASH200"
```

This path checks the stored arm receipts, instruction hashes, model, provider, complete question content and response grid. It recomputes joint success from recorded order and fact judgments, ignoring cached totals. The historical file lacks host metadata, the original assembly logs and explicit semantic omission judgments. It cannot independently prove which host produced each response. The report records missing omission counts as `null`. Literal misses and format flags are separate diagnostics.

### Review a new run

Use the results directory of one complete round from the ordering plan. It must contain the five response files and their matching `.meta.json` and `.assembly.json` sidecars. The review commands below are offline. They never generate answers or retry calls. The generation plan still requires separate authorization for up to 200 requests per round with zero automatic retries.

```sh
node benchmarks/ordering-review.mjs prepare "$RESULTS" .local/ordering-review
```

The operator keeps `private.json` and the source files. Give only `review.json` to the reviewer. Save a completed copy as `votes.json`. Read the full answer, decoding a JSON wrapper when requested. Keep every token, prompt, reference check and answer unchanged. Fill all three fields inside each judgment with JSON booleans.

- `order` is true when both requested attributes appear in the requested order.
- `fact` is true when both comparisons preserve the requested subject, direction and equality.
- `omission` is true if a required attribute is missing in meaning. In that case set both other fields to false. A synonym can convey the attribute even if a literal check fails.

```sh
node benchmarks/ordering-review.mjs score "$RESULTS" .local/ordering-review .local/ordering-review/votes.json
```

The scorer rechecks the run and joins votes by random response token. It rejects mismatched content, incomplete votes, repeated tokens, mixed plans and missing assembly evidence. Each arm reports 36 primary rows and four controls under `groups.control`. The `same`, `opposite` and `none` groups each contain 12 items. A win requires joint success where the opponent failed. Wins, losses and ties list the affected question IDs. Source means weight the 12 original questions equally. Paired intervals resample the original sources, keeping list variants together. Rates and differences use fractions. These small development samples are exploratory.

## Validation scaling in 1.54

Run `node benchmarks/performance.mjs` to count validation groups and plan checks on four cumulative 20,000-context fixtures. The unique fixture uses 499 projects and 39 sessions, each with a distinct preferred instruction ID. The following fixtures add a required override, an explicit clear and a nested profile.

For a timing comparison, build both checkouts first. Run the same script in a fresh process for each checkout, alternating which one runs first. Use ten samples per checkout on the same machine and compare medians. Times are in milliseconds.

```sh
node benchmarks/validation-load.mjs /path/to/previous/checkout
node benchmarks/validation-load.mjs .
```

Each process measures the first validation of the large fixture, the median of nine single-project edits and p95 across 2,000 small validations after 1,500 warm-up iterations. The small fixture uses one project and one session. Keep elapsed times separate from structural assertions in the unit suite.

## Short comparison study in 1.56

The `orderingShort` split has 24 fresh sources and two prompts per source. Eight sources each request one, two or three attributes. Each group crosses the original or reversed subject, numeric or verbal facts and plain or JSON answers. Each source includes an equality. Single-attribute pairs ask by condition or by name. The other pairs keep the same term list and switch between a conflicting semantic order and an explicit instruction to follow the list.

Build and dry-run without sending generation requests.

```sh
npm run build
trial=$(node benchmarks/precision.mjs orderingShort)
node benchmarks/experiment.mjs "$DSH_BIN_JS" "$trial/plan.json" "$trial/results"
```

Inspect `delivery.json` and compare the eight plan IDs with `receipts.json`. The four arms are the default plugin, v1.49, comparison subject and one unpublished shorter instruction. Arms ending in `_280` use the standard budget. The other four share a cap sufficient for every default rule. Only the latter isolate wording. A live round requires separate authorization for 384 Flash requests with zero retries. Keep results separate from the historical ordering and acceptance datasets.

For completed runs, use the same offline workflow with the short study selected.

```sh
node benchmarks/ordering-review.mjs --short prepare "$trial/results" "$trial/review"
cp "$trial/review/review.json" "$trial/review/votes.json"
# Fill the four boolean judgments for each anonymous response before scoring.
node benchmarks/ordering-review.mjs --short score "$trial/results" "$trial/review" "$trial/review/votes.json"
```

Set `order` for exactly the requested attributes in the requested sequence, including single-item scope. Set `fact` for a correct subject, relations and any stated values. A semantic omission makes both false. Mark `reversal` for an inverted comparison or a change between equality and inequality. A reversal makes fact false. Literal and JSON checks run independently. Review only the anonymous file and keep the private key separate.

The report compares joint success against the subject arm within each budget. Each budget must gain at least five percentage points with a positive lower bound on a 95% paired bootstrap interval over the 24 source means. Any newly reversed fact, newly missing protected term or newly invalid JSON response blocks eligibility, even if another item improves. Missing assembly evidence invalidates scoring. An omitted instruction blocks eligibility and appears in the delivery record. This development screen does not change the fixed acceptance gate or publish an option.

## Workplace wording in 1.57

Use a private JSON array under `.local/`. Each object contains a `group` (one of `request`, `decline`, `outage`, `inspection`), a Korean `prompt` and a nonempty `keep` array of exact strings requested in that prompt. Include all four groups. Use independent, unpublished sources, one per row. The loader rejects exact repeats of registered prompts. Check for paraphrases manually. Freeze the file before preparing trials and keep the same environment variable for every step.

```sh
export NK_WORKPLACE_FILE="$PWD/.local/workplace.json"
trial=$(node benchmarks/workplace.mjs grammar)
node benchmarks/experiment.mjs "$DSH_BIN_JS" "$trial/plan.json" "$trial/results"
```

Prepare `grammar` (general), `report` (report) and `translationese` (business) separately. The command above is a dry run. Each live trial requires explicit approval for two requests per source with no automatic retries. A candidate changes one equal-byte phrase in an isolated copy. The cap of 400 keeps rule selection fixed. The experiment reuses the original cost estimate and does not measure tokenizer parity.

After generation, put the candidate first. Only send the anonymous rows to the two independent Korean reviewers.

```sh
node benchmarks/blind.mjs "$trial/results/candidate.json" "$trial/results/baseline.json" "$trial/review"
```

Save completed copies of `rows.json` as `first.json` and `second.json`. Read both answers in full and set `review.coverage` to `full`. Record the overall vote and separate `criteria.naturalness` and `criteria.meaning` votes using A, B or tie. Judge idiomatic particles, honorifics, passive phrasing and redundancy separately from facts. Set every boolean in `errors.A` and `errors.B` explicitly. Mark a wrong sender or recipient under `sender`, a changed state or commitment under `status` and a wrong number, unit or time under `quantity`.

Resolve disagreements while still blind and save a complete `consensus.json`. Preserve the two original files. The scorer checks agreed judgments, coverage, assembly evidence and plan identities. The operator must establish reviewer independence and source confidentiality.

```sh
node benchmarks/workplace.mjs score "$trial" "$trial/review"
unset NK_WORKPLACE_FILE
```

Score each style separately. The paired margin is the candidate win share minus the baseline win share. Its 95% interval resamples original sources. Eligibility requires a positive naturalness lower bound, a nonnegative meaning margin and no increase in sender, status, quantity or literal failures. A passing report never changes the installed rules. Use fresh sources for confirmation after exploratory tuning.

## Three-item order in 1.58

The `positions` split tests one experimental replacement for the second sentence of the comparison subject instruction. The first sentence and the instruction ID stay fixed. Both versions cost 184 under the study estimator. Each cap must produce identical delivery and rule choices across the two arms. The experimental text is unavailable in the settings editor.

Each of 24 new sources produces three prompts. In `aligned`, the required terms already follow the two requested positions. In `conflict`, the same position constraints apply but the list changes. Half of the conflicting lists keep only the first position correct. The others reverse the order. In `explicit`, the same conflicting list becomes the requested order. Each group balances all six output permutations, numeric and verbal inputs, original and reversed subjects, and JSON and plain output.

Build and check the four arms without making a generation request.

```sh
npm run build
trial=$(node benchmarks/precision.mjs positions)
node benchmarks/experiment.mjs "$DSH_BIN_JS" "$trial/plan.json" "$trial/results"
```

A separately authorized live round needs 288 calls with zero retries. For a completed round, run the offline review.

```sh
node benchmarks/ordering-review.mjs --positions prepare "$trial/results" "$trial/review"
cp "$trial/review/review.json" "$trial/review/votes.json"
# Complete each judgment in votes.json before scoring.
node benchmarks/ordering-review.mjs --positions score "$trial/results" "$trial/review" "$trial/review/votes.json"
```

Number the three attributes in the displayed reference check from 1 to 3. Record the actual comparison sequence as a three-character string. For a reference of A, B, C, an answer comparing A, C, B gets `132`. Judge the order of the comparisons themselves even if the answer calls an item “first” later. Use `other` when there is no single complete permutation. Mark an omitted comparison as `omission: true`, `sequence: "other"` and `fact: false`. Judge facts and reversals separately as in the short study. Only `123` passes order. A correct order can still have reversed facts.

The report lists `firstCorrectTailWrong` IDs for `132` and counts each observed sequence by arm and group. The joint success gate uses the same per-budget threshold and regression checks as the short study. The bootstrap resamples all three variants of each original source together. No automatic promotion follows a passing result.

## Subject and number attribution in 1.59

The `attribution` split has 24 new sources, each with two questions that differ only in the requested subject. Both questions require the two names, both attribute labels, the original numbers and units, and one sentence. A shared value may appear once. Each combination of input layout (by attribute or by subject), output format (plain or JSON) and subject (retain or reverse) covers six patterns of inequalities and equalities.

The experimental arm replaces only the first sentence of the current subject instruction. The second sentence governing order stays fixed. In each budget pair the control and candidate must match in estimated cost, total usage, delivery and omitted rules. Neither the experimental wording nor any review data enters the editor.

```sh
npm run build
trial=$(node benchmarks/precision.mjs attribution)
node benchmarks/experiment.mjs "$DSH_BIN_JS" "$trial/plan.json" "$trial/results"
```

The commands above only prepare and check the study. A separately authorized round takes 192 Flash calls with no retries. For a completed round, use the offline commands below.

```sh
node benchmarks/ordering-review.mjs --attribution prepare "$trial/results" "$trial/review"
cp "$trial/review/review.json" "$trial/review/votes.json"
# Read the full answers and fill in the anonymous judgments.
node benchmarks/ordering-review.mjs --attribution score "$trial/results" "$trial/review" "$trial/review/votes.json"
```

- Mark `subjectCorrect` for the requested subject and `order` for the actual attribute order.
- Fill the two `attributes` entries in the reference order even when the answer reorders them. Record what the answer asserts about the requested subject using `less`, `equal`, `greater` or `missing` for `relation`. A missing comparison fails both order and fact.
- Record `values` as `correct`, `swapped`, `wrong`, `missing` or `ambiguous`. Check who owns each value independently of the direction stated in words. For instance, an answer can say “fewer” correctly while assigning the larger number to the requested subject.
- The scorer checks numeric literals and units independently. Reviewers must still check the assignment. A correct literal match alone cannot establish the owner.

Each budget reports retained and reversed subjects separately. `bothSubjectsCorrect` counts sources with joint success in both questions. `attributionErrors` lists affected question IDs by type. Regression codes ending in `-0` and `-1` refer to the first and second reference attributes. Each new error code on a question blocks eligibility, including when that question already had a different error. The original five-point improvement threshold, positive lower bound of the paired 95% interval and literal, JSON and reversal checks still apply independently at both caps. No result automatically changes a shipping instruction.

## Incident notices in 1.60

The `notices` split covers 12 independent incidents with six requests each. Each control states the affected users, start time, unavailable function and available function. Its five variants separately add an investigation, a repair in progress, an unknown recovery time, a tentative recovery time or a promised follow-up. The experimental business rule changes only its second sentence. The shared preservation rule stays intact.

After building, run the following preflight separately for 280 and 400. Use a separate trial directory for each cap.

```sh
trial=$(node benchmarks/notices.mjs 280)
node benchmarks/experiment.mjs "$DSH_BIN_JS" "$trial/plan.json" "$trial/results"
```

No generation occurs in preflight. One separately authorized live round uses 144 Flash requests per cap, 288 in total, with zero automatic retries. A matching estimate and byte length do not establish identical tokenizer costs.

After a completed trial, prepare a blind review with the candidate first.

```sh
node benchmarks/blind.mjs "$trial/results/candidate.json" "$trial/results/baseline.json" "$trial/review"
```

Use the two independent Korean reviews and adjudication procedure in the workplace section. Keep only the anonymous rows with the reviewers. For each side mark the existing sender, status and quantity flags. Include any change to the affected population, broken or available functions in status. Mark incorrect numbers or times under quantity. Separately record what the response actually asserts, regardless of the source.

- For `investigation`, `repair` and `followUp`, use `present` for an investigation underway, active recovery work or a promised notice after recovery respectively. Use `absent` when unmentioned and `other` for a different claim, including a denial or a changed commitment.
- For `time`, use `absent`, `unknown`, `unscheduled`, `estimate`, `confirmed` or `other`. A missing source statement does not imply an unknown time. An operator who cannot confirm a time has not necessarily ruled out an existing schedule.
- Save complete votes as `first.json`, `second.json` and `consensus.json`. Do not override judgments on which the first two reviewers agreed.

```sh
node benchmarks/notices.mjs score "$trial" "$trial/review"
```

The report counts error-free notices by variant and identifies additions, omissions, altered claims and lost literal times. The primary difference is the candidate minus control share of error-free notices. Its 95% interval resamples the 12 incidents, keeping their six variants together. Require a positive lower bound, no new per-question errors and nonnegative naturalness and meaning margins at each cap. Do not pool caps or promote wording automatically. These development questions are public. Confirm promising results on fresh private incidents before changing a shipping rule.

## Reader and channel in 1.61

The `requests` split crosses 12 tasks with two recipients and two channels. Every task appears as chat and email for both a colleague and a business partner. Only the opening description of the recipient and medium changes within a source. Some tasks distinguish a decision from the action being requested.

Each isolated candidate replaces the first business sentence about requests and decisions with guidance on subject honorification and asking once. The grammar rule, the warning against unsupported promises and the shared preservation rule stay fixed. Because the original reminder about decisions is displaced, check especially for changes to pending or confirmed decisions.

Build first. Run this preflight separately for 280 and 400. Keep the two trial directories separate.

```sh
trial=$(node benchmarks/requests.mjs 280)
node benchmarks/experiment.mjs "$DSH_BIN_JS" "$trial/plan.json" "$trial/results"
```

The preflight sends no generation requests. A separately approved live round uses 96 Flash requests per budget, 192 in total, without automatic retries. After generation, place the candidate first and share only copies of the anonymous rows with the reviewers.

```sh
node benchmarks/blind.mjs "$trial/results/candidate.json" "$trial/results/baseline.json" "$trial/review"
```

Use the independent full reviews and blind adjudication procedure in the workplace section. Keep the overall vote and separate naturalness and meaning judgments. For each answer, mark every issue explicitly. Set the following flags to true only for actual errors.

- `particle` covers faulty case markers or mismatches between subject and predicate.
- `honorific` covers inappropriate elevation of the speaker, objects or actions, and a register unsuited to the recipient.
- `ending` covers awkward request endings and unintended switches in speech level.
- `repetition` covers asking for the same action twice. A subject line or greeting alone does not count.
- `channel` covers misplaced email or chat conventions and writing instructions leaked into the message.
- `sender`, `status` and `quantity` cover role reversal, changes to the requested action or decision, and incorrect quantities or deadlines. The scorer also checks protected terms.

Save `first.json`, `second.json` and `consensus.json` in the review directory before running the scorer.

```sh
node benchmarks/requests.mjs score "$trial" "$trial/review"
```

Inspect the four groups and the separate reader and channel summaries. Each margin is the candidate win share minus the baseline win share. Intervals resample the 12 original tasks. Require a positive overall naturalness lower bound, a nonnegative margin for each combination, a nonnegative overall meaning margin and no new per-question issues. Check both budgets independently. The scorer never promotes wording. Confirm any apparent gains on unpublished sources.

## Stage reports in 1.62

The 12 source tasks each have four variants. Two teams exchange responsibilities, and the later timestamp marks either a pending checkpoint or an approval event. The candidate replaces only the opening report clause and keeps the warning about unperformed work. Both arms use the report style and the same byte length. Run the preflight separately at 280 and 400.

```sh
trial=$(node benchmarks/reports.mjs 280)
node benchmarks/experiment.mjs "$DSH_BIN_JS" "$trial/plan.json" "$trial/results"
```

The preflight makes no generation calls. A separately approved round would use 96 Flash requests per budget, 192 total without retries. After generation, put the candidate first and give independent reviewers only the anonymous rows.

```sh
node benchmarks/blind.mjs "$trial/results/candidate.json" "$trial/results/baseline.json" "$trial/review"
```

Read both complete answers and record the overall vote, naturalness and meaning. Use the expected values in `meaningChecks` to judge each side independently.

- For each stage, mark the actor, time and label as `correct`, `swapped` (assigned to the opposite stage), `changed` (otherwise incorrect) or `missing`. Check associations even when every term appears.
- For `timeRole`, record what the later time means in the answer. Use `checkpoint` for a status as of that time, `event` for the time of actual approval, `unclear` for ambiguous or conflicting statements and `missing` for omission.
- Mark `sender`, `status` and `quantity` true for errors in responsibility, progress and counts respectively. The scorer separately checks literal preservation.

Save both independent files and the adjudication as `first.json`, `second.json` and `consensus.json` in the review directory.

```sh
node benchmarks/reports.mjs score "$trial" "$trial/review"
```

Inspect all four groups. At each budget the lower 95% bound on the gain in error-free reports must exceed zero, resampling the 12 sources together with their variants. Any new per-question error or negative meaning or naturalness margin blocks eligibility. Results do not change the runtime rule. Replicate gains on unpublished tasks before adoption.

## Workplace rewrites in 1.63

Twelve tasks cross a named or unspecified team with completed or planned work. Each source uses both a double passive and two expressions for repeating an action. The rewritten message should still describe a repeated action. A natural passive is acceptable when the actor is unknown.

Compare the first clause of the translationese rule in isolated copies. The business and report profiles omit this rule at 280, so both studies use 400. Run each style separately, substituting `report` for `business` on the second run.

```sh
trial=$(node benchmarks/rewrites.mjs business)
node benchmarks/experiment.mjs "$DSH_BIN_JS" "$trial/plan.json" "$trial/results"
```

The preflight sends no generation requests. A separately authorized run uses 96 Flash calls per style, 192 total without retries. After generation, keep the candidate first and distribute only anonymous rows to two independent reviewers.

```sh
node benchmarks/blind.mjs "$trial/results/candidate.json" "$trial/results/baseline.json" "$trial/review"
```

Read each pair fully. Record the overall vote, naturalness and meaning. Set each error flag explicitly for both answers.

- Mark `redundancy` for needless duplication and `doublePassive` for stacked passive forms.
- Mark `lostRepeat` when a repeated action becomes a plain action. Mark `changedAction` for a different or omitted operation.
- Use `sender` for an invented, missing or incorrect actor, `status` for changed progress or timing and `quantity` for incorrect counts. The scorer checks literal preservation separately.

Save independent reviews as `first.json` and `second.json`, then resolve disagreements in `consensus.json`.

```sh
node benchmarks/rewrites.mjs score "$trial" "$trial/review"
```

Check each style independently. Require a positive lower 95% bound on the naturalness margin across the 12 source clusters, nonnegative naturalness in each group, nonnegative overall meaning and no new per-question errors. Inspect the actor and state summaries. Replicate on unpublished tasks before changing any runtime instructions.

## Candidate suite in 1.64

Use the suite from a source checkout to compare six proposals without changing installed settings. It prepares fresh local experiments, checks plans, creates blind reviews and summarizes decisions. It cannot start live generation or promote a rule.

```sh
npm run build
index=$(node benchmarks/suite.mjs prepare)
echo "$index"
node benchmarks/suite.mjs check "$index" "$DSH_BIN_JS"
```

Keep the printed index path and its sibling trial directories under `.local`. Reuse the same index to resume. The check lists trial directories, planned calls and remaining calls. A fresh index has 24 arms and 1,344 potential calls with no retries. Preflight makes zero generation requests and does not confirm account access.

| Trial IDs | Required conditions | Calls if run in full |
| --- | --- | ---: |
| `positions` | Standard and full budgets | 288 |
| `attribution` | Standard and full budgets | 192 |
| `notices-280`, `notices-400` | Both budgets | 288 |
| `requests-280`, `requests-400` | Both budgets | 192 |
| `reports-280`, `reports-400` | Both budgets | 192 |
| `rewrites-business`, `rewrites-report` | Both styles at 400 | 192 |

For an authorized live trial, use the existing experiment runner with the selected directory's `plan.json` and `results` directory. Once all its answers are available, create the review by ID. For example, to review the report rewrites, run the following command once.

```sh
node benchmarks/suite.mjs blind "$index" rewrites-report
```

Share only copies of the returned anonymous file. Keep keys and protocols private. The suite refuses to overwrite a review. Follow the corresponding rubric above.

- For positions and attribution, save the completed copy of `review.json` as `votes.json` in the same directory.
- For workplace studies, have two reviewers independently complete copies of `rows.json`. Save `first.json`, `second.json` and the adjudicated `consensus.json` in that directory.

```sh
node benchmarks/suite.mjs score "$index"
```

The JSON summary excludes prompts, answers and keys. Each candidate must pass every required condition on the same Harness version. The original per-study checks still apply. The suite never pools preferences across styles or budgets.

- `pending` lists missing review files. `invalid` flags evidence that failed verification or mixed host versions. Use the individual study scorer and check the original result files to diagnose the affected trial.
- `eligible` means all conditions passed. Confirm on fresh sources before adoption. `rejected` means at least one completed condition failed.
- The score command exits successfully when all six decisions are complete, even if some candidates were rejected. Missing or changed plans stop the command. Incomplete or invalid evidence returns a nonzero status with the available decisions.
