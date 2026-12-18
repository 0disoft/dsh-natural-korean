# Upstream review

[한국어](upstream.ko.md)

For each minor release, run `npm run upstream` to compare the latest upstream commits with `references/upstream-lock.json`. Review the output styles in [Fluent Korean](https://github.com/snflkd/fluent-korean) and the taxonomy, validation notes and scanning guidance in [im-not-ai](https://github.com/epoko77-ai/im-not-ai).

1. Inspect the comparison links when the API truncates a response or a request fails.
2. Add relevant cases to the evaluation before changing defaults. Record the evidence and rationale in the [decision log](decisions/rule-decisions.md).
3. Update each pinned commit only after reviewing it. Retain the original copyright and MIT license when copying upstream code.

The strict check, `npm run upstream -- --strict`, fails on verification errors or changes beyond ordinary documentation. The release audit records the comparison status. The plugin never fetches these projects at runtime.
