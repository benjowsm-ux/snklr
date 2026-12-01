(() => {
  const $ = id => document.getElementById(id);
  const hero = $('hero'), img = $('heroImg');

  /* ---- headline: wrap each word so it can rise from behind a mask ---- */
  const h1 = hero.querySelector('h1');
  h1.innerHTML = h1.textContent.trim().split(/\s+/)
    .map((w, i) => `<span class="w"><span style="--i:${i}">${w}</span></span>`).join(' ');
  h1.setAttribute('aria-label', h1.textContent);
  h1.classList.add('is-split');

  /* ---- place the watch: same composition on every screen ----
     Each crop knows where its watch is (u, v as fractions of the image, r = radius as a
     fraction of image width). We aim it at a target spot on screen, within what "cover" allows,
     then publish its screen position for the light, glint and vignette. */
  const CROPS = {
    desktop: { u: .66, v: .56, r: .093, tx: .66, ty: .54 },
    portrait: { u: .60, v: .430, r: .229, tx: .60, ty: .38 },
  };
  const place = () => {
    const iw = img.naturalWidth, ih = img.naturalHeight;
    if (!iw) return;
    const c = (img.currentSrc || img.src).includes('hero-mobile') ? CROPS.portrait : CROPS.desktop;
    const W = hero.clientWidth, H = hero.clientHeight;
    const s = Math.max(W / iw, H / ih), rw = iw * s, rh = ih * s;
    // portrait: sit the watch in the middle of the space between the top bar and the copy,
    // measured on this screen, so the label never creeps into it on shorter phones
    let ty = c.ty * H;
    if (c === CROPS.portrait) {
      const top = document.querySelector('.bar').offsetHeight;
      const label = hero.querySelector('.hero__label').offsetTop;
      ty = (top + label) / 2;
    }
    const ox = Math.min(0, Math.max(W - rw, c.tx * W - c.u * rw));
    const oy = Math.min(0, Math.max(H - rh, ty - c.v * rh));
    const wx = ox + c.u * rw, wy = oy + c.v * rh;
    img.style.objectPosition = `${ox}px ${oy}px`;
    img.style.transformOrigin = `${wx}px ${wy}px`;
    hero.style.setProperty('--wx', wx + 'px');
    hero.style.setProperty('--wy', wy + 'px');
    hero.style.setProperty('--wr', c.r * rw + 'px');
  };
  img.addEventListener('load', place);
  if (img.complete) place();
  addEventListener('resize', place);
  document.fonts?.ready.then(place);   // the headline's wrap moves the label

  /* ---- depth: the photo drifts a few pixels against the mouse ---- */
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!calm && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    let raf = 0, mx = 0, my = 0;
    addEventListener('pointermove', e => {
      mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5;
      if (!raf) raf = requestAnimationFrame(() => {
        raf = 0;
        hero.style.setProperty('--px', (-mx * 16).toFixed(1) + 'px');
        hero.style.setProperty('--py', (-my * 10).toFixed(1) + 'px');
      });
    }, { passive: true });
  }

  /* ---- menu + search ---- */
  const sheet = $('sheet'), search = $('search');
  const menuBtn = $('menuBtn'), searchBtn = $('searchBtn');
  const setPanel = (panel, btn, open) => {
    panel.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
  };
  const closeAll = () => { setPanel(sheet, menuBtn, false); setPanel(search, searchBtn, false); };

  menuBtn.addEventListener('click', () => {
    const open = sheet.hidden;
    setPanel(search, searchBtn, false);
    setPanel(sheet, menuBtn, open);
  });
  const openSearch = open => {
    setPanel(sheet, menuBtn, false);
    setPanel(search, searchBtn, open);
    if (open) search.querySelector('input').focus();
  };
  searchBtn.addEventListener('click', () => openSearch(search.hidden));
  $('sheetSearch').addEventListener('click', () => openSearch(true)); // phones: search lives in the menu
  sheet.addEventListener('click', e => { if (e.target.closest('a')) closeAll(); });
  addEventListener('keydown', e => { if (e.key === 'Escape') closeAll(); });
})();
