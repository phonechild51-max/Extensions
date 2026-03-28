let tickInterval = null;

document.addEventListener('DOMContentLoaded', async () => {
  document.querySelector('.popup-logo__icon').innerHTML = window.Icons.fire;
  document.getElementById('btn-history').innerHTML = window.Icons.history;
  
  document.getElementById('btn-history').addEventListener('click', () => {
    renderHistory();
  });
  
  await renderCurrentPhase();
  startTickLoop();
});

async function renderCurrentPhase() {
  const state = await Storage.getTimerState();
  
  ['phase-setup', 'phase-active', 'phase-completion', 'phase-history'].forEach(id => {
    document.getElementById(id).classList.add('phase-container--hidden');
  });

  if (state.phase === 'setup') {
    document.getElementById('phase-setup').classList.remove('phase-container--hidden');
    renderSetup(state);
  } else if (state.phase === 'active') {
    document.getElementById('phase-active').classList.remove('phase-container--hidden');
    renderActive(state);
  } else if (state.phase === 'completion') {
    document.getElementById('phase-completion').classList.remove('phase-container--hidden');
    renderCompletion(state);
  }
}

function renderSetup(state) {
  const container = document.getElementById('phase-setup');
  
  const h = Math.floor(state.totalSeconds / 3600);
  const m = Math.floor((state.totalSeconds % 3600) / 60);
  const s = state.totalSeconds % 60;

  container.innerHTML = `
    <input type="text" id="setup-task" class="task-input" placeholder="What will you work on?" value="${state.taskName || ''}" autocomplete="off" spellcheck="false">
    
    <div class="setup-field">
      <label>Mode</label>
      <select id="setup-mode">
        <option value="study">Study</option>
        <option value="questions">Questions</option>
        <option value="writing">Writing</option>
        <option value="revision">Revision</option>
        <option value="mock-test">Mock Test</option>
      </select>
    </div>
    
    <div class="setup-field">
      <label>Duration (H/M/S)</label>
      <div class="duration-inputs">
        <input type="number" id="setup-h" min="0" max="99" value="${h}">
        <span class="duration-sep">:</span>
        <input type="number" id="setup-m" min="0" max="59" value="${m.toString().padStart(2, '0')}">
        <span class="duration-sep">:</span>
        <input type="number" id="setup-s" min="0" max="59" value="${s.toString().padStart(2, '0')}">
      </div>
    </div>
    
    <div class="preset-timers">
      <button class="btn-preset" data-min="25">25m</button>
      <button class="btn-preset" data-min="30">30m</button>
      <button class="btn-preset" data-min="45">45m</button>
      <button class="btn-preset" data-min="60">60m</button>
    </div>

    <div id="setup-error" class="field-error">Please set a duration greater than 0.</div>
    <div style="flex: 1"></div>
    <button class="btn btn--primary" id="btn-start" style="width: 100%">Start Session</button>
  `;

  document.getElementById('setup-mode').value = state.mode;

  const clampNumber = (input, max) => {
    let val = parseInt(input.value) || 0;
    if (val < 0) val = 0;
    if (val > max) val = max;
    input.value = max === 99 ? val : val.toString().padStart(2, '0');
  };

  const inputs = ['setup-h', 'setup-m', 'setup-s'];
  inputs.forEach((id, i) => {
    const el = document.getElementById(id);
    el.addEventListener('change', () => {
      clampNumber(el, i === 0 ? 99 : 59);
      document.getElementById('setup-error').classList.remove('field-error--visible');
    });
    el.addEventListener('input', () => {
      document.getElementById('setup-error').classList.remove('field-error--visible');
    });
  });

  const presetBtns = document.querySelectorAll('.btn-preset');
  presetBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const minutes = parseInt(btn.getAttribute('data-min'));
      document.getElementById('setup-h').value = Math.floor(minutes / 60);
      document.getElementById('setup-m').value = (minutes % 60).toString().padStart(2, '0');
      document.getElementById('setup-s').value = '00';
      document.getElementById('setup-error').classList.remove('field-error--visible');
    });
  });

  document.getElementById('btn-start').addEventListener('click', async () => {
    const hr = parseInt(document.getElementById('setup-h').value) || 0;
    const min = parseInt(document.getElementById('setup-m').value) || 0;
    const sec = parseInt(document.getElementById('setup-s').value) || 0;
    
    const totalSeconds = (hr * 3600) + (min * 60) + sec;
    
    if (totalSeconds < 1) {
      document.getElementById('setup-error').classList.add('field-error--visible');
      return;
    }

    const prefs = await Storage.getPrefs();
    
    // Save custom settings to prefs so they stick
    prefs.defaultDurationSeconds = totalSeconds;
    prefs.defaultMode = document.getElementById('setup-mode').value;
    await Storage.savePrefs(prefs);
    
    const newState = {
      phase: "active",
      startTimestamp: Date.now(),
      totalSeconds: totalSeconds,
      remainingSeconds: totalSeconds,
      isPaused: false,
      pausedAt: null,
      mode: prefs.defaultMode,
      isBreak: false,
      sessionRecord: null,
      taskName: document.getElementById('setup-task').value.trim()
    };

    await Storage.setTimerState(newState);
    chrome.runtime.sendMessage({ type: "START_ALARM" });
    renderCurrentPhase();
    startTickLoop();
  });
}

function renderActive(state) {
  const container = document.getElementById('phase-active');
  const remaining = TimerEngine.computeRemaining(state);
  
  let progClass = "timer-ring-prog--study";
  if (state.isPaused) progClass = "timer-ring-prog--paused";
  else if (state.isBreak) progClass = "timer-ring-prog--break";
  
  let optionalBreakLabel = state.isBreak ? `<div class="active-phase-label">Break — rest up!</div>` : '';

  container.innerHTML = `
    <div class="active-header">
      <input type="text" id="active-task" class="task-input task-input--active" placeholder="Focusing on..." value="${state.taskName || ''}" autocomplete="off" spellcheck="false">
      <div class="active-mode-label">${state.mode}</div>
      ${optionalBreakLabel}
    </div>
    
    <div class="timer-ring-wrapper">
      <svg id="timer-ring-svg" width="220" height="220" viewBox="0 0 100 100" style="transform: rotate(-90deg)">
        <circle cx="50" cy="50" r="45" class="timer-ring-bg"></circle>
        <circle cx="50" cy="50" r="45" class="timer-ring-prog ${progClass}" stroke-dasharray="282.7" stroke-dashoffset="${TimerEngine.computeRingOffset(remaining, state.totalSeconds)}"></circle>
      </svg>
      <div class="timer-display" id="timer-display-text">${TimerEngine.formatTime(remaining)}</div>
    </div>
    
    <div style="flex: 1"></div>
    <div class="timer-controls">
      <button class="btn btn--secondary" id="btn-pause">
        ${state.isPaused ? window.Icons.play + ' Resume' : window.Icons.pause + ' Pause'}
      </button>
      <button class="btn btn--danger" id="btn-stop">
        ${window.Icons.stop} Stop
      </button>
    </div>
  `;

  document.getElementById('btn-pause').addEventListener('click', async () => {
    const currentState = await Storage.getTimerState();
    if (currentState.isPaused) {
      const remainingNow = currentState.remainingSeconds;
      currentState.startTimestamp = Date.now() - ((currentState.totalSeconds - remainingNow) * 1000);
      currentState.isPaused = false;
      currentState.pausedAt = null;
      await Storage.setTimerState(currentState);
      chrome.runtime.sendMessage({ type: "START_ALARM" });
    } else {
      currentState.remainingSeconds = TimerEngine.computeRemaining(currentState);
      currentState.isPaused = true;
      currentState.pausedAt = Date.now();
      await Storage.setTimerState(currentState);
      chrome.runtime.sendMessage({ type: "STOP_ALARM" });
    }
    renderActive(currentState);
  });

  document.getElementById('btn-stop').addEventListener('click', async () => {
    const currentState = await Storage.getTimerState();
    const remainingNow = TimerEngine.computeRemaining(currentState);
    const elapsed = currentState.totalSeconds - remainingNow;
    
    if (elapsed < 60) {
      await Storage.clearTimerState();
      chrome.runtime.sendMessage({ type: "STOP_ALARM" });
      document.title = "StudyForge Timer";
      renderCurrentPhase();
    } else {
      currentState.remainingSeconds = remainingNow;
      const record = TimerEngine.buildSessionRecord(currentState);
      record.completed = false;
      
      currentState.phase = "completion";
      currentState.sessionRecord = record;
      await Storage.setTimerState(currentState);
      chrome.runtime.sendMessage({ type: "STOP_ALARM" });
      document.title = "StudyForge Timer";
      renderCurrentPhase();
    }
  });

  const activeTaskInput = document.getElementById('active-task');
  if (activeTaskInput) {
    activeTaskInput.addEventListener('change', async (e) => {
      const currentState = await Storage.getTimerState();
      currentState.taskName = e.target.value.trim();
      await Storage.setTimerState(currentState);
    });
  }
}

function startTickLoop() {
  if (tickInterval) clearInterval(tickInterval);
  tickInterval = setInterval(async () => {
    const state = await Storage.getTimerState();
    
    if (state.phase !== "active" || state.isPaused) {
      clearInterval(tickInterval);
      if (state.phase !== "active") {
        document.title = "StudyForge Timer";
        if (state.phase === "completion" && document.getElementById('phase-completion').classList.contains('phase-container--hidden')) {
          renderCurrentPhase();
        }
      }
      return;
    }
    
    const remaining = TimerEngine.computeRemaining(state);
    
    if (remaining <= 0) {
      clearInterval(tickInterval);
      
      const record = TimerEngine.buildSessionRecord(state);
      record.completed = true;
      
      const prefs = await Storage.getPrefs();
      if (prefs.soundEnabled) {
        try {
          const ctx = new (window.AudioContext || window.webkitAudioContext)();
          const osc = ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(440, ctx.currentTime);
          osc.connect(ctx.destination);
          osc.start();
          osc.stop(ctx.currentTime + 0.5);
        } catch (e) { console.warn('AudioContext failed to play beep.', e); }
      }
      
      if (prefs.breakEnabled && !state.isBreak) {
        await Storage.saveSession(record);
        
        state.phase = "active";
        state.isBreak = true;
        state.totalSeconds = prefs.breakDurationSeconds;
        state.remainingSeconds = prefs.breakDurationSeconds;
        state.startTimestamp = Date.now();
        state.isPaused = false;
        
        await Storage.setTimerState(state);
        chrome.runtime.sendMessage({ type: "START_ALARM" });
        renderActive(state);
      } else {
        state.phase = "completion";
        state.sessionRecord = record;
        await Storage.setTimerState(state);
        chrome.runtime.sendMessage({ type: "STOP_ALARM" });
        document.title = "StudyForge Timer";
        renderCurrentPhase();
      }
    } else {
      const progRing = document.querySelector('.timer-ring-prog');
      const timeDisplay = document.getElementById('timer-display-text');
      if (progRing && timeDisplay) {
        progRing.setAttribute('stroke-dashoffset', TimerEngine.computeRingOffset(remaining, state.totalSeconds));
        const formatted = TimerEngine.formatTime(remaining);
        timeDisplay.textContent = formatted;
        document.title = `${formatted} — StudyForge`;
      }
    }
  }, 1000);
}

function renderCompletion(state) {
  const container = document.getElementById('phase-completion');
  const record = state.sessionRecord;
  const isCompleted = record.completed;
  
  const formattedDur = record.durationMinutes >= 60 
    ? `${Math.floor(record.durationMinutes/60)}h ${record.durationMinutes%60}m` 
    : `${record.durationMinutes}m`;
    
  container.innerHTML = `
    <div class="completion-title">${isCompleted ? "Session Complete! 🎉" : "Session Stopped"}</div>
    <div class="completion-subtitle">${formattedDur} · ${record.mode}</div>
    
    <div class="completion-stats" style="margin-top: 10px;">
      <div class="stat-chip">
        <span class="stat-chip__value">${formattedDur}</span>
        <span class="stat-chip__label">Duration</span>
      </div>
      <div class="stat-chip">
        <span class="stat-chip__value" style="text-transform: capitalize;">${record.mode}</span>
        <span class="stat-chip__label">Mode</span>
      </div>
    </div>
    
    <div class="completion-form" style="margin-top: 10px;">
      <div class="rating-row">
        ${[1,2,3,4,5].map(i => `<div class="star-btn ${i <= record.rating ? 'active' : ''}" data-val="${i}">${window.Icons.star}</div>`).join('')}
      </div>
      <textarea id="completion-notes" placeholder="Any notes? (optional)"></textarea>
    </div>
    
    <div style="flex: 1"></div>
    <div class="completion-actions">
      <button class="btn btn--secondary" id="btn-discard">Discard</button>
      <button class="btn btn--primary" id="btn-save">Save Log</button>
    </div>
  `;
  
  let currentRating = record.rating;
  const stars = document.querySelectorAll('.star-btn');
  stars.forEach(btn => {
    btn.addEventListener('click', () => {
      currentRating = parseInt(btn.getAttribute('data-val'));
      stars.forEach(s => {
        if (parseInt(s.getAttribute('data-val')) <= currentRating) s.classList.add('active');
        else s.classList.remove('active');
      });
    });
  });

  document.getElementById('btn-discard').addEventListener('click', async () => {
    await Storage.clearTimerState();
    renderCurrentPhase();
  });

  document.getElementById('btn-save').addEventListener('click', async () => {
    record.rating = currentRating;
    record.notes = document.getElementById('completion-notes').value;
    
    await Storage.saveSession(record);
    await Storage.clearTimerState();
    renderCurrentPhase();
  });
}

async function renderHistory() {
  ['phase-setup', 'phase-active', 'phase-completion', 'phase-history'].forEach(id => {
    document.getElementById(id).classList.add('phase-container--hidden');
  });
  
  const container = document.getElementById('phase-history');
  container.classList.remove('phase-container--hidden');
  
  container.innerHTML = `
    <div class="history-header">
      <h2>Session History</h2>
      <button class="btn-icon" id="btn-history-back" title="Back">
        ${window.Icons.back}
      </button>
    </div>
    <div class="history-list" id="history-items"></div>
  `;
  
  document.getElementById('btn-history-back').addEventListener('click', () => {
    renderCurrentPhase();
  });
  
  const listEl = document.getElementById('history-items');
  const sessions = await Storage.getSessions();
  const sorted = sessions.reverse();
  
  if (sorted.length === 0) {
    listEl.innerHTML = `<div class="history-empty">No sessions yet — start your first timer!</div>`;
  } else {
    sorted.forEach(s => {
      const d = new Date(s.startTime);
      const mNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      const dateStr = `${mNames[d.getMonth()]} ${d.getDate()} · ${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
      
      const durLabel = s.durationMinutes >= 60 ? `${Math.floor(s.durationMinutes/60)}h ${s.durationMinutes%60}m` : `${s.durationMinutes}m`;
      
      const starIcons = Array(5).fill(0).map((_, i) => i < s.rating ? window.Icons.star : window.Icons.starEmpty).join('');
      
      const div = document.createElement('div');
      div.className = 'history-item';
      
      const taskHtml = s.taskName ? `<div style="font-weight: 600; font-size: 14px; margin-bottom: 6px; color: var(--color-text-light);">${s.taskName}</div>` : '';
      
      div.innerHTML = `
        <div class="history-item__top">
          <span class="history-item__mode">${s.mode}</span>
          <span class="history-item__duration">${durLabel}</span>
        </div>
        ${taskHtml}
        <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 4px;">
          <span class="history-item__meta">${dateStr}</span>
          <span class="history-item__stars">${starIcons}</span>
        </div>
        ${s.notes ? `<div style="margin-top: 8px; font-size: 12px; color: var(--color-text-light); padding-top: 8px; border-top: 1px solid var(--color-border);" class="history-item-notes"></div>` : ''}
      `;
      if (s.notes) {
        div.querySelector('.history-item-notes').textContent = s.notes;
      }
      listEl.appendChild(div);
    });
  }
}
