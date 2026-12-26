#!/bin/sh
# PR-only smoke comparison. No registry writes and no host data mounts.
set -eu
baseline=ghcr.io/chrisalvir1/matter-all-in-one-chrisalvir@sha256:bedddde6bb97ac984590097df17718f762faed322f516b2e34e04d3099b30fd4
docker pull "$baseline"
for image in "$baseline" "$1"; do
  docker image inspect --format '{{.Architecture}} {{.Size}} {{.Id}}' "$image" | tee -a "$GITHUB_STEP_SUMMARY"
  code=0
  docker run --rm --network none --tmpfs /data --entrypoint node "$image" native-launch.mjs || code=$?
  test "$code" = 78
done
