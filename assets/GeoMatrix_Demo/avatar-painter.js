(() => {
  if (location.protocol === 'file:') return;
  const size = 64;
  const layerBytes = size * size * 4;
  const storageKey = 'geomatrix_avatar_paint';
  const layers = ['body', 'eyes', 'leftHand', 'rightHand', 'hat', 'backItem', 'frontItem'];
  let committedPreferences = {};
  const renderAssets = new Map();
  const room = document.querySelector('#game-avatar');
  const trigger = document.querySelector('#avatar-trigger');
  const editor = document.querySelector('#avatar-editor');
  const preview = document.querySelector('#avatar-preview');
  const thumbnail = document.querySelector('#avatar-toolbar-preview');
  const context = editor.getContext('2d');
  const previewContext = preview.getContext('2d');
  const colourInput = document.querySelector('#avatar-colour');
  const brushInput = document.querySelector('#avatar-brush-size');
  const status = document.querySelector('#avatar-status');
  const undoButton = document.querySelector('#avatar-undo');
  const redoButton = document.querySelector('#avatar-redo');
  const swatches = [...document.querySelectorAll('[data-avatar-colour]')];
  const overlayCanvas = document.createElement('canvas');
  overlayCanvas.width = overlayCanvas.height = size;
  const overlayContext = overlayCanvas.getContext('2d');
  const scratch = document.createElement('canvas');
  scratch.width = scratch.height = size;
  const scratchContext = scratch.getContext('2d');
  const sheet = document.createElement('canvas');
  sheet.width = 512;
  sheet.height = size;
  sheet.complete = true;
  sheet._lT5 = 0;
  const sheetContext = sheet.getContext('2d');
  let sprite = null;
  let originalEntries = [];
  let baseFrames = [];
  let mask = null;
  let textureIndex = null;
  let customEntries = [];
  let committed = new Uint8ClampedArray(layerBytes * layers.length);
  let draft = committed.slice();
  let undo = [];
  let redo = [];
  let activePointer = null;
  let strokeBefore = null;
  let strokeChanged = false;
  let lastPoint = null;
  let ready = false;
  let appearanceRevision = 0;
  const worldFrames = new Map();
  let roomOpen = false;
  let paintLoaded = false;
  let previewFrame = -1;
  const viewport = document.querySelector('#avatar-viewport');
  const surface = document.querySelector('.avatar-surface');
  const layerHelp = document.querySelector('#avatar-layer-help');
  let zoom = 4;
  let panStart = null;
  const framePixels = [];
  const selectedLayer = () => document.querySelector('[name="avatar-layer"]:checked').value;
  const layerOffset = () => layers.indexOf(selectedLayer()) * layerBytes;
  const shapeTool = () => ['line', 'rectangle', 'ellipse'].includes(tool());
  let handSprite = null;
  let handEntries = [];
  let handPixels = [];
  const presets = [
    {id:'original', name:'Original'},
    {id:'ember', name:'Ember', body:'#ff7a00', eyes:'#ffe59b', hands:'#ffb23e'},
    {id:'frost', name:'Frost', body:'#72d8ff', eyes:'#f5fff9', hands:'#c0f5ff'},
    {id:'sprout', name:'Sprout', body:'#379d53', eyes:'#dfff87', hands:'#8fe58b'},
    {id:'galaxy', name:'Galaxy', body:'#51379c', eyes:'#ffd84a', hands:'#b38aff'},
    {id:'rose', name:'Rose', body:'#ec609c', eyes:'#fff1f7', hands:'#ffb5d5'},
  ];
  const presetPaint = new Map();
  const presetButtons = new Map();
  let firstOpen = true;
  let previousLayer = 'body';
  let bodyZoom = 4;
  const tool = () => document.querySelector('[name="avatar-tool"]:checked').value;
  let cursor = { x: 32, y: 32 };

  function decodePaint(url) {
    return new Promise(resolve => {
      if (typeof url !== 'string' || !/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]*$/.test(url) || url.length > 100000) { resolve(null); return; }
      // Check PNG dimensions before handing stored artwork to the image decoder.
      try {
        const header = Uint8Array.from(atob(url.slice(22, 54)), byte => byte.charCodeAt(0));
        const view = new DataView(header.buffer);
        if (header.length < 24 || view.getUint32(16) !== size || view.getUint32(20) !== size) { resolve(null); return; }
      } catch { resolve(null); return; }
      const image = new Image();
      image.onload = () => {
        if (image.width !== size || image.height !== size) { resolve(null); return; }
        const c = document.createElement('canvas'); c.width = c.height = size;
        const ctx = c.getContext('2d'); ctx.drawImage(image, 0, 0);
        resolve(ctx.getImageData(0, 0, size, size).data);
      };
      image.onerror = () => resolve(null); image.src = url;
    });
  }
  async function decodeSnapshot(saved) {
    const pixels = new Uint8ClampedArray(layerBytes * layers.length);
    if (!saved || saved.width !== size || saved.height !== size) return pixels;
    const urls = saved.version === 4 && saved.layers ? layers.map(key => saved.layers[key])
      : saved.version === 4 ? [saved.body, saved.eyes, saved.hands, saved.hands, saved.item]
      : saved.version === 3 ? [saved.body, saved.eyes, saved.hands, saved.hands]
      : saved.version === 2 ? [saved.body, saved.eyes] : saved.version === 1 ? [saved.paint] : [];
    const decoded = await Promise.all(urls.map(decodePaint));
    decoded.forEach((layer, index) => { if (layer) pixels.set(layer, index * layerBytes); });
    return pixels;
  }
  async function readSavedPaint() {
    let saved;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw?.length <= 800000) saved = JSON.parse(raw);
    } catch {}
    committedPreferences = saved || {};
    return decodeSnapshot(saved);
  }
  const savedPaint = readSavedPaint();

  function updateOverlay(pixels) {
    overlayContext.putImageData(new ImageData(pixels.slice(0, size * size * 4), size, size), 0, 0);
  }

  // This sprite uses blue for its body and cyan/black for the animated face.
  // Classify every frame separately so paint follows the original animation masks.
  function isBody(pixels, index) {
    return pixels[index] === 0 && pixels[index + 1] === 174 && pixels[index + 2] === 240;
  }

  function compose(target, frame, pixels = draft) {
    const original = framePixels[frame];
    const result = original.slice();
    for (let index = 0; index < result.length; index += 4) {
      if (!original[index + 3]) continue;
      const offset = isBody(original, index) ? 0 : size * size * 4;
      if (pixels[offset + index + 3]) result.set(pixels.subarray(offset + index, offset + index + 3), index);
    }
    target.putImageData(new ImageData(result, size, size), 0, 0);
  }

  function composeHands(target, frame = 0, pixels = draft, side = 2) {
    const original = handPixels[frame % handPixels.length];
    const result = original.slice();
    for (let index = 0; index < result.length; index += 4) {
      if (original[index + 3] && pixels[layerBytes * side + index + 3]) {
        result.set(pixels.subarray(layerBytes * side + index, layerBytes * side + index + 3), index);
      }
    }
    target.putImageData(new ImageData(result, size, size), 0, 0);
  }

  function paintLayer(target, index, pixels = draft) {
    overlayContext.putImageData(new ImageData(pixels.slice(index * layerBytes, (index + 1) * layerBytes), size, size), 0, 0);
    target.drawImage(overlayCanvas, 0, 0);
  }
  function drawPreview(target, frame, pixels = draft) {
    target.clearRect(0, 0, 96, 72);
    const pose = window.GeoMatrixLibrary?.getPose(true) || {};
    target.save(); target.translate(48, 32 + (pose.y || 0)); target.rotate(-(pose.angle || 0) * Math.PI / 180);
    target.scale(pose.scale || 1, pose.scale || 1); target.translate(-32, -32);
    paintLayer(target, 5, pixels);
    compose(scratchContext, frame, pixels); target.drawImage(scratch, 0, 0);
    paintLayer(target, 6, pixels); paintLayer(target, 4, pixels);
    target.restore();
    for (const [side, x, key] of [[2,0,'left'],[3,74,'right']]) {
      const hand = pose[key] || {};
      composeHands(scratchContext, frame, pixels, side);
      target.save(); target.translate(x + 11 + (hand.x || 0), 51 + (hand.y || 0)); target.rotate(-(hand.angle || 0) * Math.PI / 180);
      target.drawImage(scratch, 21, 21, 22, 22, -11, -11, 22, 22); target.restore();
    }
  }

  function drawEditor() {
    const index = layers.indexOf(selectedLayer());
    if (index === 2 || index === 3) composeHands(context, 0, draft, index);
    else if (index >= 4) {
      context.clearRect(0, 0, size, size);
      compose(scratchContext, 0); context.globalAlpha = 0.25;
      context.drawImage(scratch, 0, 0); context.globalAlpha = 1; paintLayer(context, index);
    } else {
      compose(context, 0);
      paintLayer(context, 5); paintLayer(context, 6); paintLayer(context, 4);
    }
  }

  function invalidateTexture(canvas = sheet) {
    const texture = canvas._8w4;
    if (texture && window._xv4) {
      window._xv4._uS5();
      window._xv4._Kx4._IU5(texture);
      window._xv4._JU5(texture._uf5);
      canvas._8w4 = null;
    }
  }

  function applyPaint(pixels) {
    appearanceRevision++;worldFrames.clear();
    const hasPaint = pixels.some((value, index) => index % 4 === 3 && value > 0);
    invalidateTexture();
    if (!hasPaint) {
      sprite._cw4 = originalEntries.slice();
    } else {
      updateOverlay(pixels);
      sheetContext.clearRect(0, 0, sheet.width, sheet.height);
      baseFrames.forEach((frame, index) => {
        compose(scratchContext, index, pixels);
        sheetContext.drawImage(scratch, index * size, 0);
      });
      if (textureIndex === null) textureIndex = window._9e5(sheet);
      customEntries = baseFrames.map((frame, index) => {
        const entry = new window._IG4();
        Object.assign(entry, {
          x: index * size, y: 0, _x4: size, _y4: size, _aX3: 0, _bX3: 0,
          _cX3: size, _dX3: size, _eX3: size, _fX3: size, _gX3: textureIndex,
        });
        window._oe5(entry);
        return entry;
      });
      // Only drawing frames change. Sprite origins, animation and collision data remain intact.
      sprite._cw4 = customEntries;
    }
    applyHands(pixels);
    updateOverlay(pixels);
    compose(scratchContext, 0, pixels);
    thumbnail.src = scratch.toDataURL('image/png');
  }

  function applyHands(pixels) {
    for (const index of [2, 3, 4, 5, 6]) {
      let asset = renderAssets.get(index);
      const hand = index < 4;
      const base = hand ? handSprite : sprite;
      if (!asset) {
        const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64; canvas.complete = true; canvas._lT5 = 0;
        asset = { canvas, ctx: canvas.getContext('2d'), textureIndex: null, renderer: Object.create(base) };
        renderAssets.set(index, asset);
      }
      invalidateTexture(asset.canvas);
      asset.ctx.clearRect(0, 0, 64, 64);
      if (hand) {
        composeHands(scratchContext, 0, pixels, index);
        asset.ctx.drawImage(scratch, 21, 21, 22, 22, 0, 0, 22, 22);
      } else asset.ctx.putImageData(new ImageData(pixels.slice(index * layerBytes, (index + 1) * layerBytes), size, size), 0, 0);
      const width = hand ? 22 : 64;
      if (asset.textureIndex === null) asset.textureIndex = window._9e5(asset.canvas);
      const entry = new window._IG4();
      Object.assign(entry, {x:0, y:0, _x4:width, _y4:width, _aX3:0, _bX3:0, _cX3:width, _dX3:width, _eX3:width, _fX3:width, _gX3:asset.textureIndex});
      window._oe5(entry);
      asset.renderer._cw4 = [entry]; asset.renderer._xu4 = 1;
      asset.painted = pixels.subarray(index * layerBytes, (index + 1) * layerBytes).some((value, i) => i % 4 === 3 && value > 0);
    }
    handSprite._cw4 = renderAssets.get(2).renderer._cw4;
  }

  function makePreset(preset) {
    const pixels = new Uint8ClampedArray(layerBytes * layers.length);
    if (preset.id === 'original') return pixels;
    const rgb = hex => [...hex.slice(1).match(/../g).map(v => parseInt(v, 16)), 255];
    for (let index = 0; index < layerBytes; index += 4) {
      const x = index / 4 % size, y = Math.floor(index / 4 / size);
      let colour = preset.body;
      if (preset.id === 'ember' && ((x + y * 2) % 19 < 4)) colour = '#ffcc46';
      if (preset.id === 'frost' && (Math.abs(x - 32) < 3 || Math.abs(y - 32) < 3 || (x + y) % 23 < 2)) colour = '#e3fbff';
      if (preset.id === 'sprout' && (Math.abs((x - 32) - (y - 32) * 0.4) < 2 || (x + y) % 20 < 3)) colour = '#8bcf60';
      if (preset.id === 'galaxy' && ((x * 17 + y * 29) % 127 < 3 || (x > 9 && x < 15 && y > 12 && y < 18))) colour = '#e8deff';
      if (preset.id === 'rose' && ((Math.floor(x / 6) + Math.floor(y / 6)) % 2 === 0)) colour = '#ff91b9';
      if (mask[index + 3]) pixels.set(rgb(colour), index);
      const movingEye = framePixels.some(frame => frame[index + 3] && frame[index] === 0 && frame[index + 1] === 0 && frame[index + 2] === 0);
      if (mask[layerBytes + index + 3] && !movingEye) pixels.set(rgb(preset.eyes), layerBytes + index);
      for (const side of [2, 3]) if (mask[layerBytes * side + index + 3]) pixels.set(rgb(preset.hands), layerBytes * side + index);
    }
    return pixels;
  }

  function buildPresets() {
    const container = document.querySelector('#avatar-characters');
    container.replaceChildren(); presetPaint.clear(); presetButtons.clear();
    presets.forEach(preset => {
      const pixels = makePreset(preset); presetPaint.set(preset.id, pixels);
      const canvas = document.createElement('canvas'); canvas.width = 96; canvas.height = 72;
      drawPreview(canvas.getContext('2d'), 0, pixels);
      const button = document.createElement('button'); button.type = 'button';
      button.dataset.character = preset.id; button.setAttribute('aria-pressed', 'false');
      const img = new Image(); img.src = canvas.toDataURL(); img.alt = ''; img.width = 64; img.height = 48;
      const label = document.createElement('span'); label.textContent = preset.name;
      button.append(img, label); container.append(button); presetButtons.set(preset.id, button);
      button.addEventListener('click', () => {
        finishStroke(); pushUndo(draft.slice()); draft = pixels.slice();
        status.textContent = `${preset.name} chosen. Paint any layer, or save to play. Undo restores your previous design.`;
        render();
      });
    });
  }

  async function initialize(nextSprite) {
    ready = false;
    trigger.disabled = true;
    sprite = nextSprite;
    originalEntries = sprite._cw4.slice();
    textureIndex = null;
    sheet._8w4 = null;
    baseFrames = originalEntries.map(entry => {
      const frame = document.createElement('canvas');
      frame.width = frame.height = size;
      frame.getContext('2d').drawImage(entry._Lv4, entry.x, entry.y, entry._x4, entry._y4, entry._aX3, entry._bX3, entry._cX3, entry._dX3);
      return frame;
    });
    handSprite = window._Dt4._Et4(87);
    handEntries = handSprite._cw4.slice(); renderAssets.clear();
    handPixels = handEntries.map(entry => {
      const c = document.createElement('canvas'); c.width = c.height = size;
      const ctx = c.getContext('2d');
      ctx.drawImage(entry._Lv4, entry.x, entry.y, entry._x4, entry._y4, 21 + entry._aX3, 21 + entry._bX3, entry._cX3, entry._dX3);
      return ctx.getImageData(0, 0, size, size).data;
    });
    framePixels.length = 0;
    baseFrames.forEach(frame => framePixels.push(frame.getContext('2d').getImageData(0, 0, size, size).data));
    mask = new Uint8ClampedArray(layerBytes * layers.length);
    framePixels.forEach(pixels => {
      for (let index = 0; index < pixels.length; index += 4) {
        if (pixels[index + 3]) mask[index + 3 + (isBody(pixels, index) ? 0 : size * size * 4)] = 255;
      }
    });
    handPixels.forEach(pixels => {
      for (let index = 3; index < pixels.length; index += 4) if (pixels[index]) {
        mask[layerBytes * 2 + index] = 255; mask[layerBytes * 3 + index] = 255;
      }
    });
    for (let index = layerBytes * 4 + 3; index < mask.length; index += 4) mask[index] = 255;
    buildPresets();
    const loaded = paintLoaded ? committed : await savedPaint;
    if (sprite !== nextSprite) return;
    committed = loaded.slice();
    paintLoaded = true;
    for (let index = 3; index < committed.length; index += 4) {
      if (!mask[index]) committed[index] = 0;
    }
    applyPaint(committed);
    ready = true;
    trigger.disabled = false;
    window.GeoMatrixLibrary?.restorePreferences(committedPreferences);
    syncRoomRoute();
  }

  function render() {
    updateOverlay(draft);
    drawEditor();
    drawPreview(previewContext, 0);
    presetButtons.forEach((button, id) => {
      const pixels = presetPaint.get(id);
      button.setAttribute('aria-pressed', String(draft.every((value, index) => value === pixels[index])));
    });
    previewFrame = -1;
    undoButton.disabled = undo.length === 0;
    redoButton.disabled = redo.length === 0;
    swatches.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.avatarColour.toLowerCase() === colourInput.value.toLowerCase())));
  }

  function pushUndo(before) {
    undo.push(before);
    if (undo.length > 32) undo.shift();
    redo = [];
  }

  function paintAt(x, y, mirroring = false) {
    const width = Number(brushInput.value);
    const radius = Math.floor(width / 2);
    const erasing = tool() === 'eraser';
    const hex = colourInput.value;
    const colour = [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16), 255];
    let changed = false;
    for (let py = y - radius; py <= y + radius; py++) {
      for (let px = x - radius; px <= x + radius; px++) {
        if (px < 0 || px >= size || py < 0 || py >= size) continue;
        const index = (py * size + px) * 4 + layerOffset();
        if (!mask[index + 3]) continue;
        const replacement = erasing ? [0, 0, 0, 0] : colour;
        for (let channel = 0; channel < 4; channel++) {
          if (draft[index + channel] !== replacement[channel]) {
            draft[index + channel] = replacement[channel];
            changed = true;
          }
        }
      }
    }
    if (document.querySelector('#avatar-mirror').checked && !mirroring) {
      changed = paintAt(63 - x, y, true) || changed;
    }
    return changed;
  }

  function position(event) {
    const rect = editor.getBoundingClientRect();
    return { x: Math.max(0, Math.min(63, Math.floor((event.clientX - rect.left) / rect.width * size))), y: Math.max(0, Math.min(63, Math.floor((event.clientY - rect.top) / rect.height * size))) };
  }

  function paintLine(from, to) {
    const steps = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y), 1);
    for (let step = 0; step <= steps; step++) {
      strokeChanged = paintAt(Math.round(from.x + (to.x - from.x) * step / steps), Math.round(from.y + (to.y - from.y) * step / steps)) || strokeChanged;
    }
    render();
  }

  function drawShape(from, to) {
    const left = Math.min(from.x, to.x), right = Math.max(from.x, to.x);
    const top = Math.min(from.y, to.y), bottom = Math.max(from.y, to.y);
    const mark = (x, y) => { strokeChanged = paintAt(Math.round(x), Math.round(y)) || strokeChanged; };
    if (tool() === 'line') { paintLine(from, to); return; }
    if (tool() === 'rectangle') {
      for (let x = left; x <= right; x++) { mark(x, top); mark(x, bottom); }
      for (let y = top; y <= bottom; y++) { mark(left, y); mark(right, y); }
    } else {
      const cx = (left + right) / 2, cy = (top + bottom) / 2;
      const rx = (right - left) / 2, ry = (bottom - top) / 2;
      for (let step = 0; step < 360; step++) {
        const angle = step * Math.PI / 180; mark(cx + rx * Math.cos(angle), cy + ry * Math.sin(angle));
      }
    }
    render();
  }

  function finishStroke() {
    if (activePointer === null) return;
    const pointer = activePointer;
    activePointer = null;
    if (strokeChanged) pushUndo(strokeBefore);
    strokeBefore = null;
    if (editor.hasPointerCapture(pointer)) editor.releasePointerCapture(pointer);
    render();
  }

  function openRoom(navigate = true) {
    if (roomOpen || !ready || window._IY3?._S05 !== 18) return;
    draft = committed.slice();
    window.GeoMatrixLibrary?.restorePreferences(committedPreferences);
    window.GeoMatrixLibrary?.showTab('paint');
    undo = [];
    redo = [];
    status.textContent = 'Choose a character or paint your own. Save avatar to keep your changes.';
    window.GeoMatrixSettings.beforeDialogOpen();
    roomOpen = true;
    room.hidden = false;
    document.body.classList.add('avatar-room-open');
    document.querySelector('#gm4html5_div_id').inert = true;
    document.querySelector('#game-ui').inert = true;
    document.querySelector('.avatar-workspace').scrollTop = 0;
    document.querySelector('.avatar-tools').scrollTop = 0;
    if (firstOpen) { zoom = Math.max(2, Math.min(6, Math.floor(viewport.clientHeight / size))); firstOpen = false; }
    setZoom(zoom, true);
    trigger.setAttribute('aria-expanded', 'true');
    if (navigate && location.hash !== '#avatar') history.pushState({ geomatrixAvatar: true }, '', '#avatar');
    render();
    document.querySelector('#avatar-close').focus({preventScroll: true});
  }

  function closeRoom(navigate = true) {
    if (!roomOpen) return;
    finishStroke();
    roomOpen = false;
    room.hidden = true;
    document.body.classList.remove('avatar-room-open');
    document.querySelector('#gm4html5_div_id').inert = false;
    document.querySelector('#game-ui').inert = false;
    trigger.setAttribute('aria-expanded', 'false');
    if (navigate && location.hash === '#avatar') {
      if (history.state?.geomatrixAvatar) history.back();
      else history.replaceState(null, '', location.pathname + location.search);
    }
    window.GeoMatrixSettings.afterDialogClose();
    trigger.focus({preventScroll: true});
  }

  function syncRoomRoute() {
    if (location.hash === '#avatar') openRoom(false);
    else closeRoom(false);
  }
  trigger.addEventListener('click', () => openRoom());
  document.querySelector('#avatar-close').addEventListener('click', () => closeRoom());
  window.addEventListener('popstate', syncRoomRoute);
  window.addEventListener('hashchange', syncRoomRoute);
  room.addEventListener('keydown', event => {
    if (event.key === 'Escape') { event.preventDefault(); closeRoom(); }
  });
  for (const name of ['touchstart', 'touchmove', 'touchend', 'keydown', 'keyup']) room.addEventListener(name, event => event.stopPropagation());
  editor.addEventListener('pointerdown', event => {
    if (activePointer !== null || (event.pointerType === 'mouse' && event.button !== 0)) return;
    event.preventDefault();
    editor.focus();
    document.querySelector('#avatar-cursor').hidden = true;
    activePointer = event.pointerId;
    strokeBefore = draft.slice();
    strokeChanged = false;
    panStart = { x: event.clientX, y: event.clientY, left: viewport.scrollLeft, top: viewport.scrollTop };
    lastPoint = position(event);
    editor.setPointerCapture(event.pointerId);
    if (tool() === 'move') return;
    if (tool() === 'picker') { pickColour(lastPoint); render(); return; }
    if (tool() === 'fill') { floodFill(lastPoint); return; }
    if (shapeTool()) { drawShape(lastPoint, lastPoint); return; }
    paintLine(lastPoint, lastPoint);
  });
  editor.addEventListener('pointermove', event => {
    if (event.pointerId !== activePointer) return;
    if (tool() === 'move') {
      viewport.scrollLeft = panStart.left - (event.clientX - panStart.x);
      viewport.scrollTop = panStart.top - (event.clientY - panStart.y);
      return;
    }
    if (tool() === 'picker' || tool() === 'fill') return;
    const point = position(event);
    if (shapeTool()) {
      draft = strokeBefore.slice(); strokeChanged = false; drawShape(lastPoint, point); return;
    }
    paintLine(lastPoint, point);
    lastPoint = point;
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) editor.addEventListener(name, finishStroke);
  editor.addEventListener('contextmenu', event => event.preventDefault());
  editor.addEventListener('keydown', event => {
    const moves = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (moves[event.key]) {
      event.preventDefault();
      cursor.x = Math.max(0, Math.min(63, cursor.x + moves[event.key][0]));
      cursor.y = Math.max(0, Math.min(63, cursor.y + moves[event.key][1]));
      const marker = document.querySelector('#avatar-cursor');
      marker.hidden = false;
      marker.style.left = `${cursor.x / size * 100}%`;
      marker.style.top = `${cursor.y / size * 100}%`;
    } else if ([' ', 'Enter'].includes(event.key)) {
      event.preventDefault();
      const before = draft.slice();
      if (tool() === 'move') return;
      if (tool() === 'picker') pickColour(cursor);
      else if (tool() === 'fill') {
        strokeChanged = false; floodFill(cursor);
        if (strokeChanged) pushUndo(before);
      } else if (paintAt(cursor.x, cursor.y)) pushUndo(before);
      render();
    }
  });
  editor.addEventListener('blur', () => { document.querySelector('#avatar-cursor').hidden = true; });
  undoButton.addEventListener('click', () => { finishStroke(); if (undo.length) { redo.push(draft.slice()); draft = undo.pop(); render(); } });
  redoButton.addEventListener('click', () => { if (redo.length) { undo.push(draft.slice()); draft = redo.pop(); render(); } });
  swatches.forEach(button => button.addEventListener('click', () => { colourInput.value = button.dataset.avatarColour; render(); }));
  colourInput.addEventListener('input', render);
  document.querySelector('#avatar-grid-toggle').addEventListener('change', event => { document.querySelector('.avatar-surface').classList.toggle('show-grid', event.target.checked); });
  function pickColour(point) {
    const colour = context.getImageData(point.x, point.y, 1, 1).data;
    if (colour[3]) colourInput.value = '#' + [...colour.slice(0, 3)].map(v => v.toString(16).padStart(2, '0')).join('');
  }

  function paintColour() {
    return [...colourInput.value.slice(1).match(/../g).map(v => parseInt(v, 16)), 255];
  }
  function floodFill(point) {
    const offset = layerOffset();
    const start = (point.y * size + point.x) * 4;
    if (!mask[offset + start + 3]) return;
    const source = layerOffset() >= layerBytes * 4 ? draft.slice(layerOffset(), layerOffset() + layerBytes) : context.getImageData(0, 0, size, size).data;
    const colour = paintColour();
    const visited = new Set(); const queue = [start / 4];
    while (queue.length) {
      const pixel = queue.pop(); if (visited.has(pixel)) continue; visited.add(pixel);
      const index = pixel * 4;
      if (!mask[offset + index + 3] || ![0, 1, 2, 3].every(c => source[index + c] === source[start + c])) continue;
      draft.set(colour, offset + index); strokeChanged = true;
      const x = pixel % size, y = Math.floor(pixel / size);
      if (x) queue.push(pixel - 1); if (x < 63) queue.push(pixel + 1);
      if (y) queue.push(pixel - size); if (y < 63) queue.push(pixel + size);
    }
    render();
  }
  document.querySelector('#avatar-fill').addEventListener('click', () => {
    finishStroke(); pushUndo(draft.slice());
    const offset = layerOffset();
    for (let index = offset; index < offset + size * size * 4; index += 4) {
      if (mask[index + 3]) draft.set(paintColour(), index);
    }
    render();
  });
  document.querySelector('#avatar-reset').addEventListener('click', () => {
    finishStroke(); pushUndo(draft.slice());
    draft.fill(0, layerOffset(), layerOffset() + size * size * 4); render();
  });
  function setZoom(value, center = false) {
    const old = zoom;
    const viewportRect = viewport.getBoundingClientRect();
    const surfaceRect = surface.getBoundingClientRect();
    const x = (viewportRect.left + viewport.clientLeft + viewport.clientWidth / 2 - surfaceRect.left) / (64 * old);
    const y = (viewportRect.top + viewport.clientTop + viewport.clientHeight / 2 - surfaceRect.top) / (64 * old);
    zoom = Math.max(2, Math.min(16, value));
    surface.style.width = surface.style.height = `${64 * zoom}px`;
    document.querySelector('#avatar-zoom').textContent = `${zoom}×`;
    viewport.scrollLeft = (center ? 0.5 : x) * 64 * zoom - viewport.clientWidth / 2;
    viewport.scrollTop = (center ? 0.5 : y) * 64 * zoom - viewport.clientHeight / 2;
    document.querySelector('#avatar-zoom-out').disabled = zoom === 2;
    document.querySelector('#avatar-zoom-in').disabled = zoom === 16;
  }
  document.querySelector('#avatar-zoom-in').addEventListener('click', () => setZoom(zoom + 2));
  document.querySelector('#avatar-zoom-out').addEventListener('click', () => setZoom(zoom - 2));
  document.querySelectorAll('[name="avatar-layer"]').forEach(input => input.addEventListener('change', () => {
    finishStroke();
    if (selectedLayer().endsWith('Hand') && !previousLayer.endsWith('Hand')) {
      bodyZoom = zoom;
      setZoom(Math.max(4, Math.min(16, Math.floor(Math.min(viewport.clientWidth, viewport.clientHeight) / 26))), true);
    } else if (!selectedLayer().endsWith('Hand') && previousLayer.endsWith('Hand')) setZoom(bodyZoom, true);
    previousLayer = selectedLayer();
    layerHelp.textContent = {
      body: 'Body paint stays behind the animated face.',
      eyes: 'Paint the face details. Their animation stays intact.',
      leftHand: 'Paint the left hand. Its movement stays intact.',
      rightHand: 'Paint the right hand independently from the left.',
      hat: 'Draw a hat near the top. The faint avatar is a guide. Eraser makes this layer transparent.',
      backItem: 'Draw an item behind your avatar. This layer has a transparent background.',
      frontItem: 'Draw glasses, a badge or another item in front of the avatar.',
      item: 'Paint a separate hat or custom item. It stays above the body and does not change collision.',
    }[selectedLayer()];
    render();
  }));
  document.querySelectorAll('[name="avatar-tool"]').forEach(input => input.addEventListener('change', () => {
    finishStroke(); editor.style.cursor = tool() === 'move' ? 'grab' : tool() === 'picker' ? 'copy' : 'crosshair';
    status.textContent = {
      brush: 'Brush: drag to paint the selected layer. Save when you are done.',
      eraser: 'Eraser: restore the original colours on the selected layer.',
      fill: 'Fill: tap an area to fill it. Fill layer colours the whole layer.',
      picker: 'Pick colour: tap the avatar to choose a colour from it.',
      move: 'Move: drag the picture around. Choose Brush to paint again.',
      line: 'Line: drag from the start to the end of your line.',
      rectangle: 'Rectangle: drag between opposite corners to draw a box.',
      ellipse: 'Circle: drag to draw a circle or oval.',
    }[tool()];
  }));
  function snapshot() {
    const savedLayers = {};
    layers.forEach((key, index) => {
      overlayContext.putImageData(new ImageData(draft.slice(index * layerBytes, (index + 1) * layerBytes), size, size), 0, 0);
      savedLayers[key] = overlayCanvas.toDataURL('image/png');
    });
    return {version:4, width:size, height:size, layers:savedLayers, ...window.GeoMatrixLibrary?.getPreferences()};
  }
  function saveAvatar() {
    finishStroke();
    const saved = snapshot();
    try { localStorage.setItem(storageKey, JSON.stringify(saved)); }
    catch { status.textContent = 'Browser storage is full. Your saved avatar has not been replaced.'; return false; }
    try { applyPaint(draft); }
    catch { status.textContent = 'The design was saved but could not be applied. Reload the game to try again.'; return false; }
    committed = draft.slice(); committedPreferences = saved;
    status.textContent = 'Avatar saved! Back to menu when you are ready to play.';
    return true;
  }
  document.querySelector('#avatar-save').addEventListener('click', saveAvatar);

  room.addEventListener('keydown', event => {
    if (!(event.ctrlKey || event.metaKey) || !['z', 'y'].includes(event.key.toLowerCase())) return;
    event.preventDefault();
    if (event.key.toLowerCase() === 'y' || event.shiftKey) redoButton.click();
    else undoButton.click();
  });

  // The 3D avatar uses the same committed pixels as the editor. Face pixels
  // belong to its front surface; the back is filled with the painted body colour.
  function getWorldAppearance(frame = 0) {
    if (!ready || !framePixels.length) return null;
    frame = Math.abs(Math.floor(frame)) % framePixels.length;
    if (worldFrames.has(frame)) return worldFrames.get(frame);
    const original = framePixels[frame], front = original.slice(), back = original.slice();
    const counts = new Map();
    for (let i = 0; i < original.length; i += 4) if (original[i+3] && isBody(original,i)) {
      const col = committed[i+3] ? [...committed.subarray(i,i+3)] : [...original.subarray(i,i+3)];
      const key = col.join(',');counts.set(key,(counts.get(key)||0)+1);
    }
    const bodyColour = [...counts].sort((a,b)=>b[1]-a[1])[0]?.[0].split(',').map(Number) || [0,174,240];
    for (let i = 0; i < original.length; i += 4) {
      if (!original[i+3]) continue;
      const body = isBody(original,i),offset = body ? 0 : layerBytes;
      if (committed[offset+i+3]) front.set(committed.subarray(offset+i,offset+i+3),i);
      back.set(body ? front.subarray(i,i+3) : bodyColour,i);
    }
    const hand = side => {
      const result = handPixels[frame % handPixels.length].slice();
      for(let i=0;i<result.length;i+=4) if(result[i+3] && committed[side*layerBytes+i+3]) result.set(committed.subarray(side*layerBytes+i,side*layerBytes+i+3),i);
      return result;
    };
    const appearance = {revision:appearanceRevision,frame,width:size,height:size,front,back,
      leftHand:hand(2),rightHand:hand(3),hat:committed.slice(4*layerBytes,5*layerBytes),
      backItem:committed.slice(5*layerBytes,6*layerBytes),frontItem:committed.slice(6*layerBytes,7*layerBytes)};
    worldFrames.set(frame,appearance);return appearance;
  }

  window.GeoMatrixAvatar = {
    isOpen: () => roomOpen,
    snapshot, save: saveAvatar,
    getWorldAppearance,
    getEquippedPreferences: () => ({emote:committedPreferences.emote, animation:committedPreferences.animation}),
    async load(saved) {
      const pixels = await decodeSnapshot(saved);
      if (!roomOpen) return false;
      finishStroke(); pushUndo(draft.slice()); draft = pixels;
      window.GeoMatrixLibrary?.restorePreferences(saved); render(); return true;
    },
    layerNames: layers.slice(),
    async drawSnapshot(saved, canvas) { drawPreview(canvas.getContext('2d'), 0, await decodeSnapshot(saved)); },
    thumbnail() { const c=document.createElement('canvas');c.width=96;c.height=72;drawPreview(c.getContext('2d'),0);return c.toDataURL(); },
    playEmote: () => window.GeoMatrixLibrary?.playEmote(),
    drawHand(instance, side) {
      const asset = renderAssets.get(side === 'left' ? 2 : 3);
      if (!ready || !asset) { window._W64(instance); return; }
      const pose = window.GeoMatrixLibrary?.getPose(false)?.[side] || {};
      asset.renderer._rw4(0, instance.x + (pose.x || 0), instance.y + (pose.y || 0), instance._274, instance._V84, instance._C64 + (pose.angle || 0), instance._V64, instance._U64);
    },
    drawPlayer(instance) {
      if (!ready) { window._W64(instance); return; }
      const pose = window.GeoMatrixLibrary?.getPose(false) || {};
      const x = instance.x, y = instance.y + (pose.y || 0), sx = instance._274 * (pose.scale || 1), sy = instance._V84 * (pose.scale || 1), angle = instance._C64 + (pose.angle || 0);
      const drawItem = index => {
        const asset = renderAssets.get(index);
        if (asset?.painted) asset.renderer._rw4(0, x, y, sx, sy, angle, instance._V64, instance._U64);
      };
      drawItem(5);
      window._g34(instance, instance._bY3, instance._U84, x, y, sx, sy, angle, instance._V64, instance._U64);
      drawItem(6); drawItem(4);
    },
    addItem(kind) {
      finishStroke(); pushUndo(draft.slice());
      const index = kind === 'wings' ? 5 : kind === 'glasses' ? 6 : 4;
      draft.fill(0, index * layerBytes, (index + 1) * layerBytes);
      const mark = (x,y,colour) => { if(x>=0&&x<64&&y>=0&&y<64) draft.set(colour, index * layerBytes + (y*64+x)*4); };
      for(let y=0;y<64;y++) for(let x=0;x<64;x++) {
        if(kind==='crown' && ((y>=15&&y<=20&&x>=10&&x<=53)||(y>=5&&y<15&&((x>=10&&x<=17)||(x>=28&&x<=35)||(x>=46&&x<=53))))) mark(x,y,[255,216,74,255]);
        if(kind==='cap' && ((y>=5&&y<=17&&x>=16&&x<=48)||(y>=17&&y<=21&&x>=9&&x<=55))) mark(x,y,[255,102,156,255]);
        const lens = y>=23&&y<=37&&((x>=13&&x<=28&&(x<16||x>25||y<26||y>34))||(x>=35&&x<=50&&(x<38||x>47||y<26||y>34)));
        if(kind==='glasses' && (lens || (y>=28&&y<=30&&x>=27&&x<=36))) mark(x,y,[21,33,50,255]);
        if(kind==='wings' && y>=20&&y<=48&&(x<16||x>47)&&Math.abs(y-34)<(x<16?16-x:x-47)) mark(x,y,[245,255,249,255]);
      }
      const input = document.querySelector(`[name="avatar-layer"][value="${layers[index]}"]`); input.checked = true; input.dispatchEvent(new Event('change'));
      status.textContent = 'Your item has its own layer. Paint it, erase it or reset it without changing the avatar.';
      render();
    },
  };
  function update() {
    if (window._WL7 === 3 && window._Dt4) {
      const next = window._Dt4._Et4(88);
      if (next && next !== sprite) initialize(next).catch(() => { status.textContent = 'Avatar artwork could not be loaded.'; });
      if (ready && roomOpen) {
        const frame = Math.floor(performance.now() / 160) % baseFrames.length;
        drawPreview(previewContext, frame);
        const emotePreview = document.querySelector('#avatar-emote-preview');
        if (emotePreview) drawPreview(emotePreview.getContext('2d'), frame);
        previewFrame = frame;
      }
    }
    requestAnimationFrame(update);
  }
  requestAnimationFrame(update);
})();
