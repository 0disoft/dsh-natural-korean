# Natural Korean

[English](README.md) · [한국어](README.ko.md) · [简体中文](README.zh-Hans.md) · [हिन्दी](README.hi.md) · [Español](README.es.md) · [Français](README.fr.md)

Set how DeepSeek Harness writes in Korean. Use a conversational tone for chat, concise wording for code reviews, and formal language for customer notices. Save those choices by project or session.

Natural Korean adds instructions to the system prompt before the model responds. It asks the model to preserve code, commands, quoted text, numbers, and technical terms. The plugin makes no additional model calls and leaves the generated answer untouched.

## Install

You need Node.js 22.18 or later, pnpm on your PATH, and DeepSeek Harness 0.2.2-rc.5 or later. The plugin sets no upper version limit. Before upgrading, keep a copy of your previous package and the profile’s `cordis.patch.yml`.

```sh
dsh plugin --profile web add dsh-natural-korean@latest
```

If your package manager delays new releases, download the archive from [GitHub Releases](https://github.com/0disoft/dsh-natural-korean/releases) and run the following command from the download directory.

```sh
dsh plugin --profile web add ./dsh-natural-korean-1.64.0.tgz
```

## Choose a style

1. Restart DeepSeek Harness and open **Plugins → Natural Korean**.
2. Pick a **Style preset** and compare the built-in examples. Changing the interface language leaves the Korean instructions and examples intact.
3. Select **Apply settings**. In a new chat, run `/natural-korean` to inspect the instructions for that session.

Use **Example scenario** to compare five presets on a maintenance notice, a quote check, a customer outage notice or a review update. The sample text is written in advance. Switching scenarios leaves your draft unchanged and makes no model request.

Choose **Ask for a quote check** and switch the recipient and channel independently. Compare chat and email for a colleague or a business partner. The sample keeps the same deadline and asks once for a check of quantities and unit prices.

For a customer outage notice, select **Investigation underway** or **Follow-up promised after recovery** to add that fact to both the example request and the notice. Neither is assumed by default. The checkboxes affect only the written example.

In the review update, use **Report example** to compare pending and completed approval. In one example, 7 a.m. is when approval was still pending. In the other, it is when the team approved the files.

Select **Edit redundant wording** and switch **Action status** between completed and planned. Compare how each preset removes repetition while keeping the team, time and fact that the notices are being sent again.

Under **Precision options**, select any combination of people’s roles, comparison order and complete sentences. All three start off. Check the global preview for omitted instructions. The budget button raises the limit for the full global plan only when you select it. Turning the options off leaves that limit in place.

Choose by purpose under **Instruction version**. Each label includes the version that introduced the wording. Comparison order and complete sentences start with v1.49 when enabled. You can switch back to v1.48. Existing choices stay unchanged.

In the project and session editor, open **Precision options for this scope** to override individual instructions. Choose **Inherit** to restore the previous level for that item. Preview the project and session together to check which instructions fit.

For comparisons, choose **Required terms**, **Comparison subject** or **Both** to try the v1.50 options. Expand a written Korean example in the budget table before you choose. Examples are displayed locally and never added to the prompt.

Use **Comparison subject** when switching viewpoints. It cannot guarantee the output order. State which attribute comes first and whether the list order is mandatory.

Open **Compare instruction budgets** before choosing a comparison instruction. Each row shows whether it fits, which rules the draft would lose, how many glossary entries would be omitted and the budget needed for all eligible instructions. Choosing a row changes only the draft instruction.

Expand **Ordering three items** in the budget preview to see how the same terms can follow either two position constraints or an explicit list order.

Open **Numbers and the comparison subject** and select **Switch the subject**. The direction changes, each class keeps its own applicant count and the two capacities remain equal. This written example leaves your settings unchanged.

![Natural Korean settings in DeepSeek Harness](docs/images/settings-en.png)

| Preset | Tone | Response length | Document type |
| --- | --- | --- | --- |
| Natural | Automatic | Automatic | General |
| Friendly conversation | Polite conversational | Automatic | General |
| Concise development | Automatic | Concise | Development |
| Professional business | Formal polite | Automatic | Business |
| Natural writing | Automatic | Detailed | Writing |

A preset changes only these three defaults. Your personal instructions, glossary, and project overrides stay in place. Choose **Reload** to discard an unsaved draft. **Load previous settings** opens the last saved backup for review. Apply it to create a new revision.

After updating, open **Import settings** to check an older JSON archive against the installed rules. Review excluded settings and affected scopes. **Replace draft** only changes the editor. Choose **Apply settings** to save.

## Customize a project

Under **Advanced settings**, open **Projects, sessions and profiles**. Add the absolute path to a project and choose a profile or set individual rules. For example, keep `Codex` untranslated and use a preferred Korean term for `Repository`. By default, the plugin includes the entire glossary only if it fits. Choose **Style rules first** to protect writing guidance or **Important terms first** to fit whole entries in priority order. Preview omitted entries, lost rules and the extra budget before saving.

Before saving, expand an affected scope to compare saved and proposed rules. Switch to the subagent to preview delegation with a top-level parent. The extra budget estimate covers all eligible instructions.

To see which settings took effect, run these commands in chat.

| Command | What it shows |
| --- | --- |
| `/natural-korean detail` | Selected and omitted instructions |
| `/natural-korean cost` | Estimated prompt cost by rule |
| `/natural-korean sources` | Where the active settings came from |

These commands rebuild the current prompt. They cannot confirm whether the model followed it.

## Privacy and cost

The plugin does not collect chat transcripts. Selected instructions and glossary terms can reach your model provider through the host prompt. Keep secrets out of settings and backups. The instructions count toward input usage.

## Remove

```sh
dsh plugin --profile web remove dsh-natural-korean
```

## Documentation

See [Contributing](https://github.com/0disoft/dsh-natural-korean/blob/main/CONTRIBUTING.md) for the English writing guidelines and release process.

[Getting started and troubleshooting](docs/getting-started.md) · [Configuration and migration](docs/migration.md) · [Architecture](docs/architecture.md) · [Verification](docs/verification.md) · [Upstream projects](docs/upstream.md) · [Changelog](CHANGELOG.md) · [MIT license](LICENSE)
