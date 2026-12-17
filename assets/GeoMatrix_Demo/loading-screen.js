(() => {
  const screen = document.querySelector('#game-loader');
  if (location.protocol === 'file:') {
    screen.hidden = true;
    return;
  }

  const progress = document.querySelector('#loader-progress');
  const fill = document.querySelector('#loader-fill');
  const percent = document.querySelector('#loader-percent');
  const status = document.querySelector('#loader-status');
  const tip = document.querySelector('#loader-tip');
  const retry = document.querySelector('#loader-retry');
  let stopped = false;
  let lastPercent = 0;
  const started = performance.now();

  retry.addEventListener('click', () => location.reload());

  function update(value) {
    lastPercent = Math.max(lastPercent, value);
    progress.setAttribute('aria-valuenow', String(lastPercent));
    fill.style.width = `${lastPercent}%`;
    percent.textContent = `${lastPercent}%`;
  }

  function fail() {
    if (stopped || screen.hidden) return;
    stopped = true;
    status.textContent = 'Loading interrupted';
    tip.textContent = 'The game could not load. Check your connection and try again.';
    retry.hidden = false;
  }

  window.addEventListener('error', (event) => {
    if (event instanceof ErrorEvent || event.target instanceof HTMLScriptElement) fail();
  }, true);

  function watchLoading() {
    if (stopped) return;
    // These are the asset counters and startup state provided by this GameMaker export.
    if (window._SU4 > 0) {
      update(Math.min(99, Math.floor(window._7n3 / window._SU4 * 100)));
      status.textContent = lastPercent < 80 ? 'Loading the world' : 'Preparing your adventure';
    }
    if (window._oW5 === 3) {
      update(100);
      status.textContent = 'Ready to play';
      stopped = true;
      // Give the runner a frame to draw the menu before revealing it.
      requestAnimationFrame(() => requestAnimationFrame(() => {
        screen.classList.add('is-complete');
        setTimeout(() => { screen.hidden = true; }, 450);
      }));
      return;
    }
    if (performance.now() - started > 30000) {
      tip.textContent = 'Still loading. Larger worlds can take a little longer on a slow connection.';
    }
    requestAnimationFrame(watchLoading);
  }

  requestAnimationFrame(watchLoading);
})();
