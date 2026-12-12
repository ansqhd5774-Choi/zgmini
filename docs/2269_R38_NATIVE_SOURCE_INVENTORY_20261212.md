# #2269 R38 Native recovery — source inventory and execution boundary

- Checked: 2026-12-12 KST
- Repository baseline: `ansqhd5774-Choi/zgmini@366d2f5f55968f805460d2304a97ae615c04bcc6`
- Branch: `fix/2269-earnings-r38-native-compatibility-20261212`
- Scope: read-only source inventory. No production implementation or operational effects are authorized by this document.

## 1. Confirmed existing product path

| Layer | Current source | Observed contract |
|---|---|---|
| Formula | `lib/market-score/earnings-e1-r4.mjs` blob `0239ebd61c27b35f8e35d7d0920815dfacd0969d` | E1-R4 current-quarter score; min issuer 480; EPS/revenue/breadth coverage gates 80%; eight calibration observations; fixed 35/25/20/20 weights |
| Provider / store | `lib/market-score/sec-earnings-e1-r4-provider.mjs` blob `fa7557b5c4227ca785a3fdfdc495d1ec1d6b7988` | Existing SEC/Wikipedia inputs, existing E1-R3 D1 store, current upsert + change history, lease, read-stored-score and collection exports |
| Store | `lib/market-score/earnings-e1-r3-d1-store.mjs` blob `e1d2e2598df26db07c704bd6740d4da394b4c76a` | Existing D1 current facts, universe, run history and lease; preserve schema/data |
| Core hook | `scripts/pc-writer/earnings-risk-provisional-r23-hook.mjs` blob `f40dce0f0530984baa8fc985afe4da433d2602d1` | Dispatch-only bridge to three preinstalled PC sidecars; no provider call, task creation, config edit, publication or official scoring |
| Core caller | `scripts/pc-writer/local-cycle.mjs` blob `ddae2942f45cb711478cabb2026e1912f6475f9e` | Core lane calls R23 hook and records its return under `researchEarningsRiskProvisionalR23`; it is explicitly non-blocking |
| Public API | `app/api/earnings-risk-provisional/route.ts` blob `d9b20d86fe1f1c13e6c998d7bb302dce588db18e` | GET only; stored result reader |
| Public reader | `worker/earnings-risk-provisional-public.mjs` blob `3aaa82c8212ff8611cd9a9d42823f67bfe1d6ee4` | Validates actual append-only E1-R4 provisional observation snapshots; no collection or calculation |
| UI | `app/earnings-recession/earnings-risk-provisional-panel.tsx` blob `9d1e063fa944e450d0e62339d471087958d5c80d` | Reads public endpoint, requires READY/PROVISIONAL and checks latest/history consistency |
| Public tests | `tests/earnings-risk-provisional-public-r30.test.mjs` blob `66830169f3b6d796063e8a0158fc1afaacc26249` | Stored-only API, freshness, integrity and no-write publication boundary |
| Hook tests | `tests/earnings-risk-provisional-r23-hook.test.mjs` blob `418a23870088c4cce935ea4bf6b448ace9771632` | Install absence, config/source pin, dirty tree, lock hold, detached dispatch and non-publication boundary |

## 2. Concrete R23 dispatch semantics

The existing hook expects the following external installed files under `<PC_HOME>/earnings-risk-provisional-r23/`:

1. `ZGMINI_EARNINGS_R20_PROVISIONAL_SHADOW_READONLY.mjs`
2. `ZGMINI_EARNINGS_R21_OBSERVATION_LEDGER.mjs`
3. `ZGMINI_EARNINGS_R22_CHANGE_GATE.mjs`

Before dispatch it checks Windows, `config.json`, all three files, the existing R22 lock, regular non-symlink files, PC/enabled/source approval, exact runtime `git rev-parse HEAD`, and a clean tracked worktree. It then spawns R22 detached with ignored stdio and returns `DISPATCHED_UNVERIFIED` plus PID. Spawn errors are not propagated to the official Core lane.

The parent Core receipt therefore proves that the non-blocking dispatch was attempted, not that R20/R21/R22 completed, that an R21 append/readback was verified, or that an approved public snapshot was published. The public GET path is intentionally separate and cannot establish that missing producer-side proof.

The three sidecar payloads are not present as source files in the current `zgmini` Git tree; the hook expects them to be installed in the PC runtime directory. This is not evidence that they are absent on the owner PC. Their exact installed bytes, approved manifests, state/receipt files, ACLs and historical R21 chain require a read-only owner-PC inventory before a compatible Native bridge can be implemented.

### PC_HOME resolution for the read-only inventory

The diagnostic packet follows the existing runtime's path contract rather than assuming one fixed directory:
- `scripts/pc-writer/local-cycle.mjs` uses `process.env.ZGMINI_PC_HOME` when supplied; otherwise it falls back to `path.join(os.homedir(), '.zgmini', 'pc-writer')`.
- The Native fixed entry explicitly supplies `ZGMINI_PC_HOME=E:/ZGmini/data/pc-writer` to its child environment.
- `INSPECT_R38_R23_INSTALLED_SIDECARS_READONLY.ps1` uses the same environment override and the same home-directory fallback. Therefore it inspects the Native fixed path when launched with the Native environment, and the legacy/default path when launched without it. A manual invocation outside the Native launcher must set `ZGMINI_PC_HOME` to the same directory used by the intended Core runtime before interpreting a missing-sidecar result.

This distinction prevents a false conclusion that the sidecars are absent merely because the inventory was run against the wrong PC_HOME. The packet does not guess between both directories or scan the PC for alternatives; it reports exactly the configured runtime scope.

## 3. Preserved boundaries

- Keep E1-R4 formula, current-quarter rules, existing E1-R3 store and append-only actual-observation history.
- Keep the provisional endpoint/UI separate from the confirmed E1-R5/#2258 path.
- Reuse the existing Companyfacts cache only; do not add a new SEC collector or force a production scan.
- Do not bypass the existing R22 lock, relax source approval, alter legacy `config.source`, invent observation times, or publish from the detached dispatch PID alone.
- Do not claim `DISPATCHED_UNVERIFIED` as a successful observation or publication.
- No changes to Core global locks, Task scheduling, R21 history, public API contract, #2258 or Archive.

## 4. Required evidence before implementation

1. Owner-PC read-only capture of all three installed sidecar files, exact SHA256/Git or approved manifest identity, package source pin, config fields (redacted secrets), R22 lock state, and their receipt/ledger schemas.
2. Trace the precise current Native caller, Core lock lifetime, parent exit, detached child ancestry, and whether the R23 child itself reads protected Companyfacts and writes R21 history.
3. Establish the effect owner for R21 append/readback and provisional publication. A successful detached process start is insufficient.
4. Compare two bounded designs: (A) synchronous metadata-only change detection inside current Core lifetime; (B) a feature-scoped independently authorized observation/publication process. Measure isolated runtime before selecting either. Do not scan the 1.93 GB production cache for this design exercise.
5. Only after the owner approves exact files/effects: add isolated contract tests for stale/forged receipts, source drift, parent exit, process identity mismatch, existing lock, duplicate run, no-op inputs, append/readback, scoped publication, unknown write outcome, and no effect on #2258/Core/Korea/CNN.

## 5. Current disposition

- Source-level path and boundaries: inspected.
- Installed sidecar implementation and actual runtime evidence: not available in the Git source inventory; owner-PC read-only evidence is still required.
- Native execution/publication recovery: not implemented.
- Windows execution, production installation, natural scheduled observation and public API readback: not verified.
- No operational effects were performed by this investigation.
