#!/bin/sh
# PR-only smoke comparison. No registry writes and no host data mounts.
set -eu
baseline=ghcr.io/chrisalvir1/matter-all-in-one-chrisalvir@sha256:5f1cf85b7e5ee6d749423fce1c54ac7c92e7999415a3fa4442b4fa5456991493
docker pull "$baseline"
for image in "$baseline" "$1"; do
  docker image inspect --format '{{.Architecture}} {{.Size}} {{.Id}}' "$image" | tee -a "$GITHUB_STEP_SUMMARY"
  code=0
  docker run --rm --network none --tmpfs /data --entrypoint node "$image" native-launch.mjs || code=$?
  test "$code" = 78
done

# Same controller storage across three separate containers. The test driver
# refuses to pair outside the seed phase. Never attach a host HA directory.
network="maioc-rollback-$$"
volume=$(docker volume create)
cleanup() {
  docker network rm "$network" >/dev/null || true
  docker volume rm "$volume" >/dev/null
}
trap cleanup EXIT
docker network create --internal --ipv6 --subnet 172.30.77.0/24 --subnet fd42:77::/64 "$network" >/dev/null
run_phase() {
  echo "Checking $1 ($2)"
  docker run --rm --network "$network" --ip 172.30.77.10 --ip6 fd42:77::10 --tmpfs /data:rw,nosuid,size=64m \
    -v "$volume:/tmp/miao-native-ci" \
    -v "$PWD/experiments/native/ha-mqtt-identity-migration.mjs:/app/roundtrip.mjs:ro" \
    -e MIAO_SYNTHETIC_CI=1 -e MATTER_PATH_ROOT=/tmp/miao-native-ci/storage \
    -e MATTER_STORAGE_PATH=/tmp/miao-native-ci/storage -e MATTER_STORAGE_CLEAR=false \
    --entrypoint sh "$1" -ec '
      mkdir -p "$MATTER_STORAGE_PATH" /tmp/miao-native-ci/seed
      cp -a /tmp/miao-native-ci/seed/. /data/
      if [ "$1" = seed ]; then
        node roundtrip.mjs legacy
        node roundtrip.mjs migrate
      else
        node roundtrip.mjs restart
      fi
      cp -a /data/. /tmp/miao-native-ci/seed/
    ' sh "$2"
}
run_phase "$baseline" seed
run_phase "$1" candidate
run_phase "$baseline" rollback

# HomeKit HAP persistence & rollback across baseline -> candidate (HAP 2.4.0) -> baseline using the same synthetic storage.
# Uses an isolated temporary volume with no /data mount.
hap_volume=$(docker volume create)
cleanup_all() {
  docker volume rm "$hap_volume" >/dev/null 2>&1 || true
  cleanup
}
trap cleanup_all EXIT
run_hap_phase() {
  echo "Checking HAP $1 ($2)"
  docker run --rm --network none \
    -v "$hap_volume:/tmp/miao-native-hap-ci" \
    -v "$PWD/experiments/native/hap-camera-persistence.mjs:/app/hap-roundtrip.mjs:ro" \
    -e MIAO_SYNTHETIC_CI=1 \
    --entrypoint node "$1" /app/hap-roundtrip.mjs /tmp/miao-native-hap-ci "$2"
}
run_hap_phase "$baseline" first
run_hap_phase "$1" restore
run_hap_phase "$baseline" restore
