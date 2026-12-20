(() => {
  const ui = document.querySelector('#game-ui');
  if (location.protocol === 'file:') return;

  const dialog = document.querySelector('#game-settings');
  const trigger = document.querySelector('#settings-trigger');
  const pauseTrigger = document.querySelector('#pause-trigger');
  const pauseDialog = document.querySelector('#game-pause');
  const volumeInput = document.querySelector('#settings-volume');
  const volumeValue = document.querySelector('#settings-volume-value');
  const elementalMusic = document.querySelector('#elemental-music');
  const directions = document.querySelector('#direction-controls');
  const modeInputs = [...document.querySelectorAll('[name="control-layout"]')];
  const canvas = document.querySelector('#canvas');
  const storageKey = 'geomatrix_browser_settings';
  let saved = {};
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw && raw.length <= 4096) {
      const value = JSON.parse(raw);
      if (value && typeof value === 'object' && !Array.isArray(value)) saved = value;
    }
  } catch {}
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
  let elementalMusicRoom = false;
  let elementalMusicError = false;
  let lastBounds = '';
  const worldDirection = {x:0,y:0};

  function persist() {
    try { localStorage.setItem(storageKey, JSON.stringify(preferences)); } catch {}
  }

  function hasPlayer() {
    return Boolean(player && !player._VW4 && playerRoom === window._IY3?._S05);
  }

  function isModalOpen() {
    return dialog.open || pauseDialog.open || Boolean(window.GeoMatrixAvatar?.isOpen());
  }

  function buttonsEnabled() {
    const in3D = Boolean(window.GeoMatrixWorld?.isActive());
    const touch = Boolean(window.global?._wh4) || (in3D && (navigator.maxTouchPoints > 0 || matchMedia('(pointer:coarse)').matches));
    return Boolean((hasPlayer() || in3D) && touch && (preferences.controlsMode === 'buttons' || in3D) && !isModalOpen());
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
    worldDirection.x = worldDirection.y = 0;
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
    if (typeof window._o77 === 'function') window._o77();
    if (player) {
      player._ki4 = -1;
      player._gi4 = -1;
      player._li4 = 0;
      player._mi4 = 0;
    }
  }

  function syncAudio() {
    const gain = window._S95?.gain;
    if (gain && (gain !== lastGain || lastGainVolume !== preferences.volume)) {
      gain.setValueAtTime(preferences.volume, window.g_WebAudioContext.currentTime);
      lastGain = gain;
      lastGainVolume = preferences.volume;
    }
    // Cutscene videos live on the canvas rather than in the document.
    const video = canvas._YG7;
    if (video && (video !== lastVideo || lastVideoVolume !== preferences.volume)) {
      video.volume = preferences.volume;
      lastVideo = video;
      lastVideoVolume = preferences.volume;
    }
  }

  function startElementalMusic() {
    if (elementalMusic.paused && !elementalMusicError) {
      elementalMusic.play().catch(error => {
        elementalMusicError = true;
        console.error('Unable to play the Elemental soundtrack.', error);
      });
    }
  }

  function syncElementalMusic() {
    const inElementalRoom = window._IY3?._S05 === 5;
    elementalMusic.volume = preferences.volume;
    if (!inElementalRoom) {
      if (elementalMusicRoom) {
        elementalMusic.pause();
        elementalMusic.currentTime = 0;
        elementalMusicError = false;
      }
      elementalMusicRoom = false;
      return;
    }
    if (!elementalMusicRoom) {
      elementalMusicRoom = true;
      elementalMusicError = false;
    }
    if (isModalOpen() || document.hidden) {
      if (!elementalMusic.paused) elementalMusic.pause();
      return;
    }
    startElementalMusic();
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
    if (window.global) window.global._wh4 = true;
    persist();
  }

  function closeSettings() { dialog.close(); }

  function pauseVideo() {
    const video = canvas._YG7;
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
    if (window._IY3?._S05 === 5) {
      elementalMusicError = false;
      startElementalMusic();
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
    isDown(code) {
      const stick = Boolean(window.GeoMatrixWorld?.isActive()) && ((code===37&&worldDirection.x<-.2)||(code===39&&worldDirection.x>.2)||(code===38&&worldDirection.y<-.2)||(code===40&&worldDirection.y>.2));
      return Boolean(buttonsEnabled() && (held.has(code) || stick));
    },
    setWorldDirection(x,y) {
      worldDirection.x = Number.isFinite(x) ? Math.max(-1,Math.min(1,x)) : 0;
      worldDirection.y = Number.isFinite(y) ? Math.max(-1,Math.min(1,y)) : 0;
    },
    consumePress(code) {
      const wasPressed = pressed.delete(code);
      return Boolean(buttonsEnabled() && wasPressed);
    },
    syncPlayer(instance) {
      player = instance;
      playerRoom = window._IY3._S05;
      const useNativeJoystick = Boolean(window.global._wh4) && preferences.controlsMode === 'joystick';
      if (instance._fi4 !== useNativeJoystick) {
        instance._fi4 = useNativeJoystick;
        instance._ki4 = -1;
        instance._gi4 = -1;
        instance._li4 = 0;
        instance._mi4 = 0;
      }
    },
  };

  function update() {
    const ready = window._WL7 === 3 && window._IY3 && window.global;
    ui.hidden = !ready;
    if (ready) {
      if (!initialized) {
        if (preferences.touchEnabled !== null) window.global._wh4 = preferences.touchEnabled;
        initialized = true;
      }
      if (preferences.touchEnabled !== Boolean(window.global._wh4)) {
        preferences.touchEnabled = Boolean(window.global._wh4);
        releaseAll();
        persist();
      }
      if (lastRoom !== window._IY3._S05) {
        lastRoom = window._IY3._S05;
        if (lastRoom === 8) {
          window._Xh4(1666, 1068);
          const surface = window._IY3._wU6;
          if (window._zY3(surface)) window._VY3(surface, 1666, 1068);
        }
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
      const onMenu = window._IY3._S05 === 18;
      if (onMenu && window._jQ4) {
        // Browser-added buttons do not have authored instance-variable initializers.
        const quit = window._jQ4._X75().find(instance => (instance._Z64?.value ?? instance._Z64) === 23);
        if (quit) quit._T64 = 'Quit';
      }
      trigger.hidden = !onMenu;
      document.querySelector('#avatar-trigger').hidden = !onMenu;
      pauseTrigger.hidden = onMenu;
      const selectingLevel = window._IY3._S05 === 8;
      ui.dataset.levelSelection = String(selectingLevel);
      // Use the black letterbox area when available and keep the level cards clear.
      toolbar.style.top = selectingLevel ? `${4 - rect.top}px`
        : rect.top >= 64 ? `${10 - rect.top}px` : '';
      const in3D = Boolean(window.GeoMatrixWorld?.isActive());
      ui.dataset.world = String(in3D);
      const controlsBelow = in3D && innerHeight - rect.bottom >= 210;
      directions.style.transform = controlsBelow ? 'translateY(188px)' : '';
      ui.style.setProperty('--world-hud-top', in3D && rect.top >= 160 ? (window.GeoMatrixJourney?.getState()?.boss ? '-160px' : '-72px') : rect.width <= 900 ? '64px' : '12px');
      ui.style.setProperty('--world-boss-top', in3D && rect.top >= 160 ? '-98px' : '12px');
      directions.hidden = !buttonsEnabled();
      document.querySelector('.direction-pad').hidden = in3D && preferences.controlsMode === 'joystick';
      document.querySelector('#world-joystick').hidden = !in3D || preferences.controlsMode !== 'joystick';
      document.querySelector('.world-jump').hidden = !in3D;
      document.querySelectorAll('.world-only').forEach(button => { button.hidden = !in3D; });
      document.querySelector('.world-orbit').hidden = !in3D;
      document.querySelector('.direction-up').setAttribute('aria-label', in3D ? 'Move forward' : 'Up / jump');
      document.querySelector('.direction-down').setAttribute('aria-label', in3D ? 'Move backward' : 'Down');
      // The runner may resume audio after a tab gains focus; keep an explicit pause in force.
      if (pauseDialog.open && pausedAudioContext?.state === 'running') {
        pausedAudioContext.suspend().catch(() => {});
      }
      syncAudio();
      syncElementalMusic();
    }
    requestAnimationFrame(update);
  }
  requestAnimationFrame(update);
})();
