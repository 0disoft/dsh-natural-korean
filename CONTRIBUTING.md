# Contributing to Natural Korean

Write commit subjects and bodies, pull requests, release notes, code comments and default documentation in English. Keep language-specific content in its target language. Korean examples, prompt rules, test fixtures and translated documentation belong in this category.

## Before submitting

1. Use Node.js 22.18 or newer and install dependencies with `npm ci`.
2. Run `npm test`. For changes to settings, also run the [browser checks](docs/verification.md).
3. Keep all six READMEs in sync. Preserve command blocks, URLs and file names. Match the interface labels in each language.
4. Explain the user-visible change and what you verified. State whether a writing change was evaluated on actual model output.

## Releases

Update the package and lockfile versions together. For a minor release, record the previous minor's original commit in `scripts/versions.json` and run the [migration checks](docs/verification.md) with full Git history. Review the [upstream projects](docs/upstream.md) and the package contents before tagging.

Pushing a matching version tag such as `v1.34.0` publishes to npm through GitHub Actions. Check the registry archive against the tested package before attaching it to the GitHub release. Keep release notes in English and preserve published tags.
