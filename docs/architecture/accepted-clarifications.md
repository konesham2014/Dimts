# Accepted clarifications and corrections (verbatim)

These are the owner's own words, copied unchanged from the instructions that accepted them. They are part of the master architecture and sit at the top of the precedence order in [README.md](./README.md).

## A. The nine targeted corrections (C1 to C9)

Source: "Conditional Architecture Approval and Engineering Preparation". The plan's own wording and detail for each correction is in [workstream-2-plan.md](./workstream-2-plan.md).

## Required targeted corrections

1. Resolve the dependency between the Assets module in workstream 3 and Entitlements in workstream 9. Foundational entitlement contracts, resource reservations and quota enforcement must exist when required by media infrastructure.

2. Resolve the dependency between foundational Jobs infrastructure and the later Projects module. Do not introduce circular or premature dependencies.

3. Correct inconsistencies between the roadmap dependency table, parallel-work description and roadmap diagram.

4. Establish provisional availability, recovery-time and recovery-point objectives before production deployment. Validate and adjust them using measurements and restore drills.

5. Define realistic audio-rendering compatibility requirements. Require exact determinism where technically achievable and explicitly justified numerical tolerances across different runtime implementations. Never silently accept audible regressions.

6. Adopt WCAG 2.2 AA as the accessibility engineering target, including accessible alternatives for custom audio editors.

7. Include basic lyrics editing and verse, chorus and arrangement markers in the launch scope. Advanced songwriting features may remain deferred.

8. Clarify that unresolved hosting, legal entity, pricing and payment-provider decisions must block the relevant commercial or production activities, but must not unnecessarily prevent isolated local engineering and feasibility experiments.

9. Preserve the existing Dimts prototype unchanged.

## B. Clarifications accepted with the corrections

Source: "Corrections Accepted and Batch 0 Authorized". Correction C1 to C9 were accepted subject to these.

## Additional clarifications

1. Do not reject mature, secure and maintained dependencies solely because they have not published a release within the past 12 months.

2. Failed recovery drills must trigger investigation and remediation. Do not automatically weaken availability, RPO or RTO objectives without documented justification and explicit approval.

3. Do not implement custom mathematical or DSP algorithms merely to achieve theoretical determinism. Evaluate existing implementations, correctness, licensing, performance and maintenance implications first.

4. Prioritize recording durability feasibility experiments early in the roadmap wherever dependencies permit.

5. Correct the module dependency direction wording. Modules may depend on authorized earlier foundational modules, not later modules. Enforce the explicit dependency matrix and prevent circular imports.

6. Verify current compatibility between the selected Node.js LTS, pnpm, TypeScript, Vitest, ESLint and other development tools. Do not rely on deprecated tooling configurations.

7. Preserve all accepted architectural requirements, including future streaming, artist publishing, marketplace and Zema integration boundaries.
