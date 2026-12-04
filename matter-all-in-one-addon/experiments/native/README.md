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
