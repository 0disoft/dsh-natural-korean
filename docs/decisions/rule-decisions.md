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

## Version 1.35

The standard translation rule used to carry meaning constraints that its compact and experimental variants lacked. With the two example glossary entries from the guide, the planner also omitted the entire rule. We moved the shared constraints into the existing mandatory rule and removed their duplicate from translation guidance. The default translation rule retains examples of simpler phrasing and cautions against fabricating subjects, attachments or findings. The grammar and formatting rules still specify how to count sentences and validate JSON fields respectively.

Neither pinned upstream project had changed at review time. We verified rule selection and cost locally. A separate blind comparison is needed to judge response quality.

## Version 1.38

The 64 newly lost prompts from the earlier review included 16 grounding issues, 15 expression issues and 13 audience mismatches. These are development observations. They do not establish that a specific instruction caused a loss.

The business preset distinguishes the parties to a request and keeps dates and owners tied to the source. Reporting separates open work from results. The technical preset uses audience cues already in the request. It does not infer expertise from a user profile. Detailed explanations can introduce unfamiliar terms for beginners and highlight exceptions for experienced readers. Light mode retains the compact style labels.

Short-copy guidance follows the existing grammar and formatting controls. Translation guidance uses examples, with no postprocessing or banned-word list. A repeated word can be essential in a quotation or intentional in a slogan. Neither pinned upstream repository changed at review time. The new situation pairs were written independently to test both sides of these distinctions. Hold the 200-source audit apart from this development work.
