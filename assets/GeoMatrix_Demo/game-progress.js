(() => {
  const storageKey = 'geomatrix_level_progress';
  // Save by resource name so future exports can reorder room IDs safely.
  const levelNames = new Map([["go to city", "rm_City"], ["always watching", "rm_AlwaysWatching"], ["foundry", "rm_Foundry"], ["interstellar", "rm_Interstellar"], ["keychain", "rm_Keychain"], ["genesis", "rm_genesis"], ["glitch", "rm_glitch"], ["over light", "rm_overLight"], ["rust", "rm_Rust"], ["recreation", "rm_Recreation"], ["strike back", "rm_StrikeBack"], ["inferno", "rm_inferno"], ["heart beat", "rm_HeartBeat"], ["revenge", "rm_Revenge"], ["rewind", "rm_Rewind"], ["elemental", "rm_Elemental"], ["old friend", "rm_old_friend"], ["division", "rm_Division"], ["link", "rm_Link"], ["tutorial", "rm_pract"], ["reboot", "rm_Reboot"], ["singularity", "rm_Singularity"], ["sos", "rm_SOS"], ["the 1st wall", "rm_The1stWall"], ["the 2nd wall", "rm_The2ndWall"], ["the 3rd wall", "rm_The3rdWall"], ["whiteout", "rm_Whiteout"]]);
  levelNames.set('city', 'rm_City');
  levelNames.set('practice', 'rm_pract');
  const roomNames = new Map([[3, "rm_City"], [1, "rm_AlwaysWatching"], [7, "rm_Foundry"], [14, "rm_Interstellar"], [15, "rm_Keychain"], [9, "rm_genesis"], [10, "rm_glitch"], [20, "rm_overLight"], [26, "rm_Rust"], [23, "rm_Recreation"], [30, "rm_StrikeBack"], [12, "rm_inferno"], [11, "rm_HeartBeat"], [24, "rm_Revenge"], [25, "rm_Rewind"], [5, "rm_Elemental"], [19, "rm_old_friend"], [4, "rm_Division"], [17, "rm_Link"], [21, "rm_pract"], [22, "rm_Reboot"], [27, "rm_Singularity"], [29, "rm_SOS"], [31, "rm_The1stWall"], [32, "rm_The2ndWall"], [33, "rm_The3rdWall"], [35, "rm_Whiteout"]]);
  const legacyRooms = {"7": "rm_genesis", "17": "rm_StrikeBack", "10": "rm_inferno", "9": "rm_HeartBeat", "15": "rm_Revenge", "16": "rm_Rewind", "4": "rm_Elemental", "13": "rm_old_friend", "3": "rm_Division", "8": "rm_glitch", "2": "rm_City", "14": "rm_pract"};
  const levels = {};
  let activeLevel = null;
  let lastRoom = null;
  let dirty = false;
  let lastSave = 0;
  try {
    const raw = localStorage.getItem(storageKey);
    const saved = raw && raw.length <= 32768 ? JSON.parse(raw) : null;
    if ([1,2].includes(saved?.version) && saved.levels && typeof saved.levels === 'object') {
      for (const name of new Set(roomNames.values())) {
        const legacy = Object.keys(legacyRooms).find(key => legacyRooms[key] === name);
        const entry = saved.version === 1 ? saved.levels[legacy] : saved.levels[name];
        if (!entry || typeof entry !== 'object') continue;
        const completed = entry.completed === true;
        const bestPercent = Number.isFinite(entry.bestPercent) ? Math.max(0, Math.min(100, Math.floor(entry.bestPercent))) : 0;
        levels[name] = { bestPercent: completed ? 100 : bestPercent, completed };
      }
      dirty = saved.version === 1;
    }
  } catch {}

  function save() {
    if (!dirty) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify({ version: 2, levels }));
      dirty = false;
      lastSave = performance.now();
    } catch {}
  }

  function record(room, percent, completed = false) {
    if (!new Set(roomNames.values()).has(room)) return;
    const previous = levels[room] || { bestPercent: 0, completed: false };
    const bestPercent = Math.max(previous.bestPercent, Math.max(0, Math.min(100, Math.floor(percent))));
    const won = previous.completed || completed;
    if (levels[room] && previous.bestPercent === bestPercent && previous.completed === won) return;
    levels[room] = { bestPercent: won ? 100 : bestPercent, completed: won };
    dirty = true;
  }

  function samplePlayer() {
    const player = window.GeoMatrixSettings?.getPlayer();
    if (activeLevel !== null && player && Number.isFinite(player._ci4)) {
      record(activeLevel, player._ci4);
    }
    const journey = window.GeoMatrixWorld?.isActive() ? window.GeoMatrixJourney?.status() : null;
    if (activeLevel === 'rm_The3rdWall' && journey) {
      const percent = journey.chapter === 'earth' ? journey.objectives * 10
        : journey.chapter === 'moon' ? 30 + journey.objectives * 10
        : 60 + (1 - journey.boss.hp / journey.boss.max) * 39;
      record(activeLevel, percent);
    }
  }

  // Progress is display-only: it never restores a scene, player position, or win flags.
  window.GeoMatrixProgress = {
    textForLevel(label) {
      if (window._IY3?._S05 !== 8 || typeof label !== 'string') return null;
      const room = levelNames.get(label.toLowerCase());
      if (room === undefined) return null;
      const entry = levels[room];
      return entry?.completed ? 'COMPLETED' : `BEST ${entry?.bestPercent || 0}%`;
    },
  };

  function update() {
    if (window._WL7 === 3 && window._IY3) {
      const room = window._IY3._S05;
      if (room !== lastRoom) {
        // Keep the selected course active through its boss encounter.
        if (roomNames.has(room)) {
          activeLevel = roomNames.get(room);
          record(activeLevel, 0);
        } else if (room === 6 && activeLevel !== null) {
          record(activeLevel, 100, true);
          activeLevel = null;
        } else if ([0, 8, 13, 18].includes(room)) {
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
