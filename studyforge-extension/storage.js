const Storage = (() => {
  const TIMER_KEY    = 'sf_timer_state';
  const SESSIONS_KEY = 'sf_sessions';
  const PREFS_KEY    = 'sf_timer_prefs';

  const defaultTimerState = {
    phase: 'setup',
    startTimestamp: null,
    totalSeconds: 1500,       // 25 minutes
    remainingSeconds: 1500,
    isPaused: false,
    pausedAt: null,
    mode: 'study',
    isBreak: false,
    sessionRecord: null,
    taskName: ''
  };

  const defaultPrefs = {
    defaultMode: 'study',
    defaultDurationSeconds: 1500,   // 25 min
    breakEnabled: true,
    breakDurationSeconds: 300,      // 5 min
    soundEnabled: true
  };

  async function getTimerState() {
    const prefs = await getPrefs();
    return new Promise((resolve) => {
      chrome.storage.local.get([TIMER_KEY], (result) => {
        if (result[TIMER_KEY]) {
          resolve(result[TIMER_KEY]);
        } else {
          const state = { ...defaultTimerState };
          state.totalSeconds = prefs.defaultDurationSeconds;
          state.remainingSeconds = prefs.defaultDurationSeconds;
          state.mode = prefs.defaultMode;
          resolve(state);
        }
      });
    });
  }

  async function setTimerState(state) {
    return new Promise((resolve) => {
      let data = {};
      data[TIMER_KEY] = state;
      chrome.storage.local.set(data, () => resolve());
    });
  }

  async function clearTimerState() {
    const prefs = await getPrefs();
    const state = { ...defaultTimerState };
    state.totalSeconds = prefs.defaultDurationSeconds;
    state.remainingSeconds = prefs.defaultDurationSeconds;
    state.mode = prefs.defaultMode;
    return setTimerState(state);
  }

  async function getSessions() {
    return new Promise((resolve) => {
      chrome.storage.local.get([SESSIONS_KEY], (result) => {
        resolve(result[SESSIONS_KEY] || []);
      });
    });
  }

  async function saveSession(session) {
    const sessions = await getSessions();
    sessions.push(session);
    return new Promise((resolve) => {
      let data = {};
      data[SESSIONS_KEY] = sessions;
      chrome.storage.local.set(data, () => resolve());
    });
  }

  async function getPrefs() {
    return new Promise((resolve) => {
      chrome.storage.local.get([PREFS_KEY], (result) => {
        if (result[PREFS_KEY]) {
          resolve(result[PREFS_KEY]);
        } else {
          resolve({ ...defaultPrefs });
        }
      });
    });
  }

  async function savePrefs(prefs) {
    return new Promise((resolve) => {
      let data = {};
      data[PREFS_KEY] = prefs;
      chrome.storage.local.set(data, () => resolve());
    });
  }

  return { getTimerState, setTimerState, clearTimerState, getSessions, saveSession, getPrefs, savePrefs };
})();
