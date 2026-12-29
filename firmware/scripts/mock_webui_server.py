"""Host Web UI test server mirroring firmware/src/web/ApiJson.cpp and NetworkManager.cpp."""

from __future__ import annotations

import argparse
import copy
import json
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
START_MONO = time.monotonic()

MAX_EVENTS = 64

DEFAULT_CONFIG: dict = {
    "device_name": "Front Gate",
    "wifi": {
        "ssid": "",
        "password_set": False,
        "hostname": "wiegand-gate-controller",
        "antenna": "auto",
    },
    "mqtt": {
        "enabled": False,
        "host": "",
        "port": 1883,
        "username": "",
        "password_set": False,
        "base_topic": "wiegand-gate-controller",
        "discovery_prefix": "homeassistant",
        "ha_discovery": True,
    },
    "relay": {
        "mode": "gate_dual",
        "relay1_pulse_ms": 600,
        "relay2_pulse_ms": 600,
        "relay1_inverted": False,
        "relay2_inverted": False,
        "relay1_hold_open": False,
        "travel_time_ms": 15000,
    },
    "sensor": {
        "mode": "roger_b70",
        "in1_inverted": False,
        "in2_inverted": False,
        "in3_inverted": False,
        "in3_enabled": True,
        "in3_pedestrian": False,
        "cor_indicates_open": True,
        "sc_blink_timeout_ms": 2200,
    },
    "reader": {
        "wiegand_bits": 0,
        "pin_min_len": 4,
        "pin_max_len": 8,
        "pin_timeout_ms": 5000,
        "keypad_enabled": True,
        "led_active_low": True,
        "beep_active_low": True,
        "granted_beep_ms": 150,
        "granted_led_ms": 2500,
        "denied_beeps": 3,
        "card_action": "toggle",
        "card_cooldown_ms": 0,
    },
}


def make_initial_state() -> dict:
    return {
        "config": copy.deepcopy(DEFAULT_CONFIG),
        "secrets": {"wifi_password": "", "mqtt_password": ""},
        "gate_state": "closed",
        "hold_open": False,
        "users": [],
        "next_id": 1,
        "last_unknown": {"code": "", "bits": 0, "at_ms": 0},
        "events": [],
        "runtime": {
            "fw_version": "dev",
            "vin_v": 24.0,
            "wifi_connected": True,
            "ap_mode": False,
            "ip": "127.0.0.1",
            "mac": "000000000000",
            "rssi": -55,
            "mqtt_connected": False,
        },
    }


STATE = make_initial_state()


def uptime_ms() -> int:
    return int((time.monotonic() - START_MONO) * 1000)


def add_event(ev_type: str, source: str, user: str, code: str) -> None:
    STATE["events"].insert(0, {"ts": uptime_ms(), "type": ev_type, "source": source, "user": user, "code": code})
    del STATE["events"][MAX_EVENTS:]


def apply_config_patch(patch: dict) -> None:
    cfg = STATE["config"]
    if isinstance(patch.get("device_name"), str):
        cfg["device_name"] = patch["device_name"]

    for section in ("wifi", "mqtt", "relay", "sensor", "reader"):
        src = patch.get(section)
        if not isinstance(src, dict):
            continue
        dst = cfg[section]
        for k, v in src.items():
            if section in ("wifi", "mqtt") and k == "password":
                if isinstance(v, str) and v:
                    STATE["secrets"][f"{section}_password"] = v
                    dst["password_set"] = True
            elif k in dst and k != "password_set":
                dst[k] = v

    STATE["runtime"]["mqtt_connected"] = bool(cfg["mqtt"]["enabled"] and cfg["mqtt"]["host"])


class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt: str, *args: object) -> None:
        return

    def _send(self, code: int, body: bytes, mime: str) -> None:
        self.send_response(code)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _json(self, obj: object, code: int = 200) -> None:
        self._send(code, json.dumps(obj).encode(), "application/json")

    def _body_raw(self) -> bytes:
        n = int(self.headers.get("Content-Length", "0"))
        return self.rfile.read(n) if n > 0 else b""

    def _body_json(self) -> dict | None:
        raw = self._body_raw()
        if not raw:
            return None
        try:
            parsed = json.loads(raw.decode())
        except (UnicodeDecodeError, json.JSONDecodeError):
            return None
        return parsed if isinstance(parsed, dict) else None

    def do_GET(self) -> None:
        u = urlparse(self.path)
        if u.path == "/":
            self._send(200, (DATA / "index.html").read_bytes(), "text/html; charset=utf-8")
        elif u.path == "/app.css":
            self._send(200, (DATA / "app.css").read_bytes(), "text/css; charset=utf-8")
        elif u.path == "/app.js":
            self._send(200, (DATA / "app.js").read_bytes(), "application/javascript; charset=utf-8")
        elif u.path == "/api/status":
            cfg = STATE["config"]
            rt = STATE["runtime"]
            g_state = STATE["gate_state"]
            self._json({
                "device_name": cfg["device_name"],
                "fw_version": rt["fw_version"],
                "uptime_s": uptime_ms() // 1000,
                "vin_v": round(float(rt["vin_v"]), 2),
                "network": {
                    "wifi_connected": rt["wifi_connected"],
                    "ap_mode": rt["ap_mode"],
                    "ip": rt["ip"],
                    "mac": rt["mac"],
                    "rssi": rt["rssi"],
                    "mqtt_enabled": cfg["mqtt"]["enabled"],
                    "mqtt_connected": rt["mqtt_connected"],
                    "hostname": cfg["wifi"]["hostname"],
                    "antenna": "external" if cfg["wifi"].get("antenna") == "external" else "internal",
                },
                "gate": {
                    "state": g_state,
                    "mode": cfg["relay"]["mode"],
                    "sensor_mode": cfg["sensor"]["mode"],
                    "hold_open": STATE["hold_open"],
                    "relay1_hold_open": cfg["relay"]["relay1_hold_open"],
                    "in3_enabled": cfg["sensor"]["in3_enabled"],
                    "relay1": STATE["hold_open"],
                    "relay2": False,
                    "in1": g_state != "closed",
                    "in2": g_state == "open",
                    "in3": False,
                },
                "last_unknown": STATE["last_unknown"],
                "users_count": len(STATE["users"]),
            })
        elif u.path == "/api/config":
            self._json(STATE["config"])
        elif u.path == "/api/users":
            self._json({"users": STATE["users"]})
        elif u.path == "/api/events":
            self._json({"events": STATE["events"]})
        else:
            self._send(404, b"Not found", "text/plain")

    def do_POST(self) -> None:
        u = urlparse(self.path)
        if u.path == "/api/config":
            body = self._body_json()
            if body is None:
                self._json({"ok": False, "error": "invalid json"}, 400)
                return
            apply_config_patch(body)
            self._json({"ok": True})
        elif u.path == "/api/users":
            body = self._body_json()
            if body is None:
                self._json({"ok": False, "error": "invalid user"}, 400)
                return
            card = str(body.get("card", "")).strip()
            pin = str(body.get("pin", "")).strip()
            if not card and not pin:
                self._json({"ok": False, "error": "invalid user"}, 400)
                return
            uid = int(body.get("id") or 0)
            target = body.get("target", "primary")
            if target not in ("primary", "pedestrian", "both"):
                target = "primary"
            entry = {
                "name": str(body.get("name", "")),
                "card": card,
                "pin": pin,
                "enabled": bool(body.get("enabled", True)),
                "target": target,
            }
            updated = False
            if uid != 0:
                for usr in STATE["users"]:
                    if usr["id"] == uid:
                        usr.update(entry)
                        updated = True
                        break
            if not updated:
                uid = STATE["next_id"] if uid == 0 else uid
                STATE["next_id"] = max(STATE["next_id"], uid) + 1
                STATE["users"].append({"id": uid, **entry, "hits": 0})
            STATE["last_unknown"] = {"code": "", "bits": 0, "at_ms": 0}
            self._json({"ok": True})
        elif u.path == "/api/action":
            body = self._body_json()
            if body is None:
                self._json({"ok": False}, 400)
                return
            act = str(body.get("action", "")).lower()
            valid_cmds = ("open", "close", "stop", "trigger", "pedestrian", "ped", "lock", "unlock")
            if act in valid_cmds:
                norm = "pedestrian" if act == "ped" else act
                add_event("manual", "web", "-", norm)
                prev = STATE["gate_state"]
                if norm in ("open", "unlock"):
                    STATE["gate_state"] = "open"
                    STATE["hold_open"] = bool(STATE["config"]["relay"]["relay1_hold_open"])
                elif norm in ("close", "lock"):
                    STATE["gate_state"] = "closed"
                    STATE["hold_open"] = False
                elif norm == "stop":
                    STATE["hold_open"] = False
                elif norm == "trigger":
                    STATE["gate_state"] = "closed" if prev == "open" else "open"
                elif norm == "pedestrian" and STATE["config"]["relay"]["mode"] != "gate_dual":
                    STATE["gate_state"] = "partially_open"
                if STATE["gate_state"] != prev:
                    add_event("state", "gate", "-", STATE["gate_state"])
                self._json({"ok": True})
            elif act == "clear_unknown":
                STATE["last_unknown"] = {"code": "", "bits": 0, "at_ms": 0}
                self._json({"ok": True})
            elif act == "reboot":
                self._json({"ok": True})
            elif act == "factory_reset":
                STATE.clear()
                STATE.update(make_initial_state())
                self._json({"ok": True})
            else:
                self._json({"ok": False}, 400)
        elif u.path == "/api/ota":
            raw = self._body_raw()
            if not raw:
                self._json({"ok": False, "error": "empty firmware"}, 400)
                return
            self._json({"ok": True, "rebooting": True})
        elif u.path == "/api/_test/scan":
            body = self._body_json() or {}
            source = str(body.get("source", "wiegand"))
            code = str(body.get("code", ""))
            bits = int(body.get("bits", 26))
            field = "pin" if source == "keypad" else "card"
            matched = next((usr for usr in STATE["users"] if usr["enabled"] and usr[field] and usr[field] == code), None)
            logged = "PIN" if source == "keypad" else code
            if matched:
                matched["hits"] += 1
                add_event("granted", source, matched["name"], logged)
                self._json({"ok": True, "granted": True, "user": matched["name"]})
            else:
                if source == "wiegand" and code:
                    STATE["last_unknown"] = {"code": code, "bits": bits, "at_ms": uptime_ms()}
                add_event("denied", source, "-", logged)
                self._json({"ok": True, "granted": False})
        else:
            self._json({"ok": False}, 404)

    def do_DELETE(self) -> None:
        u = urlparse(self.path)
        if u.path == "/api/users":
            uid = int(parse_qs(u.query).get("id", ["0"])[0])
            before = len(STATE["users"])
            STATE["users"] = [x for x in STATE["users"] if x["id"] != uid]
            ok = uid != 0 and len(STATE["users"]) < before
            self._json({"ok": ok}, 200 if ok else 404)
        else:
            self._json({"ok": False}, 404)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8765)
    args = ap.parse_args()
    ThreadingHTTPServer(("127.0.0.1", args.port), Handler).serve_forever()


if __name__ == "__main__":
    main()
