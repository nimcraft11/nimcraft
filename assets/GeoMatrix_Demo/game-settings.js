(() => {
  const ui = document.querySelector('#game-ui');
  if (location.protocol === 'file:') return;

  const dialog = document.querySelector('#game-settings');
  const trigger = document.querySelector('#settings-trigger');
  const pauseTrigger = document.querySelector('#pause-trigger');
  const pauseDialog = document.querySelector('#game-pause');
  const volumeInput = document.querySelector('#settings-volume');
  const volumeValue = document.querySelector('#settings-volume-value');
  const directions = document.querySelector('#direction-controls');
  const modeInputs = [...document.querySelectorAll('[name="control-layout"]')];
  const canvas = document.querySelector('#canvas');
  const storageKey = 'geomatrix_browser_settings';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(storageKey)) || {}; } catch {}
  const preferences = {
    volume: Number.isFinite(saved.volume) ? Math.max(0, Math.min(1, saved.volume)) : 1,
    controlsMode: saved.controlsMode === 'buttons' ? 'buttons' : 'joystick',
    touchEnabled: typeof saved.touchEnabled === 'boolean' ? saved.touchEnabled : null,
  };
  const held = new Map();
  const pressed = new Set();
  const pointers = new Map();
  let player = null;
  let playerRoom = null;
  let lastRoom = null;
  let initialized = false;
  let lastGain = null;
  let lastGainVolume = null;
  let lastVideo = null;
  let lastVideoVolume = null;
  let pausedVideo = null;
  let pausedAudioContext = null;
  let lastBounds = '';

  function persist() {
    try { localStorage.setItem(storageKey, JSON.stringify(preferences)); } catch {}
  }

  function hasPlayer() {
    return player && !player._r63 && playerRoom === window._cn2?._9b3;
  }

  function isModalOpen() {
    return dialog.open || pauseDialog.open || Boolean(window.GeoMatrixAvatar?.isOpen());
  }

  function buttonsEnabled() {
    return hasPlayer() && Boolean(window.global?._Ex2) && preferences.controlsMode === 'buttons' && !isModalOpen();
  }

  function releasePointer(pointerId) {
    const source = pointers.get(pointerId);
    if (!source) return;
    pointers.delete(pointerId);
    const sources = held.get(source.code);
    sources?.delete(pointerId);
    if (!sources?.size) {
      held.delete(source.code);
      source.button.classList.remove('is-held');
      source.button.setAttribute('aria-pressed', 'false');
    }
  }

  function releaseAll() {
    for (const pointerId of [...pointers.keys()]) releasePointer(pointerId);
    held.clear();
    pressed.clear();
  }

  function holdControl(button, sourceId) {
    const code = Number(button.dataset.controlKey);
    if (!held.has(code)) {
      held.set(code, new Set());
      pressed.add(code);
    }
    held.get(code).add(sourceId);
    pointers.set(sourceId, { code, button });
    button.classList.add('is-held');
    button.setAttribute('aria-pressed', 'true');
  }

  function resetInputs() {
    releaseAll();
    // Reuse the runner's focus-reset routine so keys released inside the dialog cannot stick.
    if (typeof window._Ih5 === 'function') window._Ih5();
    if (player) {
      player._By2 = -1;
      player._xy2 = -1;
      player._Cy2 = 0;
      player._Dy2 = 0;
    }
  }

  function syncAudio() {
    const gain = window._6k3?.gain;
    if (gain && (gain !== lastGain || lastGainVolume !== preferences.volume)) {
      gain.setValueAtTime(preferences.volume, window.g_WebAudioContext.currentTime);
      lastGain = gain;
      lastGainVolume = preferences.volume;
    }
    // Cutscene videos live on the canvas rather than in the document.
    const video = canvas._oR5;
    if (video && (video !== lastVideo || lastVideoVolume !== preferences.volume)) {
      video.volume = preferences.volume;
      lastVideo = video;
      lastVideoVolume = preferences.volume;
    }
  }

  function updateVolume() {
    preferences.volume = Number(volumeInput.value) / 100;
    volumeValue.value = `${Math.round(preferences.volume * 100)}%`;
    document.querySelectorAll('audio, video').forEach(media => { media.volume = preferences.volume; });
    syncAudio();
    persist();
  }

  function selectMode(input) {
    if (preferences.controlsMode !== input.value) releaseAll();
    preferences.controlsMode = input.value;
    preferences.touchEnabled = true;
    if (window.global) window.global._Ex2 = true;
    persist();
  }

  function closeSettings() { dialog.close(); }

  function pauseVideo() {
    const video = canvas._oR5;
    // A first touch can make the browser pause an autoplaying cutscene before the click arrives.
    if (video && video.getAttribute('src') && !video.ended) {
      pausedVideo = video;
      if (!video.paused) video.pause();
    }
  }

  function resumePlayback() {
    if (isModalOpen()) return;
    if (pausedAudioContext) {
      pausedAudioContext.resume().catch(() => {});
      pausedAudioContext = null;
    }
    if (pausedVideo) {
      pausedVideo.play().catch(() => {});
      pausedVideo = null;
    }
  }

  trigger.addEventListener('click', () => {
    resetInputs();
    pauseVideo();
    dialog.showModal();
    trigger.setAttribute('aria-expanded', 'true');
  });
  document.querySelector('#settings-close').addEventListener('click', closeSettings);
  document.querySelector('#settings-done').addEventListener('click', closeSettings);
  dialog.addEventListener('close', () => {
    trigger.setAttribute('aria-expanded', 'false');
    resetInputs();
    resumePlayback();
  });
  pauseTrigger.addEventListener('click', () => {
    resetInputs();
    pauseVideo();
    const context = window.g_WebAudioContext;
    if (context && context.state !== 'closed') {
      pausedAudioContext = context;
      context.suspend().catch(() => {});
    }
    pauseDialog.showModal();
    pauseTrigger.setAttribute('aria-expanded', 'true');
  });
  document.querySelector('#game-resume').addEventListener('click', () => pauseDialog.close());
  pauseDialog.addEventListener('close', () => {
    pauseTrigger.setAttribute('aria-expanded', 'false');
    resetInputs();
    resumePlayback();
  });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closeSettings();
  });
  // Keep the runner's document-level touch and keyboard handlers out of the form.
  for (const name of ['touchstart', 'touchmove', 'touchend', 'keydown', 'keyup']) {
    dialog.addEventListener(name, event => event.stopPropagation());
    pauseDialog.addEventListener(name, event => event.stopPropagation());
  }
  const toolbar = document.querySelector('.game-toolbar');
  toolbar.addEventListener('keydown', event => {
    if (![' ', 'Enter'].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) event.target.closest('button')?.click();
  });
  toolbar.addEventListener('keyup', event => {
    if (![' ', 'Enter'].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
  });
  volumeInput.addEventListener('input', updateVolume);
  modeInputs.forEach(input => {
    input.checked = input.value === preferences.controlsMode;
    input.addEventListener('click', () => selectMode(input));
    input.addEventListener('change', () => selectMode(input));
  });
  volumeInput.value = String(Math.round(preferences.volume * 100));
  volumeValue.value = `${volumeInput.value}%`;

  document.querySelectorAll('[data-control-key]').forEach(button => {
    button.addEventListener('pointerdown', event => {
      if (!buttonsEnabled() || (event.pointerType === 'mouse' && event.button !== 0)) return;
      event.preventDefault();
      event.stopPropagation();
      holdControl(button, event.pointerId);
      button.setPointerCapture(event.pointerId);
    });
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      button.addEventListener(name, event => {
        event.stopPropagation();
        releasePointer(event.pointerId);
      });
    }
    const keyboardSource = `keyboard-${button.dataset.controlKey}`;
    button.addEventListener('keydown', event => {
      if (![' ', 'Enter'].includes(event.key) || !buttonsEnabled()) return;
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) holdControl(button, keyboardSource);
    });
    button.addEventListener('keyup', event => {
      if (![' ', 'Enter'].includes(event.key)) return;
      event.preventDefault();
      event.stopPropagation();
      releasePointer(keyboardSource);
    });
    button.addEventListener('blur', () => releasePointer(keyboardSource));
    button.addEventListener('contextmenu', event => event.preventDefault());
  });
  for (const name of ['touchstart', 'touchmove', 'touchend']) {
    directions.addEventListener(name, event => event.stopPropagation());
    ui.addEventListener(name, event => event.stopPropagation());
  }
  window.addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });

  // A small adapter for this GameMaker export. Physical keyboard input remains available.
  window.GeoMatrixSettings = {
    isOpen: isModalOpen,
    beforeDialogOpen() { resetInputs(); pauseVideo(); },
    afterDialogClose() { resetInputs(); resumePlayback(); },
    getVolume: () => preferences.volume,
    getPlayer: () => hasPlayer() ? player : null,
    isDown: code => buttonsEnabled() && held.has(code),
    consumePress(code) {
      const wasPressed = pressed.delete(code);
      return buttonsEnabled() && wasPressed;
    },
    syncPlayer(instance) {
      player = instance;
      playerRoom = window._cn2._9b3;
      const useNativeJoystick = Boolean(window.global._Ex2) && preferences.controlsMode === 'joystick';
      if (instance._wy2 !== useNativeJoystick) {
        instance._wy2 = useNativeJoystick;
        instance._By2 = -1;
        instance._xy2 = -1;
        instance._Cy2 = 0;
        instance._Dy2 = 0;
      }
    },
  };

  function update() {
    const ready = window._oW5 === 3 && window._cn2 && window.global;
    ui.hidden = !ready;
    if (ready) {
      if (!initialized) {
        if (preferences.touchEnabled !== null) window.global._Ex2 = preferences.touchEnabled;
        initialized = true;
      }
      if (preferences.touchEnabled !== Boolean(window.global._Ex2)) {
        preferences.touchEnabled = Boolean(window.global._Ex2);
        releaseAll();
        persist();
      }
      if (lastRoom !== window._cn2._9b3) {
        lastRoom = window._cn2._9b3;
        releaseAll();
      }
      const rect = canvas.getBoundingClientRect();
      const bounds = [rect.left, rect.top, rect.width, rect.height].join(',');
      if (bounds !== lastBounds) {
        ui.style.left = `${rect.left}px`;
        ui.style.top = `${rect.top}px`;
        ui.style.width = `${rect.width}px`;
        ui.style.height = `${rect.height}px`;
        lastBounds = bounds;
      }
      const onMenu = window._cn2._9b3 === 12;
      trigger.hidden = !onMenu;
      document.querySelector('#avatar-trigger').hidden = !onMenu;
      pauseTrigger.hidden = onMenu;
      const selectingLevel = window._cn2._9b3 === 6;
      ui.dataset.levelSelection = String(selectingLevel);
      // Use the black letterbox area when available and keep the level cards clear.
      toolbar.style.top = selectingLevel ? `${4 - rect.top}px`
        : rect.top >= 64 ? `${10 - rect.top}px` : '';
      directions.hidden = !buttonsEnabled();
      // The runner may resume audio after a tab gains focus; keep an explicit pause in force.
      if (pauseDialog.open && pausedAudioContext?.state === 'running') {
        pausedAudioContext.suspend().catch(() => {});
      }
      syncAudio();
    }
    requestAnimationFrame(update);
  }
  requestAnimationFrame(update);
})();
