# Prototype port ledger

The Dimts prototype is a **read-only reference**. Nothing is edited in place. Anything ported is read from the prototype, re-implemented in this repository, and recorded here with the independent check it passed (correction C9, ADR-002).

## Baseline (integrity reference)

| Item              | Value                                                              |
| ----------------- | ------------------------------------------------------------------ |
| Prototype archive | `dimts.zip` (as delivered, 138 files)                              |
| SHA-256           | `89c207833ff80851edbcb3382750eabcd27554bd9db56eab3ff7b55c11fc3442` |
| Recorded          | 2026-11-29, before Batch 0 began and again after it ended          |

To re-check on Windows: `Get-FileHash .\dimts.zip -Algorithm SHA256`.

## Rules

1. A port starts with a row here marked **candidate**; it becomes **ported** only after its new tests pass.
2. "Independent check" means a reference not produced by the code being ported: published test vectors, a standard, a second implementation, or a measurement with a different tool.
3. A prototype test passing is not an independent check.
4. Licence of any third-party code inside the ported item is recorded.

## Ledger

| Source file (prototype) | What was taken | Target (this repo) | Independent check | Licence | Status |
| ----------------------- | -------------- | ------------------ | ----------------- | ------- | ------ |
| none yet                |                |                    |                   |         |        |
