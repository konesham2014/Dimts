# Dimts Workstream 2 Engineering Plan and Blueprint Corrections

Nov 27, 2026 · @Senait

## 1. Status and relation to v1.1

This document does two things: it applies the nine targeted corrections to the conditionally approved v1.1 blueprint, and it gives the executable plan for Workstream 2 (engineering foundation and feasibility spikes). It is preparation only. No code, no installs, no ZIP, and the original prototype is untouched. **Nothing here starts implementation; Batch 0 waits for your explicit authorization (section 11).**

v1.1 is not rewritten. Each correction below states exactly which v1.1 sections it **supersedes**, so the two documents read as one: where this document and v1.1 differ, this document wins, and the next consolidated revision (v1.2) folds the changes in. Tags are unchanged from v1.1: \[A\] approved, \[P\] provisional, \[S\] assumption, \[X\] needs experiment, \[L\] needs legal or commercial verification.

| Correction | Topic | Supersedes in v1.1 |
| --- | --- | --- |
| C1 | Assets, quotas and Entitlements ordering | Sections 10, 18, 27 |
| C2 | Jobs and Projects ordering | Sections 10, 12, 27 |
| C3 | Roadmap table, parallel work and diagram agree | Section 27 |
| C4 | Provisional availability, RTO and RPO | Sections 7 (NFR-12, NFR-13), 21 |
| C5 | Render compatibility: exactness and tolerances | Sections 7 (NFR-8), 14, 20 |
| C6 | WCAG 2.2 AA target | Sections 7 (NFR-15), 24, 29 (D9 closed) |
| C7 | Lyrics and arrangement markers in launch scope | Sections 4, 6 (FR-11) |
| C8 | Which open decisions block what | Sections 29, 30 |
| C9 | Prototype stays unchanged | Section 28 (restated) |

## 2. Corrections C1 to C3: module ordering and roadmap consistency

v1.1 had Assets in workstream 3 needing quotas that Entitlements only delivered in workstream 9, and a Jobs module allowed to call Projects, which arrives in workstream 8. The fix for both is the same idea: **split by stability**. The part that other modules need early (a small contract) is built early; the part that changes with the business (plans, projects) is built later and plugs into it.

### C1. Entitlements split into Core and Commercial

| Part | Contains | Workstream | Depends on |
| --- | --- | --- | --- |
| **Entitlements Core** | The `LimitSource` contract (what is this workspace allowed?), the reservation ledger (reserve, settle, release, idempotent by key), usage counters split into persistent quotas and resettable counters, the reconciliation job skeleton, and server-side enforcement helpers | 3 | Kernel, Workspaces |
| **Entitlements Commercial** | Plan catalogue and plan-to-capability data (no values fixed), subscription-driven `LimitSource`, plan overrides, grace and downgrade rules | 9 | Entitlements Core, Billing |

In workstream 3 the Assets module reserves and enforces storage through Entitlements Core against a **static development `LimitSource`**: limits come from environment configuration, are clearly labelled non-commercial, and contain placeholder values only. Workstream 9 swaps in the plan-backed source without changing Assets. This keeps quota enforcement real from the first upload (reservation, release on failure, drift reconciliation all tested in workstream 3) while pricing, plans and billing stay open.

### C2. Jobs is generic infrastructure; modules register their own handlers

Jobs must not know about Projects. It becomes a small, domain-free module: queue wrapper over pg-boss, transactional outbox, idempotency keys, retry and dead-letter policy, per-queue concurrency limits, and a **handler registry**. Each module registers handlers for its own job types: Assets registers validation, hash verification, upload expiry and quota reconciliation in workstream 3; Projects registers server-side render and export handlers in workstream 8. Job payloads carry opaque references (an id and a workspace id); the owning handler validates them. Job result tables have no foreign keys into domain tables.

A new shared **Kernel** holds what every module needs and owns no business data: the bounded pool, transaction helper, tenant-context setter, configuration, ids, error types and the audit writer interface.

| Module | May depend on | Workstream |
| --- | --- | --- |
| Kernel | nothing | 2 (skeleton), 3 |
| Identity | Kernel | 3 |
| Workspaces | Identity, Kernel | 3 |
| Audit | Kernel | 3 |
| Entitlements Core | Workspaces, Kernel | 3 |
| Jobs | Kernel | 3 |
| Assets | Workspaces, Entitlements Core, Jobs, Audit | 3 |
| Projects | Workspaces, Assets, Entitlements Core, Jobs | 8 |
| Sharing | Workspaces, Projects, Assets | 8 |
| Entitlements Commercial | Entitlements Core | 9 |
| Billing | Entitlements Commercial, Workspaces, Audit | 9 |
| Admin, Notifications | any module through its public interface | 9 |

Dependencies only point **down this table**; the CI boundary checker (batch 3) fails any upward or circular import. A module that needs to react to another module's event uses a registered handler or an outbox event, never an import in the other direction.

### C3. Roadmap table, parallel work and diagram now agree

v1.1 contradicted itself in four places: the table said workstream 9 waits for 8 although billing needs only 3; workstream 4 listed 3 as a dependency although recording and the engine do not need accounts; the text said 6 and 7 may overlap 5 while the table implied strict order; and the diagram showed five gates in strict sequence while the table gave every workstream its own gate and drew workstream 8 after 6 and 7. The corrected dependencies are below, and the diagram is redrawn from the same table.

| # | Hard dependencies | May run in parallel with | Notes |
| --- | --- | --- | --- |
| 1 | none | none | Ends when D1 to D5 are answered or explicitly deferred (C8) |
| 2 | 1 | none | Database spikes (G, H, I) are the only part workstream 3 needs |
| 3 | 2 (database spikes only) | 4 | Does not wait for audio spikes |
| 4 | 2 (audio spikes A to D, F) | 3 | Uploading takes to the cloud is an integration test added when 3 passes |
| 5 | 4 | 3, 9 | Needs the engine and recorder |
| 6 | 5 | 7, 8, 9 | Engine-level music code may start after 4; the piano roll needs the studio shell |
| 7 | 4, and spike E for pitch | 5, 6, 8, 9 | Mastering has no dependency on pitch; pitch correction is a go or no-go from spike E |
| 8 | 3, 5 | 6, 7, 9 | Needs Projects, Assets and the project format as settled by the editing UI |
| 9 | 3 (Entitlements Core) | 4 to 8 | Quota integration with sync is tested when 8 passes |
| 10 | 5, 6, 7, 8, 9 | none | Verification of everything built |
| 11 | 10 | none |  |
| 12 to 16 | 11, plus the legal items listed in v1.1 | each other only after its own blueprint section |  |

Every workstream keeps its **own acceptance gate**. Three of them are also **milestone gates**: M1 feasibility (end of workstream 2), M2 beta readiness (end of 10), M3 public launch (end of 11).

&#91;embedded content: corrected roadmap dependencies · workstreams 1 to 16\]

The diagram is drawn from the table above, so the two cannot disagree. It replaces the v1.1 roadmap diagram.

## 3. Corrections C4 to C9: objectives, rendering, accessibility, scope, decisions

### C4. Provisional availability, recovery time and recovery point objectives

These are **provisional \[P\]\[X\]**: starting targets chosen so there is something to build, monitor and drill against. They are not promises to customers and no SLA is offered on them. They are adjusted by measurement and restore drills; the first drill must happen before M2.

| Component | Availability (monthly) | RPO (data you may lose) | RTO (time to restore) | Notes |
| --- | --- | --- | --- | --- |
| Recording and local editing | Not a server objective | Zero for locally captured audio (section 16 of v1.1) | Not applicable | Works with no server |
| API: sign-in, sync, sharing, billing | 99.5%, about 3.6 hours of downtime a month | See database | Within 4 hours for a single-component failure | Measured by external synthetic checks of sign-in, a sync call and a signed-URL request |
| Public share playback | 99.5% | Not applicable | 4 hours | Measured separately from the API |
| PostgreSQL | Part of API figure | 15 minutes, from point-in-time recovery | 4 hours to a new instance from backup | Needs hosting that provides continuous archiving \[L\] |
| Object storage (assets) | Part of API figure | Zero for acknowledged uploads, relying on the provider's stated durability \[L\]; second-location copy lags by at most 24 hours | 24 hours to read from the second location | Assets are immutable, so partial loss is detectable by hash |
| Payment events | Not applicable | Zero events lost: provider retries plus reconciliation | Backlog cleared within 24 hours | Reconciliation job is the safety net |
| Whole-environment loss (provider or region) | Not promised | As the rows above | 72 hours to rebuild in another account | Depends on D4; rebuild from repository plus backups |

**Rules.** (1) A public beta does not start until these figures are written into the runbooks, monitored, and one full restore drill has passed against them. (2) After each drill the measured time and data loss replace the provisional figure if they differ; a target the drill cannot meet is lowered, never left aspirational. (3) The figures are quoted externally only after two successful drills and a period of real monitoring. (4) Local development and spikes are not subject to these objectives.

### C5. Rendering compatibility: exact where possible, justified tolerance where not

Two tiers, chosen **per algorithm**, never globally and never silently.

**Tier 1, bit-exact.** The same project, engine version and canonical PCM inputs produce identical output samples on every supported runtime. This is the default goal and the one to try first. Techniques: arithmetic uses only IEEE-754 operations whose results the language specifies exactly (add, subtract, multiply, divide, square root, single-precision rounding); the core implements its own sine, exponent and logarithm routines instead of calling `Math` functions whose last-bit results differ between engines; no fused operations, no unseeded randomness, fixed evaluation order; output does not depend on block size (rendering in 128, 256 or 4096-sample blocks gives identical samples).

**Tier 2, toleranced equivalence.** Used only where exactness is not achievable, for example a WebAssembly module or a third-party library whose result legitimately differs, or a runtime where spike D shows a difference. Each Tier 2 algorithm carries a written justification and a numeric tolerance in its own test:

| Measure | Provisional tolerance \[P\]\[X\] | Justification |
| --- | --- | --- |
| Peak sample difference, linear stages | At most 1 least significant bit of the 24-bit export, about -138 dBFS | Below the resolution of the highest-quality shipped format |
| Peak sample difference, recursive stages (filters, dynamics) | Set per algorithm from measured spike D data, never looser than -96 dBFS | -96 dBFS is the noise floor of 16-bit dithered export; anything above it could become audible |
| Integrated loudness difference | At most 0.05 LU | Under the typical metering resolution and well below audibility |
| True-peak difference | At most 0.1 dB | Prevents a limiter decision from flipping |
| Spectral residual (null test) | Reported on every run; no energy above the stated floor in any band | Catches differences a peak number hides |

These numbers are **starting points**; spike D replaces them with measured and justified values, recorded in an ADR.

**What is compared.** Compatibility is defined on the **rendered PCM**. Lossy files are decoded **once, at import**, into a canonical lossless asset, so a renderer never re-decodes MP3 or AAC; encoded export bytes (MP3, for example) are not compared, because encoders legitimately vary, but the PCM fed to the encoder is.

**Never silently accept an audible regression.** (1) Released algorithm versions are frozen: any change to their output fails the golden-corpus test. (2) An intended change ships as a **new algorithm version** with a changelog entry and a blind A/B listening check by a named reviewer on the fixed listening set. (3) A tolerance is never loosened in the same change as an algorithm edit, and loosening needs an ADR with before-and-after measurements. (4) Any non-bit-exact difference prints its null-test residual so a person can listen to it. (5) A failing comparison blocks release; it cannot be waived by editing the expected file.

### C6. Accessibility: WCAG 2.2 level AA as the engineering target

WCAG 2.2 AA is the **engineering target**, not a conformance claim; "supports WCAG 2.2 AA" is said publicly only for flows that have passed audit, with known gaps published. Decision D9 is closed. The new success criteria in 2.2 shape the studio directly:

| Concern | Design requirement |
| --- | --- |
| Dragging (2.5.7) | Every drag in the timeline, waveform and piano roll has a single-pointer or keyboard alternative: numeric start and length fields, nudge commands, move-to-position dialogs |
| Target size (2.5.8) | Controls at least 24 by 24 CSS pixels, including waveform handles and piano-roll note edges, or an equivalent alternative |
| Focus (2.4.11, 2.4.7) | Focus is visible and never hidden behind sticky transport bars or panels |
| Keyboard (2.1.1, 2.1.4) | Every editing and transport command works from the keyboard; single-key shortcuts can be turned off or remapped |
| Authentication (3.3.8) | Sign-in and MFA allow paste and password managers; no puzzle or memory test |
| Redundant entry (3.3.7) and consistent help (3.2.6) | Forms do not ask twice for the same information in one flow; help sits in the same place on each screen |
| Contrast (1.4.3, 1.4.11) | Text 4.5 to 1; waveform, playhead, meters and focus rings 3 to 1 against their background |
| Reflow and zoom (1.4.10, 1.4.4) | Studio panels reflow at 320 CSS pixels wide in the alternative views below; the timeline is not assumed exempt |
| Language (3.1.2) | Text marked as English, Amharic or Tigrinya; Ethiopic fonts verified |

**Accessible alternatives for custom audio editors.** The canvas timeline, waveform and piano roll are visual surfaces; each ships with a non-visual equivalent built from ordinary HTML controls:

1. **Structured list views**: tracks and clips as a navigable list with start, length, gain and fades; notes as a table (pitch name, start in bars and beats, length, velocity). Every field is editable and every change is applied to the same document.
2. **Command palette and keyboard model**: move playhead by beat, bar, second or marker; select by range; split, trim, nudge, delete; documented and remappable.
3. **Spoken state**: polite live-region announcements for recording state, saved or sync state, clipping warnings and errors; never per-frame meter chatter. Levels are available as peak values on request.
4. **Step input** in the piano roll (type a note name and length) so music can be written without timed or pointer-based input.
5. **Record without timing gestures**: recording starts and stops from buttons with countdown and audible and visible cues.
6. **Reduced motion and no flashing**: waveform animation and meters respect the user's reduced-motion setting.

Verification: automated checks in the browser test suite on every pull request; a manual keyboard-only pass and a screen-reader pass (a free screen reader on a computer and the phone's own screen reader) before M2; exceptions listed with their reason. Interactions that are inherently real-time (playing a live instrument) are documented as exceptions with the step-input alternative.

### C7. Lyrics and arrangement markers move into launch scope

FR-11 changes from *evaluated* to **launch-critical**. The scope is deliberately small.

| In launch scope | Deferred |
| --- | --- |
| Lyrics text per project, organised by section, any of English, Amharic, Tigrinya in one project, with a language tag per section | Time-synchronised lyrics (karaoke style) |
| Section markers on the timeline: intro, verse, chorus, bridge, outro and custom names, with colour | Chord charts and chord detection |
| Create, rename, move, resize, delete sections; jump to and loop a section | Rhyme and syllable tools, AI lyric help |
| An arrangement list that shows section order and lets the user reorder sections | Automatic arrangement suggestions |
| Lyrics and sections stored in the project format from version 1 | Collaborative line-level lyric merge (conflicts keep both versions whole) |
| Plain-text lyrics export; lyrics included in the portable package | Publishing lyrics to Zema or any catalogue |

Because the compatibility promise starts at the first released format, the `lyrics` and `sections` fields are part of project format version 1 even before the full UI exists. They are tested for Ethiopic script round trips, undo and redo, and sync conflicts. D7 no longer lists lyrics.

### C8. Which open decisions block what

An open decision blocks **only the activity that depends on it**. It never stops isolated local engineering or feasibility experiments, which use synthetic data and no real money or users.

| Open decision | Blocks | Does not block |
| --- | --- | --- |
| D1 team size | Committing dates and the size of the launch cut | Batches 0 to 3, all spikes |
| D2 infrastructure budget | Buying devices or services, any paid hosting | Everything local |
| D3 legal entity | Provider onboarding, contracts, hosting in a company name, public terms, accepting real money | Local development, sandbox-style simulated payments |
| D4 hosting and region | Staging or production deployment, storing any real user data | Local containers, spikes, schema design |
| D5 payment eligibility | Live checkout and production billing | Billing logic against a simulated provider |
| D6 prices and limits | Publishing prices or real plan limits | Entitlement mechanisms with placeholder limits |
| D7 launch cut for pitch features | Building the full pitch UI | Spike E and pitch research |
| D8 reference devices | Quoting any performance or crash figure as a result | Running the spikes on whatever hardware exists, and labelling the results as such |
| D10 customer validation | Persona-dependent claims and the M2 gate | All engineering batches |
| L1 to L13 legal items | The related shipped or hosted feature (for example FFmpeg in a deployed service, bundled samples) | Using test signals and local tools |

### C9. The prototype stays unchanged

The existing prototype and its ZIP are **read-only references**. The new foundation lives in a separate repository directory. Anything ported is read from the prototype and re-implemented, never edited in place, and is recorded in a **port ledger** (source file, what was taken, what independent check it passed). Nothing in the prototype is moved, renamed or deleted.

## 4. A. Repository foundation

The foundation is deliberately minimal: only what batches 0 to 6 need. A package or app is created in the batch that first uses it, never earlier. Your development machine runs Windows (the earlier install log shows it), so every choice below is checked against Windows first.

### Exact proposed structure

```text
dimts/
  package.json  pnpm-workspace.yaml  .npmrc  .nvmrc  .gitignore  .editorconfig
  tsconfig.base.json  eslint.config.js  vitest.workspace.ts  .dependency-cruiser.cjs
  apps/
    api/                    Fastify; src/kernel/ first, modules/ added per workstream
    worker/                 pg-boss runner (batch 6)
  packages/
    config/                 shared TypeScript, lint and test configuration only
    testing/                database and storage harness, fixtures, fault-injection helpers
    audio-core/             pure DSP; created in batch 4a, extended in 4b
    project-format/         formatVersion, schema and migrations skeleton; batch 5
  spikes/                   throwaway experiments A to F, G to I; never imported by apps or packages
    a-worklet/  b-opfs-recorder/  c-dsp-budget/  d-determinism/  e-pitch/  f-latency/
  infra/
    compose/                local PostgreSQL and S3-compatible store, role setup SQL
    ci/                     workflow helpers
  docs/
    adr/  architecture/  spikes/  onboarding/  port-ledger.md
  scripts/                  repository scripts (verify, setup check)
```

**Deliberately not created in workstream 2:** the studio application (a minimal harness inside each spike is enough), marketing site, admin app, UI component package, i18n package, `audio-web` and `audio-node` adapters (spikes A, B, D hold prototypes; the packages are created at workstream 4), sync protocol and API contract packages (workstream 8 and 3), and anything for streaming, marketplace, royalties, native clients or AI services.

### Package dependency boundaries

| From | May import | Must never import |
| --- | --- | --- |
| `audio-core` | Nothing from this repository; only language built-ins | Any DOM or Node API, any other package, any app |
| `project-format` | Nothing from this repository | `audio-core`, any app, database code |
| `testing` | `config` | Any app source (it supplies harnesses, apps import it in tests only) |
| `apps/api` kernel | `config` | Domain modules |
| `apps/api` modules | Kernel and the modules listed in section 2, C2, by public entry point only | Another module's internals; anything upward in the table |
| `apps/worker` | `audio-core` (later), kernel, job contracts | API module internals |
| `spikes/*` | Any package | Imported by anything |

Enforcement is by **dependency-cruiser** (to be licence-checked in batch 3) with the rules above written as configuration, plus a compile-time guard: `audio-core` and `project-format` are compiled **without** the DOM or Node type libraries, so using a browser or Node API fails the build.

### Runtime and dependency version selection criteria

No versions are chosen here; they are chosen and pinned in batch 0 against these criteria.

| Subject | Criteria |
| --- | --- |
| Node.js | An active long-term-support release with at least 12 months of support left at selection; pinned in `.nvmrc` and `engines`; same version in CI and the container image |
| PostgreSQL | A currently supported major version offered by the hosting candidates (D4 open), so local and production match; row-level security and the `SET LOCAL` pattern must behave identically |
| TypeScript, Vitest, Fastify, Drizzle, pg-boss, React, Vite | Current stable release lines; pre-release and "latest" tags refused; each upgrade a separate reviewed change |
| Any dependency | Permissive licence (MIT, Apache-2.0, BSD, ISC) or an explicit approval; released within the last 12 months; more than one maintainer or a credible successor; no open critical advisory; **installs on Windows without a compiler** (no node-gyp build, which broke the prototype's first install); no install scripts, or scripts reviewed and allow-listed; size and transitive count recorded |
| Lockfile | Committed; exact versions; CI installs with the frozen lockfile |
| Package manager | pnpm through Corepack, version pinned; install scripts of dependencies off by default with a short allow-list |

### Development prerequisites

Windows 10 or 11, Git, Node (pinned version) with Corepack, pnpm, and a container runtime for the local services. Docker Desktop is the default but needs virtualization and enough memory; if the machine cannot run it comfortably, the fallback is a native PostgreSQL install plus a single-binary S3-compatible server, behind the same environment variables. A setup check script reports every missing prerequisite in plain language. The onboarding guide targets a working environment from a clean machine; the time it takes is recorded.

### Local PostgreSQL and S3-compatible infrastructure

- **PostgreSQL**: official image at the pinned major, non-default host port, a named volume, and a bootstrap script creating three roles: a **migrator** that owns the schema, an **application** role that is not an owner, not a superuser and has no bypass of row-level security, and a **worker** role with the narrow rights from section 12 of v1.1.
- **Test isolation**: each test file works in its own database cloned from a migrated template, so tests never share rows and can run in parallel. An in-process Postgres such as PGlite may speed up pure unit tests but is **not** accepted for row-level security, pooling or queue tests, which need the real server.
- **S3-compatible store**: candidates are SeaweedFS, MinIO, Garage and S3Mock. The choice is made in batch 1 by a short **S3 contract test** (presigned upload and download, multipart, checksum headers, range reads, delete) run against each, and recorded as an ADR. Licence and current distribution terms of each candidate are verified first \[L\]; it is used for local and CI testing only and is not shipped. The same contract test is later run against the real hosting provider (D4) to catch behaviour differences.

### Environment separation

| Environment | Purpose | Created when |
| --- | --- | --- |
| local | Developer machine, containers | Batch 1 |
| test | Automated runs, ephemeral databases | Batch 1 |
| ci | GitHub Actions service containers | Batch 3 |
| staging, production | Real hosting | Only after D2, D3, D4 are decided; not created in workstream 2 |

Configuration comes **only** from environment variables with the prefix `DIMTS_`, validated against a schema at start-up; the process refuses to start on a missing or malformed value. Separate database names, bucket names and secrets per environment. A production start-up check **refuses** development shortcuts (the static development `LimitSource`, sample secrets, local storage). `.env.example` lists every variable with a harmless sample; real values never enter the repository.

### TypeScript configuration

One `tsconfig.base.json`: strict mode, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `verbatimModuleSyntax`, ES2022 target, ES modules, project references for packages, no path aliases (packages import each other by package name). Server projects use `NodeNext` resolution; browser projects use `Bundler` resolution. Type-only libraries are set per package so the audio core cannot see the DOM.

### Testing configuration

Vitest with a workspace file; three suffixes: `*.test.ts` (no I/O, fast), `*.int.test.ts` (real PostgreSQL and S3-compatible store), `*.prop.test.ts` (fast-check). Time, randomness and identifiers are injected, never read globally. Playwright joins when the first browser flow exists (batch 7, spike harness only until workstream 5). Coverage is reported for information; **no percentage is used as a quality target**, because the guarantees are proven by the named tests, not by line counts.

### CI and dependency-boundary enforcement

GitHub Actions, minimal permissions, third-party actions pinned by commit, no secrets exposed to pull requests from forks. Required checks on the main branch: frozen install, type check, lint, boundary check, unit tests, integration tests (service containers), licence scan, advisory scan, secret scan, build. One Windows job runs a clean install to catch compiler-dependent packages. The same checks run locally with one command (`pnpm verify`) so a failing CI can be reproduced.

### Security and licence scanning

| Concern | Tool class (candidates) | Gate |
| --- | --- | --- |
| Known vulnerable dependencies | Package-manager audit plus an advisory database scanner such as OSV-Scanner | Fail on high or critical, with a recorded exception process |
| Licences | A licence list tool against a written allow-list | Fail on an unlisted licence |
| Secrets | Gitleaks as pre-commit and in CI | Fail on any finding |
| Update proposals | Renovate or Dependabot | Weekly review; security fixes first |
| Supply chain record | CycloneDX software bill of materials generated per build | Stored with the build |
| Static analysis | The linter's security rules, CodeQL if the repository host offers it free | Warnings reviewed |

### Documentation and ADR structure

`docs/adr/NNNN-title.md` from a one-page template (status, date, context, options, decision, consequences, supersedes). ADR-001 to ADR-023 from v1.1 are imported as stubs in batch 0, then completed as each is exercised. `docs/spikes/<id>/` holds the plan, raw data and a report from a fixed template. `docs/onboarding/` holds the Windows setup guide. `docs/port-ledger.md` records every item ported from the prototype (C9). `docs/runbooks/` stays empty until workstream 10. The v1.1 blueprint and this document are exported into `docs/architecture/` as the master design.

## 5. B. Feasibility spikes A to C

A spike is a throwaway experiment that answers one question. Its pass, fail and inconclusive conditions are **written here before it runs**, so the result cannot be bent to fit. Spike code lives in `spikes/`, is never imported by the product, and may be deleted after its report is written. Thresholds are provisional \[P\] until the first run shows whether they are reasonable; a threshold change after seeing results is recorded as such, never silent.

Every result has three outcomes. **Pass**: the hypothesis holds at the stated level. **Conditional**: it holds at a lower level, and the product limits are set to that level. **Fail**: the approach is abandoned and the listed alternative is evaluated. **Inconclusive**: the experiment itself did not control its conditions; it is repeated, never counted as a pass.

### Spike A: AudioWorklet real-time playback load

| Item | Plan |
| --- | --- |
| Objective | Find the largest track and effect load each reference device plays with no audible dropout, and decide whether a TypeScript core inside an AudioWorklet is viable on low-end devices |
| Hypothesis | The low-end laptop plays 8 tracks, each with an equalizer and a compressor, plus one reverb bus, for 10 minutes without a dropout; the mid-range phone plays 4 tracks of the same kind |
| Minimal experiment | A single page with an AudioWorklet that mixes pre-decoded buffers using the core's gain, pan, equalizer, compressor and reverb (batch 4). A load ladder: 2, 4, 8, 12, 16, 24 tracks, each at four effect levels (none, equalizer, equalizer plus compressor, plus reverb). Buffers move to the worklet by message or, where cross-origin isolation is on, shared memory; both are tried |
| Hardware and software | Your computer and your phone, wired headphones, optionally Bluetooth headphones; Chrome on both, Firefox on the computer; a 3.5 mm audio cable for loopback capture (cheap) or a free loopback driver on the computer. A browser that is not available is recorded as **untested and therefore unsupported** |
| Procedure | Close other applications and set a fixed power mode. Screening: run the ladder unattended in 2-minute steps, stepping up until a step glitches. Confirmation: play a looping test mix of a steady 1 kHz tone plus music for 10 minutes while recording the output by loopback, three times at the hypothesis load and three times at the highest screened passing step; then repeat that step with the screen off, in a background tab, and on battery |
| Measurement | (1) Offline analysis of the loopback recording for discontinuities: a tone phase break or silence gap longer than 1 ms counts as a glitch. (2) Drift between the audio clock and wall clock read on the main thread, per minute. (3) Worklet process-time sums per second (coarse clock, aggregates only, since the worklet has no high-resolution timer). (4) Device temperature and power mode noted |
| Pass | Zero glitches in all three 10-minute runs at the hypothesis load, and drift stays within 20 ms over the run |
| Conditional | The device meets the minimum load (4 tracks with equalizer and compressor on the laptop, 2 on the phone) but not the hypothesis; the **product track limit for that device class is set to the highest step with three clean runs** |
| Fail | Any glitch at 2 tracks with no effects on the lowest device, or fewer than 4 tracks with equalizer and compressor on the laptop |
| Inconclusive | One or two of three runs glitch at a step; thermal throttling or a background process is observed; fewer than three runs; loopback capture itself drops samples |
| Expected evidence | A table of device, step, run, glitch count, drift; the loopback files and analysis output; a one-page capacity summary per device class |
| Known limitations | Results apply only to the tested devices and browser versions. Bluetooth adds latency and its own buffering. Without an Apple device Safari is untested. Loopback hardware quality can colour the result |
| If it fails | (1) Reduce per-effect cost and offer fixed quality tiers. (2) Use the browser's built-in audio nodes for the basic mix and keep custom code for the master chain. (3) "Freeze" heavy tracks into rendered audio. (4) Move named hot spots to WebAssembly (decision from spike C). (5) Lower track limits per device class and rely on Lite mode |
| Depends on | Core blocks from batch 4; the browser harness from batch 7; feeds spike C and the Rust decision |

### Spike B: OPFS chunked recording and crash loss

| Item | Plan |
| --- | --- |
| Objective | Measure how much audio is actually recoverable after a tab crash, a browser kill and storage exhaustion; choose the chunk and flush design; record what persistent storage the browsers grant |
| Hypothesis | Appending checksummed chunks to a file in the browser's private file system, flushed about every second, loses at most 2 seconds of audio on a tab or browser kill |
| Minimal experiment | A microphone-capture worklet feeds a ring buffer; a worker appends fixed-size chunks, each with sequence number, sample count and checksum, and flushes after each; a recovery reader scans the file, drops any damaged tail and reports exactly what is intact. **Automated runs use a synthetic counter signal as input** so every recovered sample can be checked exactly. A tiny local test server receives "captured up to sample N" heartbeats every 250 ms from a separate channel, as the independent record of what existed at the moment of the kill |
| Hardware and software | Computer with Chrome and a second browser; your phone with Chrome; a real microphone for the manual subset; an automation script that starts a browser, records, kills it, and restarts it to run recovery; the operating system's task kill command |
| Procedure | Kill methods: (1) normal stop, (2) close tab, (3) force the tab process to crash, (4) kill the whole browser process, (5) fill the storage quota and keep recording. Automated: at least 30 runs per kill method per browser, at randomised moments including during a chunk write. Manual on phone: 10 runs of force-stop and 10 of force-restart. Persistence: record what `persist()` returns per browser, per install mode (tab or installed app), and whether a prompt appears |
| Measurement | Loss = last heartbeat sample minus last recovered intact sample, per run; report median, 95th percentile and maximum. Integrity = every recovered sample compared with the counter signal; any wrong or duplicated sample counts as corruption. Storage-full: time from the quota error to a clean stop, and whether earlier audio is still fully decodable |
| Pass | Clean stop loses **zero** samples in 100 of 100 runs; tab and process kills lose at most 2 seconds in every run; zero undetected corruption (a damaged tail is detected and dropped, never played); storage-full stops cleanly within 1 second with all earlier audio intact in 100% of runs |
| Conditional | 95th-percentile loss between 2 and 5 seconds: shorten the flush interval or state the measured number as the guarantee |
| Fail | Any clean-stop loss; any undetected corruption; 95th-percentile kill loss above 5 seconds on the primary browser; storage-full destroying earlier audio |
| Inconclusive | A browser cannot be killed reproducibly; fewer than the stated runs; the heartbeat channel itself drops; the file system is unsupported in a target browser (then that browser moves to the fallback test) |
| Expected evidence | Per-run CSV; loss distribution chart; corruption count; the persistence table per browser; the exact chunk format that passed |
| Known limitations | Operating-system crash and power loss are **not** guaranteed by browsers and are tested only as an optional, informational phone test. Storage **eviction by the browser under pressure** cannot be forced reliably; it is documented from observed `persist()` results, not proven. Results are per browser version |
| If it fails | (1) Store chunks in the browser database with strict durability. (2) Write continuously to a user-chosen folder where the browser allows it. (3) Run a parallel compressed safety recording whose loss is accepted and disclosed. (4) Offer download-as-you-go. Each fallback is tested the same way |
| Depends on | Harness from batch 7; nothing from other spikes. Feeds NFR-1 to NFR-5 and the recorder design |

### Spike C: DSP processing budget

| Item | Plan |
| --- | --- |
| Objective | Measure the cost of every core module against the time available per audio block, find real hot spots, and decide with data whether any module needs WebAssembly |
| Hypothesis | The full launch chain for 8 tracks (mixer, equalizer, compressor, one reverb, master limiter and loudness meter) uses at most 50% of the block time at the 95th percentile on the low-end laptop, with no memory allocation in steady state |
| Minimal experiment | A benchmark harness that runs each core module alone and in the combined chain over synthetic and real audio at 44.1 and 48 kHz, in 128-sample blocks (real-time) and large blocks (offline), in Node and in a browser worker. Warm-up runs are discarded |
| Hardware and software | Your computer (the lowest-powered you have counts as the low-end device); a phone browser for the mixer and equalizer subset; Node and Chrome profilers |
| Procedure | Run each module 10,000 or more blocks, five repeats, with the device on mains power and in a fixed power mode; run again on battery; record the heap during the run and note any collection pause |
| Measurement | Time per block as a share of block duration: median, 95th and 99th percentile; offline render speed as a multiple of real time for an 8-track, 3-minute project; allocations per second in steady state; coefficient of variation across repeats |
| Pass | Chain 95th percentile at most 50% of block time; offline render at least 4 times real time on the low-end laptop; zero steady-state allocation; variation across repeats under 25% |
| Conditional | Chain between 50% and 90%: record the limit in tracks per device class (feeds spike A) and name the modules that dominate |
| Fail | Chain above 100% of block time at the minimum load, or a module that alone exceeds 100% |
| Inconclusive | Variation above 25% (background load or throttling); runs not repeated; the profiler distorts timing |
| Expected evidence | A per-module table of block-time share; a profile of the three most costly modules; the offline speed figure; a written verdict per module: keep in TypeScript, optimise, or candidate for WebAssembly |
| Known limitations | A micro-benchmark does not capture memory bandwidth, thermal throttling over minutes or scheduler pressure; spike A covers those. Pitch tracking is measured here only for cost, its quality is spike E |
| If it fails | Algorithmic simplification; lower-cost quality tier; WebAssembly for the named module (with its toolchain cost recorded in an ADR); freeze-to-audio for heavy tracks |
| Depends on | Core modules from batch 4. Informs spike A and ADR-009 |

## 6. B. Feasibility spikes D to F

The same three outcomes apply: pass, conditional, fail, plus inconclusive when the experiment's own conditions were not controlled.

### Spike D: Cross-runtime determinism of the render

| Item | Plan |
| --- | --- |
| Objective | Find out whether the core renders identical samples in Node and in browser workers, regardless of block size, and where it does not, measure the difference so that the Tier 2 tolerances in C5 rest on data |
| Hypothesis | With the core's own sine, exponent and logarithm routines and no unspecified operations, renders are bit-identical across Node, Chrome and Firefox and across block sizes |
| Minimal experiment | A golden-render harness that renders one fixed project (mixer, equalizer, compressor, reverb, limiter, resampler, seeded-dither export) from fixed canonical PCM inputs and writes a SHA-256 hash of the output after **each stage**, so any divergence is localised. Block sizes 128, 256, 1024, 4096 and whole-file. A control run uses the native `Math` functions to show whether they diverge at all. An independent reference: the same filters and the loudness meter implemented separately in a scripting language with a numerical library, plus published loudness test signals \[L: confirm their terms\] |
| Hardware and software | Your computer with Node, Chrome and Firefox; your phone's browser through a page on the local network (a different processor family, which matters for floating point); a free Python environment for the reference. Safari only if a device is borrowed; otherwise declared untested |
| Procedure | Run each stage on each runtime and block size; compare hashes; on any difference record the first differing sample, then compute error and null-test residual; repeat each run twice to prove a runtime agrees with itself |
| Measurement | Per stage: identical or not; if not, peak error in dBFS, RMS error, integrated-loudness difference in LU, true-peak difference in dB, residual energy per octave band; agreement of core versus independent reference |
| Pass | Every stage bit-identical across all tested runtimes and block sizes, repeatable on each runtime, and in agreement with the independent reference within the algorithm's stated tolerance |
| Conditional | Some stages differ but stay inside the Tier 2 tolerances of C5; each such stage is listed with its measured error and a written justification and becomes Tier 2 |
| Fail | A difference above the Tier 2 tolerance on a supported runtime, any block-size dependence, or disagreement with the independent reference (meaning the algorithm is wrong, not merely different) |
| Inconclusive | Runtime versions not recorded; a runtime disagrees with itself between repeats (find the cause first); only one runtime tested (then no cross-runtime claim is made) |
| Expected evidence | A stage-by-runtime hash matrix; residual reports for every difference; the reference comparison; a list of forbidden built-ins with their replacements; the proposed final tolerances for an ADR |
| Known limitations | Covers only the tested runtime versions; a future engine update could change results, so the golden test stays in CI permanently. Safari and some phone processors may be untested. Native audio nodes (the browser's own) are measured for information only and are not part of the guarantee |
| If it fails | (1) Tier 2 for the affected algorithms. (2) Fixed-point arithmetic for the stage. (3) Compile the deterministic stages to WebAssembly, whose floating-point results are specified, accepting its toolchain cost. (4) Render exports on one runtime only (a server or a single worker implementation) |
| Depends on | Core modules from batch 4; informs spike C and ADR-008 and ADR-009, and replaces the provisional tolerances in C5 |

### Spike E: Pitch tracking and shifting on difficult voices

| Item | Plan |
| --- | --- |
| Objective | Decide, with data, whether automatic and manual vocal pitch correction can reach an acceptable quality on raspy, breathy and noisy voices and on Ethiopian vocal styles, and compare the real cost of the two approaches. Output: go or no-go for FR-7 and FR-8 (D7) |
| Hypothesis | A well-known autocorrelation-family tracker follows pitch within 50 cents on at least 95% of voiced frames for ordinary voices and 85% for raspy voices, and a time-domain shifter with formant preservation sounds acceptable for corrections up to about 100 cents |
| Minimal experiment | An offline script: two tracker candidates and two shifter candidates run on a **voice test set**; a scale-lock step that snaps to a note table which can be **custom, in cents**, not only equal-tempered, because Ethiopian modes and ornamentation must not be forced onto piano pitches; a confidence gate that leaves uncertain frames unchanged |
| Voice test set | About 20 clips of 20 to 40 seconds: clean and raspy, breathy, male and female, laptop microphone, phone microphone, a noisy room; English, Amharic and Tigrinya; including sustained notes, glides and ornament. Recorded by you and by people who consented in writing; no product user audio, no commercial recordings; stored privately and never used to train anything |
| Hardware and software | Your computer, your phone, headphones; a free reference tracker for independent comparison (licence for use only, not shipped); at least three listeners, ideally with one Ethiopian musician as judge of ornament |
| Procedure | (1) Track every clip with both candidates and the reference; hand-check disagreements. (2) Synthetic voiced signals of known pitch give ground truth. (3) Shift each clip by plus and minus 50, 100 and 200 cents; present original and shifted in random order to listeners who rate naturalness from 1 to 5 and say whether they can tell which is processed. (4) Run automatic snapping on the set and have the musician mark each changed note as correct, wrong, or ornament destroyed. (5) Record the time and code actually needed for the shared and non-shared parts |
| Measurement | Voiced-frame detection agreement; gross pitch error (frames more than 50 cents off) and octave-error rate; mean naturalness per correction size; fraction of notes snapped wrongly; fraction of ornaments preserved; processing speed (from spike C) |
| Pass (both) | Gross error at most 5% on ordinary and 15% on raspy voices; octave errors at most 2% on ordinary voices; naturalness at least 3.5 out of 5 for corrections up to 100 cents on at least 80% of clips from at least three listeners; at most 10% wrong snaps in automatic mode with the confidence gate; ornaments preserved in at least 90% of judged cases |
| Conditional | Manual correction passes but automatic does not, or automatic passes only at reduced strength: ship the passing mode only, with limits stated honestly |
| Fail | Neither mode meets the bar: pitch correction is **cut from launch**; the tracker may still serve tuning aids (a pitch display) |
| Inconclusive | Fewer than three listeners; clips too few or too similar; the reference tracker disagrees with itself; judgement of ornament not made by a qualified person |
| Expected evidence | Accuracy tables per voice class; listener scores; list of wrong snaps; audio examples; and a **comparison of automatic versus manual** by components: shared (tracker, shifter, undo, render), automatic only (scale model, note segmentation, snapping, confidence gating, strength and speed controls), manual only (note display, note editing, accessible alternative, re-render on edit). Effort figures are the spike's real effort, labelled rough |
| Known limitations | A small panel gives indicative, not statistical, results; the set is small and informal; musical judgement is subjective; results do not generalise beyond the voices tested |
| If it fails | (1) Try another algorithm family (a vocoder-style analysis and resynthesis; licences of libraries such as Rubber Band or SoundTouch need review \[L\]). (2) Server-side processing for heavier algorithms. (3) Semi-automatic: suggest corrections the user accepts one by one. (4) Skip pitch correction and ship vocal enhancement (de-essing, warmth, equalizer) instead |
| Depends on | Core skeleton from batch 4; processing cost from spike C. Independent of A, B and F |

### Spike F: Latency and clock drift

| Item | Plan |
| --- | --- |
| Objective | Measure real input-to-output round-trip latency and its stability, and the clock drift between input and output devices, so that overdub alignment is based on measurement rather than a constant |
| Hypothesis | On built-in and wired devices, latency measured by loopback repeats within 2 milliseconds inside a session; Bluetooth is large and unstable enough that it needs a manual offset |
| Minimal experiment | A page that plays a short chirp while recording through the microphone or a loopback cable, then finds the delay by cross-correlation with interpolation below one sample. A long run plays a timing pulse once per second for 10 minutes while recording, and measures how the pulse spacing drifts. The page also reads the browser's own latency figures and the actual microphone settings (echo cancellation, noise suppression and automatic gain are switched off where the device allows) |
| Hardware and software | Your computer's built-in speaker and microphone; wired headphones or a 3.5 mm loopback cable; your phone with its own speaker and microphone; Bluetooth headphones if you have them; Chrome and Firefox |
| Procedure | 20 measurements per configuration, across three sessions with a browser restart between sessions; the 10-minute drift run once per configuration; acoustic setups at a fixed distance in a quiet room, with the air-path delay subtracted (about 3 milliseconds per metre) |
| Measurement | Latency mean, standard deviation, minimum and maximum, within and across sessions; difference between the browser's reported latency and the measured one; drift in parts per million between input and output clocks; whether the device honoured the processing constraints |
| Pass | Wired and built-in: standard deviation at most 2 ms within a session and 5 ms across restarts; drift at most 20 ppm (about 6 ms over a 5-minute take); processing switches honoured |
| Conditional | Standard deviation above 2 ms but at most 10 ms, or drift above 20 ppm: calibrate at the start of every session, apply drift compensation, and offer a manual nudge |
| Fail | No reliable correlation peak on the primary configuration, or standard deviation above 10 ms on wired within one session: automatic alignment is dropped in favour of the click-track method below |
| Inconclusive | Room noise or echo cancellation corrupts the signal; fewer than three sessions; the acoustic distance was not fixed |
| Expected evidence | Latency table per configuration with histograms; drift plots; browser-reported versus measured comparison; the calibration procedure that worked, with its measured precision |
| Known limitations | Few devices; Bluetooth codecs and operating-system audio modes vary; USB audio interfaces untested; phone loopback is acoustic; results apply to the tested browser versions |
| If it fails | (1) Align takes to a recorded count-in click. (2) Manual offset with a visual clap-sync aid. (3) Per-device stored offsets the user confirms. (4) Native desktop shell for lower-latency audio drivers, as a later option only |
| Depends on | Browser harness from batch 7. Independent of other spikes. Informs NFR-7 and the recorder design in workstream 4 |

## 7. B. Database verification plans G, H and I

Three further spikes cover the server side. They need **no devices, only your computer and the local containers**, run entirely automatically, and decide whether workstream 3 can start. All three run against a **real PostgreSQL server**; an in-process substitute does not count. Outcomes and rules are the same as for spikes A to F.

### Spike G: Tenant isolation with Drizzle and row-level security

| Item | Plan |
| --- | --- |
| Objective | Prove that the data layer makes cross-tenant reads and writes impossible through every route the code can take, and that the application role cannot bypass the policies |
| Hypothesis | A transaction helper that runs `set_config('app.workspace_id', id, true)` as its first statement, with policies using both `USING` and `WITH CHECK` and `FORCE ROW LEVEL SECURITY` on every tenant table, gives complete isolation when used through Drizzle |
| Minimal experiment | Three stand-in tables (a workspace-owned record, a membership table, a job-result table), three roles (migrator, application, worker), the helper `withTenant`, and repository functions that accept only a tenant-transaction type so a query cannot run outside one |
| Procedure and measurement | Automated tests for select, insert into another tenant, update that moves a row to another tenant, delete, join, subquery, common table expression, `RETURNING`, views (checked for `security_invoker`), functions (no unreviewed `SECURITY DEFINER`), unique and foreign-key errors (which can reveal that a row exists elsewhere; keys therefore include the workspace id), missing context (must return nothing), malformed context (must error, never widen). A property-based generator runs at least 10,000 random operations across three tenants and compares each result with a simple model. A **negative control** removes one policy at a time and the suite must fail each time (testing the tests). A catalogue query asserts that every table with a workspace column has policies enabled and forced, and that the application role is not a superuser, not an owner and has no bypass attribute. Query plans on 100,000 seeded rows confirm the workspace index is used; overhead is recorded for information |
| Pass | Zero cross-tenant reads or writes in every handwritten case and all generated operations; every negative control detected; catalogue assertions pass; a type-level test shows module code cannot run a tenant query without the helper |
| Fail | Any leak; any public path that executes a tenant query without context; a policy removal that the suite misses |
| Inconclusive | Tested against a superuser connection or an in-process substitute; random seeds not logged; fewer than the stated operations |
| Expected evidence | Test report with seeds; the catalogue assertion output; the negative-control log; the final policy template for workstream 3 |
| Known limitations | Row-level security is a second line of defence, not a replacement for permission checks inside a workspace (viewer versus editor). Timing and error-message side channels are only partly covered. Shared tables such as users are not tenant tables. Platform administrators who must cross tenants need a separate, audited role and path, designed in workstream 3 |
| If it fails | (1) A repository wrapper that injects the workspace into every query, with row-level security only as backstop. (2) A different query builder with simpler transaction control. (3) Schema per tenant for the few tables that need it. (4) Database per organization for large enterprise customers, later |
| Depends on | Batch 1 (infrastructure and roles) and batch 2 (kernel). Must pass before workstream 3 starts |

### Spike H: Pooled connection safety

| Item | Plan |
| --- | --- |
| Objective | Prove that tenant context never survives onto another request through a pooled connection, and that the connection budget and failure behaviour hold under stress |
| Hypothesis | Because context is set with the transaction-local form only, it vanishes at transaction end on commit, rollback, error, timeout and disconnect |
| Minimal experiment | A small pool (for example 4 connections) serving hundreds of concurrent simulated requests for at least three tenants, with randomly injected faults: errors thrown mid-transaction, client disconnects, statement timeouts, connections terminated from the server side, slow queries holding connections, and pool exhaustion. After every fault, a probe reads the context setting **outside** any tenant transaction on whichever connection comes next. The run is repeated through a transaction-mode connection pooler container |
| Procedure and measurement | At least 100,000 checkouts including at least 5,000 injected faults. Record: probes that saw a non-empty context (must be zero); the peak connection count seen on the server against the configured budget; requests waiting and the wait time at 95th percentile; time to recover after exhaustion; any transaction left open past the configured idle timeout. A lint rule and a start-up check forbid session-level settings, and the test confirms they trigger |
| Pass | Zero leaked contexts; server connections never above the configured budget; under exhaustion requests fail fast with a clear error within the configured wait limit and the pool recovers; no transaction left open beyond its timeout; the same results through the pooler (or the pooler is declared unsupported and not used) |
| Fail | Any leaked context; connections above budget; requests that hang |
| Inconclusive | Faults not logged or not reaching the dangerous windows; pool larger than the load so exhaustion never happens |
| Expected evidence | Fault log with counts per type; probe results; connection-count trace; the final pool settings and timeouts for the budget table in section 12 of v1.1 |
| Known limitations | Simulated load, not production traffic; the pooler's behaviour depends on its version; the hosting provider's own pooler (D4) must be re-tested later |
| If it fails | (1) Reset the connection on release at some cost. (2) One transaction per request enforced centrally. (3) Pooler in session mode with a higher connection budget. (4) Separate small pools per role |
| Depends on | Spike G helper and test harness |

### Spike I: pg-boss and transactional job handling

| Item | Plan |
| --- | --- |
| Objective | Verify that a job is created in the same transaction as the business change that causes it, that handlers are safe to repeat, and that retry, dead-letter, concurrency and crash recovery work as designed; record the queue's cost on the shared database |
| Hypothesis | pg-boss can send a job through the application's own transaction (it accepts an external database executor), so the outbox rule is met without a second table; if it cannot, a Dimts-owned outbox table plus a relay meets it |
| Minimal experiment | A stand-in record plus a validation job created in one transaction; a handler that writes a result through the worker role; fault injection for rollback after enqueue, crash after commit, redelivery after the handler has done its work but before it acknowledged, worker killed mid-job, three workers competing, graceful shutdown. Concurrency cap of 2 on one queue. Idempotency key per job |
| Procedure and measurement | At least 10,000 fault-injected runs and 10,000 forced redeliveries. Count: jobs without a committed cause (zero allowed), committed causes without a job (zero allowed), effects applied twice (zero allowed), concurrency above cap, time for a killed worker's job to be picked up again, retries and back-off timing against the configuration, jobs reaching dead-letter and being visible. Negative tests prove the worker role cannot write to tables outside its list. Check that the library's own schema and maintenance fit our migration and role model. Measure jobs per second and the effect on API query latency at several background loads, for information |
| Pass | Zero phantom or lost jobs; every effect exactly once under redelivery; retries, dead-letter and concurrency as configured; killed-worker recovery within the configured expiry; worker role boundaries enforced; library schema compatible with our roles and migrations |
| Fail | Any lost or phantom job or double effect that the fallback outbox design also cannot prevent |
| Inconclusive | Faults do not hit the window between commit and acknowledgement; only one worker used |
| Expected evidence | Fault table with counts; role-boundary test output; throughput and latency baseline for the scaling trigger in section 19 of v1.1; the final job contract (name, payload, key, retry) for the registry in C2 |
| Known limitations | Throughput figures are for the local machine, not the hosting provider; the baseline will be re-measured on staging; library versions change behaviour |
| If it fails | (1) Dimts-owned outbox table with a relay process feeding pg-boss. (2) Another Postgres-based queue with a transactional add function. (3) Redis and BullMQ, adopted early with its operating cost recorded (a departure from ADR-006) |
| Depends on | Kernel and roles from batches 1 and 2; spike G helper. Must pass before the Jobs module is built in workstream 3 |

## 8. C. Reference-device testing

The strategy assumes **only the equipment you already have**: your computer, your phone, headphones and a microphone. No paid device farm, no extra engineers, no purchase is required to start. What cannot be tested is declared **untested, therefore unsupported**, and no performance or crash figure is quoted for a device that has no completed device card and result files.

### What can run without you, and what needs you

| Class | Tests | Who runs it | Needs |
| --- | --- | --- | --- |
| 1. Fully automatic | Spikes G, H, I; spike D on Node and headless Chrome and Firefox; spike C as a regression check; the automated parts of spike B with a synthetic input; unit, property and compatibility suites | The assistant writes it, a script or CI runs it | Local containers or CI |
| 2. Automatic script on your real devices | Spike C absolute numbers; spike B kill tests on your actual laptop and phone; spike D run on your phone through a page; spike A load-ladder **screening** | You open a page or start a script and leave it; results are written to files | Your devices, power and browser as noted |
| 3. Needs your hands, ears or voice | Spike A confirmation runs with a loopback cable and spot listening; spike E recordings and listening panel; spike F latency in each headset setup; the manual microphone subset of spike B; the screen-reader and keyboard-only accessibility pass | You, with at least three other listeners for E | Real microphone, headphones, a quiet room |

The rule of thumb: anything that only needs a number is class 1 or 2; anything that needs a judgement or a physical connection is class 3. Class 3 sessions are scheduled together so one sitting with your equipment covers several spikes.

### Device ladder

| Tier | Source | Used for | Limits of the evidence |
| --- | --- | --- | --- |
| Your own computer and phone | Already owned | All pass and fail decisions in this plan | Covers two devices only; results apply to them and similar ones |
| Throttled desktop browser | Developer-tools CPU slowdown and network profiles | Quick regression checks and data-use tests on slow links | **Not** a substitute for a slow device: it does not reproduce memory limits, heat or audio-thread scheduling; never used for a pass in spike A |
| Phone emulator | Free Android emulator | Functional checks of layout and storage support | No real audio hardware behaviour |
| Borrowed devices | A lower-end Windows laptop, an older Android phone and, if anyone has one, an iPhone | Extend coverage cheaply | Each is recorded with a device card; borrowed time is short, so only the screening ladder and the device check page run |
| Beta testers' own devices | Invited Ethiopian creators, after consent | Wide, real-world coverage | Self-reported; only numeric results, no audio, are sent |
| Paid device clouds | Not assumed | Optional later only if a budget exists (D2) | Not part of this plan |

**Device check page.** Batch 7 builds one small, no-account page that runs a three-minute battery on any browser: audio worklet load screening, storage support and whether persistent storage is granted, storage quota, a basic acoustic latency estimate, and the browser and operating-system versions. It sends nothing automatically; the user can copy or export the result and share it. This is the cheap way to learn about the low-end devices your users actually have.

### Device card (D8)

One short record per device, completed before any result from it is used: model, processor, memory, operating system and version, browser and version, install mode (tab or installed app), power mode, headphones or speakers, microphone type, and the date. Results quote the card; a changed browser version creates a new card.

### Session protocol

1. Fixed power mode and mains power for pass-or-fail runs; a separate battery run for information.
2. Close other applications; note anything running in the background.
3. Quiet room for any acoustic test; note the distance between speaker and microphone.
4. Run each configuration the stated number of times; discard nothing, mark failures.
5. Save raw files under `docs/spikes/<id>/data/` with the card reference; write the report from the raw files, not the other way round.
6. Record the temperature or throttling if the device feels hot.

### Equipment

Nothing has to be bought to begin. A short 3.5 mm audio cable allows true loopback for spikes A and F and is the only item that materially raises confidence; without it the acoustic fallback is used and results are labelled **lower confidence**. Operating-system and phone screen readers are free and are used for the accessibility pass. VoiceOver and Safari remain untested until an Apple device is available.

## 9. D. Implementation batches

The foundation is ten small batches. **Each batch needs its own explicit authorization from you**, is built and verified alone, ends with `pnpm verify` green plus a short written report, and never touches the prototype. A batch that hits its stop condition halts the plan; nothing is worked around. Nothing is generated beyond the files listed for the batch.

| Batch | Name | Needs | Spikes it carries |
| --- | --- | --- | --- |
| 0 | Repository skeleton and tooling | Your authorization | none |
| 1 | Local infrastructure and test harness | 0 | none |
| 2 | Kernel and database spikes | 1 | G, H |
| 3 | CI, boundary enforcement, scanning | 0, 1 | none |
| 4a | Audio core foundations | 0 | D (first stages) |
| 4b | Audio core launch chain | 4a | C, D (complete) |
| 5 | Project format skeleton | 0 | none |
| 6 | Worker and Jobs infrastructure | 1, 2 | I |
| 7 | Browser spike harness and device check | 0 (spike B), 4b (spike A) | B, A, F |
| 8 | Pitch spike | 4b, your voice set | E |
| 9 | Reports, cost model, M1 review | all | none |

**Order.** Batches 0 to 3 are tooling and the database path. Because the browser spikes B and A decide the product's architecture and need no database, batch 7's spike B work may be pulled forward right after batch 0. Workstream 3 may start once batches 2 and 6 pass (spikes G, H, I); workstream 4 may start once batches 4b and 7 pass.

### Batch 0: Repository skeleton and tooling

- **Objective:** an empty but fully working monorepo that installs and verifies cleanly on Windows.
- **Dependencies:** your authorization. No open decision (D1 to D6) blocks it.
- **Files and packages:** root configuration files from section 4; `packages/config`; `docs/adr/` with ADR-001 to ADR-023 stubs and the template; `docs/onboarding/windows-setup.md`; `docs/port-ledger.md`; `docs/architecture/dependency-selection.md` recording each chosen version against the criteria; `scripts/` for the setup check and `verify`.
- **Boundaries:** no application code, no apps, no product dependencies; only tooling (compiler, test runner, linter, formatter, boundary checker, secret scanner).
- **Acceptance tests:** a clean clone installs with the frozen lockfile on Windows with no compiler present; `pnpm verify` runs type check, lint and a placeholder test and passes; a wrong Node version is refused with a clear message; the setup check names each missing prerequisite; a planted fake secret is blocked by the pre-commit check; the prototype directory has an unchanged checksum before and after.
- **Stop condition:** any required tool needs native compilation on Windows, or a core tool fails the selection criteria with no acceptable replacement.

### Batch 1: Local infrastructure and test harness

- **Objective:** a repeatable local PostgreSQL with correct roles, an S3-compatible store chosen by evidence, and an isolated database per test file.
- **Dependencies:** batch 0.
- **Files and packages:** `infra/compose/` (services, role bootstrap SQL), `packages/testing` (database template cloning, storage helpers, S3 contract test), ADR for the S3 choice, `docs/onboarding` update.
- **Boundaries:** stand-in tables only inside tests; no product schema; services bound to localhost on non-default ports; the native-install fallback documented but not built unless Docker fails.
- **Acceptance tests:** one command starts and stops the services and data survives a restart; a test proves the application role is not an owner, not a superuser and has no bypass of row-level security; parallel test files get separate databases with no shared rows; the S3 contract test passes on the chosen store (presigned upload and download, multipart, checksum headers, range reads, delete) and the licence of the chosen candidate is recorded \[L\].
- **Stop condition:** the containers cannot run on your machine and the fallback also fails; or no candidate passes the contract test.

### Batch 2: Kernel and database spikes G and H

- **Objective:** the kernel skeleton and a verdict on tenant isolation and pooled connections.
- **Dependencies:** batch 1.
- **Files and packages:** `apps/api` with `src/kernel/` (configuration validation, bounded pool, transaction helper, tenant context, error types, health), integration tests, `spikes/g-rls` and `spikes/h-pool`, reports in `docs/spikes/`, updates to ADR-005, ADR-013, ADR-021.
- **Boundaries:** no domain modules; no routes except a health check; no user or workspace tables beyond the stand-in tables; Drizzle only on stand-ins; no authentication.
- **Acceptance tests:** all pass conditions of spikes G and H; a bad environment value stops start-up; a production start-up refuses development shortcuts; the health route reports database reachability.
- **Stop condition:** any cross-tenant leak or leaked context. The data layer is redesigned (spike G alternatives) before any later batch relies on it.

### Batch 3: CI, boundary enforcement and scanning

- **Objective:** every rule in section 4 enforced automatically on each change.
- **Dependencies:** batches 0 and 1 (there must be tests to run).
- **Files and packages:** workflow files, the boundary configuration, licence allow-list, secret-scan configuration, update-proposal configuration, onboarding note.
- **Boundaries:** free CI minutes only; no deployment job; no secrets; no staging or production.
- **Acceptance tests:** deliberate violations each fail the right check: an upward module import, a circular import, a browser API in the audio core, an unlisted licence, a planted secret, an advisory fixture; a Windows clean-install job passes; branch protection rules are written down; total CI time is recorded; the same checks reproduce locally.
- **Stop condition:** a required scanning tool has an unacceptable licence, or the free CI allowance cannot carry the checks and there is no alternative (this turns into decision D2).

### Batch 4a: Audio core foundations

- **Objective:** the portable core's base, proving determinism early, before building more.
- **Dependencies:** batch 0 (batch 3 preferred so boundaries are enforced).
- **Files and packages:** `packages/audio-core` (own sine, exponent and logarithm routines, seeded random generator, mixer with gain, pan and sum, biquad equalizer, algorithm-version constants), golden-render tests, `spikes/d-determinism` first stages, the independent reference scripts.
- **Boundaries:** compiled without DOM and Node libraries; lint bans native `Math` transcendental functions inside the core; no effects beyond the two named, no user interface, no WebAssembly. Any algorithm taken from the prototype is entered in the port ledger.
- **Acceptance tests:** output identical across 128, 256, 1024, 4096 and whole-file block sizes; two runs identical; Node, headless Chrome and headless Firefox agree stage by stage; biquad response and mixer gain agree with the independent reference within the stated tolerance; the lint ban triggers on a planted use.
- **Stop condition:** cross-runtime hashes differ without an explained cause. Apply the spike D options before building the rest of the chain.

### Batch 4b: Audio core launch chain

- **Objective:** the remaining launch-set modules at spike grade, so spikes C and D can be completed.
- **Dependencies:** batch 4a.
- **Files and packages:** compressor, look-ahead limiter, reverb, loudness meter, resampler and seeded dither inside `audio-core`; `spikes/c-dsp-budget`; completed `spikes/d-determinism`; reports.
- **Boundaries:** spike-grade code that may be rewritten; no effect interfaces, presets or versioned effect registry beyond the version constants; no WebAssembly unless spike C names a module and an ADR records the cost.
- **Acceptance tests:** each module has golden and independent-reference tests; the loudness meter and limiter pass the published test signals \[L: confirm terms\]; no steady-state allocation; pass or fail of spikes C and D stated from raw data.
- **Stop condition:** spike C fail at minimum load or spike D fail above tolerance; the plan pauses for the listed alternatives.

### Batch 5: Project format skeleton

- **Objective:** versioned project format version 1 and its migration machinery, before anything depends on the shape.
- **Dependencies:** batch 0.
- **Files and packages:** `packages/project-format` (schema, validators, migration runner, a synthetic version 0 to 1 migration for testing, unknown-field preservation, portable package manifest schema), a first compatibility corpus directory, tests.
- **Boundaries:** no database, no synchronization, no interface, no audio bytes; lyrics and sections fields included from version 1 as decided in C7.
- **Acceptance tests:** a property test of at least 10,000 random documents shows round trips lose no field, including unknown ones; a newer-version document is refused with a clear message and left untouched; Ethiopic lyrics round trip exactly; section references stay valid; the corpus replay test runs in CI.
- **Stop condition:** a required content type cannot be expressed without a future breaking change.

### Batch 6: Worker and Jobs infrastructure (spike I)

- **Objective:** a domain-free Jobs capability with transactional enqueue, handler registry and a worker process.
- **Dependencies:** batches 1 and 2.
- **Files and packages:** `apps/api/src/kernel/jobs` (registry, outbox helper, idempotency, retry and dead-letter policy), `apps/worker`, spike I tests, report, ADR-006 update.
- **Boundaries:** one stand-in handler only; no audio processing; no Redis; no domain modules; no dependency on Projects.
- **Acceptance tests:** all pass conditions of spike I; the registry rejects unknown job types and invalid payloads; graceful shutdown returns in-flight jobs; the worker role's write limits are proven by negative tests.
- **Stop condition:** spike I fail; the fallback outbox design is chosen before continuing.

### Batch 7: Browser spike harness, spikes B, A and F, device check page

- **Objective:** the measurement tools and the three device-dependent spikes.
- **Dependencies:** batch 0 for spike B and the harness; batch 4b for spike A.
- **Files and packages:** `spikes/b-opfs-recorder`, `spikes/a-worklet`, `spikes/f-latency`, `spikes/device-check`, the heartbeat test server, the loopback analyser, Playwright configuration for spikes, device card template, reports.
- **Boundaries:** no product screens, no accounts, nothing uploaded; microphone use only inside spikes; synthetic input for all automated runs.
- **Acceptance tests:** the instruments are tested first: a known gap injected into a recording is found by the analyser; a known delay is measured within 0.1 millisecond; the heartbeat comparison detects a planted loss; then each spike's pass table is completed from raw data on the tested devices, each with a device card.
- **Stop condition:** spike B or spike A fails at its minimum level. This is a milestone M1 failure: the device-first recording design or the engine approach is reviewed before further work.

### Batch 8: Pitch spike (E)

- **Objective:** an evidence-based go or no-go for automatic and manual pitch correction.
- **Dependencies:** batch 4b, the consented voice set, at least three listeners.
- **Files and packages:** `spikes/e-pitch` (candidate trackers and shifters, scale-lock with custom cent tables, evaluation scripts), listening-test protocol and score sheets, report.
- **Boundaries:** offline scripts only; no interface; no code copied from a library before its licence is reviewed \[L\]; the voice set stays private and is never used to train anything.
- **Acceptance tests:** the tracker first passes a synthetic ground-truth check (otherwise the bug is fixed before judging); then the pass criteria of spike E are filled from data, including the automatic versus manual complexity comparison.
- **Stop condition:** neither mode meets the bar: pitch correction is cut from launch and D7 is closed as no.

### Batch 9: Reports, cost model and milestone M1 review

- **Objective:** turn the evidence into decisions and a consolidated v1.2 blueprint.
- **Dependencies:** all earlier batches.
- **Files and packages:** `docs/spikes/*` reports, updated ADRs, blueprint v1.2 folding in C1 to C9 and measured tolerances, the first cost model (storage per hour of audio from measured files, render minutes per measured chain), the M1 decision memo with pass, conditional or fail per area and a recommendation for D7.
- **Boundaries:** documents only; no code.
- **Acceptance tests:** every spike has raw data and a report; every outcome is stated using the pre-written criteria; changed thresholds are marked as changed; open decisions are re-listed.
- **Stop condition:** a failed spike has no chosen alternative; M1 is not passed until it does.

## 10. E. Open decisions and the local-first rule

The six business decisions stay **explicitly open**. I have not filled any of them in, and the plan does not need them to begin.

| Decision | Status | Assumption used until decided | Blocks (see C8) |
| --- | --- | --- | --- |
| Team size and roles (D1) | **Open** | Planned as one developer working with an AI assistant, which is why batches are small and each needs your approval. This is a planning assumption, not a fact about your future team | Dates and launch-cut commitments |
| Infrastructure budget (D2) | **Open** | Zero: local machine, free CI minutes | Paid services, device purchases |
| Legal entity (D3) | **Open** | None | Provider onboarding, contracts, public terms, real payments |
| Hosting provider and region (D4) | **Open** | Containers that run anywhere; no provider-specific features | Staging, production, any real user data |
| Payment eligibility (D5) | **Open** | A simulated provider behind the payment interface | Live checkout |
| Subscription pricing and limits (D6) | **Open** | Placeholder limits in a labelled development source, no prices | Publishing prices or real plan limits |

Of the other decisions in v1.1: D9 (accessibility target) is **closed** as WCAG 2.2 AA (C6). D7 (launch cut) loses lyrics and markers, which are now launch scope (C7), and keeps automatic and manual pitch correction pending spike E. D8 (reference devices) is handled by device cards (section 8). D10 (customer validation) stays open.

### Local-first rule

1. **Everything in workstream 2 runs on your own computer** with synthetic or consented test data. No cloud account, no payment, no public address.
2. **No real user data, no real money and no public availability** until the decisions that block them are made (C8).
3. **Vendor-neutral by construction**: containers, environment variables and interfaces only; nothing in the foundation names a hosting or payment vendor, so deciding later changes configuration, not design.
4. **Decisions are asked when needed**, not before: D3 and D4 are needed before workstream 3 touches real data; D5 before workstream 9 goes live; D1 before any date is promised; D6 before beta.
5. **If a decision turns out to constrain a finished spike result** (for example the hosting provider's database pooler), the affected check is re-run and the ADR amended.

## 11. Stop point and authorization

This is preparation only. **Nothing has been installed, generated or changed**: no dependencies, no repository, no ZIP, no code, and the original prototype is untouched.

To proceed I need three things from you, in this order:

1. **Accept or amend corrections C1 to C9.** If accepted, the next consolidated revision folds them into v1.2.
2. **Authorize Batch 0 explicitly** (repository skeleton and tooling). Each later batch is authorized separately.
3. **Before the batches that need them:** a list of the devices you have (for the device cards, before batch 7) and, for batch 8, consent from the people whose voices you want in the test set.

Nothing starts until you say so.
