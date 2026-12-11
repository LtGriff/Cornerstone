// Afterglow (opt-in with ?glow). Adds the glow behind the wall, a bold accent color you can pick,
// a wall that tilts toward your mouse or finger, a drop-in when a new wall appears, and a glow
// option for phone wallpapers. It only reads the existing page and adds to it, so nothing about
// how the editor works changes, and without ?glow none of this runs.
(function () {
  'use strict';
  const root = document.documentElement;
  if (!root.classList.contains('glow') || window.CornerstoneGlow) return;
  const $ = id => document.getElementById(id);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const store = {
    get(key, fallback) { try { return localStorage.getItem(key) ?? fallback; } catch (_) { return fallback; } },
    set(key, value) { try { localStorage.setItem(key, value); } catch (_) {} }
  };

  // ---------- bold accent ----------
  const ACCENTS = [['Orange', '#ff6a1f'], ['Pink', '#ff2e63'], ['Mint', '#2ee6a6'], ['Blue', '#5b8cff']];
  let accent = store.get('cornerstone-glow-accent', ACCENTS[0][1]);
  if (!ACCENTS.some(([, hex]) => hex === accent)) accent = ACCENTS[0][1];
  root.style.setProperty('--glow-accent', accent);
  function buildAccentPicker() {
    const scroll = $('panelScroll');
    if (!scroll || scroll.querySelector('.glow-accent')) return;
    const box = document.createElement('div');
    box.className = 'glow-accent';
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'Accent color');
    box.innerHTML = '<span>Accent</span><div>' + ACCENTS.map(([name, hex]) =>
      `<button type="button" data-hex="${hex}" style="--sw:${hex}" aria-label="${name}" title="${name}" aria-pressed="${hex === accent}"></button>`).join('') + '</div>';
    box.addEventListener('click', event => {
      const button = event.target.closest('button[data-hex]');
      if (!button) return;
      accent = button.dataset.hex;
      root.style.setProperty('--glow-accent', accent);
      store.set('cornerstone-glow-accent', accent);
      box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
    });
    scroll.prepend(box);
  }
  buildAccentPicker();

  // ---------- the glow behind the wall uses the wall's own corner colors ----------
  const screen = $('screen'), shell = $('screenShell'), grid = $('grid');
  if (!screen || !shell || !grid) return;
  function syncGlowColors() {
    for (const key of ['a', 'b', 'c', 'd']) {
      const color = screen.style.getPropertyValue(`--bleed-${key}`);
      if (color) shell.style.setProperty(`--glow-${key}`, color);
    }
  }
  syncGlowColors();
  new MutationObserver(syncGlowColors).observe(screen, { attributes: true, attributeFilter: ['style'] });

  // ---------- the wall follows your hand ----------
  const finePointer = matchMedia('(pointer: fine)');
  const fullscreen = () => !!document.fullscreenElement || root.classList.contains('pseudo-fs');
  const busy = () => reduce.matches || fullscreen() || document.body.classList.contains('onboarding')
    || document.body.classList.contains('wallpaper-mode') || grid.classList.contains('is-dragging') || !!document.querySelector('dialog[open]');
  let target = null, frame = 0, held = false, touchId = null;
  function apply() {
    frame = 0;
    if (!target || busy()) {
      shell.style.transform = '';
      shell.style.removeProperty('--glow-x'); shell.style.removeProperty('--glow-y');
      shell.classList.remove('is-tilting');
      return;
    }
    const { rx, ry } = target;
    shell.classList.add('is-tilting');
    shell.style.transform = `perspective(1600px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    shell.style.setProperty('--glow-x', `${(-ry * 3).toFixed(1)}px`);
    shell.style.setProperty('--glow-y', `${(rx * 3).toFixed(1)}px`);
  }
  function aim(x, y, strength) {
    const box = shell.getBoundingClientRect();
    if (!box.width) return;
    const dx = Math.max(-1, Math.min(1, (x - (box.left + box.width / 2)) / (box.width / 2)));
    const dy = Math.max(-1, Math.min(1, (y - (box.top + box.height / 2)) / (box.height / 2)));
    target = { rx: -dy * 5 * strength, ry: dx * 7 * strength };
    if (!frame) frame = requestAnimationFrame(apply);
  }
  function rest() {
    target = null;
    shell.classList.remove('is-tilting');
    if (!frame) frame = requestAnimationFrame(apply);
  }
  // mouse: the wall leans toward the pointer, and holds still while a button is down so clicks and drags land where they look
  document.addEventListener('pointermove', event => {
    if (event.pointerType === 'mouse' && finePointer.matches) { if (!held) aim(event.clientX, event.clientY, 1); }
    else if (event.pointerType === 'touch' && event.pointerId === touchId) aim(event.clientX, event.clientY, .7);
  }, { passive: true });
  document.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse') held = true;
    else if (event.pointerType === 'touch' && touchId === null && screen.contains(event.target)) touchId = event.pointerId;
  }, { passive: true });
  const release = event => {
    if (event.pointerType === 'mouse') held = false;
    else if (event.pointerId === touchId) { touchId = null; rest(); }
  };
  document.addEventListener('pointerup', release, { passive: true });
  document.addEventListener('pointercancel', release, { passive: true });
  document.documentElement.addEventListener('mouseleave', rest);
  window.addEventListener('blur', rest);
  document.addEventListener('fullscreenchange', rest);

  // ---------- glowing drop-in when a new wall appears ----------
  let lastPlayed = null;
  const wallKey = () => [...grid.children].map(tile => tile.dataset.albumId || tile.dataset.index).join('|');
  function dropIn() {
    if (reduce.matches || document.body.classList.contains('onboarding') || document.body.classList.contains('wallpaper-mode')) return;
    const tiles = [...grid.children];
    if (!tiles.length || typeof tiles[0].animate !== 'function') return;
    const key = wallKey();
    if (lastPlayed !== null) {
      const before = new Set(lastPlayed.split('|')), now = key.split('|');
      const fresh = now.filter(id => !before.has(id)).length;
      if (fresh < now.length / 2) { lastPlayed = key; return; } // a swap, resize or reshuffle: no show
    }
    lastPlayed = key;
    const cols = parseInt(grid.style.getPropertyValue('--columns'), 10) || 1;
    root.classList.add('glow-dim');
    requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => root.classList.remove('glow-dim'), 450)));
    let corner = 0;
    tiles.forEach((tile, index) => {
      if (tile.classList.contains('cornerstone')) {
        tile.animate([
          { opacity: 0, transform: 'translateY(-28px) scale(1.14)' },
          { opacity: 1, transform: 'translateY(2px) scale(.99)', offset: .7 },
          { opacity: 1, transform: 'none' }
        ], { duration: 560, delay: 120 * corner++, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
      } else {
        const r = Math.floor(index / cols), c = index % cols;
        tile.animate([
          { opacity: 0, transform: 'translateY(14px) scale(.86)' },
          { opacity: 1, transform: 'none' }
        ], { duration: 420, delay: 650 + (r + c) * 45, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
      }
    });
  }
  new MutationObserver(() => dropIn()).observe(grid, { childList: true });
  new MutationObserver(() => { if (!document.body.classList.contains('onboarding')) dropIn(); })
    .observe(document.body, { attributes: true, attributeFilter: ['class'] });
  dropIn();

  // ---------- glow in wallpapers ----------
  const glowWallpapers = () => store.get('cornerstone-glow-wallpaper', 'on') !== 'off';
  // Takes the finished wallpaper and floats it in its own light: a soft color field made from the
  // wallpaper itself, with the whole wall (every corner intact) scaled down in the middle.
  function wallpaper(canvas) {
    if (!glowWallpapers()) return;
    const W = canvas.width, H = canvas.height;
    const copy = document.createElement('canvas');
    copy.width = W; copy.height = H;
    copy.getContext('2d').drawImage(canvas, 0, 0);
    const steps = [[12, Math.max(1, Math.round(12 * H / W))], [96, Math.max(1, Math.round(96 * H / W))]];
    let source = copy;
    for (const [w, h] of steps) {
      const small = document.createElement('canvas');
      small.width = w; small.height = h;
      const g = small.getContext('2d');
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      g.drawImage(source, 0, 0, w, h);
      source = small;
    }
    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.fillStyle = '#07070a';
    ctx.fillRect(0, 0, W, H);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    if ('filter' in ctx) ctx.filter = `blur(${Math.round(Math.min(W, H) * .03)}px) saturate(1.5)`;
    ctx.globalAlpha = .85;
    ctx.drawImage(source, -W * .05, -H * .05, W * 1.1, H * 1.1);
    ctx.restore();
    const scale = .86, w = W * scale, h = H * scale, x = (W - w) / 2, y = (H - h) / 2, radius = Math.min(W, H) * .03;
    const rounded = () => { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, radius); else ctx.rect(x, y, w, h); };
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.55)';
    ctx.shadowBlur = Math.min(W, H) * .05;
    ctx.shadowOffsetY = Math.min(W, H) * .015;
    ctx.fillStyle = '#07070a';
    rounded(); ctx.fill();
    ctx.restore();
    ctx.save();
    rounded(); ctx.clip();
    ctx.drawImage(copy, x, y, w, h);
    ctx.restore();
  }

  // the on/off switch sits on the first screen of the phone wallpaper picker
  function addSwitch(dialog) {
    if (!dialog.querySelector('[data-os]') || dialog.querySelector('.glow-switch')) return;
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'glow-switch';
    toggle.setAttribute('role', 'switch');
    toggle.setAttribute('aria-checked', String(glowWallpapers()));
    toggle.innerHTML = '<span>Glow around the wall</span><i aria-hidden="true"></i>';
    toggle.addEventListener('click', event => {
      event.stopPropagation();
      const on = toggle.getAttribute('aria-checked') !== 'true';
      toggle.setAttribute('aria-checked', String(on));
      store.set('cornerstone-glow-wallpaper', on ? 'on' : 'off');
    });
    const pills = dialog.querySelector('.pp-pills');
    pills ? pills.before(toggle) : dialog.append(toggle);
  }
  const picker = document.querySelector('dialog.phone-picker[aria-label="Save phone wallpaper"]');
  if (picker) { addSwitch(picker); new MutationObserver(() => addSwitch(picker)).observe(picker, { childList: true }); }

  window.CornerstoneGlow = { wallpaper };
})();
