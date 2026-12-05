# Architecture index

The master architecture is kept in this repository as version-controlled Markdown, independent of any hosted document.

| File                                                       | What it is                                                                                  |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| [accepted-clarifications.md](./accepted-clarifications.md) | The owner's accepted corrections C1 to C9 and the seven accepted clarifications, verbatim   |
| [workstream-2-plan.md](./workstream-2-plan.md)             | Workstream 2 Engineering Plan and Blueprint Corrections (applies C1 to C9, spikes, batches) |
| [blueprint-v1.1.md](./blueprint-v1.1.md)                   | Phase 0 Architecture Blueprint v1.1 (conditionally approved master design)                  |
| [dependency-selection.md](./dependency-selection.md)       | Toolchain versions and their justification                                                  |
| [licences.md](./licences.md)                               | Licence exceptions among development dependencies                                           |
| [../adr/](../adr/README.md)                                | Architecture decision records                                                               |

## Precedence

When documents disagree, the higher one wins:

1. [accepted-clarifications.md](./accepted-clarifications.md): the owner's accepted corrections and clarifications (and any later written instruction from the owner).
2. [workstream-2-plan.md](./workstream-2-plan.md): states which v1.1 sections each correction supersedes.
3. [blueprint-v1.1.md](./blueprint-v1.1.md).
4. v1.0 of the blueprint: superseded in full by v1.1 and not kept.

The next consolidated blueprint revision (v1.2) has not been written. Until it is, read v1.1 together with the plan. One wording rule overrides both documents (clarification 5): modules may depend on authorised earlier foundational modules, never later ones, and the explicit matrix below is what is enforced.

## Provenance of the copies

`blueprint-v1.1.md` and `workstream-2-plan.md` were exported unchanged from the original documents (Claude Docs, 2026-12-03) using the document service's Markdown export. Not recreated from memory. Integrity:

| File                 | Bytes | SHA-256                                                            |
| -------------------- | ----- | ------------------------------------------------------------------ |
| blueprint-v1.1.md    | 86307 | `b7d93612419a1d49d7e1d36637b6ac6d238f4eb241f4c852b7bb0756dbd027a7` |
| workstream-2-plan.md | 81230 | `3d78c1358d980604146b8c9f30994ffa4d12a10c5f38e027da63644307b22754` |

Known limitations of the export (the originals are unchanged):

- **Diagrams were not exported.** The export replaces each embedded diagram with a text placeholder: two in v1.1 (system architecture, line 198; roadmap, line 704) and one in the plan (corrected roadmap dependencies, line 80). The tables beside them carry the same content (the plan says its roadmap diagram is drawn from its table). Original diagrams: v1.1 https://claude.ai/artifact/LeqzU3MzbCmJtX9W3xkWBH and plan https://claude.ai/artifact/JAPrWF19doFa5Z87tU6BpE.
- **Original PDFs are not included because none were available** in the build environment. If you have them, please supply: `Dimts Phase 0 Architecture Blueprint v1.1.pdf` and `Dimts Workstream 2 Engineering Plan and Blueprint Corrections.pdf` (the exact names the document service uses for its PDF export). The only PDF received was `Dimts_Africa_Blueprint_Payments_Currency_Cancellation_Claude_Code_v3.pdf`, your earlier requirements document, which is a different document and is not part of this set.
- A date and an author mention in each header are kept as plain text.
- The plan's own text still says "Dependencies only point down this table" in C2; clarification 5 corrects the wording as described above.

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
