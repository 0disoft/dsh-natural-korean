# Getting started

[한국어](getting-started.ko.md)

Install Node.js 22.18 or later, pnpm and DeepSeek Harness 0.2.2-rc.5 or later. Make sure the host can find Node.js and pnpm on its PATH. Follow the [installation instructions](../README.md#install) for the web profile.

## Check the defaults

Default Korean instructions are on after installation. You only need to save changes. Settings shows the global document or your unsaved draft. The budget covers plugin instructions, not the entire conversation.

Run `/natural-korean` in the relevant chat. A missing section can indicate a full prompt replacement. Check for duplicate registrations if the section appears more than once, or review prompt edits if the text differs. Local assembly cannot prove delivery or model compliance.

## Try a preset

1. Restart DeepSeek Harness. Open the account menu and select **Settings → Natural Korean**. Choose your interface language. The browser remembers this preference. Apply changes before closing Settings.
2. Leave **Enable Korean instructions** checked. Compare **Friendly conversation** with **Professional business**. The examples are prewritten, so switching presets costs no model tokens.
3. Select **Apply settings**. Run `/natural-korean` in a new chat to inspect the assembled instructions.
4. To try a live response, ask the model to announce ten minutes of downtime starting at 10 a.m. tomorrow. The normal model usage charges apply.

| Preset | Example notice |
| --- | --- |
| Friendly conversation | 내일 오전 10시부터 10분 동안 서버를 점검해요. 그동안은 접속할 수 없어요. |
| Concise development | 내일 10:00~10:10 서버 점검으로 접속 불가 |
| Professional business | 내일 오전 10시부터 10분간 서버 점검으로 접속이 중단됩니다. |

The personal instructions field edits only the global item with ID `personal`. Clearing it leaves other items intact. Use the shortcuts at the top to compare wording and budgets, select a scope or review changes. To set priorities and delegation, go to **2. Choose where it applies → Projects, sessions and profiles** and select the default scope.

## Compare a project or session

In **Preview instructions**, choose a project or session and select its name under **Compare instructions by scope**. Review a candidate to see rule and glossary changes. **Close comparison** discards the preview. **Apply to draft** changes only the named scope. Review affected contexts and save as usual. A session can override a project, and a missing parent falls back to local settings.

In the glossary editor, select **Show omitted terms only** to find terms that exceed the budget. Choose the priority policy to keep important entries first. Scope previews show the source of inherited terms.

If a session replaces its parent scope, only the session is available for comparison. Inheriting one option removes just its override. Clearing inherited instructions blocks the entire list.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| The plugin is missing | Check that you installed it in the active profile. Restart the host and open Plugins. |
| Apply settings is unavailable | Wait for validation, check for unsaved changes and inspect any error in Configuration (JSON). |
| The tone stays the same | Check temporary defaults and use `/natural-korean sources` to find project, task or session overrides. |
| The glossary is missing | Run `/natural-korean cost`. Choose Important terms first for partial inclusion, shorten the list or increase the budget shown in the preview. |
| The assembled text differs from the preview | Check other style plugins and any full-prompt replacement. |
| A saved change needs to be undone | Load the previous settings and apply them. For a different package version, see [migration](migration.md). |

## Privacy

Selected instructions and glossary entries become part of the prompt sent to the model provider. Keep credentials out of configuration files and protect both the current and previous documents. Review the sharing preview before exporting a profile.

## Cost

The default limits are 120 for light mode, 280 for standard and 500 for detailed. Flash estimates combine measured fixed instructions with conservative estimates for user input. For other models, select UTF-8 bytes and adjust the budget accordingly. These limits cover the plugin’s instructions only.
