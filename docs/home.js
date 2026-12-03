// Home screen backdrop: a soft wall of real album covers. New visitors see a random mix from the catalog;
// anyone who already made a wall sees their own albums. Falls back to the colored tiles if anything fails.
(function () {
  const shuffle = list => { for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list; };
  let used = null; // 'mine' | 'catalog' once painted

  async function catalogCovers() {
    try {
      const response = await fetch('catalog.json');
      if (!response.ok) return [];
      const catalog = await response.json();
      const urls = [];
      for (const genre of Object.values(catalog.genres || {})) for (const list of Object.values(genre.years || {})) for (const entry of list) if (entry.thumb) urls.push(entry.thumb);
      return shuffle([...new Set(urls)]).slice(0, 90);
    } catch (_) { return []; }
  }
  const wallCovers = albums => [...new Set((albums || []).map(album => album && (album.localThumb || album.thumb || album.art)).filter(Boolean))];
  const tileSize = () => (innerWidth < 600 ? 92 : innerWidth < 1100 ? 128 : 150);

  async function paint(backdrop, albums) {
    if (!backdrop) return;
    const mine = Array.isArray(albums) && wallCovers(albums).length >= 6;
    const mode = mine ? 'mine' : 'catalog';
    if (used === mode && backdrop.classList.contains('covers')) return;
    const urls = mine ? shuffle(wallCovers(albums)) : await catalogCovers();
    if (urls.length < 8) return;
    const size = tileSize(), cols = Math.max(3, Math.ceil((innerWidth * 1.04) / size)), rows = Math.max(3, Math.ceil((innerHeight * 1.12) / size)), need = cols * rows;
    const wanted = [...new Set(Array.from({ length: Math.min(need, urls.length) }, (_, i) => urls[i]))];
    const loaded = new Set();
    await Promise.race([
      Promise.all(wanted.map(url => new Promise(resolve => { const image = new Image(); image.onload = () => { loaded.add(url); resolve(); }; image.onerror = resolve; image.src = url; }))),
      new Promise(resolve => setTimeout(resolve, 3500))
    ]);
    const ready = wanted.filter(url => loaded.has(url));
    if (ready.length < 8) return;
    const tiles = Array.from({ length: need }, (_, i) => {
      const tile = document.createElement('span');
      tile.className = 'arrival-tile cover';
      tile.style.backgroundImage = `url("${ready[i % ready.length]}")`;
      return tile;
    });
    backdrop.style.setProperty('--cols', String(cols));
    backdrop.replaceChildren(...tiles);
    backdrop.classList.add('covers');
    used = mode;
  }
  window.CornerstoneHome = { paint };
})();
