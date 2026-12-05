# MIAO Native laboratory

Continuation of draft PR #41. This directory is not a production entry point.
The production add-on still uses Matterbridge and its existing vendored HAP.
No deployment, release, image publish or merge is performed by these tools.

## Existing evidence

The original `native-probe.mjs`, `native-commissioning.mjs`,
`wrapper-migration.mjs`, identity inventory and `native-feasibility.yml` are
unchanged. Their six historical Linux jobs passed. They prove a narrow
synthetic migration, not CLI/production storage adoption or HAP/HKSV parity.

## New isolated core

`engine/` owns its manifest and lockfile and uses Matter.js 0.18.1 directly.
`NativeLabEngine` rejects production use and accepts only canonical temporary
lab roots, explicit identities and an exclusive writer lease. It never resets
or automatically adopts incompatible stores. Network start requires an
explicit synthetic-network flag; do not set it on the LAN to bypass that gate.

With the repository's Node 26.14.0 and npm 12.2.3:

```sh
cd matter-all-in-one-addon
npm run check:toolchain
npm ci --prefix experiments/native/engine --ignore-scripts
npm test --prefix experiments/native/engine
```

Tests cover five synthetic profiles, command delegation/failure, shutdown,
invalid restore/topology, exclusive writers and restart in independent OS
processes. They do not commission a new fabric, migrate a real one or exercise
Apple Home. The standalone core has no HA/MQTT/UI/HAP integration yet.

## Static audit and transport microbenchmark

From the add-on directory after its normal `npm ci --legacy-peer-deps`:

```sh
npm ci --prefix experiments/native/tools --ignore-scripts
node experiments/native/tools/audit-boundary.mjs ../auditorias/native-local
node experiments/native/benchmark-comparison.mjs ../auditorias/native-local
```

The audit owns a separate parser dependency tree, scans source only and writes
no real identity data. Its matrix remains pending semantic/runtime validation.
The benchmark uses disposable synthetic storage, 32 on/off endpoints, 1,024
local writes and three alternating rounds. It measures wrapper versus direct
endpoint overhead, not full add-on, LAN command latency, Docker or Pi resources.

See [the local report](../../../auditorias/native-2026-12-04/INFORME.md),
[storage map](../../../auditorias/native-2026-12-04/STORAGE.md) and
[rollback gates](../../../auditorias/native-2026-12-04/ROLLBACK.md).

## Candidate compilation, audited endpoint code and Docker probes

`compat/` is a private package with a narrow importer/closure from Matterbridge
3.11.6. It retains Apache notices and source hashes. It does not include the
Matterbridge CLI, frontend, platform manager, runner, node/controller/storage
services, and it is not the autonomous MIAO runtime. The CI checks this adapter
on x64 and ARM64. `tools/assemble-candidate.mjs` makes a disposable compilation
copy under the parent repository's ignored `.private-native/`; it remaps imports
only in the copy, retaining source and test files. Candidate build/test evidence
and remaining parity gates are in
[the continuation report](../../../auditorias/native-continuation-2026-12-04/INFORME.md).

`benchmark-transport-v2.mjs` adds five alternating warmed runs and event-loop,
RSS, heap and local setter p50/p95/p99 measurements. Results are in the report
artifact; this remains a local microbenchmark and does not establish Pi 5 or
whole-application CPU improvement. `Dockerfile.native` preserves the existing
media tools and the image's entrypoint guard deliberately exits instead of
starting an incomplete native host. ARM64/amd64 import/media smoke tests prove
only compilation/import and installed tool availability.

The commissioning and production parity gates remain open. Do not use these
experiments against live storage, fabrics, HAP pairings, cameras, or a production
LAN. Do not treat synthetic PASE/restore tests as proof of Apple Home or HKSV
continuity.
