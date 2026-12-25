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

### Verify a published release

Starting with v1.68.0, only the first run of a new tag push can publish. The separate read-only job compares npm metadata and the unmodified tarball URL with the SHA-512 integrity of the tested build. It then installs the exact version in a temporary Harness profile with an empty store and checks the installed manifest.

If npm accepted the release but verification failed, rerun the failed job or dispatch the workflow on the same v1.68.0 or newer release tag. The verifier rebuilds the tag when no original digest is available. Check build reproducibility if that digest differs. If publication itself failed, investigate the publish log first. A rerun cannot publish a missing version.

The job summary distinguishes a pending market update from an unavailable index. Neither blocks a verified npm install. This checks one runner's registry route. Other caches can refresh later.
