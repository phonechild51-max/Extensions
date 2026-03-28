# StudyForge Timer — Browser Extension Master Prompt

> **Purpose:** Paste this entire file into any IDE AI agent (Cursor, Windsurf, Copilot Workspace, etc.) to produce a fully functional **StudyForge Focus Timer** browser extension. This is a **Manifest V3** Chrome/Brave extension containing only the timer feature — no tasks, no settings page.

---

## 1. Role and Goal

You are a senior frontend engineer building a **Manifest V3 browser extension** called **StudyForge Timer**. You write clean, modular, beginner-readable vanilla JavaScript. You never use React, Vue, TypeScript, Tailwind, or any JS framework. You never call any external API or cloud service. All data lives in `chrome.storage.local`.

Your job is to scaffold this project from zero and produce **every file listed in the File Manifest**, in the exact order listed in the Generation Instructions. Do not skip files. Do not merge files that are listed separately. Do not hallucinate browser extension APIs. Implement everything fully — do not leave `// TODO` placeholders.

---

## 2. Project Identity

| Key | Value |
|---|---|
| **Extension Name** | StudyForge Timer |
| **Tagline** | Offline Focus Timer |
| **Version** | 1.0.0 |
| **Concept** | A self-contained Pomodoro-style focus timer that lives in the browser toolbar. No accounts, no cloud. All data in `chrome.storage.local`. |
| **Popup dimensions** | `width: 380px; min-height: 480px` — fixed popup size, no resizing. |

---

## 2. Tech Stack & Constraints

| Layer | Technology |
|---|---|
| **Markup** | Semantic HTML5 |
| **Styling** | Vanilla CSS — CSS custom properties for theming |
| **Logic** | Vanilla JavaScript ES2020, no ES modules (extension popups do not support `type="module"`) — use plain `<script src="...">` tags |
| **Icons** | Inline SVG strings in `icons.js` — zero icon libraries |
| **Storage** | `chrome.storage.local` only — JSON serialized, accessed only through `storage.js` |
| **IDs** | `crypto.randomUUID()` for all entity IDs |
| **Audio** | `AudioContext` + `OscillatorNode` for timer-end beep (sine 440 Hz, 0.5 s) |
| **Timer persistence** | Timer state (start time, duration, phase) stored in `chrome.storage.local` so it survives popup close/reopen |
| **Background** | `service_worker` (`background.js`) — keeps the countdown alive using `chrome.alarms` API when popup is closed |

> **Do NOT use:** React, Vue, Angular, Svelte, Tailwind, Bootstrap, jQuery, any CSS framework, any npm package, any CDN import, `type="module"`. The extension must work with no build step — just load the unpacked folder in Chrome.

---

## 3. Color Scheme (Dark Theme)

All colors are defined as CSS custom properties on `:root`.

```css
:root {
  color-scheme: dark;

  --color-deep-blue:    #0A1128;
  --color-navy-surface: #121E36;
  --color-amber:        #F59E0B;
  --color-amber-hover:  #FBBF24;
  --color-bg-warm:      #070B19;
  --color-bg-card:      #111A30;
  --color-text-light:   #F9FAFB;
  --color-text-dark:    #F3F4F6;
  --color-text-muted:   #9CA3AF;
  --color-border:       #4B5563;
  --color-success:      #10B981;
  --color-danger:       #EF4444;
  --color-warning:      #F59E0B;
}
```

### Accent Color Usage Rules
- **Primary buttons:** `background: var(--color-amber)`, `color: var(--color-deep-blue)`.
- **Focus rings on inputs:** `border-color: var(--color-amber)`, `box-shadow: 0 0 0 2px rgba(242,181,68,0.2)`.
- **Progress / timer ring (study phase):** `stroke: var(--color-amber)`.
- **Break phase timer ring:** `stroke: #10B981` (success green).
- **Secondary text / labels:** `var(--color-text-muted)`.

---

## 4. Typography & Spacing

```css
--font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;

body  { font-size: 14px; font-weight: 400; line-height: 1.5; }
h2    { font-size: 16px; font-weight: 600; }
label { font-size: 11px; font-weight: 500; text-transform: uppercase; letter-spacing: 0.05em; color: var(--color-text-muted); }
```

```css
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
body { -webkit-font-smoothing: antialiased; background: var(--color-bg-warm); color: var(--color-text-dark); font-family: var(--font-family); }
button { font-family: inherit; cursor: pointer; border: none; background: none; }
input, select { font-family: inherit; font-size: 14px; color: inherit; }
```

---

## 5. File Manifest

```
studyforge-timer-extension/
├── manifest.json           # Manifest V3 config
├── popup.html              # Extension popup shell
├── popup.css               # All popup styles
├── popup.js                # Popup controller — phase rendering, event wiring
├── storage.js              # chrome.storage.local CRUD wrapper
├── timer-engine.js         # Pure timer logic — phase state machine, tick calculations
├── icons.js                # Inline SVG strings (no external icon libraries)
├── background.js           # Service worker — chrome.alarms for background ticking
└── assets/
    └── icon-128.png        # Extension toolbar icon (simple amber clock SVG rasterized)
```

---

## 6. manifest.json

```json
{
  "manifest_version": 3,
  "name": "StudyForge Timer",
  "version": "1.0.0",
  "description": "Offline focus timer with session logging.",
  "action": {
    "default_popup": "popup.html",
    "default_icon": { "128": "assets/icon-128.png" }
  },
  "background": {
    "service_worker": "background.js"
  },
  "permissions": ["storage", "alarms", "notifications"],
  "icons": { "128": "assets/icon-128.png" }
}
```

---

## 7. Timer Architecture

### Three Phases

The extension has exactly **three phases**, stored as `phase` in `chrome.storage.local`:

| Phase | Value | Description |
|---|---|---|
| Setup | `"setup"` | User configures mode and duration |
| Active | `"active"` | Countdown running (study or break) |
| Completion | `"completion"` | Session summary form |

### Timer State Schema (stored in `chrome.storage.local`)

```js
{
  phase: "setup" | "active" | "completion",

  // Active phase state
  startTimestamp: number,      // Date.now() when started
  totalSeconds: number,        // Full duration in seconds
  remainingSeconds: number,    // Seconds left at last pause
  isPaused: boolean,
  pausedAt: number | null,     // Date.now() when paused
  mode: string,                // "study" | "questions" | "writing" | "revision" | "mock-test"
  isBreak: boolean,            // true during break phase

  // Completion phase state
  sessionRecord: {             // Pre-filled when entering completion
    id: string,
    startTime: string,         // ISO string
    endTime: string,
    durationMinutes: number,
    mode: string,
    completed: boolean,        // true = natural finish, false = stopped early
    rating: number,            // 1–5
    notes: string
  } | null
}
```

### Session Log Schema (array stored under `sf_sessions`)

```js
[{
  id: string,
  startTime: string,        // ISO string
  endTime: string,
  durationMinutes: number,
  mode: string,
  completed: boolean,
  rating: number,
  notes: string
}]
```

---

## 8. Background Service Worker (`background.js`)

The service worker keeps ticking alive when the popup is closed.

- **On `chrome.alarms.onAlarm`:** When the `"timerTick"` alarm fires, read timer state from `chrome.storage.local`. If `phase === "active"` and `!isPaused`, compute elapsed seconds from `startTimestamp`. If elapsed ≥ `totalSeconds`, clear the alarm, update `remainingSeconds` to 0, set `phase = "completion"`, write state back, and fire a `chrome.notifications` notification: `"⏱ Session complete! Open the extension to log your session."` Use `iconUrl: "assets/icon-128.png"`.
- **On `chrome.runtime.onMessage` for `{ type: "START_ALARM" }`:** Clear any existing `"timerTick"` alarm and create a new periodic alarm with `periodInMinutes: 1/60` (fires every second — use `delayInMinutes: 0, periodInMinutes: 0.017`). Note: Chrome alarms minimum resolution is ~1s; use `periodInMinutes: 0.017` (≈1s).
- **On `chrome.runtime.onMessage` for `{ type: "STOP_ALARM" }`:** Clear the `"timerTick"` alarm.
- Export nothing — this is a plain script.

> **Important:** Because `chrome.alarms` minimum resolution is roughly 1 second and `periodInMinutes` minimum is 1/60 (1 minute) in some Chrome versions, use `delayInMinutes: 0` and `periodInMinutes: 0.017` for ~1s ticks. The popup also ticks independently with `setInterval` when open — both paths update the same state.

---

## 9. Storage Module (`storage.js`)

All `chrome.storage.local` access happens here. Use `async/await` with the Promise-based API.

```js
const Storage = (() => {
  const TIMER_KEY    = 'sf_timer_state';
  const SESSIONS_KEY = 'sf_sessions';
  const PREFS_KEY    = 'sf_timer_prefs';

  async function getTimerState() { ... }          // Returns state object or default setup state
  async function setTimerState(state) { ... }     // Saves full state object
  async function clearTimerState() { ... }        // Resets to default setup state

  async function getSessions() { ... }            // Returns array (empty array if none)
  async function saveSession(session) { ... }     // Appends session to array

  async function getPrefs() { ... }               // Returns prefs or defaults
  async function savePrefs(prefs) { ... }         // Saves prefs object

  return { getTimerState, setTimerState, clearTimerState, getSessions, saveSession, getPrefs, savePrefs };
})();
```

**Default timer state:**
```js
{
  phase: 'setup',
  startTimestamp: null,
  totalSeconds: 1500,       // 25 minutes
  remainingSeconds: 1500,
  isPaused: false,
  pausedAt: null,
  mode: 'study',
  isBreak: false,
  sessionRecord: null
}
```

**Default prefs:**
```js
{
  defaultMode: 'study',
  defaultDurationSeconds: 1500,   // 25 min
  breakEnabled: true,
  breakDurationSeconds: 300,      // 5 min
  soundEnabled: true
}
```

---

## 10. Timer Engine (`timer-engine.js`)

Pure calculation logic — no DOM, no storage calls.

```js
const TimerEngine = (() => {

  // Compute remaining seconds from persisted state at current moment
  function computeRemaining(state) {
    if (state.isPaused) return state.remainingSeconds;
    const elapsed = Math.floor((Date.now() - state.startTimestamp) / 1000);
    return Math.max(0, state.totalSeconds - elapsed);
  }

  // Format seconds as HH:MM:SS string
  function formatTime(totalSeconds) { ... }

  // Compute SVG ring offset
  // stroke-dasharray = 282.7 (2π × 45)
  // offset = 282.7 × (remaining / total)
  // Ring fills from full (total remaining) to empty (0 remaining)
  function computeRingOffset(remaining, total) {
    return (282.7 * (remaining / total)).toFixed(2);
  }

  // Build a new session record object from state
  function buildSessionRecord(state) {
    const endTime = new Date().toISOString();
    const startTime = new Date(state.startTimestamp).toISOString();
    const durationMinutes = Math.max(1, Math.round((state.totalSeconds - state.remainingSeconds) / 60));
    return {
      id: crypto.randomUUID(),
      startTime,
      endTime,
      durationMinutes,
      mode: state.mode,
      completed: state.remainingSeconds <= 0,
      rating: 4,
      notes: ''
    };
  }

  return { computeRemaining, formatTime, computeRingOffset, buildSessionRecord };
})();
```

---

## 11. popup.html

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>StudyForge Timer</title>
  <link rel="stylesheet" href="popup.css">
</head>
<body>
  <div id="popup-root">
    <!-- Header -->
    <header class="popup-header">
      <span class="popup-logo">
        <!-- Fire SVG icon -->
        <span class="popup-logo__icon"></span>
        <span class="popup-logo__text">STUDYFORGE</span>
      </span>
      <button id="btn-history" class="btn-icon" title="Session History">
        <!-- History SVG icon -->
      </button>
    </header>

    <!-- Phase containers (only one visible at a time) -->
    <div id="phase-setup"      class="phase-container"></div>
    <div id="phase-active"     class="phase-container phase-container--hidden"></div>
    <div id="phase-completion" class="phase-container phase-container--hidden"></div>
    <div id="phase-history"    class="phase-container phase-container--hidden"></div>
  </div>

  <script src="icons.js"></script>
  <script src="storage.js"></script>
  <script src="timer-engine.js"></script>
  <script src="popup.js"></script>
</body>
</html>
```

---

## 12. popup.css (Full Specification)

### Root & Body
```css
body {
  width: 380px;
  min-height: 480px;
  background: var(--color-bg-warm);
  color: var(--color-text-dark);
  overflow-x: hidden;
}
#popup-root { display: flex; flex-direction: column; min-height: 480px; }
```

### Header
```css
.popup-header {
  display: flex; align-items: center; justify-content: space-between;
  padding: 14px 16px 10px;
  border-bottom: 1px solid var(--color-border);
  background: var(--color-bg-card);
  flex-shrink: 0;
}
.popup-logo { display: flex; align-items: center; gap: 8px; }
.popup-logo__text {
  font-weight: 800; font-size: 15px; letter-spacing: 1.5px;
  background: linear-gradient(135deg, #fff, var(--color-amber));
  -webkit-background-clip: text; -webkit-text-fill-color: transparent;
}
```

### Phase Containers
```css
.phase-container { padding: 20px 16px; flex: 1; display: flex; flex-direction: column; gap: 16px; }
.phase-container--hidden { display: none !important; }
```

### Setup Phase
```css
.setup-field { display: flex; flex-direction: column; gap: 6px; }
.setup-field label { font-size: 11px; font-weight: 500; text-transform: uppercase; letter-spacing: 0.05em; color: var(--color-text-muted); }

.duration-inputs { display: flex; align-items: center; gap: 6px; }
.duration-inputs input[type="number"] {
  width: 52px; text-align: center; padding: 8px 4px;
  border: 1px solid var(--color-border); border-radius: 8px;
  background: var(--color-bg-card); color: var(--color-text-light);
  font-size: 20px; font-weight: 600;
}
.duration-inputs input[type="number"]:focus {
  border-color: var(--color-amber);
  box-shadow: 0 0 0 2px rgba(242,181,68,0.2);
  outline: none;
}
.duration-sep { font-size: 20px; font-weight: 700; color: var(--color-text-muted); }

select {
  width: 100%; padding: 8px 12px;
  border: 1px solid var(--color-border); border-radius: 8px;
  background: var(--color-bg-card); color: var(--color-text-light);
}
select:focus { border-color: var(--color-amber); box-shadow: 0 0 0 2px rgba(242,181,68,0.2); outline: none; }

.field-error { font-size: 12px; color: var(--color-danger); margin-top: 4px; display: none; }
.field-error--visible { display: block; }
```

### Active Phase
```css
.active-header { text-align: center; }
.active-mode-label {
  display: inline-block; font-size: 11px; font-weight: 500; text-transform: uppercase;
  letter-spacing: 0.05em; color: var(--color-text-muted);
  background: var(--color-navy-surface); padding: 3px 10px; border-radius: 12px; margin-bottom: 6px;
}
.active-phase-label { font-size: 12px; color: var(--color-text-muted); margin-top: 4px; }

.timer-ring-wrapper {
  display: flex; align-items: center; justify-content: center; position: relative;
  margin: 4px 0;
}
#timer-ring-svg { display: block; }
.timer-ring-bg    { fill: none; stroke: var(--color-border); stroke-width: 6; }
.timer-ring-prog  { fill: none; stroke-width: 6; stroke-linecap: round; transition: stroke-dashoffset 0.8s linear; }
.timer-ring-prog--study { stroke: var(--color-amber); }
.timer-ring-prog--break { stroke: var(--color-success); }
.timer-ring-prog--paused { stroke: var(--color-text-muted); }

.timer-display {
  position: absolute;
  font-size: 40px; font-weight: 500; font-variant-numeric: tabular-nums;
  color: var(--color-text-light); letter-spacing: -1px;
  text-align: center; pointer-events: none;
}
.timer-controls { display: flex; gap: 10px; justify-content: center; margin-top: 4px; }
```

### Completion Phase
```css
.completion-title {
  text-align: center; font-size: 18px; font-weight: 600; color: var(--color-text-light);
}
.completion-subtitle { text-align: center; font-size: 13px; color: var(--color-text-muted); }
.completion-stats {
  display: flex; gap: 10px; justify-content: center;
}
.stat-chip {
  background: var(--color-navy-surface); border-radius: 8px;
  padding: 8px 14px; text-align: center;
}
.stat-chip__value { font-size: 18px; font-weight: 700; color: var(--color-amber); display: block; }
.stat-chip__label { font-size: 11px; color: var(--color-text-muted); text-transform: uppercase; letter-spacing: 0.05em; }

.completion-form { display: flex; flex-direction: column; gap: 12px; }
.rating-row { display: flex; gap: 6px; align-items: center; }
.star-btn {
  font-size: 22px; color: var(--color-border); cursor: pointer; padding: 0 2px;
  transition: color 0.15s;
}
.star-btn.active { color: var(--color-amber); }

textarea {
  width: 100%; padding: 8px 12px; resize: none; height: 60px;
  border: 1px solid var(--color-border); border-radius: 8px;
  background: var(--color-bg-card); color: var(--color-text-light);
}
textarea:focus { border-color: var(--color-amber); box-shadow: 0 0 0 2px rgba(242,181,68,0.2); outline: none; }

.completion-actions { display: flex; gap: 10px; margin-top: 4px; }
```

### History Phase
```css
.history-header {
  display: flex; align-items: center; justify-content: space-between; flex-shrink: 0;
}
.history-header h2 { font-size: 15px; font-weight: 600; }
.history-list { display: flex; flex-direction: column; gap: 8px; overflow-y: auto; max-height: 360px; }
.history-item {
  background: var(--color-bg-card); border: 1px solid var(--color-border);
  border-radius: 10px; padding: 10px 12px;
}
.history-item__top { display: flex; align-items: center; justify-content: space-between; margin-bottom: 4px; }
.history-item__mode { font-size: 11px; font-weight: 500; text-transform: capitalize; color: var(--color-amber); }
.history-item__duration { font-size: 14px; font-weight: 600; color: var(--color-text-light); }
.history-item__meta { font-size: 12px; color: var(--color-text-muted); }
.history-item__stars { font-size: 13px; color: var(--color-amber); }
.history-empty { text-align: center; color: var(--color-text-muted); padding: 32px 0; font-size: 13px; }
```

### Buttons
```css
.btn {
  border-radius: 8px; font-weight: 600; font-size: 14px;
  padding: 9px 18px; transition: all 0.2s;
  display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  cursor: pointer; border: none;
}
.btn--primary   { background: var(--color-amber); color: var(--color-deep-blue); flex: 1; }
.btn--primary:hover { background: var(--color-amber-hover); }
.btn--secondary { background: var(--color-navy-surface); color: var(--color-text-light); flex: 1; border: 1px solid var(--color-border); }
.btn--secondary:hover { background: var(--color-bg-card); }
.btn--danger    { background: var(--color-danger); color: #fff; }
.btn--danger:hover { background: #DC2828; }
.btn-icon {
  padding: 6px; border-radius: 8px; color: var(--color-text-muted);
  transition: all 0.2s; display: flex; align-items: center; justify-content: center;
}
.btn-icon:hover { background: var(--color-navy-surface); color: var(--color-text-light); }
.btn-icon svg { width: 18px; height: 18px; fill: currentColor; }
```

---

## 13. popup.js — Controller Logic

`popup.js` is the main controller. It runs when the popup opens. Structure:

### Initialization
```js
document.addEventListener('DOMContentLoaded', async () => {
  await renderCurrentPhase();
  startTickLoop();
});
```

### `renderCurrentPhase()`
- Calls `Storage.getTimerState()`.
- Shows only the matching `#phase-*` container; hides the others.
- Calls the appropriate render function: `renderSetup(state)`, `renderActive(state)`, `renderCompletion(state)`.

### `renderSetup(state)`
Renders inside `#phase-setup`:
- **Mode select:** Options: `study`, `questions`, `writing`, `revision`, `mock-test`. Pre-selects `state.mode`.
- **Duration:** Three `<input type="number">` for hours, minutes, seconds. Pre-fills from `state.totalSeconds`. `min=0`, `max=99` for H, `max=59` for M/S.
- **"Start" button** (`.btn--primary`, full width).
- On Start click:
  - Parse H/M/S inputs to total seconds.
  - Validate: if `totalSeconds < 1`, show field error "Set a duration greater than 0."
  - Load prefs via `Storage.getPrefs()`.
  - Build new active state: `phase: "active"`, `startTimestamp: Date.now()`, `totalSeconds`, `remainingSeconds: totalSeconds`, `isPaused: false`, `pausedAt: null`, `mode`, `isBreak: false`.
  - Save with `Storage.setTimerState(newState)`.
  - Send `{ type: "START_ALARM" }` to background via `chrome.runtime.sendMessage`.
  - Call `renderCurrentPhase()`.

### `renderActive(state)`
Renders inside `#phase-active`:
- **Mode badge** (`.active-mode-label`) showing mode name. Below it, if `state.isBreak`: show `.active-phase-label` → "Break — rest up!"; else nothing extra.
- **SVG ring** (`id="timer-ring-svg"`, `width="220" height="220" viewBox="0 0 100 100"`):
  - Background circle: `cx="50" cy="50" r="45" class="timer-ring-bg"`.
  - Progress circle: `cx="50" cy="50" r="45" class="timer-ring-prog"` + dynamic class `timer-ring-prog--study` / `timer-ring-prog--break` / `timer-ring-prog--paused`.
  - SVG root: `style="transform: rotate(-90deg)"`.
  - `stroke-dasharray="282.7"`. `stroke-dashoffset` = `TimerEngine.computeRingOffset(remaining, state.totalSeconds)`.
- **Timer display** (`.timer-display`) centered absolutely over the ring, showing `TimerEngine.formatTime(remaining)`.
- **Controls:** "Pause" / "Resume" (`.btn--secondary`) + "Stop" (`.btn--danger`).
- On Pause: set `state.isPaused = true`, `state.pausedAt = Date.now()`, `state.remainingSeconds = remaining`. Send `{ type: "STOP_ALARM" }`. Save. Re-render.
- On Resume: compute new `startTimestamp = Date.now() - (state.totalSeconds - state.remainingSeconds) * 1000`. Set `isPaused: false`, `pausedAt: null`. Send `{ type: "START_ALARM" }`. Save. Re-render.
- On Stop:
  - Compute `elapsed = state.totalSeconds - remaining`.
  - If elapsed < 60: clear timer state via `Storage.clearTimerState()`, send `STOP_ALARM`, call `renderCurrentPhase()`. **No session saved.**
  - Else: build session record (`TimerEngine.buildSessionRecord(state)`, force `completed: false`). Update state to `phase: "completion"`, `sessionRecord: record`. Send `STOP_ALARM`. Save. Re-render.

### `startTickLoop()`
- Uses `setInterval(tick, 1000)`.
- `tick()`:
  - Read state from `Storage.getTimerState()`.
  - If `phase !== "active"` or `isPaused`: stop interval, re-render.
  - Compute `remaining = TimerEngine.computeRemaining(state)`.
  - If `remaining <= 0`: handle completion (see below). Stop interval.
  - Else: update only the SVG offset and timer display text in-place (do NOT re-render the whole phase — just patch the two DOM elements). Update `document.title` to `"${formatted} — StudyForge"`.

### Completion from countdown reaching zero
- Compute `sessionRecord = TimerEngine.buildSessionRecord(state)` with `completed: true`.
- Load prefs.
- Play beep if `prefs.soundEnabled`.
- If `prefs.breakEnabled` and `!state.isBreak`:
  - Save break state: `phase: "active"`, `isBreak: true`, `totalSeconds: prefs.breakDurationSeconds`, `remainingSeconds: prefs.breakDurationSeconds`, `startTimestamp: Date.now()`, `isPaused: false`.
  - **Also** save session record to `Storage.saveSession(sessionRecord)` immediately (so the study session is logged before break starts).
  - Send `START_ALARM`. Re-render active phase (green ring).
  - Return early — do NOT go to completion phase.
- Else:
  - Update state: `phase: "completion"`, `sessionRecord`.
  - Save. Send `STOP_ALARM`. Re-render.

### `renderCompletion(state)`
Renders inside `#phase-completion`:
- **Title:** "Session Complete! 🎉" (if `state.sessionRecord.completed`) or "Session Stopped" (if not).
- **Subtitle:** formatted duration, e.g. "25 min · study"
- **Stat chips row:**
  - Duration in minutes (formatted as "25m" or "1h 5m").
  - Mode name (capitalized).
- **Rating row:** 5 star buttons (`.star-btn`). Clicking a star sets rating (1–5), updates `.active` classes.
- **Notes textarea:** placeholder "Any notes? (optional)"
- **Actions:**
  - "Discard" (`.btn--secondary`): call `Storage.clearTimerState()`, re-render.
  - "Save Log" (`.btn--primary`): read rating + notes, update `state.sessionRecord`, call `Storage.saveSession(record)`, call `Storage.clearTimerState()`, re-render (returns to setup).

### `renderHistory()`
Shows `#phase-history`, hides others.
- **Header:** "Session History" + back button (`.btn-icon`) → calls `renderCurrentPhase()`.
- **List:** Load sessions via `Storage.getSessions()`. Reverse order (newest first). If empty: show `.history-empty` "No sessions yet — start your first timer!".
- **Each item:**
  - Top row: mode name (`.history-item__mode`) + duration (`.history-item__duration`).
  - Meta row: date + time of session (format: "Mar 28 · 14:30").
  - Stars: amber filled stars up to rating, hollow after.

### History Button
- `#btn-history` click → `renderHistory()`.

---

## 14. icons.js

Export an `Icons` object (attached to `window.Icons`). Required keys with inline SVG strings (`viewBox="0 0 24 24"`, `fill="currentColor"`):

```js
window.Icons = {
  fire:    '<svg ...>...</svg>',   // Flame icon for logo
  history: '<svg ...>...</svg>',   // Clock/history icon
  play:    '<svg ...>...</svg>',
  pause:   '<svg ...>...</svg>',
  stop:    '<svg ...>...</svg>',
  back:    '<svg ...>...</svg>',   // Left arrow / back
  star:    '<svg ...>...</svg>',   // Filled star
  starEmpty: '<svg ...>...</svg>'  // Hollow star (outline)
};
```

Use clean, minimal path-based SVG icons. Do not import from any library.

---

## 15. Validation Rules

| Field | Rule | Error |
|---|---|---|
| Duration | Must total ≥ 1 second | "Set a duration greater than 0." |
| H input | 0–23 | Clamp to range silently |
| M/S inputs | 0–59 | Clamp to range silently |

Show errors in `.field-error` spans below the relevant input. Clear on any input change.

---

## 16. Key Behaviors & Edge Cases

1. **Popup close mid-session:** Timer state persists in `chrome.storage.local`. Background alarm continues ticking. Reopening the popup reads stored state and resumes correct display.
2. **Less than 1 minute elapsed + stopped:** No session saved. Silently return to setup.
3. **Break phase:** After a completed study session (if `breakEnabled`), auto-start break with green ring. Study session is already saved. Break completion returns to setup (no completion modal for break).
4. **Paused timer:** Ring switches to `timer-ring-prog--paused` (gray stroke). "Pause" button label becomes "Resume".
5. **In-place DOM updates during tick:** Do NOT call `renderActive()` every second. Only patch `stroke-dashoffset` on the progress circle and `textContent` on the timer display element. This prevents flicker and re-attaching event listeners.
6. **Service worker limitations:** `background.js` cannot access the DOM. It only updates `chrome.storage.local` and fires notifications. All rendering happens in `popup.js`.
7. **`textContent` safety:** Never use `innerHTML` for user-controlled data (notes field). Use `textContent`.
8. **`document.title`:** Reset to `"StudyForge Timer"` when not in active phase.
9. **Input number spinners:** Style with `filter: sepia(100%) hue-rotate(330deg) saturate(150%) opacity(0.8)` to amber-tint browser defaults.
10. **History list scroll:** `.history-list` has `max-height: 360px; overflow-y: auto` — do not let it overflow the popup.

---

## 17. Generation Instructions (Follow This Order Exactly)

Generate files in this exact order. Each file must be complete and working before moving to the next. Do not skip. Do not add TODO placeholders.

1. Generate `manifest.json` — complete Manifest V3 config.
2. Generate `icons.js` — complete `window.Icons` object with all 8 required SVG strings.
3. Generate `popup.css` — complete CSS matching the design spec above.
4. Generate `storage.js` — complete `chrome.storage.local` wrapper with all methods.
5. Generate `timer-engine.js` — complete pure logic: `computeRemaining`, `formatTime`, `computeRingOffset`, `buildSessionRecord`.
6. Generate `background.js` — complete service worker with alarm handling and notification.
7. Generate `popup.html` — complete popup shell.
8. Generate `popup.js` — complete popup controller with all phases, tick loop, event wiring.

After generating all files, output a **verification checklist:**

- [ ] Timer state persists across popup close/reopen via `chrome.storage.local`
- [ ] Background alarm continues ticking when popup is closed
- [ ] Popup reopening reads persisted state and renders the correct phase
- [ ] In-place DOM updates during tick (no full re-render every second)
- [ ] Study session saved before break starts (not lost if break is skipped)
- [ ] Stopping with < 1 minute elapsed saves no session
- [ ] Paused timer shows gray ring + "Resume" button
- [ ] Break phase shows green ring and "Break — rest up!" label
- [ ] Completion phase star rating is interactive (click to set)
- [ ] History list is reverse-chronological and scrollable
- [ ] SVG ring math is correct (`stroke-dasharray: 282.7`, offset empties ring as time passes)
- [ ] `document.title` updates every tick while active
- [ ] `textContent` used for all user-entered data (notes, etc.)
- [ ] No npm packages, CDN imports, or build steps required
- [ ] `chrome.storage.local` is only accessed inside `storage.js`

---

## 18. What NOT To Do

- **Do not** use `alert()`, `confirm()`, or `prompt()`.
- **Do not** use `type="module"` for any script — extension popups don't support ES modules via `<script type="module">`.
- **Do not** use `localStorage` — use `chrome.storage.local` only.
- **Do not** call `chrome.storage.local` directly outside `storage.js`.
- **Do not** re-render the entire active phase on every tick — patch only the ring offset and time display.
- **Do not** add TODO placeholders — implement everything fully.
- **Do not** use `var` — use `const` and `let` only.
- **Do not** use any external icon library, CDN, or npm package.
- **Do not** use `innerHTML` for user-controlled text — use `textContent`.
- **Do not** include tasks, settings page, or subjects — this extension is timer-only.
- **Do not** use inline `style=` attributes for themeable properties — use CSS custom properties and class toggling.
