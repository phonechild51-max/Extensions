const TimerEngine = (() => {

  // Compute remaining seconds from persisted state at current moment
  function computeRemaining(state) {
    if (state.isPaused) return state.remainingSeconds;
    const elapsed = Math.floor((Date.now() - state.startTimestamp) / 1000);
    return Math.max(0, state.totalSeconds - elapsed);
  }

  // Format seconds as HH:MM:SS string
  function formatTime(totalSeconds) {
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    
    if (h > 0) {
      return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    }
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }

  // Compute SVG ring offset
  // stroke-dasharray = 282.7 (2π × 45)
  // offset = 282.7 × (remaining / total)
  // Ring fills from full (total remaining) to empty (0 remaining)
  function computeRingOffset(remaining, total) {
    if (total === 0) return "0.00";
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
      taskName: state.taskName || '',
      completed: state.remainingSeconds <= 0,
      rating: 4,
      notes: ''
    };
  }

  return { computeRemaining, formatTime, computeRingOffset, buildSessionRecord };
})();
