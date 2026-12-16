# R38 Native Core Release Source Identity

This PR changes source code and regression tests only. It does not install, execute, or replace anything on the operating PC.

## Source ownership

- Git repository code: `scripts/pc-writer/local-cycle.mjs` and `scripts/pc-writer/earnings-risk-provisional-r23-hook.mjs`.
- Installed research sidecars: `E:\\ZGmini\\data\\pc-writer\\earnings-risk-provisional-r23\\` (external operating data directory; not the Git source path).
- Candidate sidecar copies in this repository are under `scripts/pc-writer/external-sidecars/earnings-risk-provisional-r23/` to version and test them. They are not active runtime files.

The candidate payload contains R20, R21, R22 and the shared source identity helper. A later, separately authorized sidecar installation must place all four files together in the external operating data directory. This PR does not perform that copy.

## Identity contract

- Native Core Release: use `config.coreRelease.source`, require selector request ID and manifest SHA, require actual checkout HEAD to match, and require release root directory basename to match the pinned source.
- Legacy Core: preserve the existing `config.source` equality check.
- `config.source` remains unchanged and is recorded only as legacy source metadata in Native reports. This change never overwrites or re-pins it.

R20 emits the source identity tuple; R21 verifies and persists it in the existing append-only research ledger; R22 applies the same source gate before its existing change detection and R21 child call. Formulas, weights, PIT warnings, freshness checks, hash chain, NOOP behavior and official E1-R4 scoring are unchanged.

## Protected effects

No Controller, Maintenance Receiver, Watchdog, Runner, Task, Scheduler, SQLite, D1, provider, official score, or public API change is included. R20/R22 retain read-only SQLite access. R21 continues to write only its pre-existing PC-local research ledger/result outputs when invoked by its existing flow.

## Focused verification

```powershell
node --test tests/earnings-risk-provisional-r23-hook.test.mjs tests/earnings-risk-provisional-r23-native-core-release.test.mjs
```

T1–T7 cover Native/Legacy source selection, fail-closed mismatch handling, R20/R21 source binding, sidecar self-tests, and protected-data/Task/API boundaries.
