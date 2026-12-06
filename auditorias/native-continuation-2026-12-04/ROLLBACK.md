# Rollback and safety gates

This branch has not modified Home Assistant, live Matter/HAP storage, fabrics,
releases, production images, or `main`; there is no production migration to roll
back. The native Docker candidate refuses to launch an incomplete host (exit 78).

To discard this experiment, close draft PR #44 or leave the branch unmerged. Do
not reset any device or remove pairings. Delete local candidate containers and
images only by their exact `miao-native-import:*` or
`miao-native-two-fabric:*` tags. Do not prune Docker globally or touch other
projects' containers or networks.

If a future phase is separately authorized to migrate a real installation:

1. Take and verify an encrypted, restorable HA/add-on backup before stopping
   the existing engine. Keep it offline and outside Git/PR artifacts.
2. Stop the old engine before starting the candidate. Never run both against
   the same Matter/HAP keys or storage.
3. Keep the original storage immutable and migrate only a disposable verified
   copy first. Compare controller fabrics, operational certificates/keys, node
   and endpoint IDs, device UUID/MAC, HAP username/UUID, AID/IID, ports and
   camera HKSV configuration before and after.
4. If any identity, camera, control, or restore check fails, stop the candidate,
   restore the exact prior image by digest and restore the original storage
   backup. Do not generate replacement identities or recommission as recovery.
5. Verify existing Apple Home controls, cameras, a playable HKSV clip, audio/talk,
   rooms, scenes and automations before accepting the candidate.

Current synthetic evidence does not satisfy these gates. See
[the continuation report](INFORME.md) and the original
[storage map](../native-2026-12-04/STORAGE.md).
