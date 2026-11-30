#!/usr/bin/env sh
set -e

echo "[Info] Starting Matter All-in-One Bridge Add-on..."

# Read options from HA options file
OPTIONS_FILE="/data/options.json"
[ -r "$OPTIONS_FILE" ] || { echo "[Error] Missing $OPTIONS_FILE"; exit 1; }
HOST=$(jq -r '.host // empty' "$OPTIONS_FILE")
TOKEN=$(jq -r '.token // empty' "$OPTIONS_FILE")
MDNSINTERFACE=$(jq -r '.mdnsinterface // empty' "$OPTIONS_FILE")
GROUP_BY_DEVICE_ID=$(jq -r 'if .group_by_device_id == null then true else .group_by_device_id end' "$OPTIONS_FILE")
DIAGNOSTICS_TOKEN=$(jq -r '.diagnostics_token // empty' "$OPTIONS_FILE")
MATTER_AIO_GO2RTC_BASE=$(jq -r '.go2rtc_rtsp_base // empty' "$OPTIONS_FILE")
MATTER_AIO_GO2RTC_CAMERAS=$(jq -c '.go2rtc_cameras // []' "$OPTIONS_FILE")
export MATTER_AIO_GO2RTC_BASE MATTER_AIO_GO2RTC_CAMERAS

if [ "${#DIAGNOSTICS_TOKEN}" -ge 24 ]; then
    export MATTER_AIO_DIAGNOSTICS_TOKEN="$DIAGNOSTICS_TOKEN"
elif [ -n "$DIAGNOSTICS_TOKEN" ]; then
    echo "[Warning] Read-only camera diagnostics disabled: diagnostics_token must be at least 24 characters."
fi

# Fallback to supervisor API if defaults are used
if [ -z "$HOST" ] || [ "$HOST" = "http://supervisor/core" ]; then
    HOST="http://supervisor/core"
fi

if [ -z "$TOKEN" ] || [ "$TOKEN" = "null" ]; then
    echo "[Info] Using injected Supervisor Token for connection."
    TOKEN="$SUPERVISOR_TOKEN"
fi

if [ -z "$TOKEN" ]; then
    echo "[Error] Home Assistant did not provide a Supervisor token and no token was configured."
    exit 1
fi

# Restore any reset interrupted before its storage changes were committed.
node --input-type=module -e 'import { recoverMatterReset } from "/app/dist/utils/matter-reset-storage.js"; await recoverMatterReset("/data")'

# Ensure Matterbridge persistent config directory exists in HA data volume
mkdir -p /data/.matterbridge

# If /root/.matterbridge exists as a directory (and is not already a symlink), remove it
if [ -d /root/.matterbridge ] && [ ! -L /root/.matterbridge ]; then
    echo "[Info] Removing non-persistent /root/.matterbridge directory"
    rm -rf /root/.matterbridge
fi

# Create symlink from /root/.matterbridge to /data/.matterbridge
echo "[Info] Linking /root/.matterbridge to persistent volume /data/.matterbridge"
ln -sfn /data/.matterbridge /root/.matterbridge

# Write the plugin config file atomically and safely escape host/token values.
CONFIG_PATH="/root/.matterbridge/matter-all-in-one-chrisalvir.config.json"
CONFIG_PATH2="/root/.matterbridge/matter-all-in-one-addon.config.json"
echo "[Info] Generating config file at $CONFIG_PATH and $CONFIG_PATH2"
jq -n \
  --arg host "$HOST" \
  --arg token "$TOKEN" \
  --argjson groupByDeviceId "$GROUP_BY_DEVICE_ID" \
  '{name:"matter-all-in-one-chrisalvir",type:"dynamic",host:$host,token:$token,groupByDeviceId:$groupByDeviceId}' \
  > "$CONFIG_PATH.tmp"
cp "$CONFIG_PATH.tmp" "$CONFIG_PATH2.tmp"
mv "$CONFIG_PATH.tmp" "$CONFIG_PATH"
mv "$CONFIG_PATH2.tmp" "$CONFIG_PATH2"
chmod 600 "$CONFIG_PATH" "$CONFIG_PATH2"

# Write the main matterbridge settings to automatically enable the plugin
SETTINGS_PATH="/root/.matterbridge/matterbridge.json"
if [ ! -f "$SETTINGS_PATH" ]; then
    echo "[Info] Creating default matterbridge.json"
    cat <<EOF > "$SETTINGS_PATH"
{
  "bridgeMode": "bridge",
  "plugins": {
    "matter-all-in-one-chrisalvir": {
      "enabled": true,
      "path": "/app"
    },
    "matter-all-in-one-addon": {
      "enabled": true,
      "path": "/app"
    }
  }
}
EOF
fi

# Older releases wrote an unsupported "dynamic" bridgeMode. Matterbridge
# supports only bridge or childbridge; use one stable bridge node here.
if [ -f "$SETTINGS_PATH" ] && [ "$(jq -r '.bridgeMode // empty' "$SETTINGS_PATH")" = "dynamic" ]; then
    echo "[Info] Migrating unsupported bridgeMode 'dynamic' to 'bridge'"
    jq '.bridgeMode = "bridge"' "$SETTINGS_PATH" > "$SETTINGS_PATH.tmp" && mv "$SETTINGS_PATH.tmp" "$SETTINGS_PATH"
fi

# Add/register the plugin in matterbridge explicitly
echo "[Info] Registering plugin..."
if ! matterbridge -add /app; then
    echo "[Warning] Plugin registration returned an error (it may already be registered); continuing with the persistent configuration."
fi

# Private token between the loopback Ingress proxy and the plugin UI. It is
# never written to disk and prevents direct calls to destructive admin routes.
MATTER_AIO_ADMIN_TOKEN=$(node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))")
export MATTER_AIO_ADMIN_TOKEN

# Start Ingress proxy server
echo "[Info] Starting proxy server on port 8283..."
node /app/dist/proxy.js &

# Build arguments without shell word-splitting or option injection.
set -- matterbridge -bridge -frontend 8284 -bind 127.0.0.1
if [ -n "$MDNSINTERFACE" ]; then
    case "$MDNSINTERFACE" in
      *[!A-Za-z0-9_.:-]*) echo "[Error] Invalid mDNS interface name."; exit 1 ;;
    esac
    echo "[Info] Using manually configured network interface for mDNS: $MDNSINTERFACE"
    set -- "$@" -mdnsinterface "$MDNSINTERFACE"
    export MATTER_AIO_MDNS_IFACE="$MDNSINTERFACE"
else
    # In Home Assistant with host_network: true, binding mDNS to all interfaces can broadcast
    # across Docker bridge/hassio virtual interfaces, causing multicast collisions with other
    # native Matter devices on the LAN. Detect the primary LAN interface automatically.
    DETECTED_IFACE=$(node -e '
      import("matterbridge/utils").then(u => {
        const os = require("node:os");
        const ifaces = os.networkInterfaces();
        const virtualPattern = /(tailscale|wireguard|openvpn|zerotier|hamachi|\bwg\d+\b|\btun\d+\b|\btap\d+\b|\butun\d+\b|docker|podman|\bveth[a-z0-9]*\b|\bbr-[a-z0-9]+\b|cni|kube|flannel|calico|virbr\d*\b|vmware|vmnet\d*\b|virtualbox|vboxnet\d*\b|teredo|isatap|hassio|dummy|lo)/i;
        for (const [name, details] of Object.entries(ifaces)) {
          if (virtualPattern.test(name)) continue;
          const hasIp = details.some(d => !d.internal && (d.family === "IPv4" || d.family === "IPv6"));
          if (hasIp) {
            console.log(name);
            process.exit(0);
          }
        }
      }).catch(() => {});
    ' 2>/dev/null || true)

    if [ -n "$DETECTED_IFACE" ]; then
        echo "[Info] Auto-detected primary physical LAN network interface for mDNS: $DETECTED_IFACE"
        set -- "$@" -mdnsinterface "$DETECTED_IFACE"
        export MATTER_AIO_MDNS_IFACE="$DETECTED_IFACE"
    else
        echo "[Info] mDNS will use all available interfaces so route changes do not strand Matter devices."
    fi
fi

# Matter uses IPv6 link-local addresses on the LAN. This is independent from
# Internet/WAN IPv6 and is required for reliable Apple Home communication.
# Do not pass -ipv4 here: it prevents the required local Matter transport.
echo "[Info] Launching Matterbridge with LAN IPv6 link-local support enabled."
exec "$@"
