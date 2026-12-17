(() => {
  const storageKey = 'geomatrix_level_progress';
  const levelNames = new Map([
    ['genesis', 7], ['strike back', 17], ['inferno', 10], ['heart beat', 9],
    ['revenge', 15], ['rewind', 16], ['elemental', 4], ['old friend', 13],
    ['division', 3], ['glitch', 8], ['city', 2], ['practice', 14],
  ]);
  const levelRooms = new Set(levelNames.values());
  const levels = {};
  let activeLevel = null;
  let lastRoom = null;
  let dirty = false;
  let lastSave = 0;
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved?.version === 1 && saved.levels && typeof saved.levels === 'object') {
      for (const room of levelRooms) {
        const entry = saved.levels[room];
        if (!entry || typeof entry !== 'object') continue;
        const completed = entry.completed === true;
        const bestPercent = Number.isFinite(entry.bestPercent) ? Math.max(0, Math.min(100, Math.floor(entry.bestPercent))) : 0;
        levels[room] = { bestPercent: completed ? 100 : bestPercent, completed };
      }
    }
  } catch {}

  function save() {
    if (!dirty) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify({ version: 1, levels }));
      dirty = false;
      lastSave = performance.now();
    } catch {}
  }

  function record(room, percent, completed = false) {
    if (!levelRooms.has(room)) return;
    const previous = levels[room] || { bestPercent: 0, completed: false };
    const bestPercent = Math.max(previous.bestPercent, Math.max(0, Math.min(100, Math.floor(percent))));
    const won = previous.completed || completed;
    if (levels[room] && previous.bestPercent === bestPercent && previous.completed === won) return;
    levels[room] = { bestPercent: won ? 100 : bestPercent, completed: won };
    dirty = true;
  }

  function samplePlayer() {
    const player = window.GeoMatrixSettings?.getPlayer();
    if (activeLevel !== null && player && Number.isFinite(player._ty2)) {
      record(activeLevel, player._ty2);
    }
  }

  // Progress is display-only: it never restores a scene, player position, or win flags.
  window.GeoMatrixProgress = {
    textForLevel(label) {
      if (window._cn2?._9b3 !== 6 || typeof label !== 'string') return null;
      const room = levelNames.get(label.toLowerCase());
      if (room === undefined) return null;
      const entry = levels[room];
      return entry?.completed ? 'COMPLETED' : `BEST ${entry?.bestPercent || 0}%`;
    },
  };

  function update() {
    if (window._oW5 === 3 && window._cn2) {
      const room = window._cn2._9b3;
      if (room !== lastRoom) {
        // Keep the selected course active through its boss encounter.
        if (levelRooms.has(room)) {
          activeLevel = room;
          record(room, 0);
        } else if (room === 5 && activeLevel !== null) {
          record(activeLevel, 100, true);
          activeLevel = null;
        } else if ([0, 6, 11, 12].includes(room)) {
          activeLevel = null;
        }
        lastRoom = room;
        save();
      }
      samplePlayer();
      if (dirty && performance.now() - lastSave >= 1000) save();
    }
    requestAnimationFrame(update);
  }

  function flush() {
    samplePlayer();
    save();
  }
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
  if (location.protocol !== 'file:') requestAnimationFrame(update);
})();
