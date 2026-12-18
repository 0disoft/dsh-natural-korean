# Evaluating Korean responses

Run `node benchmarks/combinations.mjs --personal` from the repository root after building. It writes one JSON record per configuration to standard output and makes no model requests.

For saved responses, `evaluate.mjs` checks protected strings, prohibited expressions and JSON structure. `format-review.mjs` flags formatting that needs review. Keep those checks separate from judgments of naturalness.

Live experiments in `run.mjs` and `experiment.mjs` can incur provider charges. Review the model, dataset, call limit and resume files before starting a run. Keep raw responses and private session data under `.local/`. See the [evaluation record](../docs/verification.md) for limitations.
