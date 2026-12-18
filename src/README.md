# Runtime entry points

- Start with `index.ts` for the package API and `plugin/register.ts` for host integration.
- Follow `v1/execution.ts` to trace scope resolution, delegation and fallback. The [architecture guide](../docs/architecture.md) describes planning and validation.
- Rule metadata lives in `rules/registry.ts`. The corresponding prompt text lives in the top-level `rules/` directory.
- The CLI in `diagnostics/cli.ts` uses the same planner as the runtime. Legacy implementations are retained for migration tests.
