# Architecture index

The master design is the Phase 0 Architecture Blueprint v1.1 and the Workstream 2 Engineering Plan (corrections C1 to C9, accepted 2026-11-29). Both are kept as living documents outside this repository for now; exporting them here is a later documentation task.

- Blueprint v1.1: https://claude.ai/artifact/LeqzU3MzbCmJtX9W3xkWBH
- Workstream 2 plan: https://claude.ai/artifact/JAPrWF19doFa5Z87tU6BpE

Where the two differ, the Workstream 2 plan wins. Decisions are recorded in [../adr/](../adr/README.md). Versions and their justification: [dependency-selection.md](./dependency-selection.md).

## Module dependency rule

Modules may depend only on the earlier, explicitly authorised foundational modules in the matrix below, through their public entry point. Nothing may depend on a later module and cycles are forbidden. `.dependency-cruiser.cjs` generates its rules from this matrix; `pnpm boundaries` enforces it once source exists.

| Module                  | May depend on                                       |
| ----------------------- | --------------------------------------------------- |
| Kernel                  | nothing                                             |
| Identity                | Kernel                                              |
| Workspaces              | Identity, Kernel                                    |
| Audit                   | Kernel                                              |
| Entitlements Core       | Workspaces, Kernel                                  |
| Jobs                    | Kernel                                              |
| Assets                  | Workspaces, Entitlements Core, Jobs, Audit, Kernel  |
| Projects                | Workspaces, Assets, Entitlements Core, Jobs, Kernel |
| Sharing                 | Workspaces, Projects, Assets, Kernel                |
| Entitlements Commercial | Entitlements Core, Kernel                           |
| Billing                 | Entitlements Commercial, Workspaces, Audit, Kernel  |
| Admin, Notifications    | any module, through its public interface            |

(The Kernel is added to each row because the plan states the Kernel holds what every module needs.)

## Package boundaries

`audio-core` and `project-format` import nothing from this repository and no dependency; `testing` never imports application source; nothing imports `spikes/`. These packages do not exist yet and are created by the batch that first needs them.

## Testing conventions

`*.test.ts` unit (no I/O, runs now); `*.int.test.ts` real PostgreSQL and S3-compatible store (from Batch 1); `*.prop.test.ts` property-based (when fast-check is first needed). Time, randomness and identifiers are injected. Coverage is informational; no percentage is a quality target.
