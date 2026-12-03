# Dimts Phase 0 Architecture Blueprint v1.1

Nov 27, 2026 · @Senait

## 1. Status, scope and evidence classes

This is the consolidated Phase 0 blueprint, version 1.1. It replaces v1.0 in full and is architecture only: no code, no new app, no installs, no ZIP, and the existing prototype is untouched. Nothing here is claimed to be perfect, enterprise-ready or production-ready; each such claim needs a measurement, and the measurement is named.

Every decision and requirement carries one of five tags, so you can see what is settled and what is not.

| Tag | Meaning | Example |
| --- | --- | --- |
| **\[A\] Approved** | Direction you approved in the v1.1 brief | Rebuild on a new foundation; Fastify + Drizzle |
| **\[P\] Provisional** | Chosen for now, reversible, pending a named fact | Chapa as launch payment provider |
| **\[S\] Assumption** | Believed true, not checked | Most early users record on mid-range Android and low-end Windows laptops |
| **\[X\] Experiment** | Must be proven by a spike or measurement before commitment | OPFS crash-loss window; AudioWorklet on target devices |
| **\[L\] Legal/commercial** | Needs independent verification by a qualified person | Chapa onboarding; FFmpeg build licensing; Ethiopian data rules |

Numbers in this document are **targets to be measured**, never results. No prices, plan limits, timelines, completion percentages or capacity claims appear, because the cost model, team size and customer validation do not exist yet.

## 2. Change summary: v1.0 to v1.1

v1.1 turns v1.0's recommendations into approved direction, widens the product from one studio to an ecosystem with hard boundaries, and fixes eleven design weaknesses found on review.

| Area | v1.0 | v1.1 |
| --- | --- | --- |
| Stack | Recommended, open decisions D1 to D6 | Approved: rebuild, Fastify, Drizzle, pg-boss, Astro, Radix; Redis/BullMQ, Rust/WASM deferred |
| Ecosystem | Studio only | Studio, plus future Music, Artists, Marketplace, Zema integration, behind conceptual boundaries only |
| Audio engine | One "engine" assumed to run everywhere | Portable DSP core separated from browser and server adapters; Node and workers do not get AudioWorklet or OfflineAudioContext |
| Determinism | Not specified | Versioned DSP semantics, deterministic render, reference measurements, real-device spikes gate the engine |
| Durability | "Device-first" | Explicit loss guarantees, crash classes, storage eviction rules, fault-injection testing |
| Sync | Single writer, online lease | Leases cannot bind offline devices: revision checks, fencing tokens, idempotency, both revisions preserved |
| Assets | Content-addressed | Hash is never a credential; tenant-scoped dedup; atomic quota reservation; reference-counted GC |
| Database | RLS mentioned | Pool budgets, tenant context per transaction, non-bypass roles, transactional outbox, explicit worker write boundaries |
| Launch scope | Broad | Re-sorted into launch-critical, launch-evaluated and later; auto vs manual pitch complexity compared |
| Billing | Plans and limits sketched | Provisional plan names only; storage quotas separated from resettable counters; reservation, settlement, reconciliation |
| Governance | ADRs | Full long-term governance: dependency policy, API and format versioning, onboarding, runbooks, business continuity |
| Roadmap | Five gates | Sixteen workstreams, each with acceptance criteria, tests, dependencies, stop condition |
| AI | Not addressed | User audio is never used for AI training by default |

## 3. Contradictions resolved

Eleven inconsistencies in v1.0 are resolved below. Each row says what conflicted and what now governs.

| # | Conflict in v1.0 | Resolution in v1.1 |
| --- | --- | --- |
| 1 | One audio engine "shared by browser, server and workers", yet it relied on AudioWorklet and OfflineAudioContext | Portable DSP core (pure TypeScript, no Web Audio) plus separate browser and server adapters (section 14) |
| 2 | Content-addressed assets, yet cross-tenant deduplication would reveal whether a file exists | Hash is an integrity check only, never an authorizer; dedup is tenant-scoped (section 13) |
| 3 | "API is the only database writer", yet jobs and workers must persist state | Named write boundaries: API owns business tables; workers write only their own job-result tables through narrow roles (section 12) |
| 4 | Single-writer sync via lease, yet offline devices cannot hear a lease being revoked | Lease is advisory; correctness comes from revision checks, fencing tokens and preserved conflicts (section 16) |
| 5 | "Zero data loss" implied, yet browsers can crash, evict storage or lose power | Separate guarantees per failure class; measured crash-loss target of one to two seconds where feasible (section 16) |
| 6 | Row-level security promised, yet pooled connections can leak tenant context | Tenant id set per transaction (`SET LOCAL`), never per session; non-bypass roles; leak tests (section 12) |
| 7 | Queue in Postgres for simplicity, yet jobs must stay consistent with business writes | Transactional outbox: enqueue in the same transaction as the business change (section 12) |
| 8 | Module extraction described as mechanical | Re-stated as a substantial engineering change with data, auth and deployment consequences (section 10) |
| 9 | Plan limits implied in v1.0 tables | No limit values until cost model and validation exist; storage quotas and resettable counters are different things (section 18) |
| 10 | Rights for "publishing" assumed to follow from owning the recording | Publishing requires explicit authorization and rights verification; private projects stay separate from the public catalogue (sections 4, 17) |
| 11 | Manual pitch editing assumed easier than automatic | Compared on cost and risk; neither is assumed easier (section 6) |

## 4. Vision, ecosystem and launch scope

Dimts is a long-term, African-first music technology ecosystem. Only **Dimts Studio** is in scope for the foundation and launch; the other products are named so that today's boundaries do not block them, and nothing is built for them now.

| Product | Purpose | Status |
| --- | --- | --- |
| Dimts Studio | Record, edit, produce, instruments, songwriting, mix, master, export | Launch scope \[A\] |
| Dimts Music | On-demand streaming, playlists, low-data and licensed offline listening | Future |
| Dimts Artists | Profiles, release management, rights verification, analytics, royalties, payouts | Future |
| Dimts Marketplace | Instrument libraries, beats, samples, templates | Future |
| Zema integration | Authorized exchange with a separate lyrics and discovery platform through versioned APIs | Future \[L\] |

**Zema is treated as an external system.** No shared database, no shared login, no shared infrastructure is assumed. Integration would use versioned APIs, stable artist and song identifiers, licensed and (where permitted) synchronized lyrics, and discovery links. Its terms are unknown and need agreement.

**Conceptual boundaries to keep apart from day one** (names only, no schemas or services yet): private creative projects; audio assets; artist identities; public music catalogue; publishing and release management; music rights and licensing; streaming delivery; playback analytics; royalty accounting; artist payouts; marketplace transactions; external integrations. A private studio project never becomes public by default. Publishing is a separate act that needs explicit authorization and rights verification.

### Launch-critical vs evaluated vs later

| Class | Capabilities |
| --- | --- |
| Launch-critical | Simple and Creator modes; reliable recording and recovery; non-destructive editing; multitrack mixing; core effects; Ethiopian scales and rhythms; mastering and export; project portability; cloud sync and version history; sharing; English, Amharic, Tigrinya; subscription enforcement; personal and organizational workspace model; minimal platform admin |
| Evaluated for launch (decide after spikes) | Automatic vocal pitch correction (beginner-friendly); manual pitch editing; virtual instruments, MIDI and beat creation breadth; basic lyrics editing; section markers |
| After launch | Professional mode depth; AI enhancement and stem separation; advanced organization interfaces; native desktop and mobile; marketplace; streaming; publishing; royalties |

## 5. Personas and primary workflows

Six personas drive launch decisions. All are \[S\] assumptions until validated with real Ethiopian creators; section 29 lists the validation as a blocker.

| Persona | Context | Must work for them |
| --- | --- | --- |
| Solo singer (beginner) | Phone or shared laptop, intermittent internet, Amharic or Tigrinya UI | Record, one-tap clean-up, auto pitch help, share a link |
| Songwriter | Lyrics first, little recording gear | Lyrics and sections, melody on piano roll, scale lock, demo export |
| Producer / beatmaker | Mid-range laptop, headphones | Multitrack, MIDI, Ethiopian rhythms and scales, mix, master |
| Small studio | One room, several clients | Workspace, client projects, roles, version history, delivery |
| Church or choir organization | Many members, shared material | Organization workspace, member roles, shared libraries |
| Platform operator (internal) | Dimts staff | Admin console, support access with audit, billing reconciliation |

**Primary workflows**

1. **Record**: check storage, choose input, record to the device in chunks, see a live saved indicator, stop, review, name.
2. **Recover**: reopen after a crash or closed tab, see the recovered take with its length, keep or discard.
3. **Edit and mix**: non-destructive clips and tracks, effects, undo and redo, preview identical to export.
4. **Compose**: pick a scale, play or draw notes, assign instruments, arrange sections, write lyrics.
5. **Master and export**: choose target, render, verify loudness, download WAV or MP3.
6. **Sync and share**: background upload with visible state, resolve conflicts, create a link with permission, revoke it.
7. **Subscribe**: hosted checkout in birr, return, entitlement activates, cancel without losing data.

## 6. Functional requirements

IDs let tests and the roadmap point at requirements. **L** = launch-critical, **E** = evaluated for launch after spikes, **F** = future.

| ID | Requirement | Class |
| --- | --- | --- |
| FR-1 | Simple, Creator and Professional modes share one engine and one project format; Professional exposes more controls, not different data | L (Simple, Creator), F (Professional depth) |
| FR-2 | Record from microphone to local storage in chunks; pause, resume; input selection; live level | L |
| FR-3 | Recover unsynchronized or interrupted recordings; export a portable project | L |
| FR-4 | Non-destructive multitrack timeline: clips, fades, gain, pan, mute, solo, undo and redo | L |
| FR-5 | Core effects: EQ, compressor, reverb, delay, de-noise, limiter; versioned behaviour | L |
| FR-6 | Mastering: loudness target, true-peak ceiling, dithered export, WAV and MP3 | L |
| FR-7 | Automatic vocal pitch correction with scale lock | E |
| FR-8 | Manual pitch editing (note-level) | E, see note below |
| FR-9 | MIDI, piano roll, virtual instruments, beat grid | E (breadth), L (basic) |
| FR-10 | Ethiopian scales (qenet: tizita, bati, ambassel, anchihoye), rhythms and instruments (krar, masinko, washint, kebero) | L (scales, rhythms), E (instrument sound quality) |
| FR-11 | Lyrics editing; verse, chorus, arrangement markers | E |
| FR-12 | Cloud storage, background sync, version history, conflict preservation | L |
| FR-13 | Sharing by link or invite with permission, expiry, revocation | L |
| FR-14 | Personal and organizational workspaces, membership, roles | L (model), F (advanced UI) |
| FR-15 | Plans, hosted checkout, entitlements, cancellation without data loss | L |
| FR-16 | English, Amharic, Tigrinya; extensible locale system | L |
| FR-17 | Minimal platform admin: users, workspaces, plan overrides, billing reconciliation, audit | L |
| FR-18 | AI enhancement, stem separation (isolated workers) | F |
| FR-19 | Desktop and mobile clients | F |
| FR-20 | Marketplace, publishing, streaming, royalties | F |

**Pitch correction: neither path is assumed easier.** Automatic correction needs reliable pitch tracking on noisy, raspy or low-end-microphone voices, a scale model and natural-sounding shifting; its risk is audible artifacts and wrong-note snaps. Manual editing needs the same tracking plus a note-level editing surface, undo semantics and a pitch-shifting renderer that holds up on edited notes; its risk is UI and rendering complexity. Both share the tracker and shifter, so the **spike measures those first** (workstream 7) and the launch decision follows the results. Neither is a launch commitment today \[X\].

**Accessibility and localization** apply to every requirement: keyboard operation of all studio controls, screen-reader labels, visible focus, sufficient contrast, no information by colour alone, Ethiopic script rendering and line breaking, locale-aware numbers and dates.

## 7. Non-functional requirements

Every figure is a **target to be measured** on named reference devices, not a promise. The reference device set (one low-end Windows laptop, one mid-range Android phone, one recent iPhone, one desktop) is chosen in workstream 2 \[S\]. Where a target depends on a spike, it is marked \[X\].

| ID | Area | Target | How it is verified |
| --- | --- | --- | --- |
| NFR-1 | Capture integrity | Zero audio loss on a clean stop | Automated record-stop-compare tests, sample-exact |
| NFR-2 | Outage safety | Zero locally captured audio lost because of network or server failure | Fault injection: kill network and server mid-record, mid-upload |
| NFR-3 | Browser crash | 1 to 2 s of recoverable-audio loss at most, where the browser allows \[X\] | Forced tab kill and process kill on reference devices |
| NFR-4 | Failed upload | Never deletes unsynchronized audio | Fault injection; code rule: local delete only after server-verified hash |
| NFR-5 | Storage exhaustion | Check before record; monitor while recording; stop safely and keep existing audio | Fill-quota tests on reference devices |
| NFR-6 | Real-time audio | No audible dropouts on the reference devices at a defined track and effect load \[X\] | Glitch counters in spikes; listening checks |
| NFR-7 | Latency | Measured round-trip latency per device, compensated in recording alignment \[X\] | Loopback measurement, not an assumed constant |
| NFR-8 | Determinism | Same project, same engine version, same inputs: identical rendered samples | Golden-file render tests |
| NFR-9 | Loudness accuracy | Within a stated tolerance of an independent reference meter \[X\] | Compare against independent measurement tools |
| NFR-10 | Data use | Studio usable on constrained data: no audio download unless requested; resumable transfers | Throttled-network tests |
| NFR-11 | Memory | Bounded decoded-audio cache; long recordings processed from disk, not whole in RAM | Memory profiling on low-end laptop |
| NFR-12 | Availability | Targets set after launch-day baseline; no number promised before measurement | Uptime monitoring, error budget review |
| NFR-13 | Recovery | Database and asset restore proven by drill; recovery time and data-loss objectives set after first drill \[X\] | Scheduled restore drills |
| NFR-14 | Security | No cross-tenant read or write in testing; no hash-as-credential | Automated tenant-isolation suite, external review before launch |
| NFR-15 | Accessibility | Conformance to a stated WCAG level for core flows \[X: level to be chosen\] | Automated plus manual screen-reader and keyboard audit |
| NFR-16 | Maintainability | Small-team operable; module boundaries enforced by tooling | Dependency-rule checks in CI |
| NFR-17 | Compatibility | Any project saved by a released version opens in every later version | Historical project corpus tests |

**What is deliberately not promised**: concurrent-user capacity, audio quality superiority, uptime percentage, or "enterprise readiness". Each needs data this project does not yet have.

## 8. Technology decisions

The stack you approved is adopted. Each row keeps the cost, licence and complexity trade-off visible, and names what still needs verification. Versions are pinned at Phase 2, not here.

| Layer | Choice | Why | Cost / complexity / lock-in | Open verification |
| --- | --- | --- | --- | --- |
| Studio UI | React, TypeScript, Vite | Large hiring pool, mature audio-UI ecosystem | Low cost; bundle size must be budgeted for low-end devices | Bundle and startup budget on reference devices \[X\] |
| Styling / components | Tailwind CSS, Radix UI primitives | Accessible primitives, small custom layer | Low; Radix gives focus and ARIA behaviour for free | Screen-reader test of studio controls \[X\] |
| Client state | Zustand for local UI and engine-facing state; TanStack Query for server data only | Two clear responsibilities, no overlap: server cache vs local state | Low; rule enforced in review | None |
| Backend | Fastify, TypeScript | Lean, schema-first, plugin boundaries suit a modular monolith | Low; smaller ecosystem than NestJS | None |
| Database | PostgreSQL | Relational integrity, RLS, jsonb, queue support | Managed or self-run; portable | Hosting region and provider \[L\] |
| Data access | Drizzle ORM with SQL migrations | SQL-visible, works with RLS and explicit transactions | Low; younger than Prisma | RLS and `SET LOCAL` pattern spike \[X\] |
| Jobs | pg-boss on Postgres | One less service; transactional enqueue | Throughput ceiling; revisit by measurement | Load test against scaling trigger (section 19) \[X\] |
| Deferred | Redis and BullMQ | Add only when pg-boss measurements justify | Extra service to run and secure | Trigger-based \[A\] |
| API | REST with OpenAPI | Typed clients, public contract, easy to version | Low | None |
| Realtime | Server-sent events or WebSocket only for status pushes | Sync state, job progress; not audio | Low | Need not decided until Phase 8 |
| Audio runtime | Web Audio API, AudioWorklet | Only real-time browser option | Device variance is the main risk | Real-device spikes \[X\] |
| Audio core | Independent TypeScript DSP library | Portable across browser, Node, worker | Slower than native for heavy DSP | Profile before any Rust \[X\] |
| Native DSP | Rust to WebAssembly | Only for profiled hot spots | Build toolchain and debugging cost | Justified per module by measurement \[A\] |
| Media processing | FFmpeg server-side | Decode, encode, normalise | **Licence depends on build** (LGPL vs GPL components, codecs, patents) | Licence and build review \[L\] |
| Object storage | Any S3-compatible service | Portable across vendors | Egress and request costs vary | Provider and region \[L\] |
| Local storage | OPFS for audio chunks; IndexedDB for metadata; documented fallbacks | Best browser option for large files | Support, quota and eviction vary by browser | Browser matrix and fallbacks \[X\] |
| Marketing site | Astro | Static, cheap, fast on weak networks | Separate deploy | None |
| Repo / build | pnpm monorepo, Docker, GitHub Actions | Standard, portable | Low | CI minutes budget |
| Testing | Vitest, Playwright, fast-check, real-service integration tests | Covers unit, property, browser, system | Real-device farm cost is the open item | Device access plan \[X\] |
| Observability | OpenTelemetry | Vendor-neutral | Collector and storage cost | Backend vendor choice |
| AI workers | Isolated Python services, later | Ecosystem fit for models | GPU cost; model licences | Model licences \[L\], later |
| Clients | Responsive web / PWA first; desktop and mobile later | One codebase to start | Native shells deferred | Decide after beta data |

**Not adopted and why**: Next.js (a static site needs no server renderer), Prisma (weaker fit with RLS and explicit transactions), NestJS (heavier than a small team needs), Redis at launch (a second stateful service with no measured need), Tauri before a measured desktop need.

## 9. Architecture and data flow

The API is one deployable with enforced module boundaries; the heavy audio and AI work runs in workers that scale on their own. The highlighted boxes are the two parts that scale or change separately: the audio engine on the device, and the workers on the server.

&#91;embedded content: system architecture · device, API modules, data and workers\]

**Reading the flows.** (1) *Record*: the engine writes chunks to the local store; the UI shows saved state; nothing needs the network. (2) *Sync*: the client uploads in the background over signed URLs, the API validates hashes and revisions, then the client may mark local audio as safely uploaded. (3) *Render and transcode*: the API writes the job and its business change in one transaction (outbox); a worker claims it from pg-boss, reads source assets, writes results to object storage and its own result table, and the API reconciles status. (4) *Billing*: hosted checkout, signed webhook, independent provider verification, then idempotent settlement and entitlement change. The marketing site (Astro) is static and separate. No call path depends on Zema, streaming or marketplace systems at launch.

## 10. Domain and module boundaries

Each module owns its tables and exposes a typed interface. Other modules call that interface, never its tables. Tooling enforces this in CI (section 24).

| Module | Owns | May call | Phase |
| --- | --- | --- | --- |
| Identity | Users, sessions, MFA, SSO links | none | 3 |
| Workspaces | Personal and organization workspaces, members, roles, invitations | Identity | 3 |
| Assets | Asset records, upload sessions, hashes, quota reservations, signed URLs, reference tracking, GC | Workspaces, Entitlements | 3 |
| Projects | Project documents, revisions, version history, sync state, conflicts | Workspaces, Assets | 8 |
| Sharing | Links, invitations, permissions, expiry, revocation | Workspaces, Projects, Assets | 8 |
| Entitlements | Plan to capability mapping, usage counters, reservations | Workspaces | 9 |
| Billing | Plans, subscriptions, payments, provider events, refunds, reconciliation | Entitlements, Workspaces | 9 |
| Jobs | Job definitions, results, retry and dead-letter state | Assets, Projects | 3 onward |
| Admin | Support actions, audit views, plan overrides | All, read-mostly, every action audited | 9 |
| Audit | Append-only record of security and financial actions | none (called by others) | 3 |
| Notifications | Email and in-app messages | Identity | 9 |

**Client-side packages** are separate from server modules: audio-core (pure DSP), audio-engine-web (browser adapters), project-format (schema and migrations), studio-ui, sync-client, i18n. The audio core and project format import nothing from React, Fastify or the database.

**Future domains have names, not code.** Catalogue, Releases, Rights, Streaming, Playback analytics, Royalties, Payouts, Marketplace and External integrations sit outside the studio core. Private projects never reference them; a future release would be a *copy* of approved audio made through an explicit publish action, not a view into a private project.

**Module extraction is not mechanical.** Moving a module into its own service changes: the transaction boundary (what was one database transaction becomes eventual consistency), authentication between services, data ownership and migration, observability, deployment and failure modes. It is a substantial engineering change that needs its own ADR, tests and rollback plan. The monolith is chosen because that cost is not worth paying until measurements demand it.

## 11. Monorepo structure

One pnpm workspace with three kinds of code: deployable apps, shared packages, and operations files. The "Phase" column in section 10 and below is the roadmap workstream number from section 27.

```text
dimts/
  apps/
    studio/            React + Vite PWA
    api/               Fastify modular monolith
    worker/            pg-boss job runners (render, transcode)
    marketing/         Astro static site
    admin/             minimal platform admin UI (may start inside studio)
  packages/
    audio-core/        pure TypeScript DSP: no DOM, no Node APIs
    audio-web/         AudioWorklet, recorder, playback adapters
    audio-node/        offline and server render adapter
    project-format/    schema, validators, version migrations
    sync-protocol/     revision, fencing, idempotency types
    api-contract/      OpenAPI source and generated client
    entitlements/      plan to capability definitions (data, not prices)
    i18n/              en, am, ti catalogues + locale utilities
    ui/                Radix-based accessible components
    config/            shared TS, lint, test configuration
    testing/           fixtures, golden audio, fault-injection helpers
  ops/
    docker/  ci/  runbooks/  migrations/
  docs/
    adr/  architecture/  onboarding/
```

**Dependency rules** (enforced in CI by a dependency-boundary checker): `audio-core` and `project-format` depend on nothing in this repo; `apps/studio` may use packages but never `apps/api`; `apps/api` modules import only each other's public entry point; `apps/worker` uses `audio-core`, `audio-node` and job contracts, never API internals. The generated API client is the only way the studio talks to the server.

**Why packages, not services:** the pure audio and format packages are the long-lived assets. They can move to a desktop or mobile shell later without being rewritten, and they are testable alone.

## 12. Database, pooling, tenancy and write boundaries

PostgreSQL is the single system of record. The rules below remove the weaknesses found in v1.0: unbounded connections, tenant leakage through pooling, and an unclear answer to "who may write?".

### Connection budgets

PostgreSQL has a hard connection limit, and every process that opens connections spends from it. **Pools are bounded from day one.** The budget is a written table, set when the hosting plan is known and checked in CI configuration:

| Consumer | Pool | Rule |
| --- | --- | --- |
| API instances | Fixed maximum per instance | Instances times pool maximum stays under the API share of the limit |
| Workers | Fixed maximum per worker process | Worker concurrency never exceeds its pool |
| Maintenance and migrations | Separate small reservation | Never competes with request traffic |
| Reserve | Held back for admin and emergencies | Not allocated to any consumer |

A connection pooler (PgBouncer or the host's equivalent) is added only if the budget cannot be met; transaction pooling is compatible with the tenant-context rule below only if context is set per transaction. Actual numbers \[X\] depend on the hosting plan \[L\].

### Tenant isolation

- Every tenant-owned table carries a workspace id and has **row-level security** enabled and forced.
- The application connects as a **non-owner, non-superuser role without the bypass-RLS attribute**. Migrations run as a different role.
- Tenant context is set with `SET LOCAL` **inside each transaction**, never per session, so a pooled connection cannot carry one tenant's context into another request. Requests without context see nothing.
- A mandatory test suite connects through the real pool, interleaves requests for two tenants, and fails if any read or write crosses the boundary or if context survives a transaction end.

### Transactions and jobs

- A request is one transaction unless a step is explicitly external (payment provider, object storage); those steps are idempotent and recorded.
- **Transactional outbox**: the job row is inserted in the same transaction as the business change, so a job cannot exist without its cause, and a cause cannot lose its job.
- Jobs are **idempotent** (a job key, safe to run twice), have bounded concurrency per queue, bounded retries with backoff, and a **dead-letter** state that raises an alert and is visible in admin.

### Who may write (resolves the v1.0 contradiction)

| Writer | May write | May not write |
| --- | --- | --- |
| API role | All business tables of its modules | Other modules' tables directly |
| Worker role | Its own job result and progress tables; asset records for derived files through a narrow stored function that checks workspace and quota | Users, billing, entitlements, project documents |
| Migration role | Schema only | Application data except in reviewed data migrations |
| Read-only analytics role, later | Nothing | Everything |

### Indexing, pagination and migrations

Every list endpoint uses keyset pagination on an indexed, stable ordering, with a maximum page size. Every tenant-scoped query is covered by an index starting with the workspace id, checked by an automated query-plan test on realistic data. Migrations are numbered SQL files, forward-only in production, written to be backward compatible for one release (add before use, remove after), and rehearsed on a restored copy before release. A bad release is rolled back by deploying the previous application version against the still-compatible schema, not by reversing the migration.

## 13. Storage, assets and tenant isolation

Audio lives in S3-compatible object storage as immutable, workspace-scoped assets. A content hash proves a file's integrity; it never grants access.

### Rules

1. **Hash is not a credential.** Every read or write of an asset is checked against ownership, workspace permission or an explicit sharing grant. Knowing a hash gives nothing.
2. **Tenant-scoped deduplication.** Identical files in two workspaces are stored twice. Global deduplication would let a user learn whether someone else holds a file, by seeing an upload "already exist". It is not adopted unless a later review shows it is safe and worth the saving.
3. **Validate before accept.** The server recomputes the hash and checks size, container format and decodability on the stored bytes; a client's claimed hash is never trusted. Invalid uploads are discarded and the client told.
4. **Atomic quota reservation.** Starting an upload reserves bytes in the same transaction that creates the upload session; completion converts the reservation to usage; failure, cancellation or expiry releases it. A sweep releases abandoned reservations, and a reconciliation job compares recorded usage to actual storage and alerts on drift.
5. **Signed URLs with strict scope.** Each upload or download URL names one object, one method, a short expiry and the issuing workspace; the API issues it only after the permission check. Long-lived public URLs are not used for private audio.
6. **Reference tracking and safe garbage collection.** Each project revision records the asset ids it uses. An asset is deletable only when no retained revision, share, export or legal hold references it, and only after a grace period; deletion is a two-step mark then sweep, with the sweep re-checking references.
7. **Retained versions keep their assets.** Version history retention and asset retention are one policy: pruning a revision may free assets, and nothing else may.

### Reconciling originals, backups and deletion

| Situation | Behaviour |
| --- | --- |
| Normal edit | Originals are immutable; edits are instructions in the project document |
| User deletes a recording | Soft delete first, visible in trash; hard delete after the retention window if unreferenced |
| User asks for account deletion | Data purged from live storage within a stated window; deletion recorded in audit without content |
| Backups | Backups age out on their own schedule; deleted data is not restored into live use, and a restore replays pending deletions \[L: confirm acceptable backup retention against privacy law\] |
| Legal hold or unpaid-account grace | Deletion paused and logged; the reason is auditable |

Exports are generated files with their own expiry and are tracked as references, so a pending export keeps its inputs alive until delivered or expired.

## 14. Audio engine

The engine is three layers with one rule: **the DSP core knows nothing about any runtime.** It processes blocks of samples handed to it. Browser and server adapters supply the samples and the clock.

| Layer | Contains | Runs in | Must not use |
| --- | --- | --- | --- |
| DSP core (`audio-core`) | Mixer maths, gain and pan, fades, EQ, dynamics, reverb, delay, loudness metering, true-peak limiter, sample-rate conversion, dither, pitch tools, MIDI and synth voices, versioned effect definitions | Browser, Node, any worker | DOM, Web Audio, Node APIs, timers |
| Browser adapters (`audio-web`) | AudioWorklet host, microphone capture, OPFS chunk writer, real-time playback scheduler, latency measurement | Browser only | Server code |
| Offline and server adapters (`audio-node`) | Decode and encode via FFmpeg, block-by-block offline render, disk-backed streaming | Node worker processes | Browser APIs |

AudioWorklet and OfflineAudioContext are **browser features**. Node and arbitrary workers do not have them, so nothing in the core or in server rendering may depend on them. The browser may use OfflineAudioContext for convenience only if its output is proven identical to the core's render; otherwise the core renders in a worker.

### Design requirements

- **Deterministic rendering.** The same project document, engine version and input files produce identical output samples on every adapter. No wall-clock time, no unseeded randomness (dither uses a seeded generator), fixed floating-point operation order. Verified by golden-file tests across Node and browsers.
- **Versioned DSP semantics.** Each effect and mixer algorithm has a version recorded in the project. A new algorithm gets a new version; old projects keep rendering with the algorithm they were saved with until the user opts to upgrade. Changing a released algorithm in place is forbidden.
- **Compatibility across engine versions.** A corpus of historical projects and their reference renders runs in CI; a change that alters an old render fails the build unless it is a declared, versioned change.
- **Sample-rate conversion.** One tested resampler in the core, with documented quality settings, used by import, project playback and export. No mixed use of browser and custom resamplers in one render.
- **Channel mapping and clipping.** Mono, stereo and later multichannel sources map by explicit rules; the master stage never clips silently: headroom is measured, and export applies a true-peak-aware limiter and reports any change.
- **Real-time budgets.** The audio thread allocates no memory in steady state and never waits on I/O. Per-block CPU time is measured against the block duration on the reference devices; effect and track limits per mode follow from those measurements \[X\], not from guesses.
- **Disk-backed processing.** Long recordings are streamed from disk (OPFS in the browser, temp storage on workers) in blocks; decoded audio is held in a **bounded cache** with eviction, sized by device memory. Nothing assumes a whole file fits in RAM.
- **Latency compensation.** Round-trip latency is **measured per device** with a loopback test and stored; recorded takes are aligned using the measurement. No fixed constant is assumed.
- **Independent reference measurements.** Loudness, true peak, filter response and resampler error are checked against independent tools and published reference signals, not only against Dimts's own code. Tolerances are stated in the test, and passing them is the only quality claim made.

### Real-device spikes before commitment

The engine is **not** committed beyond the spikes until they report. Each spike has a pass condition written beforehand.

| Spike | Question | Evidence needed |
| --- | --- | --- |
| A | Does AudioWorklet playback of N tracks with the launch effect set run glitch-free on the reference devices? | Glitch counter and listening result per device |
| B | Can OPFS chunked recording survive tab kill, browser kill and storage pressure, and what is the actual loss window? | Forced-crash runs, measured audio lost |
| C | Is the pure-TypeScript core fast enough, or is a specific module a profiled hot spot? | CPU profile per module; Rust/WASM only if a module fails its budget |
| D | Does the same render produce identical samples in browser worker and Node? | Byte comparison of golden renders |
| E | Can pitch tracking and shifting meet a defined quality bar on raspy, noisy, low-end-microphone voices? | Blind listening on a representative voice set plus objective pitch error |
| F | What latency and clock drift do real microphones and Bluetooth devices show? | Loopback logs across devices |

## 15. Project format and versioning

A project is a versioned JSON document that *describes* a song: tracks, clips, effects, MIDI, lyrics, markers and settings. It never contains audio bytes. Audio is referenced by workspace-scoped asset id plus content hash.

| Part | Rule |
| --- | --- |
| Format version | A single integer `formatVersion` in every document; readers refuse unknown *newer* versions with a clear message and never silently drop fields |
| Migrations | One pure function per version step (`v3 to v4`), tested against the historical corpus, run on open; the original document is kept as a revision before migration |
| Engine semantics | Each effect and mixer node stores its algorithm version (section 14) so old projects render as saved |
| Unknown fields | Preserved on round trip where a newer client wrote them, so older clients do not destroy data |
| Non-destructive | Source audio is immutable; clips store offsets, gain and fades as instructions |
| Identifiers | Stable ids for tracks, clips and notes, so sync and history compare by id, not by position |
| Size | Large data (take audio, stems) is an asset, never inline; MIDI and lyrics stay inline within a bounded size |
| Compatibility promise | Every released version opens in every later version. A change that breaks that is a release blocker |
| Corpus | Real and synthetic projects from each released format version are kept forever and replayed in CI |

### Portable export

A **portable project package** is a single archive containing the project document, all referenced audio at original quality, a manifest with hashes, and a plain-language readme describing the format. The user can export at any time, including offline and on any plan, including after cancellation. Import verifies hashes and runs migrations. This is the answer to "who owns my creative work": the user holds a complete, documented copy that does not depend on Dimts being online or in business \[A\].

### Interchange

WAV and MP3 export are launch scope. Stems export, MIDI file import and export, and a documented open description of the package are strong candidates for early after-launch work; any interchange format claim is verified against files from other software before it is advertised.

## 16. Durability, offline and synchronization

The device holds the first, authoritative copy of anything it captured; the server holds the shared copy. A guarantee is only stated for a failure class it can actually survive.

### Guarantees by failure class

| Failure | Guarantee | Basis |
| --- | --- | --- |
| Clean stop (user presses stop) | Zero audio loss | Final chunk flushed and verified before the UI says saved |
| Network or server outage | Zero locally captured audio lost | Recording never depends on the network; local data is deleted only after the server has confirmed the verified hash |
| Failed or partial upload | Local audio is never deleted | Upload is resumable and retried; deletion is a separate confirmed step |
| Browser tab or process crash | Target: 1 to 2 s of audio may be lost, where the browser allows \[X\] | Chunks flushed at a short interval; measured in spike B on real devices |
| Storage full mid-recording | Recording stops safely, existing audio kept, user told | Free space checked before start and monitored; write failure handled as a stop |
| Operating-system crash or power loss | **Not guaranteed.** Data flushed to the browser's storage may not have reached the disk; the loss window is measured, not promised \[X\] | Browsers do not promise durability across power loss |
| Device lost, broken or wiped | Only audio already synchronized is safe | Hence prominent sync state and optional automatic upload |
| Browser evicts site data | Audio can be lost unless persistent storage is granted | See below |

### Browser storage limits

Browsers may evict a site's storage under pressure unless the site holds **persistent storage**, which the browser may grant, deny or ask the user about, and policy differs by browser and by installed vs tab use. Dimts therefore: requests persistence at first recording; shows the result plainly; warns when it is not granted and tells the user to sync or export; checks estimated quota before recording and continuously during it; and keeps documented fallbacks where OPFS is missing or limited (IndexedDB chunks, then a lower-quality capture with a warning, then a download-as-you-go option) \[X: matrix tested on reference browsers\].

### Recovery and visible state

On start the app scans for unfinished takes and offers to recover them, showing length and time. Every recording and project shows one clear state: *Recording*, *Saved on this device*, *Uploading*, *Synced*, *Needs attention*, or *Conflict*. A single page lists everything not yet synchronized, and the portable export (section 15) works fully offline.

### Synchronization protocol

A lease cannot enforce exclusive editing on a device that is offline, because that device cannot hear it being revoked. So correctness never relies on the lease. It is only a hint to reduce conflicts.

1. **Revisions.** Every project save carries the revision it was based on. The server accepts a save only if that is still the latest; otherwise it rejects it with the current revision.
2. **Idempotency.** Each save and upload carries a client-generated key; a retry returns the original result and never applies twice.
3. **Advisory lease with fencing.** The server may grant a time-limited "editing" lease and a monotonically increasing **fencing token**. Every write includes the token; the server rejects a token older than the latest issued. An expired or revoked lease holder is a *stale writer*: its writes are rejected, not merged.
4. **Conflicts preserve both.** A rejected stale save is stored as a separate revision branch tagged with its device and time. The user sees a conflict, compares, and chooses; neither side is deleted. Automatic merging is allowed only for changes proven independent (for example, different tracks) and is itself recorded as a new revision.
5. **Clock independence.** Ordering uses server revisions, never device clocks.
6. **Audio is immutable**, so audio never conflicts; only the project document can.

All of this is tested by **fault injection**: dropped and duplicated requests, requests arriving out of order, a stale writer returning after expiry, a crash between local write and upload, a full disk, a killed tab, and clock skew, each with an asserted outcome; the real-device results from spike B and the browser matrix are added before launch.

## 17. Security, privacy and rights

The prototype's direction is kept (hashed passwords, TOTP with sealed secrets, OIDC with PKCE, CSRF origin checks, rate limits, audit log) and strengthened in the areas below. No part is called secure until an independent review and the verification listed in section 20 have passed.

| Area | Design |
| --- | --- |
| Platform administrators | Separate admin authentication, **mandatory MFA** (no opt-out), short sessions, network or device restrictions where feasible, no shared accounts |
| Support access | Least privilege: support sees metadata by default; access to a customer's audio needs a time-limited, customer-visible grant or explicit consent, logged with reason |
| Private and unreleased recordings | Never public by default; no public listing; signed, expiring access; preview links individually revocable; no content in logs or analytics |
| Tenant isolation | Row-level security, non-bypass roles, per-transaction tenant context, automated cross-tenant tests (section 12) |
| Asset access | Every access authorized; hashes never credentials; scoped signed URLs (section 13) |
| Secrets | Held in the host's secret store or a managed vault, never in the repository or images; rotation procedure documented; separate secrets per environment; application-level sealing keys with key versioning |
| Supply chain | Lockfile with pinned versions, automated vulnerability alerts, signed releases and build provenance where the platform supports it, minimal base images, licence scanning, review for any new dependency; installs in CI run with scripts reviewed |
| Auditable financial operations | Every plan change, refund, manual adjustment and webhook outcome is written to an append-only audit trail with actor, reason and before-after state |
| Audio-processing sandboxes | Media parsing is a classic attack surface: workers run as unprivileged users in containers with no secrets, no inbound network, outbound limited to storage, CPU, memory, time and file-size limits per job; decoders are updated promptly |
| Incident response | Written plan: severity levels, on-call contact, containment, evidence preservation, user and regulator notification steps \[L\], post-incident review |
| Retention and deletion | Stated retention per data type; user-initiated deletion and account purge (section 13); logs expire |
| Privacy-preserving analytics | Product analytics are aggregate, minimise personal data, never include audio or file names, and respect consent; no third-party tracker without review |
| Consent | Clear consent for any optional data use; separate from terms of service; withdrawable |

### AI and user audio

**User audio is not used to train AI models by default.** Any future use requires separate, explicit, revocable, opt-in consent, disclosed plainly. This applies to Dimts and to any vendor processing audio on its behalf, and is checked in vendor contracts \[L\].

### Rights for future publishing

Private studio use and public release are different legal acts. Before any public publishing, streaming or sale, independent verification would be needed of the rights in the composition, the sound recording, the performances, any samples or loops, any lyrics, and publishing and distribution rights, as applicable, plus who is entitled to be paid. Dimts would require explicit authorization from the account holder, rights declarations, and a verification and takedown process. What those rules legally require in Ethiopia and in target markets is **not decided here**; it is a legal question (section 23).

## 18. Subscription and billing

Billing has four provisional plan names (Free, Pro, Team, Enterprise) and no values. **Prices, storage limits, track limits, processing quotas and seat limits are not set here**; they come after the operating cost model (section 22) and customer validation (section 29). Plan definitions live as data, so changing them never needs a code release.

### Two kinds of limit

| Kind | Examples | Behaviour |
| --- | --- | --- |
| **Persistent quota** | Stored audio bytes, number of projects, seats | Measured as current usage; freed when data is deleted; never resets |
| **Resettable counter** | Render minutes, exports per period, AI processing minutes | Counts consumption within a period; resets on a defined boundary; unused amounts do not carry over unless a plan says so |

### Reservation, settlement and reconciliation

Before any metered action starts, the server **reserves** the expected amount atomically in a transaction (so two parallel requests cannot both pass a limit). On success it **settles** the reservation to actual use; on failure or timeout the reservation is released. A reconciliation job compares counters to ground truth (stored bytes, completed job records) and corrects and alerts on drift. Entitlements are checked **on the server for every gated action**; the client only hides controls.

### Payments

- **Currency**: ETB is the initial commercial currency, with integer minor units and an explicit currency code on every amount. Approximate display conversion to another currency is optional and labelled approximate, with its date.
- **Hosted checkout** with the provider, so card and wallet details never touch Dimts servers.
- **Independent verification**: a redirect or webhook alone never activates a plan; the server queries the provider for the transaction before settling.
- **Signed webhooks**, verified, stored raw, and processed idempotently by provider event id.
- **Subscription lifecycle**: pending, active, grace, past due, cancel-at-period-end, ended, with defined transitions and a grace period before access is restricted.
- **Cancellation without data loss**: on downgrade or end, data stays readable and exportable; creation is limited; deletion follows a stated, announced retention policy, never a surprise.
- **Refund accounting**: refunds are recorded as their own entries linked to the original payment, never edits of it.
- **Reconciliation**: a scheduled job compares the provider's records to Dimts's, and unresolved differences are surfaced to administrators.

**Chapa is provisional.** Whether it can onboard Dimts, pay out to a Dimts account, support recurring charges as needed, and meet technical, financial and regulatory requirements is **unverified** \[L\]. The billing module hides the provider behind an interface so a second provider can be added without changing entitlements.

### Separate financial domains

Studio subscription billing is one domain. Future artist royalties and payouts are different: different legal basis, different ledgers, different data, different compliance. They must not share tables or code paths with subscriptions, and no schema for them is created in the studio phase.

## 19. Infrastructure and scaling triggers

The launch footprint is deliberately small: one API deployment (at least two instances once availability matters), one worker pool, one managed PostgreSQL, one S3-compatible bucket, a static site on a CDN, and one observability pipeline. Everything is in containers and configured by environment, so it can move between vendors \[A\]. Hosting provider and region are open (section 29) and depend on legal, latency and cost facts not yet known \[L\].

Scaling is driven by **measured triggers**, not by anticipation. Thresholds are set from the baseline measured in the beta; none is invented here.

| Signal | Meaning | First response | Escalation |
| --- | --- | --- | --- |
| API p95 latency or error rate above its set budget | Compute or a slow query | Profile; fix query or index; add API instances | Split read-heavy paths; cache |
| Database connections near the budget (section 12) | Connection pressure | Tune pool sizes; add a pooler | Move heavy reads to a replica |
| Database CPU, I/O or storage trend crossing its set line | Database saturation | Index and query work; vertical upgrade | Replica; partition large tables |
| Queue age or backlog above its set limit for a sustained period | Worker shortage or slow jobs | Add worker processes; tune concurrency | Separate queues per job type |
| pg-boss throughput or its database load above its set share | Queue is competing with business traffic | Separate the queue's database or schema | **Adopt Redis and BullMQ**, only if measurement shows pg-boss is the limit |
| Render jobs exceed a set duration on target inputs | Compute-bound DSP | Profile; optimize in TypeScript | Rust/WASM for the profiled module; larger worker class |
| Egress and storage cost growth versus revenue | Cost pressure | Lifecycle rules; compression policies; CDN for public delivery | Re-evaluate vendor and region |
| A module's release cadence, team ownership or load diverges from the rest | Boundary strain | Tighten the module interface | Extract it **as a deliberate project** (section 10) |
| Marketing or share-page traffic strains the API | Static load | CDN caching | Separate the public-delivery path |

Cost and resource monitoring tracks, per environment: compute hours, database size and connections, storage bytes and request counts, egress, worker minutes, and payment-provider fees. A budget alert is configured before launch, and each scaling step has an owner who decides after reading the numbers.

## 20. Testing and quality assurance

Tests are organised by the risk they cover. A guarantee in this document is not considered met until its test exists, runs in CI or on a scheduled device run, and passes.

| Layer | Tooling | What it proves |
| --- | --- | --- |
| Unit | Vitest | Pure logic: DSP blocks, format migrations, entitlement rules, money maths |
| Property-based | fast-check | Invariants across many random inputs: migrations never lose fields, reservations never exceed limits, resampler round trips stay within tolerance, sync never applies a save twice |
| Audio reference | Golden renders, published test signals, independent meters | Determinism, loudness, true peak, filter and resampler accuracy within stated tolerances |
| Historical compatibility | Corpus of every released project version | Old projects still open and render as saved |
| Integration with real services | Real PostgreSQL, real S3-compatible storage, payment provider sandbox, in containers | Tenant isolation, RLS, outbox, signed URLs, quota, webhook handling; mocks are not accepted for these |
| Browser end to end | Playwright with a fake microphone | Recording, editing, sync, recovery, sharing, billing flows |
| Fault injection | Network, storage and process failure harness | Guarantees in section 16: no loss across drops, crashes, full disk, stale writers |
| Real devices | Reference device set, manual and scripted | AudioWorklet stability, OPFS behaviour, latency, battery and thermal behaviour, real microphones |
| Security | Dependency scanning, secret scanning, static analysis, tenant-leak suite, external penetration test before launch | No known critical issue at release; findings tracked to closure |
| Accessibility | Automated checks plus manual keyboard and screen-reader audit | Core flows operable without a mouse or sight |
| Localization | Pseudo-locale and native-speaker review for Amharic and Tigrinya | Text fits, Ethiopic script renders, no hard-coded strings |
| Performance | Budgets on reference devices and throttled networks | Startup, memory and CPU stay inside written budgets |
| Restore drills | Scheduled database and asset restore | Backups are usable, not merely present |

**Test data** never includes real user audio. A fixed, licensed corpus of synthetic and consented voices (including raspy, noisy and low-quality microphone samples) supports pitch, de-noise and loudness work.

**Release gate**: a release candidate must pass unit, property, integration, end-to-end, compatibility and fault-injection suites; any change to engine output needs a declared engine version bump.

## 21. Deployment and disaster recovery

**Environments**: local, CI, staging (production-like, with provider sandboxes), production. Staging runs the same container images and the same migrations as production.

**Release path**: merge to main, CI builds one immutable image per app, staging deploy, automated smoke and end-to-end checks, manual approval, production deploy with a gradual rollout where the host supports it, then post-deploy checks. Database changes follow the compatible-for-one-release rule (section 12), so rollback is redeploying the previous image. Risky features ship behind feature flags (section 24) and are enabled for a small group first.

**Disaster recovery** is defined by what is backed up, how often it is restored in practice, and who acts.

| Asset | Protection | Verification |
| --- | --- | --- |
| PostgreSQL | Continuous log archiving or equivalent point-in-time recovery, plus periodic full backups, stored in a different account or provider from the primary | Scheduled restore into an isolated environment with data checks; time taken is recorded |
| Object storage | Versioning or replication to a second location; lifecycle rules that respect deletion requests (section 13) | Sampled restore and hash comparison against database records |
| Secrets and keys | Escrowed recovery procedure for sealing keys, held by at least two named people | Annual recovery rehearsal |
| Infrastructure definition | Everything reproducible from the repository and a documented manual-step list | Rebuild into a clean account on a schedule |
| Client devices | Not a server concern: portable export and sync state (section 16) | Included in recovery tests |

**Recovery objectives** (how much data may be lost, how long recovery may take) are **not promised until the first restore drills have produced real numbers**, then written down and tested again \[X\]. Until then the blueprint claims only that backups exist and are being verified.

**Runbooks** (section 24) cover: database failover or restore, object-store outage, payment webhook backlog, job queue backlog and dead letters, secret compromise, tenant-isolation incident, and regional or provider outage.

## 22. Operating cost model

No amounts are given because no vendor has been chosen and no usage has been measured. This section defines **what must be modelled** before plan limits or prices are fixed, and the cost levers that matter most for Ethiopian users and a small team.

| Cost driver | What decides it | Lever |
| --- | --- | --- |
| Object storage | Average stored audio per user times users, retention, versioning, backup copies | Original-quality retention rules, lossless-to-compressed policies for derived files, lifecycle tiers, dedup within a workspace |
| Egress | Playback and download volume, share links, sync re-downloads | CDN for public shares, client-side caching, no automatic audio download, low-bitrate preview renditions |
| Compute: API and database | Concurrent usage, query efficiency | Index discipline; managed vs self-run trade-off |
| Compute: workers | Render and transcode minutes per user, plan quotas | Do rendering on the device where possible; server render only when needed; quotas per plan |
| AI processing, later | GPU minutes per feature | Paid plans only; per-minute reservation (section 18); batch off-peak |
| Payment fees | Provider and currency conversion | Provider choice per market; annual plans |
| Observability | Log and trace volume | Sampling, short retention for debug data |
| Team | Engineers, support, security review | Not a technical decision; see D1 |
| Compliance and legal | Entity, counsel, reviews | See section 23 |
| Device testing | Reference devices and any device farm | Own a small fixed device set before renting a farm |

**Key structural choices that reduce cost without feature loss**: device-first rendering moves compute to the user's hardware; static marketing and shared-page delivery sits on a CDN; the Postgres-backed queue avoids a second stateful service; object storage portability allows moving to the cheapest suitable provider.

**What to produce before pricing** (workstream 2): per-user monthly cost at several usage profiles (light singer, heavy producer, small studio), computed from measured storage per hour of audio and measured render minutes; a margin target set by the business; and break-even by plan under those profiles. Prices in birr then follow from the cost model, a payment-fee estimate and customer willingness-to-pay research, not from competitor guesses.

## 23. Licensing and regulatory questions for independent verification

This section is a list of **questions**, not legal conclusions. Nothing here has been checked with a lawyer, accountant, regulator or vendor. Each item needs a qualified person before the related phase starts.

| # | Question | Needed before | Ask whom |
| --- | --- | --- | --- |
| L1 | Which FFmpeg build, codecs and encoders will be used, and what are their licence and patent obligations for a hosted commercial service (LGPL vs GPL components, MP3 and AAC encoding)? Is a different encoder or a client-side encoder preferable? | Workstream 3 | Open-source licensing counsel |
| L2 | Licences of every dependency, font, icon set, sample, soundfont and instrument recording, including Ethiopian instrument samples: who recorded them, who owns them, what use is permitted? | Workstream 6 | Counsel; rights holders |
| L3 | Can Chapa onboard Dimts, pay out to the intended account, support the needed payment methods and subscriptions, and what are fees, settlement time and dispute handling? | Workstream 9 | Chapa; accountant |
| L4 | What business registration, tax registration and invoicing are required to charge Ethiopian customers, and any foreign-exchange or cross-border rules for international customers and vendors? | Workstream 9 | Ethiopian accountant and counsel |
| L5 | Ethiopian data protection, electronic transaction and consumer rules that apply to storing user audio and personal data, including any data-location or cross-border transfer restrictions | Workstream 3 | Ethiopian counsel |
| L6 | Privacy law in markets reached later (data-subject rights, consent, breach notification) | Before expansion | Counsel per market |
| L7 | Content liability and takedown duties for user-uploaded and shared audio, and abuse reporting process | Workstream 8 | Counsel |
| L8 | Hosting vendor terms: data location, support, exit, export of data, sanctions or availability constraints in Ethiopia | Workstream 3 | Vendor; counsel |
| L9 | Licences of future AI models and training data; vendor terms about use of submitted audio | Workstream 12 | Counsel |
| L10 | Music rights for future publishing and streaming: composition, recording, performance, publishing, lyrics; collecting societies; mechanical and performance royalties; neighbouring rights | Before workstreams 13 to 16 | Music-rights counsel |
| L11 | Terms for the Zema integration, lyric licensing and identifier sharing | Workstream 15 | Zema; counsel |
| L12 | App-store policies and payment rules if native apps are built | Before native clients | Store policies; counsel |
| L13 | Accessibility legal expectations in target markets | Before launch | Counsel |

The engineering design assumes only that these answers might **constrain** the design, and is built so each can be changed: encoder behind an adapter, payments behind an interface, hosting portable, content rules and takedown behind a process.

## 24. Long-term engineering governance

The goal is a codebase a small team can run for years and a new developer can join without any particular tool, person or AI assistant. Every rule below is something that can be checked, preferably by CI.

| Topic | Policy |
| --- | --- |
| Runtimes | Support the current Node LTS and the previous one during overlap; pin versions in the repo; browsers supported per a written matrix with minimum versions and the fallbacks of section 16; the matrix is reviewed each release |
| Dependencies | Lockfile committed; automated update proposals reviewed weekly; security fixes applied within a stated time by severity; each new dependency needs a one-paragraph justification (licence, maintenance, size, alternative); no dependency on a single maintainer's unreviewed package for core paths |
| Backward compatibility | Public API, project format and exported package follow the rules below; breaking changes need an ADR and migration |
| Versioned APIs | Public REST API is versioned in the path; additive changes only within a version; deprecation announced with a stated notice period; OpenAPI is the source of truth and is diffed in CI for breaking changes. Internal module interfaces are versioned by the repository itself |
| Versioned project format | See section 15 |
| Versioned audio semantics | See section 14 |
| Historical compatibility tests | Corpus replay in CI (section 20) |
| Portable export | Exists from the first release; tested on every release |
| Data migration | Forward-only, compatible for one release, rehearsed on restored data |
| ADRs | One short record per significant decision: context, options, decision, consequences, status; stored in the repository; superseding is recorded, not edited away |
| Coding conventions | One formatter and linter configuration; strict TypeScript; no implicit any; naming and error-handling conventions documented; module boundaries enforced by a dependency checker |
| Documentation | README per package, architecture overview, API reference generated from OpenAPI, runbooks, onboarding guide; a change that alters behaviour updates its doc in the same pull request |
| Release management | Semantic versions for packages and format; changelog from merged changes; tagged immutable builds; staged rollout; named release owner |
| Feature flags | Flags are data, owned and dated; each has an expiry review; a flag may gate exposure but never security or entitlement checks |
| Accessibility | A named target level and a review step in the definition of done for UI changes |
| Developer onboarding | A new developer runs the whole system locally from a documented command sequence and passes a first-task checklist; the time it takes is recorded and kept short |
| Operational runbooks | One per scenario in section 21, rehearsed at least once before launch |
| Vendor portability | Every external vendor sits behind an interface (storage, payments, email, queue, observability); an exit note per vendor states what it takes to leave |
| Business continuity | Bus factor of one is a tracked risk: at least two people hold access to each critical system; credentials and recovery are documented; a short "if the founder is unavailable" guide exists; source and data are not held only in one person's account |
| AI-assistant independence | Knowledge lives in the repository, tests and docs, not in a chat history; any assistant's output is reviewed and tested like any contributor's |

## 25. Architecture decision records

Each record is summarised here; the full one-page version (context, options, consequences) is written into the repository at workstream 2. Status uses the tags from section 1.

| ID | Decision | Status | Main consequence | Revisit when |
| --- | --- | --- | --- | --- |
| ADR-001 | Rebuild on a new foundation | \[A\] | Clean architecture; cost of re-verifying ported logic | Never, unless spikes fail |
| ADR-002 | Selectively port independently verified prototype logic | \[A\] | Faster start; each port needs a fresh test against reference data | Per port |
| ADR-003 | Modular monolith with staged infrastructure | \[A\] | Simple operations; extraction later is substantial work | A scaling trigger fires |
| ADR-004 | Fastify and TypeScript backend | \[A\] | Small surface; fewer conventions imposed than NestJS | Team grows well beyond a few engineers |
| ADR-005 | PostgreSQL with Drizzle and SQL migrations | \[A\] | SQL stays visible; RLS usable; younger library | RLS spike fails |
| ADR-006 | pg-boss for jobs; Redis and BullMQ deferred | \[A\] | One datastore; transactional outbox; throughput ceiling | Queue trigger fires |
| ADR-007 | REST with OpenAPI as the public contract | \[A\] | Typed clients, simple versioning | A real need for streaming APIs |
| ADR-008 | Portable TypeScript audio core, separate adapters | \[A\] | Same maths everywhere; slower than native | Profile shows a hot spot |
| ADR-009 | Rust/WASM only where profiled | \[A\] | No early toolchain cost | A module fails its CPU budget |
| ADR-010 | Device-first architecture | \[A\] | Local-first durability; harder sync | Spike B fails to meet its target |
| ADR-011 | Revision checks, fencing and preserved conflicts; leases advisory only | \[P\] | Correct under offline editing; needs conflict UI | Sync spike results |
| ADR-012 | Tenant-scoped deduplication; hash not a credential | \[A\] | More storage; no existence leak | Cost data and a safety review |
| ADR-013 | Row-level security with per-transaction tenant context | \[P\] | Defence in depth; discipline in every query path | RLS spike results |
| ADR-014 | Responsive web and PWA before native apps | \[A\] | One codebase first; some device limits | Beta shows native need |
| ADR-015 | Astro for the marketing site | \[A\] | Static, cheap, separate deploy | Marketing needs dynamic features |
| ADR-016 | Free, Pro, Team, Enterprise as provisional plan names; no limits yet | \[P\] | Plans as data; prices after cost model | Customer validation |
| ADR-017 | Chapa as provisional payment provider behind an interface | \[P\]\[L\] | Fast local start; vendor risk contained | Onboarding answer |
| ADR-018 | Studio, music, artists, marketplace and Zema kept as separate future domains | \[A\] | No premature schemas; clean publish boundary | Workstream 13 |
| ADR-019 | User audio not used for AI training by default | \[A\] | Trust; limits some model improvement | Opt-in programme designed |
| ADR-020 | No claim of quality, scale or readiness without measurement | \[A\] | Honest messaging; slower marketing | Never |
| ADR-021 | Postgres bounded pools and explicit worker write boundaries | \[A\] | Predictable load; narrower roles to maintain | Hosting plan known |
| ADR-022 | Portable project export from the first release | \[A\] | User ownership; extra test surface | Never |
| ADR-023 | Hosting provider, entity and region | **Open** | Blocks workstream 3 | Decisions D3 and D4 |

## 26. Risk register

Likelihood and impact are my qualitative judgements (High, Medium, Low), not measurements; they are set to be re-scored after the spikes. Rows are ordered by combined severity.

| ID | Risk | Likelihood | Impact | Mitigation | Early signal |
| --- | --- | --- | --- | --- | --- |
| R1 | Browser storage cannot meet the crash-loss target on low-end devices | Medium | High | Spike B first; documented fallbacks; prominent sync and export | Measured loss above target |
| R2 | AudioWorklet glitches on low-end laptops and phones | High | High | Spike A; per-mode track limits from measurement; Lite mode | Glitch counter above budget |
| R3 | Cross-tenant data exposure | Low | Critical | RLS, non-bypass roles, per-transaction context, leak suite, external review | Any failing leak test |
| R4 | Team too small for scope; long delivery | High | High | Launch-critical cut (section 4); phase gates; defer evaluated items | Gate slippage |
| R5 | Payment provider cannot onboard or pay out | Medium | High | Verify early; provider interface; second-provider plan | Onboarding refusal or delay |
| R6 | Licence problem in FFmpeg build, encoders, samples or instruments | Medium | High | Section 23 review; encoder behind adapter; own or licensed samples only | Counsel finding |
| R7 | Pitch correction sounds poor on raspy or noisy voices | High | Medium | Spike E; ship only if bar met; clear marketing limits | Blind-test failure |
| R8 | Sync conflicts confuse users or lose work | Medium | High | Preserve both revisions; conflict UI tested with users; fault injection | Conflict support tickets |
| R9 | Costs per user exceed revenue (storage, egress) | Medium | High | Cost model before pricing; quotas; lifecycle rules | Cost per active user above plan margin |
| R10 | Single-person dependency (bus factor) | High | High | Documentation, second key-holder, runbooks (section 24) | Access held by one person |
| R11 | Data and mobile cost makes the app unusable for target users | Medium | High | Resumable transfers, no auto-download, low-bitrate previews, Lite mode | Drop-off on throttled-network tests |
| R12 | Browser or OS update changes audio or storage behaviour | Medium | Medium | Browser matrix in CI and device runs; feature detection | Failing matrix run |
| R13 | Backup exists but restore fails | Low | Critical | Scheduled restore drills | Failed drill |
| R14 | Malicious media file exploits a decoder | Low | High | Sandboxed workers; resource limits; prompt updates | Anomalous worker behaviour |
| R15 | Amharic or Tigrinya text, fonts or input behave badly in the UI | Medium | Medium | Native-speaker review; Ethiopic rendering tests on target devices | Layout defects in review |
| R16 | Legal or regulatory change in Ethiopia affects data, payments or content | Medium | High | Counsel; portable architecture; vendor interfaces | Regulatory notice |
| R17 | Scope creep toward streaming, marketplace and royalties before studio is stable | High | Medium | Roadmap gates; stop conditions; ADR-018 | Work started outside current phase |
| R18 | Rebuild discards working prototype value | Medium | Medium | Reuse table (section 28); port with tests | Rewrites of already-verified logic |
| R19 | Ported or new DSP differs between browser and server | Medium | High | Determinism tests; spike D | Golden-file mismatch |
| R20 | Rights disputes once public publishing exists | Medium | High | Rights verification and takedown process before publishing | Disputed upload |

## 27. Implementation roadmap

Sixteen workstreams in dependency order. **No durations, dates or completion percentages are given**: they depend on team size (D1) and on spike results. Each workstream ends at a **gate**: its acceptance criteria are all met, its tests pass, and a named person signs off. If a stop condition triggers, work halts and the decision is revisited, not worked around.

| # | Workstream | Depends on | Acceptance criteria | Verification | Stop condition |
| --- | --- | --- | --- | --- | --- |
| 1 | Architecture finalization | This document | D1 to D5 answered or explicitly deferred; ADRs written into the repo | Review by you and one outside engineer | Unanswered blockers D1, D3, D4 |
| 2 | Engineering foundation and feasibility spikes | 1 | Monorepo, CI, boundary checks; spikes A to F reported against pre-written pass conditions; reference devices chosen; cost model first version | Spike reports; CI green | Spike A or B fails: redesign audio or storage approach before proceeding |
| 3 | Identity, workspaces and media infrastructure | 2 | Sign-in with MFA; personal and organization workspaces; RLS leak suite passing; asset upload, validation, quota reservation, signed URLs, GC design implemented | Tenant-leak suite; real-service integration tests | Any cross-tenant leak |
| 4 | Core audio engine and durable recording | 2, 3 | Portable core with golden tests; browser recorder with chunked local writes; recovery flow; latency measurement | Determinism tests; fault injection; real-device runs | Crash-loss or glitch budgets missed on reference devices |
| 5 | Studio interfaces and editing | 4 | Simple and Creator modes; multitrack, non-destructive editing, undo, core effects; keyboard and screen-reader operation | End-to-end; accessibility audit; usability sessions | Usability tests show target users cannot finish record-edit-export |
| 6 | Music composition and African instruments | 4, 5 | Piano roll, MIDI, instruments, beat grid; Ethiopian scales and rhythms; lyrics and section markers (if kept) | Unit and audio reference tests; review by Ethiopian musicians | Instrument or sample licensing unresolved |
| 7 | Vocal processing and mastering | 4, 6 | Mastering with loudness and true-peak targets verified against independent meters; pitch tracking and correction go or no-go on spike E | Reference measurements; blind listening | Pitch correction fails its bar: cut from launch, keep mastering |
| 8 | Cloud synchronization and sharing | 3, 5 | Revision-checked sync with fencing and preserved conflicts; version history; share links with expiry and revocation; portable export and import | Fault-injection suite; compatibility corpus | Any silent overwrite or lost revision |
| 9 | Commercial features and administration | 3, 8 | Plans as data; entitlements, reservations, reconciliation; hosted checkout, signed webhooks, verification, lifecycle, cancellation, refund records; minimal admin with audited actions | Provider sandbox tests; reconciliation drills | Payment provider not eligible: pause, choose another |
| 10 | Real-device, security, performance and operational verification | 4 to 9 | Section 7 targets measured; external penetration test closed; restore drill passed; runbooks rehearsed; accessibility target met | Written verification report | Any critical finding open |
| 11 | Controlled beta and public launch | 10 | Invited beta on real devices and networks; support process; feedback closed; launch checklist; no claim beyond measured results | Beta metrics; incident-free window by agreed measure | Data-loss or security incident |
| 12 | Advanced professional and AI features | 11 | Professional mode depth; AI enhancement and stem separation in isolated workers; opt-in audio-use consent; model licences cleared | Quality listening tests; cost per job measured | Cost per job exceeds plan margin |
| 13 | Artist publishing | 11, L10 | Artist identity, explicit publish action, rights declarations and verification, takedown process | Legal review; abuse tests | Rights process not approved |
| 14 | Music streaming | 13 | Catalogue, delivery, low-data playback, licensed offline | Playback and cost measurement | Licensing or cost not viable |
| 15 | Zema integration | 13, L11 | Authorized versioned APIs, stable identifiers, licensed lyrics | Contract and integration tests | No agreement with Zema |
| 16 | Artist monetization, marketplace and international expansion | 13 to 15, L3, L4 | Separate royalty and payout ledgers; marketplace transactions; additional currencies and languages | Financial audit; reconciliation | Compliance unresolved |

**Parallel work.** Workstreams 6 and 7 can overlap with 5 once the engine (4) is stable; the legal questions in section 23 run alongside 2 to 9, because several block later gates. Workstreams 12 to 16 are not started before 11 passes, and each of 13 to 16 needs a new blueprint section first.

&#91;embedded content: roadmap · six stages, five gates, not to scale\]

Stages run left to right and are not to scale. A diamond is a gate; WS means workstream. The highlighted stage is the one the whole plan serves.

## 28. Prototype functionality to reuse

The prototype is a reference, not a base. Its 182 tests were written alongside the code, so they show the code does what its author intended; they are **not** independent verification. "Verified" for a port therefore means re-checked against an independent reference (published test signals, an external meter, a provider sandbox).

| Prototype area | Use in the new system | How |
| --- | --- | --- |
| Mix, effects and mastering maths | Starting point for `audio-core` | Port to TypeScript; add algorithm versions; check loudness, true peak, filters and resampler against independent references before trusting |
| LUFS metering, true-peak oversampling, look-ahead limiter, TPDF dither | Same | Same. The earlier true-peak under-read bug is a reminder to test against a reference meter |
| WAV 16 and 24-bit writer, MP3 via lamejs | Export adapters | Re-test against other software; lamejs and the MP3 encoder question go to L1 |
| MIDI, piano roll core, instruments, scale catalogue | Basis for composition modules | Port logic; Ethiopian scales and rhythms reviewed by Ethiopian musicians |
| Recording core and resilience core | Specification for recorder and sync client | **Redesign**: the prototype used localStorage and a simple IndexedDB outbox; the new design uses OPFS chunks, revisions and fencing |
| Resumable chunked uploads | Concept reused | Re-implement with hash verification, quota reservation and signed URLs |
| Billing: minor-unit money, payment state machine, idempotent settlement, webhook signatures, reconcile job | Specification and test cases for the Billing module | Port logic and tests; add provider sandbox verification and the entitlement reservation model |
| Project document validation | Starting point for `project-format` | Rewrite with explicit `formatVersion` and migrations |
| Auth, TOTP, sealed secrets, OIDC, CSRF, rate limits | Reference for the Identity module | Re-implement on Fastify; keep the designs, re-verify every vector with external review |
| Workspaces, roles, audit | Reference for Workspaces and Audit | Re-implement on RLS; keep role vocabulary |
| English, Amharic, Tigrinya strings | Reuse as content | Native-speaker review before reuse; move to the i18n package |
| Test suites and e2e flows | Reuse as behaviour specifications | Convert cases to Vitest and Playwright |
| Express server, vanilla-JS UI, PGlite dev database, one-disk storage driver | **Not reused** | Replaced by the new foundation; PGlite may remain a local-development convenience only if it matches production behaviour \[X\] |

**Known prototype gaps not to inherit**: resumable assembly tied to a single disk, pro recording tested only with a fake microphone, refunds recorded by an operator without a provider refund call, no SAML or SCIM, no certifications, no integration of other local payment providers.

## 29. Decision register

### Recorded decisions

These are the proposed decisions from the v1.1 brief. Status distinguishes approved direction from provisional choices.

| Decision | Status | Condition or note |
| --- | --- | --- |
| Rebuild on a new foundation | Approved \[A\] | ADR-001 |
| Selectively reuse independently verified prototype logic | Approved \[A\] | Re-verify each port against independent references (section 28) |
| Fastify and Drizzle as backend foundation | Approved \[A\] | Drizzle with RLS and `SET LOCAL` to be proven in a spike \[X\] |
| Modular monolith with staged infrastructure | Approved \[A\] | Scaling triggers, section 19 |
| Ethiopian creators as the initial target | Approved \[A\] | Personas are assumptions until validated \[S\] |
| Device-first architecture | Approved \[A\] | Depends on spike B outcome \[X\] |
| Responsive web and PWA before native apps | Approved \[A\] | Native after beta data |
| Astro for marketing | Approved \[A\] | None |
| Chapa | **Provisional** \[P\]\[L\] | Pending merchant onboarding and regulatory verification |
| Free, Pro, Team, Enterprise plan names | **Provisional** \[P\] | Names only; no limits or prices |
| Streaming, publishing, Zema integration, marketplace | Future capabilities | Each needs its own blueprint section and legal review |

### Decisions that remain open

I have **not** answered any of these. Each needs a real answer from you, the business, or a third party.

| ID | Open decision | Why it matters | Needed by |
| --- | --- | --- | --- |
| D1 | Development team size, roles and availability | Sets timelines, how much of the launch scope fits, and bus-factor risk | Workstream 1 |
| D2 | Infrastructure budget | Decides hosting class, managed vs self-run database, backup and monitoring depth | Workstream 2 |
| D3 | Legal entity and tax status | Needed for payment-provider onboarding, contracts and hosting accounts | Workstream 3 |
| D4 | Hosting provider and region | Latency for Ethiopian users, data-location rules, price, exit options \[L\] | Workstream 3 |
| D5 | Production payment eligibility (Chapa and any second provider) | Without it there is no paid launch | Workstream 9 |
| D6 | Final prices and plan limits | Follow the cost model and customer validation | Before beta |
| D7 | Launch cut for evaluated features: automatic pitch correction, manual pitch editing, basic lyrics, instrument breadth | Depends on spikes A to F | After workstream 2 |
| D8 | Reference device set (low-end laptop, mid-range Android, iPhone, desktop) | Every performance and crash claim is measured on these | Workstream 2 |
| D9 | Accessibility conformance level to target | Fixes the audit standard | Before workstream 5 |
| D10 | Customer validation plan: how many creators, studios and organizations to interview or test with, and who | Replaces the persona assumptions with evidence | Workstream 2 |

## 30. Remaining blockers

What stands between this blueprint and the first line of implementation, split by kind. Nothing here is hidden in another section.

| Kind | Blocker | Blocks |
| --- | --- | --- |
| Business | D1 team size and roles; D2 infrastructure budget; D3 legal entity; D4 hosting and region; D5 payment eligibility | Workstreams 1, 3, 9 |
| Business | D6 pricing and limits, which need the cost model (section 22) and customer validation (D10) | Beta |
| Technical, experimental | Spikes A to F: AudioWorklet stability, OPFS crash loss, DSP performance, browser and Node determinism, pitch quality, latency | Workstreams 4 to 7 |
| Technical, experimental | RLS with Drizzle and `SET LOCAL` through the real pool; pg-boss throughput on target hosting | Workstream 3 |
| Technical, experimental | Browser storage persistence and fallback matrix on reference devices | Workstream 4 |
| Technical | Reference device set (D8) and accessibility level (D9) | Workstreams 2 and 5 |
| Legal | L1 FFmpeg, codecs and MP3 encoder licensing | Workstream 3 |
| Legal | L2 licensing of samples, soundfonts and Ethiopian instrument recordings | Workstream 6 |
| Legal | L3 and L4 Chapa onboarding, tax and foreign-exchange rules | Workstream 9 |
| Legal | L5 and L8 Ethiopian data rules and hosting terms | Workstream 3 |
| Legal | L7 content liability and takedown | Workstream 8 |
| Legal, future | L9 to L12 AI model licences, music rights, Zema terms, app stores | Workstreams 12 to 16 |
| Validation | Personas and workflows are assumptions until tested with real creators | Workstream 5 |

**What I can do next, only on your instruction**: turn the spikes (section 14) into written test plans with pass conditions; draft the full ADR set for the repository; draft the cost-model template; or write the plan for customer validation. None of these involves code.

Sources: none. This blueprint rests on your v1.1 brief and the v1.0 document; it contains no externally researched figures, prices or legal findings, and every external claim above is marked as needing verification.
