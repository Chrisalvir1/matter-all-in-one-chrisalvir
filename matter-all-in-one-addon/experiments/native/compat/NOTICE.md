# Third-party notice: endpoint compatibility layer

This package includes selected code derived from **Matterbridge 3.11.8**,
Copyright Luligu / Matterbridge contributors, licensed under Apache License 2.0.
Upstream: https://github.com/Luligu/matterbridge

The original package licenses are retained in `vendor/core/LICENSE`,
`vendor/utils/LICENSE` and `vendor/types/LICENSE`. The generated provenance
manifest identifies every original file, original source SHA-256 and relocated
file SHA-256. These are code provenance hashes, never device identity hashes.

Byte-identical upstream files retain their original attribution. Updated files
identify 3.11.8.

MIAO modifications to imported files: prepend attribution and relocate local
module specifiers. No behavioral changes are made by the importer. Own entry
points and tests are separate. Class names retained for source/API compatibility
do not indicate an installed Matterbridge CLI or service.

The importer rejects CLI, frontend, backend, platform manager, MatterNode,
MatterController, MatterStorage and runner service modules. Retaining the endpoint
and behavior algorithms preserves upstream conformance fixes and optional cluster
support during migration. This is a compatibility component, not the complete
MIAO native host, nor proof of full functional or production-storage parity.

The additional `vendor/utils/dist/port.js`, `colorUtils.js` and declarations are taken from the
same 3.11.8 package with the same attribution/import relocation policy.
`port-transports.js` is MIAO code outside the imported closure. It explicitly
checks the TCP IPv4 wildcard before accepting a combined TCP/UDP candidate,
because an unspecified TCP listen may cover only IPv6 on some kernels.
Candidate probes release their sockets before returning. The caller must still
handle the final bind failure and preserve existing identities.

Apache-2.0 supplement, @matterbridge/core 3.11.9 (9430cc7f). SmokeCoAlarmServer JS/declarations and the optional Unmounted factory signature and implementation only. Original copyrights and license retained. See vendor/provenance.json for individual versions and digests.

The color mode synchronization adaptation follows the Apache-2.0 behavior in Luligu/matterbridge 3.11.10, packages/core/src/behaviors/colorControlServer.ts. The vendored file retains its base provenance.
