chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "timerEnd") {
    chrome.storage.local.get(['sf_timer_state'], (result) => {
      const state = result['sf_timer_state'];
      if (!state) return;
      
      if (state.phase === "active" && !state.isPaused) {
        // Double check time
        const elapsed = Math.floor((Date.now() - state.startTimestamp) / 1000);
        if (elapsed >= state.totalSeconds - 2) { // Allow 2 sec variance
          state.remainingSeconds = 0;
          state.phase = "completion";
          
          // Build the session record here if the popup wasn't open to catch it
          state.sessionRecord = {
            id: crypto.randomUUID(),
            startTime: new Date(state.startTimestamp).toISOString(),
            endTime: new Date().toISOString(),
            durationMinutes: Math.max(1, Math.round(state.totalSeconds / 60)),
            mode: state.mode,
            taskName: state.taskName || '',
            completed: true,
            rating: 4,
            notes: ''
          };
          
          chrome.storage.local.set({ 'sf_timer_state': state }, () => {
            chrome.notifications.create({
              type: "basic",
              iconUrl: "assets/icon-128.png",
              title: "StudyForge Timer",
              message: "⏱ Session complete! Open the extension to log your session."
            });
          });
        }
      }
    });
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "START_ALARM") {
    chrome.storage.local.get(['sf_timer_state'], (result) => {
      const state = result['sf_timer_state'];
      if (state && state.remainingSeconds > 0) {
        chrome.alarms.clear("timerEnd", () => {
          chrome.alarms.create("timerEnd", { delayInMinutes: state.remainingSeconds / 60 });
        });
      }
    });
  } else if (message.type === "STOP_ALARM") {
    chrome.alarms.clear("timerEnd");
  }
});
