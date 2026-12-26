# Natural Korean

[English](README.md) · [한국어](README.ko.md) · [简体中文](README.zh-Hans.md) · [हिन्दी](README.hi.md) · [Español](README.es.md) · [Français](README.fr.md)

DeepSeek Harness plugin for configuring Korean writing style, tone, and terminology per project or session.

Natural Korean adds instructions to the system prompt before the model responds and asks the model to preserve code, commands, quoted text, numbers, and technical terms. It makes no additional model calls and does not modify generated responses.

## Features

- **Style presets**: Set default tone, response length, and document type without overwriting personal instructions, glossaries, or project overrides.
- **Scoped configuration**: Layer settings across global defaults, reusable profiles, projects (by absolute path), task presets, and sessions with configurable inheritance and subagent delegation.
- **Glossaries and budgets**: Keep terms verbatim or specify preferred Korean wording, with budget-aware allocation modes (`all`, `styleFirst`, `priority`).
- **Optional precision instructions**: Toggle opt-in instructions for people’s roles, comparison order and subject, and complete sentences globally or per scope, with budget previews.
- **Local examples**: Compare presets and wording scenarios using prewritten Korean text that does not call the model or modify your draft.
- **Diagnostics, CLI, and API**: Inspect active rules, costs, and setting sources in chat, or validate, preview, diff, archive, and migrate configurations offline via `natural-korean` and the JavaScript API.

## Install

Requirements: Node.js 22.18 or later, `pnpm` on your `PATH`, and DeepSeek Harness `0.2.2-rc.5` or later (no upper version limit). Back up your previous package and the profile’s `cordis.patch.yml` before upgrading.

```sh
dsh plugin --profile web add dsh-natural-korean@latest
```

The release workflow checks npm installation separately from the plugin market listing. If the market is behind, use the npm command above after verification succeeds.

If your package manager delays new releases, download the archive from [GitHub Releases](https://github.com/0disoft/dsh-natural-korean/releases) and install it from the download directory:

```sh
dsh plugin --profile web add ./dsh-natural-korean-1.71.0.tgz
```

## Quick start

1. Restart DeepSeek Harness and open **Settings → Natural Korean**.
2. Pick a **Style preset** and compare the built-in Korean examples. Changing the interface language leaves the Korean instructions and examples intact.
3. Select **Apply settings**, then run `/natural-korean` in a new chat to inspect the instructions assembled for that session.

![Natural Korean settings in DeepSeek Harness](docs/images/settings-en.png)

| Preset | Tone | Response length | Document type |
| --- | --- | --- | --- |
| Natural | Automatic | Automatic | General |
| Friendly conversation | Polite conversational | Automatic | General |
| Concise development | Automatic | Concise | Development |
| Professional business | Formal polite | Automatic | Business |
| Natural writing | Automatic | Detailed | Writing |

Presets update only tone, response length, and document type. Personal instructions, glossaries, and project overrides stay in place.

Use **Reload** to discard an unsaved draft, **Load previous settings** to review the last saved backup before applying a new revision, and **Import settings** to check an older JSON archive against the installed rules (select **Replace draft** to load it into the editor, then **Apply settings** to save).

## Configuration

### Projects, sessions, and glossaries

Under **Scope → Projects, sessions and profiles**, add absolute project paths, link reusable profiles, bind task presets, or override rules per scope.

In **Preview instructions**, select a project or session, then choose **Compare instructions by scope**. Review the effective source and omitted terms before applying a candidate to the draft. Save separately.

Choose **Keep original** for terms such as `Codex`. With **Preferred translation**, enter a nonempty translation such as `저장소` for `Repository`. Choose one of three budget policies.

- **Full glossary first (default)**: Include the entire glossary before optional style rules if it fits.
- **Style rules first**: Allocate optional style rules first, then include the full glossary if it fits.
- **Important terms first**: Fit whole entries marked as important in list order, then remaining entries that fit.

A single affected scope shows the saved and proposed rules side by side. For multiple scopes, open a row to compare its rules. Switch the preview to a subagent with a top-level parent to check delegation behavior. Extra budget estimates cover all eligible instructions.

### Precision options

Under **Precision options**, three opt-in instruction groups start disabled:

- **Keep people’s roles distinct**: Preserve owners, custodians, senders, and recipients.
- **Follow the requested comparison order**: Keep comparison direction and requested terms intact. Alternate templates under **Instruction version** include **Required terms**, **Comparison subject**, and **Both**. **Comparison subject** switches viewpoints without guaranteeing output order; state the required order explicitly in the prompt when needed.
- **Use complete sentences when requested**: Require predicates for notes or measurements when sentences are requested (alternate wording is available under **Instruction version**).

Use **Compare instruction budgets** to see whether each comparison template fits, which rules would be displaced, how many glossary terms would be omitted, and the budget needed for all eligible instructions. Raising the limit with the budget button keeps that limit even if you later turn the options off.

In the project or session editor, use **Precision options for this scope** to override individual items or select **Inherit** to restore the parent value.

### Local examples

The **Example scenario** selector (scheduled maintenance, quote check, outage notice, review status, and redundant wording) and its controls for recipient, channel, incident facts, approval status, action status, three-item ordering, and comparison subject switching display prewritten Korean text locally. They never modify your draft, call the model, or appear in prompts.

## Diagnostics

Run these commands in chat to inspect the assembled instructions for the current session:

| Command | What it shows |
| --- | --- |
| `/natural-korean` | Active plan summary, budget usage, and assembly status |
| `/natural-korean detail` | Selected and omitted instructions with sources and costs |
| `/natural-korean cost` | Rule decisions and estimated prompt cost |
| `/natural-korean sources` | Inheritance path and source of each active setting |

These commands rebuild the prompt locally and cannot confirm whether the model followed it.

For offline validation, previews, diffs, impact checks, migrations, archives, and cross-bundle imports, use the `natural-korean` CLI (including `validate`, `preview`, `diff`, `impact`, `migrate`, `archive`, `restore`, `import-preview`, and `import-settings`) or the JavaScript API exported from `dsh-natural-korean`. See [Configuration and migration](docs/migration.md) for usage and examples.

## Privacy and cost

The plugin does not collect chat transcripts. Selected instructions and glossary entries can reach your model provider through the host system prompt and count toward input usage. Keep secrets out of settings and backups.

## Remove

```sh
dsh plugin --profile web remove dsh-natural-korean
```

## Documentation

See [Contributing](https://github.com/0disoft/dsh-natural-korean/blob/main/CONTRIBUTING.md) for the English writing guidelines and release process.

[Getting started and troubleshooting](docs/getting-started.md) · [Configuration and migration](docs/migration.md) · [Architecture](docs/architecture.md) · [Verification](docs/verification.md) · [Upstream projects](docs/upstream.md) · [Changelog](CHANGELOG.md) · [MIT license](LICENSE)
