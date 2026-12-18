# Writing rule decisions

[한국어](rule-decisions.ko.md)

## Initial rules and version 0.x

Fluent Korean informed particle choice, endings, noun chains and quotation handling. We kept short labels distinct from instructions and avoided blanket active-voice rewrites that could invent an actor. Technical terminology rules apply to development contexts.

The repetition taxonomy in im-not-ai informed guidance on unnecessary contrasts, formulaic openings, closing remarks and formatting. We avoided fixed sentence lengths and automatic comma removal because they could obscure technical meaning. Pattern counts are diagnostic clues.

## Versions 1.0 through 1.9

We retained rule attribution and wrote length variants independently. We had no model preference data to justify applying experimental weights to defaults.

## Version 1.14

Six contextual variants cover noun labels, technical strings, uncertainty and requested comparisons. Twelve exploratory counterexamples informed review. The variants remained opt-in.

## Version 1.24

Eight additional nuance variants cover register, translation, discourse and technical contexts. The evaluation added 150 original prompts and 100 counterexamples. A single-rule comparison excludes candidates that also change the length variant of another rule. Synthetic runs established that the pipeline worked. Real-model preference remained untested at this stage.

## Version 1.33

The [ablation study](../verification.md) found mixed effects. We kept all six rules, narrowed the guidance on repeated comparisons and made role, ownership and status preservation explicit.
