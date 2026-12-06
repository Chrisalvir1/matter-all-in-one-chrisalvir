import http from "node:http";
import { WebSocketServer } from "ws";

const TOKEN = process.env.HA_SIM_TOKEN || "authentic-migration-lab-token";
const PORT = Number(process.env.HA_SIM_PORT || "8123");

const calls = [];
const states = new Map([
  [
    "light.sala",
    {
      entity_id: "light.sala",
      state: "off",
      attributes: {
        friendly_name: "Luz Sala",
        supported_color_modes: ["onoff"],
        color_mode: "onoff",
      },
      last_changed: new Date().toISOString(),
      last_updated: new Date().toISOString(),
      context: { id: "sim-ctx-1", parent_id: null, user_id: null },
    },
  ],
  [
    "light.compuesto_luz",
    {
      entity_id: "light.compuesto_luz",
      state: "off",
      attributes: {
        friendly_name: "Luz Compuesta",
        supported_color_modes: ["onoff"],
        color_mode: "onoff",
      },
      last_changed: new Date().toISOString(),
      last_updated: new Date().toISOString(),
      context: { id: "sim-ctx-2", parent_id: null, user_id: null },
    },
  ],
  [
    "sensor.compuesto_temp",
    {
      entity_id: "sensor.compuesto_temp",
      state: "22.5",
      attributes: {
        friendly_name: "Temp Compuesta",
        device_class: "temperature",
        unit_of_measurement: "°C",
      },
      last_changed: new Date().toISOString(),
      last_updated: new Date().toISOString(),
      context: { id: "sim-ctx-3", parent_id: null, user_id: null },
    },
  ],
  [
    "switch.inactivo",
    {
      entity_id: "switch.inactivo",
      state: "off",
      attributes: { friendly_name: "Switch Inactivo" },
      last_changed: new Date().toISOString(),
      last_updated: new Date().toISOString(),
      context: { id: "sim-ctx-4", parent_id: null, user_id: null },
    },
  ],
  [
    "switch.hap_solo",
    {
      entity_id: "switch.hap_solo",
      state: "off",
      attributes: { friendly_name: "Switch HAP" },
      last_changed: new Date().toISOString(),
      last_updated: new Date().toISOString(),
      context: { id: "sim-ctx-5", parent_id: null, user_id: null },
    },
  ],
  [
    "camera.patio",
    {
      entity_id: "camera.patio",
      state: "idle",
      attributes: {
        friendly_name: "Camara Patio",
        entity_picture: "/api/camera_proxy/camera.patio",
        supported_features: 2,
      },
      last_changed: new Date().toISOString(),
      last_updated: new Date().toISOString(),
      context: { id: "sim-ctx-6", parent_id: null, user_id: null },
    },
  ],
]);

const devices = [
  { id: "dev_luz_sala", name: "Luz Sala", manufacturer: "MAIOC Lab", model: "Lab Light", serial_number: "lab-luz-sala" },
  { id: "dev_compuesto", name: "Dispositivo Compuesto", manufacturer: "MAIOC Lab", model: "Combo", serial_number: "lab-compuesto" },
  { id: "dev_inactivo", name: "Switch Inactivo", manufacturer: "MAIOC Lab", model: "Lab Switch", serial_number: "lab-inactivo" },
  { id: "dev_hap_solo", name: "Switch HAP", manufacturer: "MAIOC Lab", model: "HAP Switch", serial_number: "lab-hap-solo" },
  { id: "dev_cam_patio", name: "Camara Patio", manufacturer: "MAIOC Lab", model: "Lab Cam", serial_number: "lab-cam-patio" },
];

const entities = [
  { id: "ent_luz_sala", entity_id: "light.sala", device_id: "dev_luz_sala", platform: "synthetic" },
  { id: "ent_comp_luz", entity_id: "light.compuesto_luz", device_id: "dev_compuesto", platform: "synthetic" },
  { id: "ent_comp_temp", entity_id: "sensor.compuesto_temp", device_id: "dev_compuesto", platform: "synthetic" },
  { id: "ent_inactivo", entity_id: "switch.inactivo", device_id: "dev_inactivo", platform: "synthetic" },
  { id: "ent_hap_solo", entity_id: "switch.hap_solo", device_id: "dev_hap_solo", platform: "synthetic" },
  { id: "ent_cam_patio", entity_id: "camera.patio", device_id: "dev_cam_patio", platform: "synthetic" },
];

const clients = new Set();

function broadcastStateChanged(entityId, oldState, newState) {
  for (const client of clients) {
    if (client.socket.readyState !== 1 || !client.subId) continue;
    client.socket.send(
      JSON.stringify({
        id: client.subId,
        type: "event",
        event: {
          event_type: "state_changed",
          data: { entity_id: entityId, old_state: oldState, new_state: newState },
          origin: "LOCAL",
          time_fired: new Date().toISOString(),
          context: newState.context,
        },
      }),
    );
  }
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);
  if (url.pathname === "/__sim/calls") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ calls, states: Object.fromEntries(states) }));
    return;
  }
  if (url.pathname === "/api/" || url.pathname === "/api/config") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ version: "2026.12.0", state: "RUNNING", location_name: "MAIOC Lab" }));
    return;
  }
  if (url.pathname === "/api/states") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify([...states.values()]));
    return;
  }
  if (url.pathname.startsWith("/api/camera_proxy/")) {
    // Minimal 1x1 JPEG header bytes
    res.writeHead(200, { "Content-Type": "image/jpeg" });
    res.end(Buffer.from([0xff, 0xd8, 0xff, 0xd9]));
    return;
  }
  res.writeHead(404);
  res.end("not found");
});

const wss = new WebSocketServer({ server, path: "/api/websocket" });
wss.on("connection", (socket) => {
  const client = { socket, authorized: false, subId: null };
  clients.add(client);
  socket.on("close", () => clients.delete(client));
  socket.send(JSON.stringify({ type: "auth_required", ha_version: "2026.12.0" }));

  socket.on("message", (raw) => {
    const msg = JSON.parse(raw.toString());
    if (!client.authorized) {
      if (msg.type !== "auth" || msg.access_token !== TOKEN) {
        socket.close();
        return;
      }
      client.authorized = true;
      socket.send(JSON.stringify({ type: "auth_ok", ha_version: "2026.12.0" }));
      return;
    }
    const ok = (result) => socket.send(JSON.stringify({ id: msg.id, type: "result", success: true, result }));
    switch (msg.type) {
      case "get_config":
        ok({ state: "RUNNING", version: "2026.12.0" });
        break;
      case "get_services":
        ok({ light: { turn_on: {}, turn_off: {} }, switch: { turn_on: {}, turn_off: {} } });
        break;
      case "config/device_registry/list":
        ok(devices);
        break;
      case "config/entity_registry/list":
        ok(entities);
        break;
      case "get_states":
        ok([...states.values()]);
        break;
      case "config/area_registry/list":
      case "config/label_registry/list":
        ok([]);
        break;
      case "subscribe_events":
        client.subId = msg.id;
        ok(null);
        break;
      case "ping":
        socket.send(JSON.stringify({ id: msg.id, type: "pong" }));
        break;
      case "call_service": {
        const entityId = msg.target?.entity_id || msg.service_data?.entity_id;
        const current = states.get(entityId);
        if (!current) {
          socket.send(JSON.stringify({ id: msg.id, type: "result", success: false, error: { code: "not_found", message: "missing entity" } }));
          break;
        }
        calls.push({ domain: msg.domain, service: msg.service, entityId, ts: Date.now() });
        const nextState = {
          ...current,
          state: msg.service === "turn_on" ? "on" : "off",
          last_changed: new Date().toISOString(),
          last_updated: new Date().toISOString(),
        };
        states.set(entityId, nextState);
        ok({ context: nextState.context, response: null });
        broadcastStateChanged(entityId, current, nextState);
        break;
      }
      default:
        socket.send(JSON.stringify({ id: msg.id, type: "result", success: false, error: { code: "unsupported", message: msg.type } }));
    }
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`HA_SIM_READY port=${PORT}`);
});
