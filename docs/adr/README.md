# Architecture decision records

Each record follows [0000-template.md](./0000-template.md). ADR-001 to ADR-023 are imported from the v1.1 blueprint as stubs and completed as each decision is first exercised. Tags: [A] approved, [P] provisional, [L] needs legal verification, [open] undecided.

A decision is changed by a new ADR that supersedes the old one, never by silently editing it. Loosening a numerical tolerance requires an ADR with before-and-after measurements (plan, C5).

| ID                                                         | Decision                                                                     | Status | Revisit when                           |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------- | ------ | -------------------------------------- |
| [ADR-001](./0001-rebuild-on-new-foundation.md)             | Rebuild on a new foundation                                                  | [A]    | Never, unless spikes fail              |
| [ADR-002](./0002-selective-prototype-porting.md)           | Selectively port independently verified prototype logic                      | [A]    | Per port                               |
| [ADR-003](./0003-modular-monolith.md)                      | Modular monolith with staged infrastructure                                  | [A]    | A scaling trigger fires                |
| [ADR-004](./0004-fastify-typescript-backend.md)            | Fastify and TypeScript backend                                               | [A]    | Team grows well beyond a few engineers |
| [ADR-005](./0005-postgresql-drizzle-sql-migrations.md)     | PostgreSQL with Drizzle and SQL migrations                                   | [A]    | RLS spike fails                        |
| [ADR-006](./0006-pg-boss-jobs.md)                          | pg-boss for jobs; Redis and BullMQ deferred                                  | [A]    | Queue trigger fires                    |
| [ADR-007](./0007-rest-openapi-contract.md)                 | REST with OpenAPI as the public contract                                     | [A]    | A real need for streaming APIs         |
| [ADR-008](./0008-portable-audio-core.md)                   | Portable TypeScript audio core, separate adapters                            | [A]    | Profile shows a hot spot               |
| [ADR-009](./0009-rust-wasm-only-where-profiled.md)         | Rust/WASM only where profiled                                                | [A]    | A module fails its CPU budget          |
| [ADR-010](./0010-device-first-architecture.md)             | Device-first architecture                                                    | [A]    | Spike B fails to meet its target       |
| [ADR-011](./0011-revision-checks-fencing-conflicts.md)     | Revision checks, fencing and preserved conflicts; leases advisory only       | [P]    | Sync spike results                     |
| [ADR-012](./0012-tenant-scoped-deduplication.md)           | Tenant-scoped deduplication; hash not a credential                           | [A]    | Cost data and a safety review          |
| [ADR-013](./0013-row-level-security-tenant-context.md)     | Row-level security with per-transaction tenant context                       | [P]    | RLS spike results                      |
| [ADR-014](./0014-web-pwa-before-native.md)                 | Responsive web and PWA before native apps                                    | [A]    | Beta shows native need                 |
| [ADR-015](./0015-astro-marketing-site.md)                  | Astro for the marketing site                                                 | [A]    | Marketing needs dynamic features       |
| [ADR-016](./0016-provisional-plan-names.md)                | Free, Pro, Team, Enterprise as provisional plan names; no limits yet         | [P]    | Customer validation                    |
| [ADR-017](./0017-chapa-provisional-payment-provider.md)    | Chapa as provisional payment provider behind an interface                    | [P][L] | Onboarding answer                      |
| [ADR-018](./0018-separate-future-domains.md)               | Studio, music, artists, marketplace and Zema kept as separate future domains | [A]    | Workstream 13                          |
| [ADR-019](./0019-no-ai-training-by-default.md)             | User audio not used for AI training by default                               | [A]    | Opt-in programme designed              |
| [ADR-020](./0020-no-claims-without-measurement.md)         | No claim of quality, scale or readiness without measurement                  | [A]    | Never                                  |
| [ADR-021](./0021-bounded-pools-worker-write-boundaries.md) | Postgres bounded pools and explicit worker write boundaries                  | [A]    | Hosting plan known                     |
| [ADR-022](./0022-portable-project-export.md)               | Portable project export from the first release                               | [A]    | Never                                  |
| [ADR-023](./0023-hosting-entity-region.md)                 | Hosting provider, entity and region                                          | [open] | Decisions D3 and D4                    |
