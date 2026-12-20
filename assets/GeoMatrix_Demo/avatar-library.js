(() => {
  if (location.protocol === 'file:') return;
  const storageKey = 'geomatrix_avatar_slots';
  const emotes = ['wave', 'dance', 'jump', 'spin', 'heart'];
  const animations = ['still', 'breathe', 'hover'];
  const status = document.querySelector('#avatar-status');
  const room = document.querySelector('#game-avatar');
  const extras = document.querySelector('.avatar-extras');
  const wardrobe = document.querySelector('.avatar-slots');
  const emotePanel = document.querySelector('.avatar-emotes');
  const list = document.querySelector('#avatar-save-slots');
  const confirmation = document.querySelector('#avatar-replace-confirm');
  let selectedEmote = 'wave', selectedAnimation = 'still';
  let slots = [], activeSlot = null, pending = null, deleted = null;
  let playing = null, previewing = null, lastTime = performance.now(), idleTime = 0;
  let loadGeneration = 0;
  const api = () => window.GeoMatrixAvatar;
  const nameOf = value => typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 32) || 'My avatar' : 'My avatar';
  function validThumbnail(value) {
    if (typeof value !== 'string' || value.length >= 80000 || !/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]*$/.test(value)) return false;
    try { const header=Uint8Array.from(atob(value.slice(22,54)),byte=>byte.charCodeAt(0)); const view=new DataView(header.buffer); return header.length>=24&&view.getUint32(16)===96&&view.getUint32(20)===72; } catch { return false; }
  }
  const validSnapshot = value => value && typeof value === 'object' && value.width === 64 && value.height === 64 && [1,2,3,4].includes(value.version);
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw && raw.length <= 9000000) {
      const saved = JSON.parse(raw);
      const candidates = Array.isArray(saved) ? saved : saved?.slots;
      if (Array.isArray(candidates)) slots = candidates.slice(0, 12).filter(slot => validSnapshot(slot?.data || slot?.snapshot || slot)).map((slot, i) => ({
        id: typeof slot.id === 'string' && /^[a-zA-Z0-9-]{1,80}$/.test(slot.id) ? slot.id : `legacy-${i}`,
        name: nameOf(slot.name || `Avatar ${i + 1}`), data: slot.data || slot.snapshot || slot,
        thumbnail: validThumbnail(slot.thumbnail) ? slot.thumbnail : null,
      }));
    }
  } catch {}
  function persist(next) {
    try { localStorage.setItem(storageKey, JSON.stringify({version:1, slots:next})); slots = next; return true; }
    catch { status.textContent = 'Browser storage is full. Your saved avatars have not been replaced.'; return false; }
  }
  const nav = document.createElement('nav'); nav.className = 'avatar-room-tabs'; nav.setAttribute('aria-label', 'Avatar room areas');
  room.insertBefore(nav, document.querySelector('.avatar-characters'));
  for (const [id, label] of [['paint','Paint'], ['wardrobe','Saved avatars'], ['emotes','Animations & emotes']]) {
    const button = document.createElement('button'); button.type = 'button'; button.className = 'avatar-small-button'; button.dataset.avatarTab = id; button.textContent = label;
    button.addEventListener('click', () => showTab(id)); nav.append(button);
  }
  function showTab(tab) {
    if (!['paint','wardrobe','emotes'].includes(tab)) tab = 'paint';
    document.querySelector('.avatar-characters').hidden = tab !== 'paint';
    document.querySelector('.avatar-workspace').hidden = tab !== 'paint';
    extras.hidden = tab === 'paint'; wardrobe.hidden = tab !== 'wardrobe'; emotePanel.hidden = tab !== 'emotes';
    nav.querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.avatarTab === tab)));
    if (tab === 'wardrobe') renderSlots();
  }
  const nameLabel = document.createElement('label'); nameLabel.textContent = 'Avatar name'; nameLabel.htmlFor = 'avatar-slot-name';
  const nameInput = document.createElement('input'); nameInput.id = 'avatar-slot-name'; nameInput.maxLength = 32; nameInput.value = 'My avatar'; nameInput.autocomplete = 'off';
  const saveNew = document.createElement('button'); saveNew.id = 'avatar-slot-save'; saveNew.type = 'button'; saveNew.className = 'avatar-small-button'; saveNew.textContent = 'Save as new avatar';
  const restore = document.createElement('button'); restore.type = 'button'; restore.className = 'avatar-small-button'; restore.textContent = 'Undo delete'; restore.hidden = true;
  wardrobe.insertBefore(nameLabel, list); wardrobe.insertBefore(nameInput, list); wardrobe.insertBefore(saveNew, list); wardrobe.insertBefore(restore, list);
  document.querySelector('#avatar-new').addEventListener('click', async () => {
    if (await api().load({version:4, width:64, height:64, layers:{}})) {
      activeSlot = null; nameInput.value = 'My avatar'; showTab('paint'); status.textContent = 'New avatar. Paint it, then save a copy in Saved avatars.';
    }
  });
  saveNew.addEventListener('click', () => {
    if (slots.length >= 12) { status.textContent = 'All 12 places are used. Replace a saved avatar or delete one first.'; return; }
    const id = window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const entry = {id, name:nameOf(nameInput.value), data:api().snapshot(), thumbnail:api().thumbnail()};
    if (persist([...slots, entry])) { activeSlot = id; renderSlots(); status.textContent = `${entry.name} saved in Saved avatars.`; }
  });
  restore.addEventListener('click', () => {
    if (deleted && slots.length < 12 && persist([...slots, deleted])) { deleted = null; restore.hidden = true; renderSlots(); }
  });
  function renderSlots() {
    list.replaceChildren();
    if (!slots.length) { const text = document.createElement('p'); text.textContent = 'No saved avatars yet. Give your design a name and save a new avatar.'; list.append(text); }
    slots.forEach(slot => {
      const card = document.createElement('article'); card.className = 'avatar-saved-card'; card.dataset.slot = slot.id;
      const img = new Image(); img.width = 96; img.height = 72; img.alt = ''; if (slot.thumbnail) img.src = slot.thumbnail;
      const title = document.createElement('h3'); title.textContent = slot.name;
      card.append(img, title);
      function action(text, fn) { const button = document.createElement('button'); button.type = 'button'; button.className = 'avatar-small-button'; button.textContent = text; button.addEventListener('click', fn); card.append(button); return button; }
      action('Use avatar', async () => {
        const generation = ++loadGeneration;
        if (!await api().load(slot.data) || generation !== loadGeneration) return;
        if (api().save()) { activeSlot = slot.id; nameInput.value = slot.name; renderSlots(); status.textContent = `${slot.name} equipped. Open Paint to customise it.`; }
      });
      action('Replace with this design', () => requestReplace(slot));
      const remove = action('Delete', () => {
        if (remove.dataset.confirm !== 'yes') { remove.dataset.confirm = 'yes'; remove.textContent = 'Delete this avatar?'; return; }
        if (persist(slots.filter(item => item.id !== slot.id))) { deleted = slot; restore.hidden = false; if (activeSlot === slot.id) activeSlot = null; renderSlots(); }
      });
      if (slot.id === activeSlot) card.classList.add('is-equipped');
      list.append(card);
    });
  }
  async function requestReplace(slot, equip = false) {
    pending = {slot, data:api().snapshot(), thumbnail:api().thumbnail(), equip};
    document.querySelector('#avatar-confirm-slot').textContent = slot.name;
    await api().drawSnapshot(slot.data, document.querySelector('#avatar-compare-before'));
    await api().drawSnapshot(pending.data, document.querySelector('#avatar-compare-after'));
    if (!api().isOpen()) { pending = null; return; }
    confirmation.hidden = false; room.inert = true; document.querySelector('#avatar-replace-cancel').focus();
  }
  function closeConfirmation() { confirmation.hidden = true; room.inert = false; pending = null; document.querySelector('#avatar-save').focus(); }
  document.querySelector('#avatar-replace-cancel').addEventListener('click', closeConfirmation);
  document.querySelector('#avatar-replace-accept').addEventListener('click', () => {
    if (!pending) return;
    const {slot, data, thumbnail, equip} = pending;
    if (persist(slots.map(item => item.id === slot.id ? {...slot, data, thumbnail, name:nameOf(nameInput.value)} : item))) {
      closeConfirmation(); renderSlots(); status.textContent = 'Saved avatar replaced.'; if (equip) api().save();
    }
  });
  confirmation.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.key === 'Escape') { event.preventDefault(); closeConfirmation(); }
    if (event.key === 'Tab') {
      const buttons = [...confirmation.querySelectorAll('button')]; const first = buttons[0], last = buttons[buttons.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  });
  document.querySelector('#avatar-save').addEventListener('click', event => {
    const slot = slots.find(item => item.id === activeSlot);
    if (slot && JSON.stringify(slot.data) !== JSON.stringify(api().snapshot())) { event.preventDefault(); event.stopImmediatePropagation(); requestReplace(slot, true); }
  }, true);
  const animationLabel = document.createElement('label'); animationLabel.textContent = 'Idle animation'; animationLabel.htmlFor = 'avatar-animation';
  const animation = document.createElement('select'); animation.id = 'avatar-animation';
  for (const [id,label] of [['still','Still'],['breathe','Breathe'],['hover','Hover']]) { const option = document.createElement('option'); option.value = id; option.textContent = label; animation.append(option); }
  animation.addEventListener('change', () => { selectedAnimation = animation.value; });
  const help = document.createElement('p'); help.textContent = 'Choose an emote to preview it. Save avatar, then press Y during play to perform it. These animations only change how your avatar looks.';
  const canvas = document.createElement('canvas'); canvas.id = 'avatar-emote-preview'; canvas.width = 96; canvas.height = 72;
  emotePanel.append(animationLabel, animation, help, canvas);
  function restorePreferences(saved = {}) {
    selectedEmote = emotes.includes(saved.emote) ? saved.emote : 'wave';
    selectedAnimation = animations.includes(saved.animation) ? saved.animation : 'still'; animation.value = selectedAnimation;
    document.querySelectorAll('[data-emote]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.emote === selectedEmote)));
  }
  document.querySelectorAll('[data-emote]').forEach(button => button.addEventListener('click', () => {
    selectedEmote = button.dataset.emote; document.querySelectorAll('[data-emote]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    previewing = {type:selectedEmote, elapsed:0};
  }));
  document.querySelector('#avatar-item-add').addEventListener('click', () => api().addItem(document.querySelector('#avatar-item-template').value));
  const gameButton = document.querySelector('#emote-game-trigger');
  gameButton.addEventListener('click', playEmote);
  function playEmote() {
    const player = window.GeoMatrixSettings?.getPlayer();
    if (!player || window.GeoMatrixSettings.isOpen()) return false;
    const equipped = api().getEquippedPreferences();
    playing = {type:emotes.includes(equipped.emote) ? equipped.emote : 'wave', elapsed:0, room:window._IY3._S05, player}; return true;
  }
  function getPose(preview = false) {
    const active = preview ? previewing : playing;
    const pose = {y:0, angle:0, scale:1, left:{}, right:{}};
    const time = idleTime / 1000;
    const idle = preview ? selectedAnimation : api()?.getEquippedPreferences().animation;
    if (idle === 'breathe') pose.scale = 1 + Math.sin(time * 3) * 0.035;
    if (idle === 'hover') pose.y = Math.sin(time * 3) * 4;
    if (!active) return pose;
    const phase = active.elapsed / 1800, wave = Math.sin(phase * Math.PI * 8);
    if (active.type === 'wave') pose.right = {y:-25, angle:wave * 35};
    if (active.type === 'dance') { pose.y -= Math.abs(wave) * 5; pose.angle = wave * 8; pose.left.y = wave * 12; pose.right.y = -wave * 12; }
    if (active.type === 'jump') { pose.y -= Math.abs(Math.sin(phase * Math.PI * 3)) * 12; pose.left.y = pose.y; pose.right.y = pose.y; }
    if (active.type === 'spin') pose.angle = phase * 720;
    if (active.type === 'heart') { pose.scale = 1 + Math.abs(wave) * 0.12; pose.left = {x:16,y:-16}; pose.right = {x:-16,y:-16}; }
    return pose;
  }
  window.GeoMatrixLibrary = {showTab, restorePreferences, getPreferences:() => ({emote:selectedEmote, animation:selectedAnimation}), getPose, playEmote, isEmoting:() => Boolean(playing)};
  function tick(now) {
    const delta = document.hidden ? 0 : Math.max(0, Math.min(250, now - lastTime)); lastTime = now;
    const player = window.GeoMatrixSettings?.getPlayer();
    const paused = window.GeoMatrixSettings?.isOpen();
    gameButton.hidden = !player || paused;
    if (!paused || api()?.isOpen()) idleTime += delta;
    if (previewing) { previewing.elapsed += delta; if (previewing.elapsed >= 1800) previewing = null; }
    if (playing) {
      if (!player || player !== playing.player || window._IY3._S05 !== playing.room) playing = null;
      else if (!paused) { playing.elapsed += delta; if (playing.elapsed >= 1800) playing = null; }
    }
    if (!api()?.isOpen() && !confirmation.hidden) closeConfirmation();
    requestAnimationFrame(tick);
  }
  showTab('paint'); renderSlots(); requestAnimationFrame(tick);
})();
