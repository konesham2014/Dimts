# Licence exceptions among development dependencies

Status: **provisionally retained for development tooling only. This is not legal clearance.** "Development-only" describes how the packages are used today (installed to build, lint and test; nothing here ships to users), not whether a licence applies. A licence applies to whoever receives the software, and a development tool can still impose conditions on how it is used, modified or redistributed. This record has not been reviewed by a lawyer; confirm with qualified counsel before any commercial release (blueprint item L-series legal checks).

Scope: the plan's permissive list is MIT, Apache-2.0, BSD and ISC. The dependency tree at Batch 0 (191 packages, no production dependency) contains these exceptions. The summaries below are plain-language readings of well-known licence terms, not the licences themselves; the authoritative text is each licence and each package's `LICENSE` file.

| Licence       | Packages (version)                                                                                                   | Reaches us through           | In what we ship?                                            |
| ------------- | -------------------------------------------------------------------------------------------------------------------- | ---------------------------- | ----------------------------------------------------------- |
| MPL-2.0       | lightningcss 1.33.0 and its platform binary package                                                                  | vite (a Vitest peer)         | No. Vite is a dev/test tool and no application is built yet |
| Artistic-2.0  | binaryextensions 6.11.0, editions 6.22.0, istextorbinary 9.5.0, textextensions 6.11.0, version-range 4.15.0          | secretlint                   | No                                                          |
| PSF-2.0       | argparse 3.0.4                                                                                                       | secretlint (through js-yaml) | No                                                          |
| BlueOak-1.0.0 | minimatch 11.0.9 and @isaacs/nonrecursive-glob-match 1.1.0 (via eslint); graceful-fs 4.2.12 (via dependency-cruiser) | eslint, dependency-cruiser   | No                                                          |

## Obligations, as understood

- **MPL-2.0 (weak, file-level copyleft).** If you distribute the MPL-covered files, in source or binary form, you must make the source of those files available under the MPL and keep notices; changes you make to those files are covered by it. Larger works that merely use or combine with them are not covered. Using the tool internally and not modifying or redistributing it triggers no source-sharing step. If any MPL code were ever bundled into shipped output, the exact obligations would need checking at that time.
- **Artistic-2.0.** Permits use and redistribution with conditions: preserve copyright and licence notices, and if you distribute a modified version, document the changes and not misrepresent it as the original. Not copyleft over larger works. No redistribution by us today.
- **PSF-2.0.** Permissive: use, copy and redistribute allowed provided the copyright notice and licence text are retained. No redistribution by us today.
- **BlueOak-1.0.0.** Permissive: requires giving recipients the licence terms and required notices when you distribute. No redistribution by us today.

## Redistribution check

- No tooling package is bundled into application output, because no application exists in Batch 0.
- The ZIP of this repository does not contain `node_modules`; it contains only our own files and a lockfile that names (does not include) these packages.
- Redistribution obligations are therefore not triggered by the repository itself, **as far as this static review can tell**. They must be re-checked when the first build artefact, container image or SBOM is produced (planned Batch 3), when a bundler starts emitting third-party code, and if any of these packages ever becomes a production dependency.

## Follow-up (not done in Batch 0)

1. Add an automated licence scan with a written allow-list (Batch 3), failing on any unlisted licence.
2. Record owner approval or rejection of each exception in the table above.
3. Seek legal review before the first commercial release.
