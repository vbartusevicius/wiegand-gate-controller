(() => {
  const byId = (id) => document.getElementById(id);
  const state = {
    users: [],
    lastUnknown: null,
    activeTab: "overview",
    config: null,
    status: null,
    events: [],
    eventFilter: "all",
    eventLimit: 20,
    eventsHash: "",
    resetArmed: false,
    resetTimer: null,
    toastTimer: null,
  };

  const MODE_LABELS = {
    gate_dual: "Dual-Relay Gate",
    gate_pulse: "Single-Button Step",
    door: "Single Door Lock",
    dual_door: "Two Doors",
  };

  const SENSOR_LABELS = {
    single_reed: "Single Contact (IN1)",
    dual_limit: "Dual Limits (IN1/IN2)",
    roger_b70: "Blinking Status + Confirm",
    timer_fallback: "Timer Estimate",
  };

  const STATE_LABELS = {
    closed: "Closed",
    open: "Open",
    opening: "Opening",
    closing: "Closing",
    partially_open: "Partially Open",
    fault: "Sensor Fault",
    unknown: "Unknown",
  };

  const TARGET_LABELS = {
    primary: "Primary",
    pedestrian: "Pedestrian / R2",
    both: "Both Relays",
  };

  const EVENT_LABELS = {
    granted: "Granted",
    denied: "Denied",
    rex: "Exit Button",
    manual: "Manual",
    state: "State",
  };

  const SOURCE_LABELS = {
    wiegand: "Wiegand",
    keypad: "Keypad",
    in3: "Exit (IN3)",
    web: "Web UI",
    mqtt: "MQTT",
    gate: "Gate",
  };

  const ICON_SUN = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32l1.41-1.41"/></svg>`;
  const ICON_MOON = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;
  const ICON_OK = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`;
  const ICON_X = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;

  const FLOW_SCENARIOS = [
    {
      id: "auto_close",
      title: "Opens on card, closes itself",
      desc: "Card pulses R1 to open; gate or strike closes automatically.",
      apply: { mode: "door", r1: 800, r2: 600, hold: false },
      match: (r) => r.mode === "door" && !r.hold,
      svg: `<svg viewBox="0 0 280 90" fill="none">
        <rect x="6" y="18" width="64" height="54" rx="7" class="sv-box-sel"/>
        <text x="38" y="42" text-anchor="middle" class="sv-ink" font-size="13" font-weight="700">CARD</text>
        <text x="38" y="59" text-anchor="middle" class="sv-muted" font-size="10.5">SCAN</text>
        <path d="M70 45 H94" class="sv-line-ok" stroke-width="2.2"/>
        <polygon points="92,39 101,45 92,51" class="sv-ok"/>
        <rect x="102" y="18" width="84" height="54" rx="7" class="sv-box-ok"/>
        <text x="144" y="42" text-anchor="middle" class="sv-ok" font-size="13" font-weight="700">R1 PULSE</text>
        <text x="144" y="59" text-anchor="middle" class="sv-muted" font-size="10.5">OPEN / UNLOCK</text>
        <path d="M188 28 C230 6, 270 16, 270 45 C270 74, 230 84, 192 62" class="sv-line-warn" stroke-width="2" stroke-dasharray="4 3"/>
        <polygon points="196,58 187,60 192,68" class="sv-warn"/>
        <text x="230" y="42" text-anchor="middle" class="sv-warn" font-size="12.5" font-weight="700">AUTO</text>
        <text x="230" y="59" text-anchor="middle" class="sv-warn" font-size="11.5" font-weight="700">CLOSE</text>
      </svg>`,
    },
    {
      id: "open_close_cards",
      title: "Opens & closes on card reads",
      desc: "1st scan pulses R1 (Open); 2nd scan pulses R2 (Close).",
      apply: { mode: "gate_dual", r1: 600, r2: 600, hold: false },
      match: (r) => r.mode === "gate_dual" && !r.hold,
      svg: `<svg viewBox="0 0 280 90" fill="none">
        <rect x="6" y="6" width="68" height="33" rx="6" class="sv-box-sel"/>
        <text x="40" y="27" text-anchor="middle" class="sv-ink" font-size="12.5" font-weight="700">1st SCAN</text>
        <path d="M74 22 H96" class="sv-line-ok" stroke-width="2.2"/>
        <polygon points="94,17 102,22 94,27" class="sv-ok"/>
        <rect x="103" y="6" width="84" height="33" rx="6" class="sv-box-ok"/>
        <text x="145" y="27" text-anchor="middle" class="sv-ok" font-size="12.5" font-weight="700">R1 OPEN</text>
        <rect x="6" y="51" width="68" height="33" rx="6" class="sv-box-sel"/>
        <text x="40" y="72" text-anchor="middle" class="sv-ink" font-size="12.5" font-weight="700">2nd SCAN</text>
        <path d="M74 67 H96" class="sv-line-warn" stroke-width="2.2"/>
        <polygon points="94,62 102,67 94,72" class="sv-warn"/>
        <rect x="103" y="51" width="84" height="33" rx="6" class="sv-box-warn"/>
        <text x="145" y="72" text-anchor="middle" class="sv-warn" font-size="12.5" font-weight="700">R2 CLOSE</text>
        <path d="M187 22 H204 M187 67 H204" class="sv-line" stroke-width="1.8"/>
        <rect x="204" y="12" width="70" height="66" rx="7" class="sv-box-muted"/>
        <text x="239" y="42" text-anchor="middle" class="sv-ink" font-size="13" font-weight="700">GATE</text>
        <text x="239" y="59" text-anchor="middle" class="sv-muted" font-size="10.5">AP / CH</text>
      </svg>`,
    },
    {
      id: "step_cycle",
      title: "1-button step (Open / Stop / Close)",
      desc: "Each scan pulses R1 to step the motor; R2 handles pedestrian pass.",
      apply: { mode: "gate_pulse", r1: 600, r2: 600, hold: false },
      match: (r) => r.mode === "gate_pulse" && !r.hold,
      svg: `<svg viewBox="0 0 280 90" fill="none">
        <rect x="6" y="20" width="64" height="50" rx="7" class="sv-box-sel"/>
        <text x="38" y="43" text-anchor="middle" class="sv-ink" font-size="13" font-weight="700">CARD</text>
        <text x="38" y="59" text-anchor="middle" class="sv-muted" font-size="10.5">EACH TAP</text>
        <path d="M70 45 H92" class="sv-line-ok" stroke-width="2.2"/>
        <polygon points="90,39 99,45 90,51" class="sv-ok"/>
        <rect x="100" y="20" width="52" height="50" rx="7" class="sv-box-ok"/>
        <text x="126" y="50" text-anchor="middle" class="sv-ok" font-size="15" font-weight="700">R1</text>
        <path d="M152 45 H172" class="sv-line" stroke-width="2"/>
        <rect x="172" y="5" width="102" height="80" rx="7" class="sv-box-muted"/>
        <text x="223" y="28" text-anchor="middle" class="sv-ok" font-size="12.5" font-weight="700">1. OPEN</text>
        <text x="223" y="50" text-anchor="middle" class="sv-sel" font-size="12.5" font-weight="700">2. STOP</text>
        <text x="223" y="72" text-anchor="middle" class="sv-warn" font-size="12.5" font-weight="700">3. CLOSE</text>
      </svg>`,
    },
    {
      id: "hold_latch",
      title: "Hold open / Maglock latch",
      desc: "Open latches R1 ON until Close or Release is triggered.",
      apply: { mode: "door", r1: 3000, r2: 1000, hold: true },
      match: (r) => r.hold,
      svg: `<svg viewBox="0 0 280 90" fill="none">
        <rect x="6" y="18" width="80" height="54" rx="7" class="sv-box-ok"/>
        <text x="46" y="42" text-anchor="middle" class="sv-ok" font-size="13" font-weight="700">OPEN</text>
        <text x="46" y="59" text-anchor="middle" class="sv-muted" font-size="11">R1 = ON</text>
        <path d="M86 45 H192" class="sv-line-ok" stroke-width="3.2"/>
        <text x="139" y="34" text-anchor="middle" class="sv-ink" font-size="12" font-weight="700">LATCHED</text>
        <text x="139" y="63" text-anchor="middle" class="sv-muted" font-size="10.5">stays ON</text>
        <rect x="192" y="18" width="82" height="54" rx="7" class="sv-box-warn"/>
        <text x="233" y="42" text-anchor="middle" class="sv-warn" font-size="13" font-weight="700">CLOSE</text>
        <text x="233" y="59" text-anchor="middle" class="sv-muted" font-size="11">R1 = OFF</text>
      </svg>`,
    },
    {
      id: "two_doors",
      wide: true,
      title: "Two separate doors / gates",
      desc: "Primary users trigger R1 (Door 1); Pedestrian/Relay 2 users trigger R2 (Door 2).",
      apply: { mode: "dual_door", r1: 3000, r2: 3000, hold: false },
      match: (r) => r.mode === "dual_door" && !r.hold,
      svg: `<svg viewBox="0 0 280 90" fill="none">
        <rect x="6" y="18" width="80" height="54" rx="7" class="sv-box-sel"/>
        <text x="46" y="42" text-anchor="middle" class="sv-ink" font-size="13" font-weight="700">USER</text>
        <text x="46" y="59" text-anchor="middle" class="sv-muted" font-size="10.5">TARGET</text>
        <path d="M86 36 L126 22 M86 54 L126 68" class="sv-line" stroke-width="2"/>
        <rect x="128" y="6" width="146" height="33" rx="6" class="sv-box-ok"/>
        <text x="201" y="27" text-anchor="middle" class="sv-ok" font-size="13" font-weight="700">R1 -> DOOR 1</text>
        <rect x="128" y="51" width="146" height="33" rx="6" class="sv-box-sel"/>
        <text x="201" y="72" text-anchor="middle" class="sv-sel" font-size="13" font-weight="700">R2 -> DOOR 2</text>
      </svg>`,
    },
  ];

  const SENSOR_SCENARIOS = [
    {
      id: "single_reed",
      title: "1 Reed / Magnetic Contact",
      desc: "Closed when IN1 is active, Open otherwise.",
      svg: `<svg viewBox="0 0 180 60" fill="none">
        <rect x="4" y="14" width="24" height="30" rx="3" class="sv-box-muted"/>
        <rect x="36" y="19" width="14" height="20" rx="2" class="sv-box-ok"/>
        <path d="M50 29 H82" class="sv-line-ok"/>
        <rect x="83" y="10" width="94" height="38" rx="5" class="sv-box-sel"/>
        <text x="130" y="26" text-anchor="middle" class="sv-ink" font-size="10" font-weight="700">SENSORS IN1</text>
        <text x="130" y="40" text-anchor="middle" class="sv-ok" font-size="9.5" font-weight="700">ON = CLOSED</text>
      </svg>`,
    },
    {
      id: "dual_limit",
      title: "2 Limit Switches",
      desc: "IN1 = Closed end-stop, IN2 = Open end-stop.",
      svg: `<svg viewBox="0 0 180 60" fill="none">
        <rect x="2" y="5" width="54" height="22" rx="4" class="sv-box-ok"/>
        <text x="29" y="20" text-anchor="middle" class="sv-ok" font-size="9.5" font-weight="700">CLOSED</text>
        <rect x="2" y="33" width="54" height="22" rx="4" class="sv-box-warn"/>
        <text x="29" y="48" text-anchor="middle" class="sv-warn" font-size="9.5" font-weight="700">OPEN</text>
        <path d="M56 16 H82 M56 44 H82" class="sv-line"/>
        <rect x="83" y="5" width="94" height="50" rx="5" class="sv-box-sel"/>
        <text x="130" y="24" text-anchor="middle" class="sv-ok" font-size="10" font-weight="700">IN1 = Closed</text>
        <text x="130" y="44" text-anchor="middle" class="sv-warn" font-size="10" font-weight="700">IN2 = Open</text>
      </svg>`,
    },
    {
      id: "roger_b70",
      title: "Blinking Status Output",
      desc: "IN1: 0 V = Closed, Blink = Moving, 24 V = Open.",
      svg: `<svg viewBox="0 0 180 60" fill="none">
        <path d="M6 39 H38 V12 H52 V39 H66 V12 H80 V39 H94 V12 H172" class="sv-line-sel"/>
        <text x="24" y="54" text-anchor="middle" class="sv-ok" font-size="9.5" font-weight="700">CLOSED</text>
        <text x="78" y="54" text-anchor="middle" class="sv-sel" font-size="9.5" font-weight="700">MOVING</text>
        <text x="142" y="54" text-anchor="middle" class="sv-warn" font-size="9.5" font-weight="700">OPEN</text>
      </svg>`,
    },
    {
      id: "timer_fallback",
      title: "No Sensors (Timer)",
      desc: "Estimates Open/Closed using Travel Time.",
      svg: `<svg viewBox="0 0 180 60" fill="none">
        <circle cx="34" cy="29" r="20" class="sv-box-sel"/>
        <path d="M34 16 V29 L44 35" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
        <path d="M56 29 H79" class="sv-line" stroke-dasharray="3 2"/>
        <rect x="80" y="10" width="97" height="38" rx="5" class="sv-box-muted"/>
        <text x="128" y="26" text-anchor="middle" class="sv-ink" font-size="10" font-weight="700">TRAVEL TIME</text>
        <text x="128" y="40" text-anchor="middle" class="sv-muted" font-size="9.5">ESTIMATED</text>
      </svg>`,
    },
  ];

  const REPEAT_SCENARIOS = [
    {
      id: "toggle_instant",
      title: "Toggle (Instant Tap)",
      desc: "Each scan acts immediately. Best for walk-up card readers.",
      apply: { action: "toggle", cooldown: 0 },
      match: (rd) => rd.action === "toggle" && rd.cooldown === 0,
      svg: `<svg viewBox="0 0 180 60" fill="none">
        <rect x="2" y="5" width="52" height="22" rx="4" class="sv-box-sel"/>
        <text x="28" y="20" text-anchor="middle" class="sv-ink" font-size="9.5" font-weight="700">TAP 1</text>
        <path d="M54 16 H74" class="sv-line-ok"/>
        <rect x="75" y="5" width="102" height="22" rx="4" class="sv-box-ok"/>
        <text x="126" y="20" text-anchor="middle" class="sv-ok" font-size="9.5" font-weight="700">OPEN IMMEDIATELY</text>
        <rect x="2" y="33" width="52" height="22" rx="4" class="sv-box-sel"/>
        <text x="28" y="48" text-anchor="middle" class="sv-ink" font-size="9.5" font-weight="700">TAP 2</text>
        <path d="M54 44 H74" class="sv-line-warn"/>
        <rect x="75" y="33" width="102" height="22" rx="4" class="sv-box-warn"/>
        <text x="126" y="48" text-anchor="middle" class="sv-warn" font-size="9.5" font-weight="700">CLOSE / STEP</text>
      </svg>`,
    },
    {
      id: "toggle_cooldown",
      title: "Toggle + Cooldown",
      desc: "Ignores duplicate scans during the cooldown window.",
      apply: { action: "toggle", cooldown: 15000 },
      match: (rd) => rd.action === "toggle" && rd.cooldown > 0,
      svg: `<svg viewBox="0 0 180 60" fill="none">
        <rect x="2" y="5" width="48" height="22" rx="4" class="sv-box-ok"/>
        <text x="26" y="20" text-anchor="middle" class="sv-ok" font-size="9.5" font-weight="700">SCAN 1</text>
        <path d="M50 16 H64" class="sv-line-ok"/>
        <rect x="65" y="5" width="54" height="22" rx="4" class="sv-box-ok"/>
        <text x="92" y="20" text-anchor="middle" class="sv-ok" font-size="9.5" font-weight="700">OPEN</text>
        <rect x="125" y="5" width="53" height="22" rx="4" class="sv-box-warn"/>
        <text x="151" y="20" text-anchor="middle" class="sv-warn" font-size="9" font-weight="700">WAIT 15s</text>
        <rect x="2" y="33" width="84" height="22" rx="4" class="sv-box-muted" stroke-dasharray="3 2"/>
        <text x="44" y="48" text-anchor="middle" class="sv-muted" font-size="9" font-weight="700">REPEAT -> SKIP</text>
        <rect x="94" y="33" width="84" height="22" rx="4" class="sv-box-warn"/>
        <text x="136" y="48" text-anchor="middle" class="sv-warn" font-size="9" font-weight="700">LATER -> CLOSE</text>
      </svg>`,
    },
    {
      id: "open_only",
      title: "Open Only (UHF)",
      desc: "Never closes while open/opening. Best for long-range UHF.",
      apply: { action: "open_only", cooldown: 15000 },
      match: (rd) => rd.action === "open_only",
      svg: `<svg viewBox="0 0 180 60" fill="none">
        <rect x="2" y="5" width="52" height="22" rx="4" class="sv-box-sel"/>
        <text x="28" y="20" text-anchor="middle" class="sv-ink" font-size="9.5" font-weight="700">UHF CAR</text>
        <path d="M54 16 H69" class="sv-line-ok"/>
        <rect x="70" y="5" width="56" height="22" rx="4" class="sv-box-ok"/>
        <text x="98" y="20" text-anchor="middle" class="sv-ok" font-size="9.5" font-weight="700">R1 OPEN</text>
        <rect x="2" y="33" width="124" height="22" rx="4" class="sv-box-sel" stroke-dasharray="3 2"/>
        <text x="64" y="48" text-anchor="middle" class="sv-muted" font-size="9" font-weight="700">IF OPEN -> IGNORE</text>
        <path d="M132 16 C163 10, 174 22, 174 32 C174 42, 163 52, 132 46" class="sv-line-warn" stroke-dasharray="3 2"/>
        <text x="155" y="29" text-anchor="middle" class="sv-warn" font-size="8.5" font-weight="700">AUTO</text>
        <text x="155" y="40" text-anchor="middle" class="sv-warn" font-size="8.5" font-weight="700">CLOSE</text>
      </svg>`,
    },
  ];

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatDuration(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    if (d > 0) return `${d}d ${h}h`;
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m ${r}s`;
    return `${r}s`;
  }

  function formatRelativeTs(evTsMs) {
    const upMs = state.status ? Number(state.status.uptime_s || 0) * 1000 : 0;
    if (upMs > 0 && evTsMs <= upMs) {
      const diffS = Math.max(0, Math.round((upMs - evTsMs) / 1000));
      if (diffS < 60) return `${diffS}s ago`;
      if (diffS < 3600) return `${Math.floor(diffS / 60)}m ago`;
      return `${Math.floor(diffS / 3600)}h ago`;
    }
    return `${(evTsMs / 1000).toFixed(1)}s`;
  }

  function updateThemeButton() {
    const t = document.documentElement.dataset.theme === "light" ? "light" : "dark";
    const btn = byId("btn-theme");
    btn.innerHTML = t === "light" ? ICON_MOON : ICON_SUN;
    btn.title = t === "light" ? "Switch to Dark theme" : "Switch to Sunlight (Light) theme";
  }

  function toggleTheme() {
    const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("wgc_theme", next);
    updateThemeButton();
  }

  function notify(msg, isErr = false) {
    const el = byId("toast");
    el.textContent = msg;
    el.className = isErr ? "toast err" : "toast";
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => el.classList.add("hidden"), 4500);
  }

  async function api(url, opts = {}) {
    const r = await fetch(url, opts);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json();
  }

  function setPill(id, label, on, visible = true) {
    const el = byId(id);
    el.classList.toggle("hidden", !visible);
    const span = el.querySelector("span");
    const text = `${label}: ${on ? "ON" : "OFF"}`;
    if (span) span.textContent = text;
    else el.textContent = text;
    el.className = visible ? (on ? "pill on" : "pill") : "pill hidden";
  }

  function setCfgDirty(dirty) {
    byId("cfg-dirty").classList.toggle("hidden", !dirty);
  }

  function setNetDirty(dirty) {
    byId("net-dirty").classList.toggle("hidden", !dirty);
  }

  function updateMqttFieldsState() {
    byId("grp-mqtt").classList.toggle("is-disabled", !byId("c-mqtt-en").checked);
  }

  function updateFillScanButton() {
    const btn = byId("btn-fill-scan");
    if (state.lastUnknown && state.lastUnknown.code) {
      btn.disabled = false;
      btn.textContent = `Use Last Scan (${state.lastUnknown.code})`;
    } else {
      btn.disabled = true;
      btn.textContent = "No Unregistered Tag";
    }
  }

  function switchTab(tab) {
    state.activeTab = tab;
    document.querySelectorAll(".tab").forEach((b) => {
      const active = b.dataset.tab === tab;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", active ? "true" : "false");
    });
    document.querySelectorAll(".panel").forEach((p) => p.classList.toggle("active", p.id === `tab-${tab}`));
    if (tab === "users") loadUsers();
    if (tab === "settings" || tab === "network") loadConfig();
  }

  function adaptOverviewToGate(gate) {
    const mode = gate.mode;
    const sensor = gate.sensor_mode;
    const holdOpen = Boolean(gate.relay1_hold_open);
    const isLatched = Boolean(gate.hold_open);
    const isGate = mode === "gate_dual" || mode === "gate_pulse";
    const isDualDoor = mode === "dual_door";

    byId("ctl-title").textContent = isGate ? "Gate Control" : isDualDoor ? "Doors Control" : "Door Control";
    byId("ctl-subtitle").textContent = `${MODE_LABELS[mode] || mode} · ${SENSOR_LABELS[sensor] || sensor}`;

    const btnOpen = byId("btn-act-open");
    const btnClose = byId("btn-act-close");
    const btnStop = byId("btn-act-stop");
    const btnTrigger = byId("btn-act-trigger");
    const btnPed = byId("btn-act-ped");

    if (mode === "gate_dual") {
      btnOpen.classList.remove("hidden");
      btnOpen.querySelector("span").textContent = holdOpen ? "Hold Open" : "Open";
      btnClose.classList.remove("hidden");
      btnClose.querySelector("span").textContent = "Close";
      btnStop.classList.toggle("hidden", !holdOpen && !isLatched);
      btnStop.querySelector("span").textContent = "Release";
      btnTrigger.classList.add("hidden");
      btnPed.classList.add("hidden");
    } else if (mode === "gate_pulse") {
      btnOpen.classList.toggle("hidden", !holdOpen);
      btnOpen.querySelector("span").textContent = "Hold Open";
      btnClose.classList.toggle("hidden", !holdOpen);
      btnClose.querySelector("span").textContent = "Release";
      btnStop.classList.add("hidden");
      btnTrigger.classList.toggle("hidden", holdOpen);
      btnTrigger.querySelector("span").textContent = "Step";
      btnPed.classList.remove("hidden");
      btnPed.querySelector("span").textContent = "Pedestrian";
    } else if (mode === "door") {
      btnOpen.classList.remove("hidden");
      btnOpen.querySelector("span").textContent = holdOpen ? "Hold Open" : "Unlock";
      btnClose.classList.toggle("hidden", !holdOpen && !isLatched);
      btnClose.querySelector("span").textContent = "Lock";
      btnStop.classList.add("hidden");
      btnTrigger.classList.add("hidden");
      btnPed.classList.remove("hidden");
      btnPed.querySelector("span").textContent = "Aux (R2)";
    } else {
      btnOpen.classList.remove("hidden");
      btnOpen.querySelector("span").textContent = "Door 1";
      btnClose.classList.toggle("hidden", !holdOpen && !isLatched);
      btnClose.querySelector("span").textContent = "Lock";
      btnStop.classList.add("hidden");
      btnTrigger.classList.add("hidden");
      btnPed.classList.remove("hidden");
      btnPed.querySelector("span").textContent = "Door 2";
    }

    const r1Lbl = mode === "gate_dual" ? "R1 Open" : mode === "gate_pulse" ? "R1 Step" : isDualDoor ? "R1 Door 1" : "R1 Lock";
    const r2Lbl = mode === "gate_dual" ? "R2 Close" : isDualDoor ? "R2 Door 2" : "R2 Ped/Aux";
    const in1Lbl = sensor === "roger_b70" ? "IN1 Status" : "IN1 Closed";
    const in2Lbl = sensor === "dual_limit" ? "IN2 Open" : "IN2 Confirm";
    const showIn1 = sensor !== "timer_fallback";
    const showIn2 = sensor === "dual_limit" || sensor === "roger_b70";
    const showIn3 = gate.in3_enabled !== false;

    setPill("io-r1", r1Lbl, gate.relay1, true);
    setPill("io-r2", r2Lbl, gate.relay2, true);
    setPill("io-in1", in1Lbl, gate.in1, showIn1);
    setPill("io-in2", in2Lbl, gate.in2, showIn2);
    setPill("io-in3", "IN3 Exit", gate.in3, showIn3);
  }

  function renderScenarioCards() {
    const flowHost = byId("flow-cards");
    flowHost.innerHTML = FLOW_SCENARIOS.map(
      (s) => `<button type="button" class="sc-card${s.wide ? " sc-card--wide" : ""}" data-flow="${s.id}">
        ${s.svg}
        <span class="sc-copy">
          <span class="sc-title">${s.title}</span>
          <span class="sc-desc">${s.desc}</span>
        </span>
      </button>`
    ).join("");
    flowHost.querySelectorAll("[data-flow]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sc = FLOW_SCENARIOS.find((x) => x.id === btn.dataset.flow);
        if (!sc) return;
        byId("c-relay-mode").value = sc.apply.mode;
        byId("c-r1-ms").value = sc.apply.r1;
        byId("c-r2-ms").value = sc.apply.r2;
        byId("c-r1-hold").checked = sc.apply.hold;
        setCfgDirty(true);
        updateSettingsVisibility();
      });
    });

    const sensHost = byId("sensor-cards");
    sensHost.innerHTML = SENSOR_SCENARIOS.map(
      (s) => `<button type="button" class="sc-card" data-sensor="${s.id}">
        ${s.svg}
        <span class="sc-copy">
          <span class="sc-title">${s.title}</span>
          <span class="sc-desc">${s.desc}</span>
        </span>
      </button>`
    ).join("");
    sensHost.querySelectorAll("[data-sensor]").forEach((btn) => {
      btn.addEventListener("click", () => {
        byId("c-sensor-mode").value = btn.dataset.sensor;
        setCfgDirty(true);
        updateSettingsVisibility();
      });
    });

    const repHost = byId("repeat-cards");
    repHost.innerHTML = REPEAT_SCENARIOS.map(
      (s) => `<button type="button" class="sc-card" data-repeat="${s.id}">
        ${s.svg}
        <span class="sc-copy">
          <span class="sc-title">${s.title}</span>
          <span class="sc-desc">${s.desc}</span>
        </span>
      </button>`
    ).join("");
    repHost.querySelectorAll("[data-repeat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sc = REPEAT_SCENARIOS.find((x) => x.id === btn.dataset.repeat);
        if (!sc) return;
        byId("c-card-action").value = sc.apply.action;
        byId("c-card-cooldown").value = sc.apply.cooldown;
        setCfgDirty(true);
        updateSettingsVisibility();
      });
    });
  }

  function renderLiveDiagram(rMode, sMode, r1Hold, in3En, in3Ped, cardAction, cooldownMs, wgBits) {
    if (!state.config) return;
    const isOpenOnly = cardAction === "open_only";
    const r1Ms = Number(byId("c-r1-ms").value);
    const r2Ms = Number(byId("c-r2-ms").value);
    const travelMs = Number(byId("c-travel-ms").value);
    const r1Inv = byId("c-r1-inv").checked;
    const r2Inv = byId("c-r2-inv").checked;
    const in1Inv = byId("c-in1-inv").checked;
    const in2Inv = byId("c-in2-inv").checked;
    const in3Inv = byId("c-in3-inv").checked;
    const corOpen = byId("c-cor-open").checked;
    const blinkMs = Number(byId("c-sc-blink").value);
    const keypadEn = byId("c-keypad-en").checked;
    const g = state.status && state.status.gate ? state.status.gate : null;

    const r1Fn = rMode === "gate_dual"
      ? (isOpenOnly ? "Open Motor (Card / UHF)" : "Open Motor (AP)")
      : rMode === "gate_pulse"
        ? "Step Motor (Open / Stop / Close)"
        : rMode === "dual_door"
          ? "Door 1 Lock Output"
          : r1Hold
            ? "Latched Lock / Hold-Open"
            : "Door Lock Strike";
    const r1Meta = `${r1Hold ? "Latched until Close" : `${r1Ms} ms pulse`}${r1Inv ? " · Inverted" : ""} · max 30 V DC / 0.5 A`;

    const r2Fn = rMode === "gate_dual"
      ? (isOpenOnly ? "Close Motor (Web / MQTT)" : "Close Motor (CH)")
      : rMode === "gate_pulse"
        ? "Pedestrian / Partial Open"
        : rMode === "dual_door"
          ? "Door 2 Lock Output"
          : "Auxiliary Output";
    const r2Meta = `${r2Ms} ms pulse${r2Inv ? " · Inverted" : ""} · max 30 V DC / 0.5 A`;

    const in1Fn = sMode === "single_reed"
      ? "IN1: Closed Contact Switch"
      : sMode === "dual_limit"
        ? "IN1: Closed Limit · IN2: Open Limit"
        : sMode === "roger_b70"
          ? "IN1: Blinking +SC · IN2: COR Confirm"
          : "No Sensors Wired (Timer Estimate)";
    const in1Meta = sMode === "timer_fallback"
      ? `Uses ${Math.round(travelMs / 1000)} s Travel Time`
      : sMode === "roger_b70"
        ? `0V Closed · Blink <${blinkMs} ms Moving · IN2=${corOpen ? "Open" : "Closed"}`
        : `IN1 ${in1Inv ? "NC" : "NO"}${sMode === "dual_limit" ? ` · IN2 ${in2Inv ? "NC" : "NO"}` : ""}`;

    const in3Fn = !in3En
      ? "Exit Pushbutton Disabled"
      : in3Ped && rMode !== "gate_dual"
        ? "Exit Button -> Pedestrian (R2)"
        : "Exit Button -> Primary (R1)";
    const in3Meta = !in3En ? "IN3 ignored · +12V aux rail available" : `IN3 ${in3Inv ? "NC" : "NO"} pushbutton · +12V aux rail`;

    const wgFn = `${wgBits === "0" ? "Auto-Detect Bits" : `${wgBits}-bit Strict`} · ${isOpenOnly ? "Open-Only" : "Toggle"}`;
    const wgMeta = `${cooldownMs > 0 ? `${Math.round(cooldownMs / 1000)} s cooldown` : "Instant repeat"} · ${keypadEn ? "Keypad PINs ON" : "Cards only"}`;

    byId("live-diagram").innerHTML = `
      <div class="term-row ok">
        <div class="term-top">
          <span class="term-name"><span class="term-led ${g && g.relay1 ? "live" : ""}"></span>RELAY 1</span>
          <span class="term-pins mono">NC · NO · COM</span>
        </div>
        <div class="term-fn">${esc(r1Fn)}</div>
        <div class="term-meta mono">${esc(r1Meta)}</div>
      </div>

      <div class="term-row warn">
        <div class="term-top">
          <span class="term-name"><span class="term-led ${g && g.relay2 ? "live" : ""}"></span>RELAY 2</span>
          <span class="term-pins mono">NC · NO · COM</span>
        </div>
        <div class="term-fn">${esc(r2Fn)}</div>
        <div class="term-meta mono">${esc(r2Meta)}</div>
      </div>

      <div class="term-row sel ${sMode === "timer_fallback" ? "dim" : ""}">
        <div class="term-top">
          <span class="term-name"><span class="term-led ${g && (g.in1 || g.in2) ? "live" : ""}"></span>SENSORS</span>
          <span class="term-pins mono">IN2- · IN2+ · IN1- · IN1+</span>
        </div>
        <div class="term-fn">${esc(in1Fn)}</div>
        <div class="term-meta mono">${esc(in1Meta)}</div>
      </div>

      <div class="term-row ${in3En ? "accent" : "dim"}">
        <div class="term-top">
          <span class="term-name"><span class="term-led ${g && g.in3 ? "live" : ""}"></span>EXIT / 12V</span>
          <span class="term-pins mono">GND · +12V · IN3- · IN3+</span>
        </div>
        <div class="term-fn">${esc(in3Fn)}</div>
        <div class="term-meta mono">${esc(in3Meta)}</div>
      </div>

      <div class="term-row sel">
        <div class="term-top">
          <span class="term-name">WIEGAND READER</span>
          <span class="term-pins mono">12V · GND · D0 · D1 · LED · BEEP</span>
        </div>
        <div class="term-fn">${esc(wgFn)}</div>
        <div class="term-meta mono">${esc(wgMeta)}</div>
      </div>`;
  }

  function updateSettingsVisibility() {
    if (!state.config) return;
    const rMode = byId("c-relay-mode").value;
    const sMode = byId("c-sensor-mode").value;
    const r1Hold = byId("c-r1-hold").checked;
    const in3En = byId("c-in3-en").checked;
    const in3Ped = byId("c-in3-ped").checked;
    const cardAction = byId("c-card-action").value;
    const cooldownMs = Number(byId("c-card-cooldown").value || 0);
    const wgBits = byId("c-wg-bits").value;

    const showTravel = rMode === "gate_dual" || rMode === "gate_pulse" || sMode === "dual_limit" || sMode === "timer_fallback" || sMode === "roger_b70";
    byId("grp-travel").classList.toggle("hidden", !showTravel);
    const hasPedestrian = rMode !== "gate_dual";
    byId("lbl-in3-ped").classList.toggle("hidden", !hasPedestrian);
    for (const opt of byId("u-target").options) opt.disabled = opt.value !== "primary" && !hasPedestrian;
    byId("grp-blink").classList.toggle("hidden", sMode !== "roger_b70");
    byId("grp-in-inv").classList.toggle("hidden", sMode === "timer_fallback");
    byId("grp-in3").classList.toggle("hidden", !in3En);

    const rSnapshot = { mode: rMode, hold: r1Hold, r1: Number(byId("c-r1-ms").value || 0) };
    document.querySelectorAll("[data-flow]").forEach((btn) => {
      const sc = FLOW_SCENARIOS.find((x) => x.id === btn.dataset.flow);
      btn.classList.toggle("active", Boolean(sc && sc.match(rSnapshot)));
    });
    document.querySelectorAll("[data-sensor]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.sensor === sMode);
    });
    const rdSnapshot = { action: cardAction, cooldown: cooldownMs };
    document.querySelectorAll("[data-repeat]").forEach((btn) => {
      const sc = REPEAT_SCENARIOS.find((x) => x.id === btn.dataset.repeat);
      btn.classList.toggle("active", Boolean(sc && sc.match(rdSnapshot)));
    });

    renderLiveDiagram(rMode, sMode, r1Hold, in3En, in3Ped, cardAction, cooldownMs, wgBits);
  }

  function updateFaultBanner(s) {
    const issues = [];
    if (s.gate && s.gate.state === "fault") {
      issues.push("Gate sensor fault detected (check IN1/IN2 wiring or limit switches)");
    }
    const vin = Number(s.vin_v);
    if (vin > 0.5 && (vin < 9.0 || vin > 30.5)) {
      issues.push(`Supply voltage ${vin.toFixed(2)} V outside 9–30 V DC spec`);
    }
    if (s.network && s.network.mqtt_enabled && !s.network.mqtt_connected) {
      issues.push("MQTT broker disconnected");
    }
    const bar = byId("fault-banner");
    if (issues.length > 0) {
      byId("fault-text").textContent = issues.join(" · ");
      bar.classList.remove("hidden");
    } else {
      bar.classList.add("hidden");
    }
  }

  function markDisconnected() {
    byId("hdr-dot").className = "dot bad";
    const hdrState = byId("hdr-state");
    hdrState.textContent = "Offline";
    hdrState.className = "state-pill offline";
    byId("hdr-meta").textContent = "Controller unreachable";
  }

  async function loadStatus() {
    try {
      const s = await api("/api/status");
      state.status = s;
      const gState = s.gate.state || "unknown";
      const gLabel = STATE_LABELS[gState] || gState.replace(/_/g, " ");
      const vin = Number(s.vin_v);
      const vinBad = vin > 0.5 && (vin < 9.0 || vin > 30.5);
      const upStr = formatDuration(s.uptime_s);

      byId("hdr-name").textContent = s.device_name || "Wiegand Gate Controller";
      byId("hdr-meta").textContent = `FW ${s.fw_version} · Up ${upStr} · ${s.network.ip || "—"}`;

      const dot = byId("hdr-dot");
      dot.className = gState === "fault" || vinBad ? "dot bad" : s.network.wifi_connected ? "dot ok" : "dot";

      const hdrState = byId("hdr-state");
      hdrState.textContent = gLabel;
      hdrState.className = `state-pill ${gState}`;

      const hdrVinWarn = byId("hdr-vin-warn");
      if (vinBad) {
        hdrVinWarn.textContent = `VIN ${vin.toFixed(2)} V`;
        hdrVinWarn.classList.remove("hidden");
      } else {
        hdrVinWarn.classList.add("hidden");
      }

      adaptOverviewToGate(s.gate);

      byId("st-uptime").textContent = `Up ${upStr}`;
      byId("st-mode").textContent = MODE_LABELS[s.gate.mode] || s.gate.mode;
      byId("st-sensor").textContent = SENSOR_LABELS[s.gate.sensor_mode] || s.gate.sensor_mode;
      const stVin = byId("st-vin");
      stVin.textContent = vin >= 0.5 ? `${vin.toFixed(2)} V` : "USB / No VIN";
      stVin.className = vinBad ? "mono bad" : vin >= 0.5 ? "mono" : "muted";

      const antLbl = s.network.antenna === "external" ? "External U.FL" : "Internal PCB";
      byId("st-wifi").textContent = s.network.ap_mode
        ? `AP Setup (${s.network.ip || "—"} · ${antLbl})`
        : s.network.wifi_connected
          ? `${s.network.ip} (${s.network.rssi} dBm · ${antLbl})`
          : `Disconnected (${antLbl})`;

      const stMqtt = byId("st-mqtt");
      if (!s.network.mqtt_enabled) {
        stMqtt.textContent = "Disabled";
        stMqtt.className = "muted";
      } else if (s.network.mqtt_connected) {
        stMqtt.textContent = "Connected";
        stMqtt.className = "ok";
      } else {
        stMqtt.textContent = "Disconnected";
        stMqtt.className = "bad";
      }
      byId("st-users").textContent = String(s.users_count);

      byId("sys-fw-detail").textContent = s.fw_version || "—";
      byId("sys-uptime").textContent = upStr;
      byId("sys-ip").textContent = s.network.ip || "—";
      byId("sys-mac").textContent = s.network.mac || "—";
      byId("sys-host").textContent = s.network.hostname ? `${s.network.hostname}.local` : "—";

      updateFaultBanner(s);

      const unk = s.last_unknown;
      const banner = byId("learn-banner");
      if (unk && unk.code) {
        state.lastUnknown = unk;
        byId("learn-code").textContent = unk.code;
        byId("learn-bits").textContent = unk.bits || "?";
        banner.classList.remove("hidden");
      } else {
        state.lastUnknown = null;
        banner.classList.add("hidden");
      }
      updateFillScanButton();

      if (state.activeTab === "settings" && state.config) {
        updateSettingsVisibility();
      }
    } catch (err) {
      markDisconnected();
      notify(`Status error: ${err.message}`, true);
    }
  }

  function renderEvents() {
    const flt = state.eventFilter;
    const lim = state.eventLimit;
    const filtered = state.events.filter((ev) => {
      const t = String(ev.type || "").toLowerCase();
      const src = String(ev.source || "").toLowerCase();
      if (flt === "scans") return src === "wiegand" || src === "keypad";
      if (flt === "granted") return t === "granted";
      if (flt === "denied") return t === "denied";
      return true;
    });
    const shown = filtered.slice(0, lim);
    byId("events-count").textContent = `${shown.length}/${filtered.length}`;

    const tbody = byId("events-body");
    tbody.innerHTML = "";
    if (!shown.length) {
      tbody.innerHTML = `<tr><td colspan="5" class="muted">No matching events recorded yet.</td></tr>`;
      return;
    }
    for (const ev of shown) {
      const typeLower = String(ev.type || "").toLowerCase();
      const srcLower = String(ev.source || "").toLowerCase();
      const isDenied = typeLower === "denied";
      const isGranted = typeLower === "granted";
      const evLabel = EVENT_LABELS[typeLower] || ev.type;
      const srcLabel = SOURCE_LABELS[srcLower] || ev.source;
      const outcomeHtml = isDenied
        ? `<span class="ev-pill bad">${ICON_X}${esc(evLabel)}</span>`
        : isGranted
          ? `<span class="ev-pill ok">${ICON_OK}${esc(evLabel)}</span>`
          : `<span class="ev-pill neutral">${esc(evLabel)}</span>`;
      const userTxt = ev.user && ev.user !== "-"
        ? ev.user
        : isDenied
          ? "Unknown"
          : "—";
      const canEnroll = isDenied
        && srcLower === "wiegand"
        && ev.code
        && ev.code !== "-"
        && !String(ev.code).startsWith("bad_parity:");
      const enrollBtn = canEnroll
        ? ` <button type="button" class="btn primary small" data-quick-enroll="${esc(ev.code)}">+ Enroll</button>`
        : "";
      const tr = document.createElement("tr");
      if (isDenied) tr.className = "row-denied";
      tr.innerHTML = `
        <td class="mono">${esc(formatRelativeTs(ev.ts))}</td>
        <td>${outcomeHtml}</td>
        <td>${esc(srcLabel)}</td>
        <td>${esc(userTxt)}</td>
        <td><code>${esc(ev.code)}</code>${enrollBtn}</td>`;
      tbody.appendChild(tr);
    }
    tbody.querySelectorAll("[data-quick-enroll]").forEach((btn) => {
      btn.addEventListener("click", () => {
        switchTab("users");
        byId("u-card").value = btn.dataset.quickEnroll;
        byId("u-name").focus();
      });
    });
  }

  async function loadEvents() {
    try {
      const data = await api("/api/events");
      const list = data.events || [];
      const hash = JSON.stringify(list) + ":" + (state.status ? Math.floor((state.status.uptime_s || 0) / 5) : 0);
      if (hash === state.eventsHash) return;
      state.eventsHash = hash;
      state.events = list;
      renderEvents();
    } catch (err) {
      notify(`Events error: ${err.message}`, true);
    }
  }

  function renderUsers() {
    const q = (byId("user-search").value || "").toLowerCase();
    const tbody = byId("users-body");
    tbody.innerHTML = "";
    const filtered = state.users.filter(
      (u) => !q || u.name.toLowerCase().includes(q) || u.card.toLowerCase().includes(q)
    );
    byId("users-count").textContent = String(state.users.length);
    if (!filtered.length) {
      tbody.innerHTML = `<tr><td colspan="7" class="muted">${state.users.length ? "No matching users." : "No users enrolled yet."}</td></tr>`;
      return;
    }
    for (const u of filtered) {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><strong>${esc(u.name)}</strong></td>
        <td><code>${esc(u.card || "—")}</code></td>
        <td><code>${u.pin ? "••••" : "—"}</code></td>
        <td>${esc(TARGET_LABELS[u.target] || u.target)}</td>
        <td class="mono">${esc(u.hits)}</td>
        <td>
          <label class="sw-wrap" title="Toggle user active immediately">
            <input type="checkbox" data-toggle-user="${u.id}" ${u.enabled ? "checked" : ""} />
            <span class="sw-track"></span>
          </label>
        </td>
        <td class="row">
          <button type="button" class="btn small" data-edit="${u.id}">Edit</button>
          <button type="button" class="btn small danger" data-del="${u.id}">Delete</button>
        </td>`;
      tbody.appendChild(tr);
    }
    tbody.querySelectorAll("[data-toggle-user]").forEach((chk) => {
      chk.addEventListener("change", async () => {
        const u = state.users.find((x) => x.id === Number(chk.dataset.toggleUser));
        if (!u) return;
        try {
          await api("/api/users", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              id: u.id,
              name: u.name,
              card: u.card,
              pin: u.pin,
              target: u.target,
              enabled: chk.checked,
            }),
          });
          u.enabled = chk.checked;
          notify(`${u.name}: ${u.enabled ? "Enabled" : "Disabled"}`);
        } catch (err) {
          chk.checked = u.enabled;
          notify(`Toggle failed: ${err.message}`, true);
        }
      });
    });
    tbody.querySelectorAll("[data-edit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const u = state.users.find((x) => x.id === Number(btn.dataset.edit));
        if (!u) return;
        byId("u-id").value = u.id;
        byId("u-name").value = u.name;
        byId("u-card").value = u.card;
        byId("u-pin").value = u.pin;
        byId("u-target").value = u.target;
        byId("u-enabled").checked = u.enabled;
        byId("user-form-title").textContent = `Edit User #${u.id}`;
        byId("btn-user-save").textContent = "Update User";
        byId("btn-user-cancel").textContent = "Cancel";
        byId("u-name").focus();
      });
    });
    tbody.querySelectorAll("[data-del]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await api(`/api/users?id=${btn.dataset.del}`, { method: "DELETE" });
          notify("User removed");
          loadUsers();
          loadStatus();
        } catch (err) {
          notify(`Delete failed: ${err.message}`, true);
        }
      });
    });
  }

  async function loadUsers() {
    try {
      const data = await api("/api/users");
      state.users = data.users || [];
      renderUsers();
    } catch (err) {
      notify(`Users load failed: ${err.message}`, true);
    }
  }

  async function loadConfig() {
    try {
      const c = await api("/api/config");
      state.config = c;
      byId("c-dev-name").value = c.device_name;
      byId("c-relay-mode").value = c.relay.mode;
      byId("c-r1-ms").value = c.relay.relay1_pulse_ms;
      byId("c-r2-ms").value = c.relay.relay2_pulse_ms;
      byId("c-travel-ms").value = c.relay.travel_time_ms;
      byId("c-r1-hold").checked = c.relay.relay1_hold_open;
      byId("c-r1-inv").checked = c.relay.relay1_inverted;
      byId("c-r2-inv").checked = c.relay.relay2_inverted;

      byId("c-sensor-mode").value = c.sensor.mode;
      byId("c-sc-blink").value = c.sensor.sc_blink_timeout_ms;
      byId("c-cor-open").checked = c.sensor.cor_indicates_open;
      byId("c-in1-inv").checked = c.sensor.in1_inverted;
      byId("c-in2-inv").checked = c.sensor.in2_inverted;
      byId("c-in3-en").checked = c.sensor.in3_enabled;
      byId("c-in3-ped").checked = c.sensor.in3_pedestrian;
      byId("c-in3-inv").checked = c.sensor.in3_inverted;

      byId("c-wg-bits").value = String(c.reader.wiegand_bits);
      byId("c-card-action").value = c.reader.card_action;
      byId("c-card-cooldown").value = c.reader.card_cooldown_ms;
      byId("c-wg-beep-ms").value = c.reader.granted_beep_ms;
      byId("c-wg-led-ms").value = c.reader.granted_led_ms;
      byId("c-wg-denied").value = c.reader.denied_beeps;
      byId("c-pin-to").value = c.reader.pin_timeout_ms;
      byId("c-keypad-en").checked = c.reader.keypad_enabled;
      byId("c-led-low").checked = c.reader.led_active_low;
      byId("c-beep-low").checked = c.reader.beep_active_low;

      byId("c-wifi-ssid").value = c.wifi.ssid;
      byId("c-wifi-pass").placeholder = c.wifi.password_set ? "Saved (leave blank to keep)" : "Not set";
      byId("c-wifi-host").value = c.wifi.hostname;
      byId("c-wifi-ant").value = c.wifi.antenna;
      byId("c-mqtt-en").checked = c.mqtt.enabled;
      byId("c-mqtt-host").value = c.mqtt.host;
      byId("c-mqtt-port").value = c.mqtt.port;
      byId("c-mqtt-user").value = c.mqtt.username;
      byId("c-mqtt-pass").placeholder = c.mqtt.password_set ? "Saved (leave blank to keep)" : "Not set";
      byId("c-mqtt-topic").value = c.mqtt.base_topic;
      byId("c-mqtt-ha-pfx").value = c.mqtt.discovery_prefix;
      byId("c-mqtt-ha").checked = c.mqtt.ha_discovery;

      setCfgDirty(false);
      setNetDirty(false);
      updateMqttFieldsState();
      updateSettingsVisibility();
    } catch (err) {
      notify(`Config load failed: ${err.message}`, true);
    }
  }

  async function saveConfigPayload(payload, okMsg) {
    try {
      await api("/api/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      byId("c-wifi-pass").value = "";
      byId("c-mqtt-pass").value = "";
      setCfgDirty(false);
      setNetDirty(false);
      notify(okMsg);
      await loadConfig();
      loadStatus();
    } catch (err) {
      notify(`Save config failed: ${err.message}`, true);
    }
  }

  async function sendAction(action) {
    try {
      await api("/api/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      notify(`Command sent: ${action}`);
      state.eventsHash = "";
      loadStatus();
      loadEvents();
    } catch (err) {
      notify(`Action failed: ${err.message}`, true);
    }
  }

  function clearUserForm() {
    byId("u-id").value = "0";
    byId("u-name").value = "";
    byId("u-card").value = "";
    byId("u-pin").value = "";
    byId("u-target").value = "primary";
    byId("u-enabled").checked = true;
    byId("user-form-title").textContent = "Add Key / User";
    byId("btn-user-save").textContent = "Save User";
    byId("btn-user-cancel").textContent = "Clear";
  }

  function bindEvents() {
    byId("btn-theme").addEventListener("click", toggleTheme);

    document.querySelectorAll(".tab").forEach((b) =>
      b.addEventListener("click", () => switchTab(b.dataset.tab))
    );
    document.querySelectorAll("[data-act]").forEach((b) =>
      b.addEventListener("click", () => sendAction(b.dataset.act))
    );

    const cfgLiveIds = [
      "c-dev-name", "c-relay-mode", "c-r1-ms", "c-r2-ms", "c-travel-ms",
      "c-r1-hold", "c-r1-inv", "c-r2-inv", "c-sensor-mode", "c-sc-blink",
      "c-cor-open", "c-in1-inv", "c-in2-inv", "c-in3-en", "c-in3-ped",
      "c-in3-inv", "c-wg-bits", "c-card-action", "c-card-cooldown",
      "c-wg-beep-ms", "c-wg-led-ms", "c-wg-denied", "c-pin-to",
      "c-keypad-en", "c-led-low", "c-beep-low",
    ];
    cfgLiveIds.forEach((id) => {
      const el = byId(id);
      const evt = el.type === "number" || el.type === "text" ? "input" : "change";
      el.addEventListener(evt, () => {
        setCfgDirty(true);
        updateSettingsVisibility();
      });
    });

    const netIds = [
      "c-wifi-ssid", "c-wifi-pass", "c-wifi-host", "c-wifi-ant",
      "c-mqtt-en", "c-mqtt-host", "c-mqtt-port", "c-mqtt-user",
      "c-mqtt-pass", "c-mqtt-topic", "c-mqtt-ha-pfx", "c-mqtt-ha",
    ];
    netIds.forEach((id) => {
      const el = byId(id);
      const evt = el.type === "number" || el.type === "text" || el.type === "password" ? "input" : "change";
      el.addEventListener(evt, () => {
        setNetDirty(true);
        if (id === "c-mqtt-en") updateMqttFieldsState();
      });
    });

    document.querySelectorAll("[data-ev-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.eventFilter = btn.dataset.evFilter;
        document.querySelectorAll("[data-ev-filter]").forEach((b) =>
          b.classList.toggle("active", b.dataset.evFilter === state.eventFilter)
        );
        renderEvents();
      });
    });
    byId("events-limit").addEventListener("change", (ev) => {
      state.eventLimit = Number(ev.target.value || 20);
      renderEvents();
    });
    byId("user-search").addEventListener("input", renderUsers);
    byId("btn-user-cancel").addEventListener("click", clearUserForm);
    byId("btn-fill-scan").addEventListener("click", () => {
      if (state.lastUnknown && state.lastUnknown.code) {
        byId("u-card").value = state.lastUnknown.code;
        byId("u-name").focus();
      }
    });
    byId("btn-export-users").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify({ users: state.users }, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "wiegand-users-backup.json";
      a.click();
      URL.revokeObjectURL(a.href);
      notify(`Exported ${state.users.length} users to JSON`);
    });
    byId("btn-learn-add").addEventListener("click", () => {
      switchTab("users");
      if (state.lastUnknown && state.lastUnknown.code) byId("u-card").value = state.lastUnknown.code;
      byId("u-name").focus();
    });
    byId("btn-learn-dismiss").addEventListener("click", () => sendAction("clear_unknown"));

    byId("user-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const card = byId("u-card").value.trim();
      const pin = byId("u-pin").value.trim();
      if (!card && !pin) {
        notify("Enter a Card / Tag code or a Keypad PIN", true);
        byId("u-card").focus();
        return;
      }
      try {
        await api("/api/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: Number(byId("u-id").value || 0),
            name: byId("u-name").value.trim(),
            card,
            pin,
            target: byId("u-target").value,
            enabled: byId("u-enabled").checked,
          }),
        });
        notify("User saved");
        clearUserForm();
        loadUsers();
        loadStatus();
      } catch (err) {
        notify(`Save user failed: ${err.message}`, true);
      }
    });

    byId("cfg-form").addEventListener("submit", (e) => {
      e.preventDefault();
      saveConfigPayload(
        {
          device_name: byId("c-dev-name").value.trim(),
          relay: {
            mode: byId("c-relay-mode").value,
            relay1_pulse_ms: Number(byId("c-r1-ms").value),
            relay2_pulse_ms: Number(byId("c-r2-ms").value),
            travel_time_ms: Number(byId("c-travel-ms").value),
            relay1_hold_open: byId("c-r1-hold").checked,
            relay1_inverted: byId("c-r1-inv").checked,
            relay2_inverted: byId("c-r2-inv").checked,
          },
          sensor: {
            mode: byId("c-sensor-mode").value,
            sc_blink_timeout_ms: Number(byId("c-sc-blink").value),
            cor_indicates_open: byId("c-cor-open").checked,
            in1_inverted: byId("c-in1-inv").checked,
            in2_inverted: byId("c-in2-inv").checked,
            in3_enabled: byId("c-in3-en").checked,
            in3_pedestrian: byId("c-in3-ped").checked,
            in3_inverted: byId("c-in3-inv").checked,
          },
          reader: {
            wiegand_bits: Number(byId("c-wg-bits").value),
            card_action: byId("c-card-action").value,
            card_cooldown_ms: Number(byId("c-card-cooldown").value || 0),
            granted_beep_ms: Number(byId("c-wg-beep-ms").value),
            granted_led_ms: Number(byId("c-wg-led-ms").value),
            denied_beeps: Number(byId("c-wg-denied").value),
            pin_timeout_ms: Number(byId("c-pin-to").value),
            keypad_enabled: byId("c-keypad-en").checked,
            led_active_low: byId("c-led-low").checked,
            beep_active_low: byId("c-beep-low").checked,
          },
        },
        "Gate & reader settings saved"
      );
    });

    byId("net-form").addEventListener("submit", (e) => {
      e.preventDefault();
      saveConfigPayload(
        {
          wifi: {
            ssid: byId("c-wifi-ssid").value.trim(),
            password: byId("c-wifi-pass").value,
            hostname: byId("c-wifi-host").value.trim(),
            antenna: byId("c-wifi-ant").value,
          },
          mqtt: {
            enabled: byId("c-mqtt-en").checked,
            host: byId("c-mqtt-host").value.trim(),
            port: Number(byId("c-mqtt-port").value),
            username: byId("c-mqtt-user").value.trim(),
            password: byId("c-mqtt-pass").value,
            base_topic: byId("c-mqtt-topic").value.trim(),
            discovery_prefix: byId("c-mqtt-ha-pfx").value.trim(),
            ha_discovery: byId("c-mqtt-ha").checked,
          },
        },
        "Network settings saved"
      );
    });

    byId("btn-reboot").addEventListener("click", () => sendAction("reboot"));

    const resetBtn = byId("btn-factory-reset");
    resetBtn.addEventListener("click", () => {
      if (!state.resetArmed) {
        state.resetArmed = true;
        resetBtn.classList.add("armed");
        resetBtn.textContent = "Click again within 5 s to erase all data";
        clearTimeout(state.resetTimer);
        state.resetTimer = setTimeout(() => {
          state.resetArmed = false;
          resetBtn.classList.remove("armed");
          resetBtn.textContent = "Factory Reset";
        }, 5000);
      } else {
        state.resetArmed = false;
        clearTimeout(state.resetTimer);
        resetBtn.classList.remove("armed");
        resetBtn.textContent = "Factory Reset";
        sendAction("factory_reset");
      }
    });

    function setOtaFile(file) {
      const drop = byId("ota-drop");
      const btn = byId("btn-ota-upload");
      if (!file) {
        drop.classList.remove("has-file");
        byId("ota-file-name").innerHTML = "Drop <code>firmware.bin</code> here or click to browse";
        byId("ota-file-meta").textContent = "Select a compiled .bin release image";
        btn.disabled = true;
        return;
      }
      drop.classList.add("has-file");
      byId("ota-file-name").textContent = file.name;
      byId("ota-file-meta").textContent = `${(file.size / 1024).toFixed(1)} KB ready to flash`;
      btn.disabled = false;
    }

    const otaInput = byId("ota-file");
    const otaDrop = byId("ota-drop");
    otaInput.addEventListener("change", () => setOtaFile(otaInput.files[0]));
    otaDrop.addEventListener("dragover", (ev) => {
      ev.preventDefault();
      otaDrop.classList.add("drag");
    });
    otaDrop.addEventListener("dragleave", () => otaDrop.classList.remove("drag"));
    otaDrop.addEventListener("drop", (ev) => {
      ev.preventDefault();
      otaDrop.classList.remove("drag");
      const f = ev.dataTransfer && ev.dataTransfer.files[0];
      if (!f) return;
      const dt = new DataTransfer();
      dt.items.add(f);
      otaInput.files = dt.files;
      setOtaFile(f);
    });

    byId("btn-ota-upload").addEventListener("click", () => {
      const file = otaInput.files[0];
      if (!file) return notify("Select a .bin file first", true);
      const wrap = byId("ota-prog-wrap");
      const prog = byId("ota-prog");
      const bar = byId("ota-prog-bar");
      const pct = byId("ota-prog-pct");
      const btn = byId("btn-ota-upload");
      wrap.classList.remove("hidden");
      btn.disabled = true;
      btn.textContent = "Flashing…";
      const xhr = new XMLHttpRequest();
      xhr.open("POST", "/api/ota");
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable) {
          const v = Math.round((ev.loaded / ev.total) * 100);
          prog.style.width = `${v}%`;
          bar.setAttribute("aria-valuenow", String(v));
          pct.textContent = `${v}%`;
        }
      };
      xhr.onload = () => {
        btn.textContent = "Upload & Flash";
        if (xhr.status === 200) notify("OTA complete, rebooting…");
        else {
          btn.disabled = false;
          notify(`OTA failed (${xhr.status})`, true);
        }
      };
      xhr.onerror = () => {
        btn.disabled = false;
        btn.textContent = "Upload & Flash";
        notify("OTA upload error", true);
      };
      xhr.send(file);
    });
  }

  updateThemeButton();
  renderScenarioCards();
  bindEvents();
  loadConfig();
  loadStatus();
  loadEvents();
  setInterval(() => {
    if (document.hidden) return;
    loadStatus();
    if (state.activeTab === "overview") loadEvents();
  }, 2000);
})();
