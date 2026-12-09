import assert from "node:assert/strict";

const base = process.argv[2] || "http://127.0.0.1:8765";

async function req(path, opts) {
  const r = await fetch(`${base}${path}`, opts);
  assert.ok(r.ok, `${path} -> ${r.status}`);
  return r;
}

async function reqStatus(path, expectedStatus, opts) {
  const r = await fetch(`${base}${path}`, opts);
  assert.equal(r.status, expectedStatus, `${path} expected ${expectedStatus}, got ${r.status}`);
  return r;
}

// 1. Static assets served cleanly and contain zero hardcoded mock data
const html = await (await req("/")).text();
const css = await (await req("/app.css")).text();
const js = await (await req("/app.js")).text();

assert.ok(html.includes("Wiegand Gate Controller"));
assert.ok(html.includes('id="repeat-cards"'));
assert.ok(html.includes('id="sys-mac"'));
assert.ok(css.includes("--accent"));

for (const forbidden of [
  "Valentinas Ring",
  "Courier UHF",
  "2764857",
  "8844112",
  "192.168.1.10",
  "192.168.4.1",
  "sim-1.0",
]) {
  assert.ok(!html.includes(forbidden), `index.html contains hardcoded mock value: ${forbidden}`);
  assert.ok(!js.includes(forbidden), `app.js contains hardcoded mock value: ${forbidden}`);
}

// 2. Clean initial backend state (no pre-seeded fake users/events/unknown tags, no simulated flag)
const status = await (await req("/api/status")).json();
assert.equal(status.simulated, undefined);
assert.equal(status.gate.state, "closed");
assert.equal(status.gate.relay1_hold_open, false);
assert.equal(status.gate.in3_enabled, true);
assert.equal(status.network.mqtt_enabled, false);
assert.equal(status.network.hostname, "wiegand-gate-controller");
assert.equal(status.users_count, 0);
assert.equal(status.last_unknown.code, "");

const initialUsers = await (await req("/api/users")).json();
assert.deepEqual(initialUsers.users, []);
const initialEvents = await (await req("/api/events")).json();
assert.deepEqual(initialEvents.events, []);

// 3. Gate actions update state and emit real-schema manual + state events
await req("/api/action", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ action: "open" }),
});
const st2 = await (await req("/api/status")).json();
assert.equal(st2.gate.state, "open");

const evAfterOpen = (await (await req("/api/events")).json()).events;
assert.equal(evAfterOpen.length, 2);
assert.equal(evAfterOpen[0].type, "state");
assert.equal(evAfterOpen[0].source, "gate");
assert.equal(evAfterOpen[0].code, "open");
assert.equal(evAfterOpen[1].type, "manual");
assert.equal(evAfterOpen[1].source, "web");
assert.equal(evAfterOpen[1].code, "open");

await reqStatus("/api/action", 400, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ action: "invalid_cmd" }),
});

// 4. Unknown scan capture, user validation, CRUD, and PIN masking
await req("/api/_test/scan", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ source: "wiegand", code: "551199", bits: 26 }),
});
const stScan = await (await req("/api/status")).json();
assert.equal(stScan.last_unknown.code, "551199");
assert.equal(stScan.last_unknown.bits, 26);

await reqStatus("/api/users", 400, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ name: "Empty Creds", card: "", pin: "" }),
});

await req("/api/users", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ name: "Test Tag", card: "551199", pin: "4321", target: "primary", enabled: true }),
});
const users = await (await req("/api/users")).json();
assert.equal(users.users.length, 1);
assert.equal(users.users[0].name, "Test Tag");
assert.equal((await (await req("/api/status")).json()).last_unknown.code, "");

await req("/api/_test/scan", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ source: "keypad", code: "4321" }),
});
const evPin = (await (await req("/api/events")).json()).events[0];
assert.equal(evPin.type, "granted");
assert.equal(evPin.source, "keypad");
assert.equal(evPin.code, "PIN");

await req("/api/users?id=1", { method: "DELETE" });
assert.equal((await (await req("/api/users")).json()).users.length, 0);
await reqStatus("/api/users?id=999", 404, { method: "DELETE" });

// 5. Config updates & secret preservation
await req("/api/config", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    sensor: { mode: "dual_limit", in3_enabled: false },
    reader: { card_action: "open_only", card_cooldown_ms: 15000 },
    mqtt: { enabled: true, host: "broker.local", password: "secret" },
  }),
});
const cfg = await (await req("/api/config")).json();
assert.equal(cfg.sensor.mode, "dual_limit");
assert.equal(cfg.sensor.in3_enabled, false);
assert.equal(cfg.reader.card_action, "open_only");
assert.equal(cfg.reader.card_cooldown_ms, 15000);
assert.equal(cfg.mqtt.password_set, true);
assert.equal(cfg.mqtt.password, undefined);

await req("/api/config", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ mqtt: { password: "" } }),
});
assert.equal((await (await req("/api/config")).json()).mqtt.password_set, true);

// 6. OTA validation & factory reset
await reqStatus("/api/ota", 400, { method: "POST", body: "" });
await req("/api/ota", { method: "POST", body: new Uint8Array([0xe9, 0x00, 0x01, 0x02]) });

await req("/api/action", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ action: "factory_reset" }),
});
const stReset = await (await req("/api/status")).json();
assert.equal(stReset.gate.state, "closed");
assert.equal(stReset.network.mqtt_enabled, false);
assert.equal(stReset.users_count, 0);

console.log("Web UI smoke & contract test passed");
