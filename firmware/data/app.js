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

  const MODE_HINTS = {
    gate_dual: "R1 pulses to Open, R2 pulses to Close. Triggering while open/opening closes the gate.",
    gate_pulse: "R1 alternates Open -> Stop -> Close on one motor input. R2 triggers partial/pedestrian opening.",
    door: "R1 unlocks the primary door strike or maglock. R2 is available for auxiliary/pedestrian output.",
    dual_door: "R1 controls Door 1 and R2 controls Door 2 based on each user's Relay Target.",
  };

  const SENSOR_HINTS = {
    single_reed: "Magnetic contact on IN1 (active = Closed, inactive = Open).",
    dual_limit: "Closed limit on IN1, Open limit on IN2. Both active at once reports Fault.",
    roger_b70: "IN1 reads controller status lamp (0V=Closed, Blink=Moving, 24V=Open). IN2 optional confirm.",
    timer_fallback: "No position switches; estimates Open/Closed from Full Travel Time.",
  };

  const ICON_SUN = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32l1.41-1.41"/></svg>`;
  const ICON_MOON = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;
  const ICON_OK = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`;
  const ICON_X = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;

  const FLOW_SCENARIOS = [
    {
      id: "auto_close",
      title: "Opens on card, closes itself",
      desc: "Card pulses R1 to open; gate/door auto-closes by its own timer or strike.",
      apply: { mode: "door", r1: 800, r2: 600, hold: false },
      match: (r) => r.mode === "door" && !r.hold,
      svg: `<svg viewBox="0 0 280 96" fill="none">
        <rect x="6" y="20" width="64" height="56" rx="7" class="sv-box-sel"/>
        <text x="38" y="45" text-anchor="middle" class="sv-ink" font-size="13" font-weight="700">CARD</text>
        <text x="38" y="63" text-anchor="middle" class="sv-muted" font-size="10.5">SCAN</text>
        <path d="M70 48 H94" class="sv-line-ok" stroke-width="2.2"/>
        <polygon points="92,42 101,48 92,54" class="sv-ok"/>
        <rect x="102" y="20" width="84" height="56" rx="7" class="sv-box-ok"/>
        <text x="144" y="45" text-anchor="middle" class="sv-ok" font-size="13" font-weight="700">R1 PULSE</text>
        <text x="144" y="63" text-anchor="middle" class="sv-muted" font-size="10.5">OPEN / UNLOCK</text>
        <path d="M188 30 C230 6, 270 18, 270 48 C270 78, 230 90, 192 66" class="sv-line-warn" stroke-width="2" stroke-dasharray="4 3"/>
        <polygon points="196,62 187,64 192,72" class="sv-warn"/>
        <text x="230" y="45" text-anchor="middle" class="sv-warn" font-size="12.5" font-weight="700">AUTO</text>
        <text x="230" y="62" text-anchor="middle" class="sv-warn" font-size="11.5" font-weight="700">CLOSE</text>
      </svg>`,
    },
    {
      id: "open_close_cards",
      title: "Opens & closes on card reads",
      desc: "1st card read pulses R1 (Open); 2nd card read pulses R2 (Close).",
      apply: { mode: "gate_dual", r1: 600, r2: 600, hold: false },
      match: (r) => r.mode === "gate_dual" && !r.hold,
      svg: `<svg viewBox="0 0 280 96" fill="none">
        <rect x="6" y="8" width="68" height="34" rx="6" class="sv-box-sel"/>
        <text x="40" y="30" text-anchor="middle" class="sv-ink" font-size="12.5" font-weight="700">1st SCAN</text>
        <path d="M74 25 H96" class="sv-line-ok" stroke-width="2.2"/>
        <polygon points="94,20 102,25 94,30" class="sv-ok"/>
        <rect x="103" y="8" width="84" height="34" rx="6" class="sv-box-ok"/>
        <text x="145" y="30" text-anchor="middle" class="sv-ok" font-size="12.5" font-weight="700">R1 OPEN</text>
        <rect x="6" y="54" width="68" height="34" rx="6" class="sv-box-sel"/>
        <text x="40" y="76" text-anchor="middle" class="sv-ink" font-size="12.5" font-weight="700">2nd SCAN</text>
        <path d="M74 71 H96" class="sv-line-warn" stroke-width="2.2"/>
        <polygon points="94,66 102,71 94,76" class="sv-warn"/>
        <rect x="103" y="54" width="84" height="34" rx="6" class="sv-box-warn"/>
        <text x="145" y="76" text-anchor="middle" class="sv-warn" font-size="12.5" font-weight="700">R2 CLOSE</text>
        <path d="M187 25 H204 M187 71 H204" class="sv-line" stroke-width="1.8"/>
        <rect x="204" y="14" width="70" height="68" rx="7" class="sv-box-muted"/>
        <text x="239" y="45" text-anchor="middle" class="sv-ink" font-size="13" font-weight="700">GATE</text>
        <text x="239" y="63" text-anchor="middle" class="sv-muted" font-size="10.5">AP / CH</text>
      </svg>`,
    },
    {
      id: "step_cycle",
      title: "1-button step (Open/Stop/Close)",
      desc: "Every card read pulses R1 to step the motor; R2 handles partial pedestrian pass.",
      apply: { mode: "gate_pulse", r1: 600, r2: 600, hold: false },
      match: (r) => r.mode === "gate_pulse" && !r.hold,
      svg: `<svg viewBox="0 0 280 96" fill="none">
        <rect x="6" y="22" width="64" height="52" rx="7" class="sv-box-sel"/>
        <text x="38" y="46" text-anchor="middle" class="sv-ink" font-size="13" font-weight="700">CARD</text>
        <text x="38" y="63" text-anchor="middle" class="sv-muted" font-size="10.5">EACH TAP</text>
        <path d="M70 48 H92" class="sv-line-ok" stroke-width="2.2"/>
        <polygon points="90,42 99,48 90,54" class="sv-ok"/>
        <rect x="100" y="22" width="52" height="52" rx="7" class="sv-box-ok"/>
        <text x="126" y="53" text-anchor="middle" class="sv-ok" font-size="15" font-weight="700">R1</text>
        <path d="M152 48 H172" class="sv-line" stroke-width="2"/>
        <rect x="172" y="6" width="102" height="84" rx="7" class="sv-box-muted"/>
        <text x="223" y="30" text-anchor="middle" class="sv-ok" font-size="13" font-weight="700">1. OPEN</text>
        <text x="223" y="53" text-anchor="middle" class="sv-sel" font-size="13" font-weight="700">2. STOP</text>
        <text x="223" y="76" text-anchor="middle" class="sv-warn" font-size="13" font-weight="700">3. CLOSE</text>
      </svg>`,
    },
    {
      id: "hold_latch",
      title: "Hold open / Maglock latch",
      desc: "Open keeps R1 active (unlocked or held open) until Close is triggered.",
      apply: { mode: "door", r1: 3000, r2: 1000, hold: true },
      match: (r) => r.hold,
      svg: `<svg viewBox="0 0 280 96" fill="none">
        <rect x="6" y="20" width="80" height="56" rx="7" class="sv-box-ok"/>
        <text x="46" y="45" text-anchor="middle" class="sv-ok" font-size="13" font-weight="700">OPEN</text>
        <text x="46" y="63" text-anchor="middle" class="sv-muted" font-size="11">R1 = ON</text>
        <path d="M86 48 H192" class="sv-line-ok" stroke-width="3.2"/>
        <text x="139" y="36" text-anchor="middle" class="sv-ink" font-size="12" font-weight="700">HELD LATCHED</text>
        <text x="139" y="66" text-anchor="middle" class="sv-muted" font-size="10.5">stays ON</text>
        <rect x="192" y="20" width="82" height="56" rx="7" class="sv-box-warn"/>
        <text x="233" y="45" text-anchor="middle" class="sv-warn" font-size="13" font-weight="700">CLOSE</text>
        <text x="233" y="63" text-anchor="middle" class="sv-muted" font-size="11">R1 = OFF</text>
      </svg>`,
    },
    {
      id: "two_doors",
      title: "Two separate doors / gates",
      desc: "Primary users trigger R1 (Door 1); Pedestrian/Relay 2 users trigger R2 (Door 2).",
      apply: { mode: "dual_door", r1: 3000, r2: 3000, hold: false },
      match: (r) => r.mode === "dual_door" && !r.hold,
      svg: `<svg viewBox="0 0 280 96" fill="none">
        <rect x="6" y="20" width="80" height="56" rx="7" class="sv-box-sel"/>
        <text x="46" y="45" text-anchor="middle" class="sv-ink" font-size="13" font-weight="700">USER</text>
        <text x="46" y="63" text-anchor="middle" class="sv-muted" font-size="10.5">TARGET</text>
        <path d="M86 38 L126 25 M86 58 L126 71" class="sv-line" stroke-width="2"/>
        <rect x="128" y="8" width="146" height="34" rx="6" class="sv-box-ok"/>
        <text x="201" y="30" text-anchor="middle" class="sv-ok" font-size="13" font-weight="700">R1 -> DOOR 1</text>
        <rect x="128" y="54" width="146" height="34" rx="6" class="sv-box-sel"/>
        <text x="201" y="76" text-anchor="middle" class="sv-sel" font-size="13" font-weight="700">R2 -> DOOR 2</text>
      </svg>`,
    },
  ];

  const SENSOR_SCENARIOS = [
    {
      id: "single_reed",
      title: "1 Reed / Magnetic Contact",
      desc: "Closed when IN1 is active, Open otherwise.",
      svg: `<svg viewBox="0 0 180 64" fill="none">
        <rect x="4" y="16" width="24" height="30" rx="3" class="sv-box-muted"/>
        <rect x="36" y="21" width="14" height="20" rx="2" class="sv-box-ok"/>
        <path d="M50 31 H82" class="sv-line-ok"/>
        <rect x="83" y="12" width="94" height="38" rx="5" class="sv-box-sel"/>
        <text x="130" y="28" text-anchor="middle" class="sv-ink" font-size="10" font-weight="700">SENSORS IN1</text>
        <text x="130" y="42" text-anchor="middle" class="sv-ok" font-size="9.5" font-weight="700">ON = CLOSED</text>
      </svg>`,
    },
    {
      id: "dual_limit",
      title: "2 Limit Switches",
      desc: "IN1 = Closed end-stop, IN2 = Open end-stop.",
      svg: `<svg viewBox="0 0 180 64" fill="none">
        <rect x="2" y="7" width="54" height="22" rx="4" class="sv-box-ok"/>
        <text x="29" y="22" text-anchor="middle" class="sv-ok" font-size="9.5" font-weight="700">CLOSED</text>
        <rect x="2" y="35" width="54" height="22" rx="4" class="sv-box-warn"/>
        <text x="29" y="50" text-anchor="middle" class="sv-warn" font-size="9.5" font-weight="700">OPEN</text>
        <path d="M56 18 H82 M56 46 H82" class="sv-line"/>
        <rect x="83" y="7" width="94" height="50" rx="5" class="sv-box-sel"/>
        <text x="130" y="26" text-anchor="middle" class="sv-ok" font-size="10" font-weight="700">IN1 = Closed</text>
        <text x="130" y="46" text-anchor="middle" class="sv-warn" font-size="10" font-weight="700">IN2 = Open</text>
      </svg>`,
    },
    {
      id: "roger_b70",
      title: "Blinking Status Output",
      desc: "IN1: 0V=Closed, Blink=Moving, 24V=Open.",
      svg: `<svg viewBox="0 0 180 64" fill="none">
        <path d="M6 42 H38 V14 H52 V42 H66 V14 H80 V42 H94 V14 H172" class="sv-line-sel"/>
        <text x="24" y="57" text-anchor="middle" class="sv-ok" font-size="9.5" font-weight="700">CLOSED</text>
        <text x="78" y="57" text-anchor="middle" class="sv-sel" font-size="9.5" font-weight="700">MOVING</text>
        <text x="142" y="57" text-anchor="middle" class="sv-warn" font-size="9.5" font-weight="700">OPEN</text>
      </svg>`,
    },
    {
      id: "timer_fallback",
      title: "No Sensors (Timer)",
      desc: "Estimates Open/Closed using Travel Time.",
      svg: `<svg viewBox="0 0 180 64" fill="none">
        <circle cx="34" cy="31" r="21" class="sv-box-sel"/>
        <path d="M34 17 V31 L45 37" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
        <path d="M57 31 H79" class="sv-line" stroke-dasharray="3 2"/>
        <rect x="80" y="12" width="97" height="38" rx="5" class="sv-box-muted"/>
        <text x="128" y="28" text-anchor="middle" class="sv-ink" font-size="10" font-weight="700">TRAVEL TIME</text>
        <text x="128" y="42" text-anchor="middle" class="sv-muted" font-size="9.5">ESTIMATED</text>
      </svg>`,
    },
  ];

  const REPEAT_SCENARIOS = [
    {
      id: "toggle_instant",
      title: "Toggle Open / Close (Tap)",
      desc: "Every scan acts immediately (opens when closed, closes/steps when open). Best for walk-up readers.",
      apply: { action: "toggle", cooldown: 0 },
      match: (rd) => rd.action === "toggle" && rd.cooldown === 0,
      svg: `<svg viewBox="0 0 180 64" fill="none">
        <rect x="2" y="6" width="54" height="22" rx="4" class="sv-box-sel"/>
        <text x="29" y="21" text-anchor="middle" class="sv-ink" font-size="9.5" font-weight="700">TAP 1</text>
        <path d="M56 17 H76" class="sv-line-ok"/>
        <rect x="77" y="6" width="100" height="22" rx="4" class="sv-box-ok"/>
        <text x="127" y="21" text-anchor="middle" class="sv-ok" font-size="9.5" font-weight="700">OPEN IMMEDIATELY</text>
        <rect x="2" y="36" width="54" height="22" rx="4" class="sv-box-sel"/>
        <text x="29" y="51" text-anchor="middle" class="sv-ink" font-size="9.5" font-weight="700">TAP 2</text>
        <path d="M56 47 H76" class="sv-line-warn"/>
        <rect x="77" y="36" width="100" height="22" rx="4" class="sv-box-warn"/>
        <text x="127" y="51" text-anchor="middle" class="sv-warn" font-size="9.5" font-weight="700">CLOSE / STEP</text>
      </svg>`,
    },
    {
      id: "toggle_cooldown",
      title: "Toggle + Anti-Bounce Cooldown",
      desc: "Opens & closes on card reads, while ignoring duplicate scans during the cooldown window.",
      apply: { action: "toggle", cooldown: 15000 },
      match: (rd) => rd.action === "toggle" && rd.cooldown > 0,
      svg: `<svg viewBox="0 0 180 64" fill="none">
        <rect x="2" y="6" width="48" height="22" rx="4" class="sv-box-ok"/>
        <text x="26" y="21" text-anchor="middle" class="sv-ok" font-size="9.5" font-weight="700">SCAN 1</text>
        <path d="M50 17 H64" class="sv-line-ok"/>
        <rect x="65" y="6" width="54" height="22" rx="4" class="sv-box-ok"/>
        <text x="92" y="21" text-anchor="middle" class="sv-ok" font-size="9.5" font-weight="700">OPEN</text>
        <rect x="125" y="6" width="53" height="22" rx="4" class="sv-box-warn"/>
        <text x="151" y="21" text-anchor="middle" class="sv-warn" font-size="9" font-weight="700">WAIT 15s</text>
        <rect x="2" y="36" width="84" height="22" rx="4" class="sv-box-muted" stroke-dasharray="3 2"/>
        <text x="44" y="51" text-anchor="middle" class="sv-muted" font-size="9" font-weight="700">REPEAT -> SKIP</text>
        <rect x="94" y="36" width="84" height="22" rx="4" class="sv-box-warn"/>
        <text x="136" y="51" text-anchor="middle" class="sv-warn" font-size="9" font-weight="700">LATER -> CLOSE</text>
      </svg>`,
    },
    {
      id: "open_only",
      title: "Open Only (Long-Range UHF)",
      desc: "Never closes or reverses while open/opening, and ignores duplicate scans. Gate closes via auto-close.",
      apply: { action: "open_only", cooldown: 15000 },
      match: (rd) => rd.action === "open_only",
      svg: `<svg viewBox="0 0 180 64" fill="none">
        <rect x="2" y="6" width="52" height="22" rx="4" class="sv-box-sel"/>
        <text x="28" y="21" text-anchor="middle" class="sv-ink" font-size="9.5" font-weight="700">UHF CAR</text>
        <path d="M54 17 H69" class="sv-line-ok"/>
        <rect x="70" y="6" width="56" height="22" rx="4" class="sv-box-ok"/>
        <text x="98" y="21" text-anchor="middle" class="sv-ok" font-size="9.5" font-weight="700">R1 OPEN</text>
        <rect x="2" y="36" width="124" height="22" rx="4" class="sv-box-sel" stroke-dasharray="3 2"/>
        <text x="64" y="51" text-anchor="middle" class="sv-muted" font-size="9" font-weight="700">IF OPEN -> IGNORE</text>
        <path d="M132 17 C163 10, 174 23, 174 34 C174 45, 163 56, 132 49" class="sv-line-warn" stroke-dasharray="3 2"/>
        <text x="155" y="31" text-anchor="middle" class="sv-warn" font-size="8.5" font-weight="700">AUTO</text>
        <text x="155" y="42" text-anchor="middle" class="sv-warn" font-size="8.5" font-weight="700">CLOSE</text>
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

  function setPill(id, label, on) {
    const el = byId(id);
    const span = el.querySelector("span");
    if (span) span.textContent = `${label}: ${on ? "ON" : "OFF"}`;
    else el.textContent = `${label}: ${on ? "ON" : "OFF"}`;
    el.className = on ? "pill on" : "pill";
  }

  function setCfgDirty(dirty) {
    byId("cfg-dirty").classList.toggle("hidden", !dirty);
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

  function adaptOverviewToMode(mode, sensor) {
    const isGate = mode === "gate_dual" || mode === "gate_pulse";
    const isDualDoor = mode === "dual_door";
    byId("ctl-title").textContent = isGate ? "Gate Control" : isDualDoor ? "Doors Control" : "Door Control";
    byId("ctl-subtitle").textContent = `${MODE_LABELS[mode] || mode} · ${SENSOR_LABELS[sensor] || sensor}`;
    byId("btn-act-open").querySelector("span").textContent = isDualDoor ? "Door 1" : "Open";
    byId("btn-act-close").querySelector("span").textContent = "Close";
    byId("btn-act-close").classList.toggle("hidden", isDualDoor);
    byId("btn-act-stop").classList.toggle("hidden", !isGate);
    byId("btn-act-trigger").querySelector("span").textContent = mode === "gate_pulse" ? "Step" : "Pulse";
    byId("btn-act-trigger").classList.toggle("hidden", isDualDoor);
    byId("btn-act-ped").querySelector("span").textContent = isDualDoor ? "Door 2" : isGate ? "Pedestrian" : "Aux (R2)";

    const r1Lbl = mode === "gate_dual" ? "R1 Open" : mode === "gate_pulse" ? "R1 Step" : isDualDoor ? "R1 Door 1" : "R1 Lock";
    const r2Lbl = mode === "gate_dual" ? "R2 Close" : isDualDoor ? "R2 Door 2" : "R2 Ped/Aux";
    const in1Lbl = sensor === "roger_b70" ? "IN1 Status" : "IN1 Closed";
    const in2Lbl = sensor === "dual_limit" ? "IN2 Open" : sensor === "roger_b70" ? "IN2 Confirm" : "IN2";
    return { r1Lbl, r2Lbl, in1Lbl, in2Lbl, in3Lbl: "IN3 Exit" };
  }

  function renderScenarioCards() {
    const flowHost = byId("flow-cards");
    flowHost.innerHTML = FLOW_SCENARIOS.map(
      (s) => `<button type="button" class="sc-card" data-flow="${s.id}">
        ${s.svg}
        <span class="sc-title">${s.title}</span>
        <span class="sc-desc">${s.desc}</span>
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
        <span class="sc-title">${s.title}</span>
        <span class="sc-desc">${s.desc}</span>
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
        <span class="sc-title">${s.title}</span>
        <span class="sc-desc">${s.desc}</span>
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
    const isOpenOnly = cardAction === "open_only";
    const r1Ms = Number(byId("c-r1-ms").value || 0);
    const r2Ms = Number(byId("c-r2-ms").value || 0);
    const r1Inv = byId("c-r1-inv").checked;
    const r2Inv = byId("c-r2-inv").checked;
    const in1Inv = byId("c-in1-inv").checked;
    const in2Inv = byId("c-in2-inv").checked;
    const in3Inv = byId("c-in3-inv").checked;
    const corOpen = byId("c-cor-open").checked;
    const blinkMs = Number(byId("c-sc-blink").value || 2200);
    const keypadEn = byId("c-keypad-en").checked;
    const g = state.status && state.status.gate ? state.status.gate : {};

    const r1Fn = rMode === "gate_dual"
      ? (isOpenOnly ? "Open Motor (Card / UHF)" : "Open Motor (AP)")
      : rMode === "gate_pulse"
        ? "Step Motor (Open / Stop / Close)"
        : rMode === "dual_door"
          ? "Door 1 Lock Output"
          : r1Hold
            ? "Latched Lock / Hold-Open"
            : "Door Lock Strike";
    const r1Meta = `${r1Hold ? "Latched until Close" : `${r1Ms} ms pulse`}${r1Inv ? " · Inverted" : ""} · <=30V DC SELV`;

    const r2Fn = rMode === "gate_dual"
      ? (isOpenOnly ? "Close Motor (Web / MQTT)" : "Close Motor (CH)")
      : rMode === "gate_pulse"
        ? "Pedestrian / Partial Open"
        : rMode === "dual_door"
          ? "Door 2 Lock Output"
          : "Auxiliary Output";
    const r2Meta = `${r2Ms} ms pulse${r2Inv ? " · Inverted" : ""} · <=30V DC SELV`;

    const in1Fn = sMode === "single_reed"
      ? "IN1: Closed Contact Switch"
      : sMode === "dual_limit"
        ? "IN1: Closed Limit · IN2: Open Limit"
        : sMode === "roger_b70"
          ? "IN1: Blinking +SC · IN2: COR Confirm"
          : "No Sensors Wired (Timer Estimate)";
    const in1Meta = sMode === "timer_fallback"
      ? `Uses ${Math.round(Number(byId("c-travel-ms").value || 15000) / 1000)} s Full Travel Time`
      : sMode === "roger_b70"
        ? `0V Closed · Blink <${blinkMs} ms Moving · IN2=${corOpen ? "Open" : "Closed"}`
        : `IN1 ${in1Inv ? "NC" : "NO"}${sMode === "dual_limit" ? ` · IN2 ${in2Inv ? "NC" : "NO"}` : ""}`;

    const in3Fn = !in3En
      ? "Exit Pushbutton Disabled"
      : in3Ped
        ? "Exit Button -> Pedestrian (R2)"
        : "Exit Button -> Primary (R1)";
    const in3Meta = !in3En ? "IN3 ignored · +12V aux rail available" : `IN3 ${in3Inv ? "NC" : "NO"} pushbutton · +12V aux rail`;

    const wgFn = `${wgBits === "0" ? "Auto-Detect Bits" : `${wgBits}-bit Strict`} · ${isOpenOnly ? "Open-Only" : "Toggle"}`;
    const wgMeta = `${cooldownMs > 0 ? `${Math.round(cooldownMs / 1000)} s anti-bounce` : "Instant repeat"} · ${keypadEn ? "Keypad PINs ON" : "Cards only"}`;

    byId("live-diagram").innerHTML = `
      <div class="term-row ok">
        <div class="term-top">
          <span class="term-name"><span class="term-led ${g.relay1 ? "live" : ""}"></span>RELAY 1</span>
          <span class="term-pins mono">COM · NO · NC</span>
        </div>
        <div class="term-fn">${esc(r1Fn)}</div>
        <div class="term-meta mono">${esc(r1Meta)}</div>
      </div>

      <div class="term-row warn">
        <div class="term-top">
          <span class="term-name"><span class="term-led ${g.relay2 ? "live" : ""}"></span>RELAY 2</span>
          <span class="term-pins mono">COM · NO · NC</span>
        </div>
        <div class="term-fn">${esc(r2Fn)}</div>
        <div class="term-meta mono">${esc(r2Meta)}</div>
      </div>

      <div class="term-row sel ${sMode === "timer_fallback" ? "dim" : ""}">
        <div class="term-top">
          <span class="term-name"><span class="term-led ${g.in1 || g.in2 ? "live" : ""}"></span>SENSORS</span>
          <span class="term-pins mono">IN1± · IN2±</span>
        </div>
        <div class="term-fn">${esc(in1Fn)}</div>
        <div class="term-meta mono">${esc(in1Meta)}</div>
      </div>

      <div class="term-row ${in3En ? "accent" : "dim"}">
        <div class="term-top">
          <span class="term-name"><span class="term-led ${g.in3 ? "live" : ""}"></span>EXIT / 12V</span>
          <span class="term-pins mono">IN3± · +12V · GND</span>
        </div>
        <div class="term-fn">${esc(in3Fn)}</div>
        <div class="term-meta mono">${esc(in3Meta)}</div>
      </div>

      <div class="term-row sel">
        <div class="term-top">
          <span class="term-name"><span class="term-led live"></span>WIEGAND READER</span>
          <span class="term-pins mono">12V · D0 · D1 · LED · BP</span>
        </div>
        <div class="term-fn">${esc(wgFn)}</div>
        <div class="term-meta mono">${esc(wgMeta)}</div>
      </div>`;
  }

  function updateSettingsVisibility() {
    const rMode = byId("c-relay-mode").value;
    const sMode = byId("c-sensor-mode").value;
    const r1Hold = byId("c-r1-hold").checked;
    const in3En = byId("c-in3-en").checked;
    const in3Ped = byId("c-in3-ped").checked;
    const cardAction = byId("c-card-action").value;
    const cooldownMs = Number(byId("c-card-cooldown").value || 0);
    const wgBits = byId("c-wg-bits").value;

    byId("hint-relay-mode").textContent = MODE_HINTS[rMode] || "";
    byId("hint-sensor-mode").textContent = SENSOR_HINTS[sMode] || "";

    const showTravel = rMode === "gate_dual" || rMode === "gate_pulse" || sMode === "dual_limit" || sMode === "timer_fallback" || sMode === "roger_b70";
    byId("grp-travel").classList.toggle("hidden", !showTravel);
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
    if (s.gate && s.gate.state === "fault") issues.push("Gate sensor fault detected (check IN1/IN2 wiring or limit switches)");
    const vin = Number(s.vin_v || 0);
    if (vin > 0.5 && (vin < 9.0 || vin > 32.5)) issues.push(`Supply voltage ${vin.toFixed(2)} V outside 9–32 V DC spec`);
    if (state.config && state.config.mqtt && state.config.mqtt.enabled && !s.network.mqtt_connected) {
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

  async function loadStatus() {
    try {
      const s = await api("/api/status");
      state.status = s;
      const gState = s.gate.state || "unknown";
      const gLabel = STATE_LABELS[gState] || gState.replace(/_/g, " ");
      const vin = Number(s.vin_v || 0);
      const vinBad = vin > 0.5 && (vin < 9.0 || vin > 32.5);

      byId("hdr-name").textContent = s.device_name || "Wiegand Gate Controller";
      byId("hdr-meta").textContent = `FW ${s.fw_version} · Up ${formatDuration(s.uptime_s)} · ${s.network.ip || "AP"}`;

      const dot = byId("hdr-dot");
      dot.className = gState === "fault" || vinBad ? "dot bad" : s.network.wifi_connected ? "dot ok" : "dot";

      const hdrState = byId("hdr-state");
      hdrState.textContent = gLabel;
      hdrState.className = `state-pill ${gState}`;

      const badge = byId("gate-badge");
      badge.textContent = gLabel;
      badge.className = `badge ${gState}`;

      const vinTxt = `${vin.toFixed(2)} V`;
      const hdrVinWarn = byId("hdr-vin-warn");
      if (vinBad) {
        hdrVinWarn.textContent = `VIN ${vinTxt}`;
        hdrVinWarn.classList.remove("hidden");
      } else {
        hdrVinWarn.classList.add("hidden");
      }

      byId("hero-link").textContent = s.network.ap_mode
        ? "AP Setup Portal"
        : `Wi-Fi ${s.network.rssi} dBm · MQTT ${s.network.mqtt_connected ? "OK" : "Offline"}`;

      const lbl = adaptOverviewToMode(s.gate.mode, s.gate.sensor_mode);
      setPill("io-r1", lbl.r1Lbl, s.gate.relay1);
      setPill("io-r2", lbl.r2Lbl, s.gate.relay2);
      setPill("io-in1", lbl.in1Lbl, s.gate.in1);
      setPill("io-in2", lbl.in2Lbl, s.gate.in2);
      setPill("io-in3", lbl.in3Lbl, s.gate.in3);

      byId("st-uptime").textContent = `Up ${formatDuration(s.uptime_s)}`;
      byId("st-mode").textContent = MODE_LABELS[s.gate.mode] || s.gate.mode;
      byId("st-sensor").textContent = SENSOR_LABELS[s.gate.sensor_mode] || s.gate.sensor_mode;
      const stVin = byId("st-vin");
      stVin.textContent = vinTxt;
      stVin.className = vinBad ? "mono bad" : "mono";

      const antLbl = s.network.antenna === "external" ? "External U.FL" : "Internal PCB";
      byId("st-wifi").textContent = s.network.ap_mode
        ? `AP Setup (192.168.4.1 · ${antLbl})`
        : s.network.wifi_connected
          ? `${s.network.ip} (${s.network.rssi} dBm · ${antLbl})`
          : `Disconnected (${antLbl})`;
      const stMqtt = byId("st-mqtt");
      stMqtt.textContent = s.network.mqtt_connected ? "Connected" : "Offline";
      stMqtt.className = s.network.mqtt_connected ? "ok" : "bad";
      byId("st-users").textContent = String(s.users_count || 0);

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

      if (state.activeTab === "settings" && state.config) {
        updateSettingsVisibility();
      }
    } catch (err) {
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
      const isDenied = typeLower === "denied";
      const isGranted = typeLower === "granted";
      const outcomeHtml = isDenied
        ? `<span class="ev-pill bad">${ICON_X}Denied</span>`
        : isGranted
          ? `<span class="ev-pill ok">${ICON_OK}Granted</span>`
          : `<span class="ev-pill neutral">${esc(ev.type)}</span>`;
      const enrollBtn = isDenied && ev.code && ev.code !== "-" && ev.code !== "PIN"
        ? ` <button type="button" class="btn primary small" data-quick-enroll="${esc(ev.code)}">+ Enroll</button>`
        : "";
      const tr = document.createElement("tr");
      if (isDenied) tr.className = "row-denied";
      tr.innerHTML = `
        <td class="mono">${esc(formatRelativeTs(ev.ts))}</td>
        <td>${outcomeHtml}</td>
        <td>${esc(ev.source)}</td>
        <td>${esc(ev.user === "-" ? "Unknown" : ev.user)}</td>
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
      tbody.innerHTML = `<tr><td colspan="7" class="muted">No matching users.</td></tr>`;
      return;
    }
    for (const u of filtered) {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><strong>${esc(u.name)}</strong></td>
        <td><code>${esc(u.card || "—")}</code></td>
        <td><code>${u.pin ? "••••" : "—"}</code></td>
        <td>${esc(u.target)}</td>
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
      byId("c-dev-name").value = c.device_name || "";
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
      byId("c-card-action").value = c.reader.card_action || "toggle";
      byId("c-card-cooldown").value = c.reader.card_cooldown_ms ?? 0;
      byId("c-wg-beep-ms").value = c.reader.granted_beep_ms;
      byId("c-wg-led-ms").value = c.reader.granted_led_ms;
      byId("c-wg-denied").value = c.reader.denied_beeps;
      byId("c-pin-to").value = c.reader.pin_timeout_ms;
      byId("c-keypad-en").checked = c.reader.keypad_enabled;
      byId("c-led-low").checked = c.reader.led_active_low;
      byId("c-beep-low").checked = c.reader.beep_active_low;

      byId("c-wifi-ssid").value = c.wifi.ssid || "";
      byId("c-wifi-host").value = c.wifi.hostname || "";
      byId("c-wifi-ant").value = c.wifi.antenna || "auto";
      byId("c-mqtt-en").checked = c.mqtt.enabled;
      byId("c-mqtt-host").value = c.mqtt.host || "";
      byId("c-mqtt-port").value = c.mqtt.port || 1883;
      byId("c-mqtt-user").value = c.mqtt.username || "";
      byId("c-mqtt-topic").value = c.mqtt.base_topic || "";
      byId("c-mqtt-ha-pfx").value = c.mqtt.discovery_prefix || "homeassistant";
      byId("c-mqtt-ha").checked = c.mqtt.ha_discovery;
      setCfgDirty(false);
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
      notify(okMsg);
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

    byId("btn-refresh-events").addEventListener("click", () => {
      state.eventsHash = "";
      loadEvents();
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
      if (state.lastUnknown) byId("u-card").value = state.lastUnknown.code;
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
      if (state.lastUnknown) byId("u-card").value = state.lastUnknown.code;
      byId("u-name").focus();
    });
    byId("btn-learn-dismiss").addEventListener("click", () => sendAction("clear_unknown"));

    byId("user-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await api("/api/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: Number(byId("u-id").value || 0),
            name: byId("u-name").value.trim(),
            card: byId("u-card").value.trim(),
            pin: byId("u-pin").value.trim(),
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
            port: Number(byId("c-mqtt-port").value || 1883),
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
        byId("ota-file-meta").textContent = "Accepts compiled ESP32-C6 .bin image";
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
      btn.textContent = "Flashing...";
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
        if (xhr.status === 200) notify("OTA complete, rebooting...");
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
