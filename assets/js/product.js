/* SNKLR listing: fills product.html from assets/data/products.js.
   product.html?id=SNK-004 shows that product; no id shows the first. */
(() => {
  const $ = id => document.getElementById(id);
  const { products, collections } = window.SNKLR;
  const byId = Object.fromEntries(products.map(p => [p.id, p]));
  const want = new URLSearchParams(location.search).get('id');
  const p = byId[want?.toUpperCase()] || products[0];
  const col = collections[p.collection];

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const money = n => '£' + n.toLocaleString('en-GB', { minimumFractionDigits: n % 1 ? 2 : 0 });
  const stars = r => `<span class="stars" role="img" aria-label="${r} out of 5 stars"><i style="width:${r / 5 * 100}%"></i></span>`;
  const link = q => `product.html?id=${q.id}`;
  const firstPic = q => (q.options ? q.options.choices[0].images : q.images)[0];

  // saved state for the demo (a real shop keeps this server-side)
  const store = {
    get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
    set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  };
  const hearted = new Set(store.get('snklr-hearts', []));

  /* ---- page basics ---- */
  document.title = `${p.name} - SNKLR`;
  $('crumbs').innerHTML = `<a href="./">Home</a><i>/</i><a href="./#${p.category === 'Watches' ? 'watches' : 'jewellery'}">${esc(p.category)}</a>`
    + (col ? `<i>/</i><a href="#collection">${esc(col.name)}</a>` : '');
  $('pCol').textContent = col ? `${col.name} Collection` : p.category;
  $('pName').textContent = p.name;
  $('pRating').innerHTML = `${stars(p.rating.average)}<span>${p.rating.average.toFixed(1)}</span><u>(${p.rating.count} reviews)</u>`;
  $('pSold').textContent = `${p.sold.toLocaleString('en-GB')} sold`;
  $('pPrice').textContent = money(p.price);
  $('pState').innerHTML = [
    esc(p.condition),
    p.stock < 1 ? '<b class="low">Out of stock</b>' : p.stock <= 5 ? `<b class="low">Only ${p.stock} left</b>` : '<b>In stock</b>',
    p.dispatch ? `<b class="fast">${esc(p.dispatch)}</b>` : '',
  ].filter(Boolean).join(' <span aria-hidden="true">·</span> ');
  if (p.fits?.length) {
    $('pFits').hidden = false;
    $('pFits').innerHTML = 'Fits ' + p.fits.map(id => byId[id]).filter(Boolean).map(q => `<a href="${link(q)}">${esc(q.name)}</a>`).join(', ');
  }
  $('pDelivery').textContent = p.delivery;
  $('pSku').textContent = p.id;
  $('dockName').textContent = p.name;
  $('dockPrice').textContent = money(p.price);

  /* ---- gallery: thumbnails, arrows, swipe, and zoom on hover ---- */
  const main = $('mainPic'), img = $('mainImg'), thumbs = $('thumbs');
  let pics = [], at = 0;
  const showPic = (i, instant) => {
    at = (i + pics.length) % pics.length;
    const m = pics[at];
    const swap = () => { img.src = m.src; img.alt = m.alt; main.classList.toggle('is-contain', m.fit === 'contain'); main.classList.remove('is-swap'); };
    if (instant) swap(); else { main.classList.add('is-swap'); setTimeout(swap, 160); }
    [...thumbs.children].forEach((b, k) => b.setAttribute('aria-current', String(k === at)));
    $('picCount').textContent = `${at + 1} / ${pics.length}`;
  };
  const setPics = (list, instant) => {
    pics = list;
    thumbs.innerHTML = pics.map((m, i) =>
      `<button type="button" aria-label="Photo ${i + 1}"><img src="${esc(m.src)}" alt=""></button>`).join('');
    [...thumbs.children].forEach((b, i) => b.addEventListener('click', () => showPic(i)));
    const one = pics.length < 2;
    [$('picPrev'), $('picNext'), thumbs, $('picCount')].forEach(el => el.hidden = one);
    showPic(0, instant);
  };
  $('picPrev').addEventListener('click', e => { e.stopPropagation(); showPic(at - 1); });
  $('picNext').addEventListener('click', e => { e.stopPropagation(); showPic(at + 1); });

  // zoom: only with a real mouse; the photo follows the pointer at 2.2x
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const aim = e => {
      const r = main.getBoundingClientRect();
      img.style.transformOrigin = `${(e.clientX - r.left) / r.width * 100}% ${(e.clientY - r.top) / r.height * 100}%`;
    };
    main.addEventListener('pointerenter', e => { if (!e.target.closest('.pg__arrow')) { aim(e); main.classList.add('is-zoom'); } });
    main.addEventListener('pointermove', e => {
      const onArrow = !!e.target.closest('.pg__arrow');
      main.classList.toggle('is-zoom', !onArrow);
      if (!onArrow) aim(e);
    });
    main.addEventListener('pointerleave', () => main.classList.remove('is-zoom'));
  }
  // touch: swipe between photos
  let sx = null;
  main.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
  main.addEventListener('touchend', e => {
    if (sx === null) return;
    const dx = e.changedTouches[0].clientX - sx; sx = null;
    if (Math.abs(dx) > 40) showPic(at + (dx < 0 ? 1 : -1));
  });

  // the description always matches the option on screen
  const showDesc = lines => { $('pDesc').innerHTML = (lines || []).map(t => `<p>${esc(t)}</p>`).join(''); };

  /* ---- options (e.g. strap colour): each choice swaps in its own photos and description ---- */
  let choice = null;
  if (p.options) {
    const o = p.options, box = $('pOpt');
    box.hidden = false;
    box.innerHTML = `<p class="opt__label">${esc(o.label)}: <b id="optName"></b></p><div class="opt__row" role="radiogroup" aria-label="${esc(o.label)}">`
      + o.choices.map((c, i) => `<button type="button" role="radio" aria-checked="false" data-i="${i}" aria-label="${esc(c.name)}">
          <i style="background:${esc(c.swatch)}"></i><img src="${esc(c.images[0].src)}" alt=""></button>`).join('') + '</div>';
    const pick = (i, instant) => {
      choice = o.choices[i];
      $('optName').textContent = choice.name;
      box.querySelectorAll('[role="radio"]').forEach(b => b.setAttribute('aria-checked', String(+b.dataset.i === i)));
      setPics(choice.images, instant);
      showDesc(choice.description || p.description);
    };
    box.addEventListener('click', e => { const b = e.target.closest('[role="radio"]'); if (b) pick(+b.dataset.i); });
    pick(0, true);
  } else {
    setPics(p.images, true);
    showDesc(p.description);
  }

  /* ---- quantity ---- */
  const qty = $('qty'), max = Math.max(1, p.stock);
  const setQty = n => { qty.value = Math.min(max, Math.max(1, n | 0)); };
  $('qtyDown').addEventListener('click', () => setQty(+qty.value - 1));
  $('qtyUp').addEventListener('click', () => setQty(+qty.value + 1));
  qty.addEventListener('change', () => setQty(+qty.value));

  /* ---- bag ---- */
  const count = $('bagCount');
  const showBag = () => { const n = store.get('snklr-bag', 0); count.hidden = !n; count.textContent = n; };
  showBag();
  document.querySelectorAll('.btn--bag').forEach(btn => btn.addEventListener('click', () => {
    store.set('snklr-bag', store.get('snklr-bag', 0) + (+qty.value || 1));
    showBag();
    count.style.animation = 'none'; count.offsetWidth; count.style.animation = '';
    document.querySelectorAll('.btn--bag').forEach(b => {
      b.classList.add('is-added');
      b.querySelector('span').textContent = 'Added';
      clearTimeout(b._t);
      b._t = setTimeout(() => { b.classList.remove('is-added'); b.querySelector('span').textContent = 'Add to Bag'; }, 1800);
    });
  }));

  /* ---- hearts: the listing's own number, plus one if you've saved it ---- */
  const heartCount = q => q.hearts + (hearted.has(q.id) ? 1 : 0);
  const toggleHeart = id => {
    hearted.has(id) ? hearted.delete(id) : hearted.add(id);
    store.set('snklr-hearts', [...hearted]);
  };
  const heart = $('heart');
  const showHeart = () => {
    heart.setAttribute('aria-pressed', String(hearted.has(p.id)));
    $('heartN').textContent = heartCount(p);
  };
  heart.addEventListener('click', () => { toggleHeart(p.id); showHeart(); });
  showHeart();

  /* ---- the rest of the collection ---- */
  const others = products.filter(q => q.collection === p.collection && q.id !== p.id);
  if (col && others.length) {
    $('collTitle').textContent = `${col.name} Collection`;
    $('collLine').textContent = col.line;
    $('collList').innerHTML = others.map(q => `
      <li class="tile">
        <a href="${link(q)}">
          <div class="tile__pic"><img src="${esc(firstPic(q).src)}" alt="${esc(firstPic(q).alt)}" loading="lazy"></div>
          <span class="tile__cat">${esc(q.category)}</span>
          <span class="tile__name">${esc(q.name)}</span>
          <span class="tile__row"><span class="tile__price">${money(q.price)}</span>
            <span class="tile__rate">${stars(q.rating.average)}${q.rating.count}</span></span>
        </a>
        <button class="heart--mini" type="button" data-id="${q.id}" aria-pressed="${hearted.has(q.id)}" aria-label="Save ${esc(q.name)}">
          <svg viewBox="0 0 24 24"><path d="M12 20.3s-7.8-4.6-7.8-10.4A4.4 4.4 0 0 1 12 7.2a4.4 4.4 0 0 1 7.8 2.7c0 5.8-7.8 10.4-7.8 10.4Z"/></svg>
        </button>
      </li>`).join('');
    $('collList').addEventListener('click', e => {
      const b = e.target.closest('.heart--mini');
      if (!b) return;
      toggleHeart(b.dataset.id);
      b.setAttribute('aria-pressed', String(hearted.has(b.dataset.id)));
    });
  } else {
    $('collection').hidden = true;
  }

  /* ---- description + specs ---- */
  $('pSpec').innerHTML = p.specs.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');

  /* ---- reviews ---- */
  const R = p.rating;
  $('revAvg').textContent = R.average.toFixed(1);
  $('revStars').innerHTML = stars(R.average);
  $('revCount').textContent = `Based on ${R.count} reviews`;
  $('revBars').innerHTML = R.split.map((n, i) =>
    `<li><span>${5 - i}</span><i style="--p:${R.count ? n / R.count * 100 : 0}%"></i><span>${n}</span></li>`).join('');
  $('revList').innerHTML = p.reviews.map(r => `
    <li class="rev">
      <div class="rev__top">${stars(r.rating)}<span class="rev__date">${esc(r.date)}</span></div>
      <p>${esc(r.text)}</p>
      ${r.photos?.length ? `<div class="rev__pics">${r.photos.map(src =>
        `<button type="button" data-src="${esc(src)}" aria-label="View photo"><img src="${esc(src)}" alt="Customer photo" loading="lazy"></button>`).join('')}</div>` : ''}
      <div class="rev__who">${esc(r.name)}<span>Verified purchase</span></div>
    </li>`).join('');
  $('revMore').textContent = R.count > p.reviews.length ? `Showing ${p.reviews.length} of ${R.count} reviews` : '';

  // photo viewer
  const box = $('lightbox');
  const openPic = src => { box.querySelector('img').src = src; box.showModal(); };
  document.querySelector('.reviews').addEventListener('click', e => {
    const b = e.target.closest('[data-src]');
    if (b) openPic(b.dataset.src);
  });
  box.addEventListener('click', e => { if (e.target === box || e.target.closest('button')) box.close(); });

  // write a review: stars, name, text, photos. In this draft it only previews; the real one sends to the admin panel.
  const form = $('revForm'), write = $('revWrite');
  write.addEventListener('click', () => {
    form.hidden = !form.hidden;
    write.setAttribute('aria-expanded', String(!form.hidden));
    if (!form.hidden) form.querySelector('[role="radio"]').focus();
  });
  let rating = 0;
  $('rStars').innerHTML = [1, 2, 3, 4, 5].map(n =>
    `<button type="button" role="radio" aria-checked="false" aria-label="${n} star${n > 1 ? 's' : ''}" data-n="${n}">★</button>`).join('');
  const paint = n => $('rStars').querySelectorAll('button').forEach(b => {
    b.classList.toggle('on', +b.dataset.n <= n);
    b.setAttribute('aria-checked', String(+b.dataset.n === rating));
  });
  $('rStars').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { rating = +b.dataset.n; paint(rating); } });
  $('rStars').addEventListener('mouseover', e => { const b = e.target.closest('button'); if (b) paint(+b.dataset.n); });
  $('rStars').addEventListener('mouseleave', () => paint(rating));
  let files = [];
  const showFiles = () => {
    $('rPreview').innerHTML = files.map((f, i) =>
      `<li><img src="${URL.createObjectURL(f)}" alt=""><button type="button" data-i="${i}" aria-label="Remove photo">&times;</button></li>`).join('');
  };
  $('rFiles').addEventListener('change', e => { files = [...files, ...e.target.files].slice(0, 6); e.target.value = ''; showFiles(); });
  $('rPreview').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { files.splice(+b.dataset.i, 1); showFiles(); } });
  form.addEventListener('submit', e => {
    e.preventDefault();
    if (!rating) { $('rStars').classList.add('need'); setTimeout(() => $('rStars').classList.remove('need'), 900); return; }
    form.querySelectorAll('label, fieldset, .rform__photos, [type="submit"]').forEach(el => el.hidden = true);
    $('rDone').hidden = false;
  });

  /* ---- phones: the dock slides up once the buy buttons have gone off screen ---- */
  const dock = $('dock');
  new IntersectionObserver(([e]) => {
    const on = !e.isIntersecting && e.boundingClientRect.top < 0;
    dock.classList.toggle('is-on', on);
    dock.setAttribute('aria-hidden', String(!on));
    dock.querySelector('button').tabIndex = on ? 0 : -1;
  }).observe($('buyGo'));
})();
