# Third-party notice: endpoint compatibility layer

This package includes selected code derived from **Matterbridge 3.11.6**,
Copyright Luligu / Matterbridge contributors, licensed under Apache License 2.0.
Upstream: https://github.com/Luligu/matterbridge

The original package licenses are retained in `vendor/core/LICENSE`,
`vendor/utils/LICENSE` and `vendor/types/LICENSE`. The generated provenance
manifest identifies every original file, original source SHA-256 and relocated
file SHA-256. These are code provenance hashes, never device identity hashes.

MIAO modifications to imported files: prepend attribution and relocate local
module specifiers. No behavioral changes are made by the importer. Own entry
points and tests are separate. Class names retained for source/API compatibility
do not indicate an installed Matterbridge CLI or service.

The importer rejects CLI, frontend, backend, platform manager, MatterNode,
MatterController, MatterStorage and runner service modules. Retaining the endpoint
and behavior algorithms preserves upstream conformance fixes and optional cluster
support during migration. This is a compatibility component, not the complete
MIAO native host, nor proof of full functional or production-storage parity.
