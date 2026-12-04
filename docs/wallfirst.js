// Wall-first layout (opt-in with ?new). Builds the floating bar and wires it to the existing controls.
// It only clicks existing buttons, so nothing about how the editor works changes.
(function () {
  'use strict';
  const root = document.documentElement;
  if (!root.classList.contains('wf') || document.getElementById('wfBar')) return;
  const $ = id => document.getElementById(id);
  const svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ICON = {
    albums: svg('<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><circle cx="12" cy="12" r="3.5"/>'),
    style: svg('<path d="M4 8h9M17 8h3M4 16h3M11 16h9"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/>'),
    share: svg('<path d="M12 15V4M8 8l4-4 4 4M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/>'),
    more: svg('<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>'),
    full: svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>')
  };
  const bar = document.createElement('nav');
  bar.id = 'wfBar'; bar.setAttribute('aria-label', 'Wall controls');
  const item = (id, label, icon, cls) => `<button type="button" id="${id}" class="${cls || ''}">${icon}<span>${label}</span></button>`;
  bar.innerHTML = item('wfAlbums', 'Albums', ICON.albums) + item('wfStyle', 'Style', ICON.style) + item('wfShare', 'Share', ICON.share)
    + item('wfMore', 'More', ICON.more) + '<i class="wf-sep" aria-hidden="true"></i>' + item('wfFull', 'Full screen', ICON.full, 'wf-primary');
  document.body.append(bar);
  const style = $('wfStyle'), more = $('wfMore');
  style.setAttribute('aria-expanded', 'false'); more.setAttribute('aria-expanded', 'false');

  function close() {
    root.classList.remove('wf-style', 'wf-more');
    style.setAttribute('aria-expanded', 'false'); more.setAttribute('aria-expanded', 'false');
  }
  function toggle(which, button) {
    const open = !root.classList.contains(which);
    close();
    if (open) {
      const box = button.getBoundingClientRect();
      root.style.setProperty('--wf-ax', Math.round(box.left + box.width / 2) + 'px');
      root.classList.add(which); button.setAttribute('aria-expanded', 'true');
    }
  }
  style.addEventListener('click', () => toggle('wf-style', style));
  more.addEventListener('click', () => toggle('wf-more', more));
  $('wfAlbums').addEventListener('click', () => {
    close();
    const albums = document.querySelector('#fillChoices [data-mode="albums"]');
    if (albums && albums.getAttribute('aria-pressed') !== 'true') albums.click();
    $('chooseAlbums')?.click();
  });
  $('wfShare').addEventListener('click', () => { close(); $('shareWall')?.click(); });
  $('wfFull').addEventListener('click', () => { close(); $('fullscreen')?.click(); });

  // preview shape lives in the More menu now that the toolbar above the wall is gone
  const actions = document.querySelector('.app .controls > .actions');
  if (actions) {
    const shape = document.createElement('button');
    shape.type = 'button'; shape.className = 'action'; shape.id = 'wfShape';
    const label = () => { shape.textContent = $('phoneView')?.getAttribute('aria-pressed') === 'true' ? 'Preview: phone' : 'Preview: desktop'; };
    label();
    shape.addEventListener('click', () => { ($('phoneView')?.getAttribute('aria-pressed') === 'true' ? $('desktopView') : $('phoneView'))?.click(); label(); });
    actions.append(shape);
  }

  // close popovers on outside click or Escape, but never when a dialog or the full-screen wall is open
  document.addEventListener('pointerdown', event => {
    if (!root.classList.contains('wf-style') && !root.classList.contains('wf-more')) return;
    if (event.target.closest('#wfBar, #panelScroll, .app .controls > .actions')) return;
    close();
  });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') close(); });
})();
