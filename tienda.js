/* =========================================================
   PASO A PASO — lógica compartida
   · Galerías que se filtran por color
   · Selector de color obligatorio
   · Pedido único para toda la web (panel lateral + email)
   ========================================================= */
(function () {
  'use strict';

  const EMAIL = 'pasoapasoacc@gmail.com';
  const STORE_KEY = 'pasoapaso-pedido';

  /* ---------- Pedido guardado en el navegador ---------- */

  function readOrder() {
    try {
      const data = JSON.parse(localStorage.getItem(STORE_KEY));
      return Array.isArray(data) ? data : [];
    } catch (e) { return []; }
  }

  function writeOrder(items) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(items)); } catch (e) { /* sin almacenamiento */ }
    renderOrder();
    syncButtons();
  }

  const itemId = (name, variant) => `${name}|${variant || ''}`;
  const money = (n) => `${Number(n).toFixed(2)} €`;

  function inOrder(name, variant) {
    return readOrder().some((it) => it.id === itemId(name, variant));
  }

  function addToOrder(name, variant, price) {
    const items = readOrder();
    const id = itemId(name, variant);
    const found = items.find((it) => it.id === id);
    if (found) found.qty += 1;
    else items.push({ id, name, variant: variant || '', price: Number(price) || 0, qty: 1 });
    writeOrder(items);
    bumpCount();
    toast(`Añadido: ${name}${variant ? ' · ' + variant : ''}`);
  }

  function changeQty(id, delta) {
    const items = readOrder()
      .map((it) => (it.id === id ? { ...it, qty: it.qty + delta } : it))
      .filter((it) => it.qty > 0);
    writeOrder(items);
  }

  /* ---------- Panel lateral del pedido ---------- */

  const drawer = document.createElement('dialog');
  drawer.className = 'drawer';
  drawer.setAttribute('aria-labelledby', 'drawer-title');
  drawer.innerHTML = `
    <div class="drawer-head">
      <h2 id="drawer-title" class="drawer-title">Tu pedido</h2>
      <button class="drawer-close" type="button" aria-label="Cerrar pedido">&times;</button>
    </div>
    <div class="drawer-body">
      <div class="drawer-empty" data-empty>
        <p>Aún no has añadido nada.<br>Elige una pieza y su color, y aparecerá aquí.</p>
        <a class="btn btn-ghost" href="index.html#tienda">Ver la tienda</a>
      </div>
      <div data-filled>
        <ul class="order-list" data-list></ul>
        <form class="order-form" data-form novalidate>
          <p class="order-hint">No es un pago: te preparamos un email con tu pedido y te respondemos con disponibilidad.</p>
          <label>Nombre<input type="text" name="name" autocomplete="name" placeholder="Paula" required></label>
          <label>Email<input type="email" name="email" autocomplete="email" placeholder="paula@email.com" required></label>
          <label>Algo que debamos saber <textarea name="notes" placeholder="Una fecha, un regalo, alguna duda…"></textarea></label>
          <button class="btn btn-primary btn-block" type="submit">Preparar email</button>
        </form>
        <div class="email-preview" data-preview hidden>
          <pre data-preview-text></pre>
          <div class="email-actions">
            <a class="btn btn-primary" data-send href="#">Enviar</a>
            <button class="btn btn-ghost" type="button" data-copy>Copiar texto</button>
          </div>
        </div>
      </div>
    </div>`;
  document.body.appendChild(drawer);

  const $ = (sel, root = drawer) => root.querySelector(sel);
  const listEl = $('[data-list]');
  const formEl = $('[data-form]');
  const previewEl = $('[data-preview]');

  function openOrder() {
    if (typeof drawer.showModal === 'function') drawer.showModal();
    else drawer.setAttribute('open', '');
  }

  function closeOrder() {
    if (typeof drawer.close === 'function') drawer.close();
    else drawer.removeAttribute('open');
  }

  $('.drawer-close').addEventListener('click', closeOrder);
  drawer.addEventListener('click', (e) => { if (e.target === drawer) closeOrder(); });
  drawer.querySelectorAll('a[href^="index.html"]').forEach((a) => a.addEventListener('click', closeOrder));
  document.querySelectorAll('[data-open-order]').forEach((b) => b.addEventListener('click', openOrder));

  function renderOrder() {
    const items = readOrder();
    const count = items.reduce((n, it) => n + it.qty, 0);
    document.querySelectorAll('[data-order-count]').forEach((el) => { el.textContent = count; });

    $('[data-empty]').hidden = items.length > 0;
    $('[data-filled]').hidden = items.length === 0;
    previewEl.hidden = true;

    listEl.innerHTML = '';
    items.forEach((it) => {
      const li = document.createElement('li');
      li.className = 'order-item';

      const name = document.createElement('span');
      name.className = 'order-item-name';
      name.textContent = it.name;

      const meta = document.createElement('span');
      meta.className = 'order-item-meta';
      meta.textContent = [it.variant, it.price ? money(it.price) : ''].filter(Boolean).join(' · ');

      const actions = document.createElement('span');
      actions.className = 'order-item-actions';
      const minus = Object.assign(document.createElement('button'), { type: 'button', className: 'qty-btn', textContent: '−' });
      minus.setAttribute('aria-label', `Quitar una unidad de ${it.name}`);
      const qty = Object.assign(document.createElement('span'), { className: 'qty', textContent: it.qty });
      const plus = Object.assign(document.createElement('button'), { type: 'button', className: 'qty-btn', textContent: '+' });
      plus.setAttribute('aria-label', `Añadir una unidad de ${it.name}`);
      minus.addEventListener('click', () => changeQty(it.id, -1));
      plus.addEventListener('click', () => changeQty(it.id, 1));
      actions.append(minus, qty, plus);

      li.append(name, actions, meta);
      listEl.appendChild(li);
    });
  }

  formEl.addEventListener('submit', (e) => {
    e.preventDefault();
    const items = readOrder();
    const field = (n) => formEl.elements.namedItem(n);
    const name = field('name').value.trim();
    const email = field('email').value.trim();
    const notes = field('notes').value.trim();

    if (!name || !email || !field('email').checkValidity()) {
      formEl.reportValidity();
      return;
    }

    const lines = items.map((it) => {
      const variant = it.variant ? ` · ${it.variant}` : '';
      const qty = it.qty > 1 ? ` x${it.qty}` : '';
      const price = it.price ? ` (${money(it.price)})` : '';
      return `- ${it.name}${variant}${qty}${price}`;
    });

    const body = [
      '¡Hola!',
      '',
      `Soy ${name} (${email}) y me gustaría pedir:`,
      '',
      ...lines,
      ...(notes ? ['', notes] : []),
      '',
      '¿Me decís disponibilidad y tiempo de preparación?',
      '',
      '¡Gracias!',
    ].join('\n');

    const subject = 'Pedido web · Paso a Paso';
    $('[data-preview-text]').textContent = body;
    $('[data-send]').href = `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    previewEl.hidden = false;
    previewEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });

  $('[data-copy]').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    try {
      await navigator.clipboard.writeText($('[data-preview-text]').textContent);
      btn.textContent = '¡Copiado!';
      setTimeout(() => { btn.textContent = 'Copiar texto'; }, 1600);
    } catch (err) {
      btn.textContent = 'Selecciona y copia';
    }
  });

  /* ---------- Aviso flotante ---------- */

  const toastEl = document.createElement('div');
  toastEl.className = 'toast';
  toastEl.setAttribute('role', 'status');
  toastEl.innerHTML = '<span class="toast-text"></span><button type="button">Ver pedido</button>';
  document.body.appendChild(toastEl);
  toastEl.querySelector('button').addEventListener('click', () => { toastEl.classList.remove('is-visible'); openOrder(); });
  let toastTimer;

  function toast(text) {
    toastEl.querySelector('.toast-text').textContent = text;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 3800);
  }

  function bumpCount() {
    document.querySelectorAll('.order-btn').forEach((b) => {
      b.classList.remove('bump');
      void b.offsetWidth;
      b.classList.add('bump');
    });
  }

  /* ---------- Galerías ---------- */

  function setupGallery(root, labels, note) {
    const main = root.querySelector('.gallery-main');
    const all = Array.from(main.querySelectorAll('img'));
    const prev = root.querySelector('.gallery-prev');
    const next = root.querySelector('.gallery-next');
    const count = root.querySelector('.gallery-count');
    const caption = root.querySelector('.gallery-caption');
    const dots = root.querySelector('.gallery-dots');
    let visible = all;
    let current = 0;
    let filter = null;

    const colorsOf = (img) => (img.dataset.color || '').split(/\s+/).filter(Boolean);

    function show(index) {
      current = (index + visible.length) % visible.length;
      all.forEach((img) => img.classList.toggle('is-active', img === visible[current]));

      const many = visible.length > 1;
      prev.hidden = next.hidden = count.hidden = !many;
      count.textContent = `${current + 1} / ${visible.length}`;

      // Sin color elegido, la etiqueta dice de qué color es cada foto
      const colors = colorsOf(visible[current]);
      const label = filter ? '' : (colors.length === 1 ? labels[colors[0]] : '');
      caption.textContent = label || '';
      caption.hidden = !label;

      Array.from(dots.children).forEach((d, i) => d.setAttribute('aria-current', i === current ? 'true' : 'false'));
    }

    function buildDots() {
      dots.innerHTML = '';
      if (visible.length < 2) return;
      visible.forEach((img, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('aria-label', `Foto ${i + 1} de ${visible.length}`);
        b.addEventListener('click', () => show(i));
        dots.appendChild(b);
      });
    }

    // Sin color elegido: todas las fotos si son pocas; si son muchas, una por color
    const firstOf = (c) => all.findIndex((img) => colorsOf(img).includes(c));
    const overview = all.length <= 8 ? all : all.filter((img, i) => {
      const cs = colorsOf(img);
      return !cs.length || cs.some((c) => firstOf(c) === i);
    });

    function setColor(color) {
      filter = color;
      const matches = color ? all.filter((img) => colorsOf(img).includes(color)) : overview;
      visible = matches.length ? matches : overview;
      if (note) note.hidden = !(color && matches.length === 0);
      buildDots();
      show(0);
    }

    prev.addEventListener('click', () => show(current - 1));
    next.addEventListener('click', () => show(current + 1));

    // Deslizar con el dedo en móvil
    let startX = null;
    main.addEventListener('touchstart', (e) => { startX = e.touches[0].clientX; }, { passive: true });
    main.addEventListener('touchend', (e) => {
      if (startX === null) return;
      const dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 40 && visible.length > 1) show(current + (dx < 0 ? 1 : -1));
      startX = null;
    });

    setColor(null);
    return { setColor };
  }

  /* ---------- Pase de fotos automático (portada) ---------- */

  const SLIDE_MS = 2000;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.querySelectorAll('[data-slideshow]').forEach((show) => {
    const slides = Array.from(show.querySelectorAll('img'));
    if (slides.length < 2) return;
    // Cada foto se descarga justo antes de su turno, no todas al principio
    const load = (img) => { if (img.dataset.src) { img.src = img.dataset.src; delete img.dataset.src; } };
    let current = slides.findIndex((img) => img.classList.contains('is-active'));
    if (current < 0) current = 0;
    load(slides[(current + 1) % slides.length]);
    if (reduceMotion) return;

    setInterval(() => {
      if (document.hidden) return;
      const nextIndex = (current + 1) % slides.length;
      const next = slides[nextIndex];
      load(next);
      if (!next.complete) return; // si aún no ha llegado, esperamos al siguiente turno
      slides[current].classList.remove('is-active');
      next.classList.add('is-active');
      current = nextIndex;
      load(slides[(current + 1) % slides.length]);
    }, SLIDE_MS);
  });

  /* ---------- Fichas de producto ---------- */

  const products = Array.from(document.querySelectorAll('[data-product]'));

  // Una ficha puede tener uno o varios selectores (los combos llevan uno por pieza).
  // Todos son obligatorios antes de añadir.
  products.forEach((card) => {
    const name = card.dataset.product;
    const price = card.dataset.price;
    const button = card.querySelector('[data-add]');
    const idleLabel = button.dataset.label
      ? escapeHtml(button.dataset.label)
      : 'Añadir al pedido <span class="arrow">→</span>';

    const pickers = Array.from(card.querySelectorAll('.picker')).map((el) => ({
      el,
      part: el.dataset.part || '',
      inputs: Array.from(el.querySelectorAll('input')),
      valueEl: el.querySelector('.picker-value'),
      errorEl: el.querySelector('.picker-error'),
      emptyText: el.querySelector('.picker-value').textContent,
    }));

    // La galería sigue al primer selector
    const labels = {};
    if (pickers[0]) pickers[0].inputs.forEach((i) => { labels[i.value] = i.dataset.label; });
    const galleryEl = card.querySelector('.gallery');
    // El aviso "aún no tenemos foto" va junto a los colores, donde se está mirando al elegir
    const gallery = galleryEl ? setupGallery(galleryEl, labels, card.querySelector('[data-photo-note]')) : null;

    const chosen = (p) => p.inputs.find((i) => i.checked);

    // "Nube Azul Klein" o, en combos, "Mitones Azul + Bufanda Rosa"
    function variant() {
      return pickers
        .map((p) => { const sel = chosen(p); return sel ? (p.part ? `${p.part} ${sel.dataset.label}` : sel.dataset.label) : null; })
        .join(' + ');
    }

    const complete = () => pickers.every((p) => chosen(p));

    card.syncButton = () => {
      const added = complete() && inOrder(name, variant());
      button.classList.toggle('is-added', added);
      button.innerHTML = added ? 'En tu pedido ✓ · ver' : idleLabel;
    };

    pickers.forEach((p, index) => {
      p.inputs.forEach((input) => {
        input.addEventListener('change', () => {
          p.el.classList.remove('has-error');
          p.errorEl.hidden = true;
          p.valueEl.textContent = input.dataset.label;
          p.valueEl.classList.add('is-set');
          if (gallery && index === 0) gallery.setColor(input.value);
          card.syncButton();
        });

        // Volver a pulsar el color elegido lo desmarca y la galería enseña todas las fotos
        input.addEventListener('pointerdown', () => { input.dataset.wasChecked = input.checked ? '1' : ''; });
        input.addEventListener('click', () => {
          if (input.dataset.wasChecked !== '1') return;
          input.dataset.wasChecked = '';
          input.checked = false;
          p.valueEl.textContent = p.emptyText;
          p.valueEl.classList.remove('is-set');
          if (gallery && index === 0) gallery.setColor(null);
          card.syncButton();
        });
      });
    });

    button.addEventListener('click', () => {
      const missing = pickers.filter((p) => !chosen(p));
      if (missing.length) {
        missing.forEach((p) => {
          p.el.classList.remove('has-error');
          void p.el.offsetWidth;
          p.el.classList.add('has-error');
          p.errorEl.hidden = false;
        });
        missing[0].inputs[0].focus({ preventScroll: true });
        missing[0].el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      if (inOrder(name, variant())) { openOrder(); return; }
      addToOrder(name, variant(), price);
    });
  });

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  function syncButtons() {
    products.forEach((card) => card.syncButton && card.syncButton());
  }

  // Si el pedido cambia en otra pestaña, se actualiza aquí también
  window.addEventListener('storage', (e) => { if (e.key === STORE_KEY) { renderOrder(); syncButtons(); } });

  renderOrder();
  syncButtons();
  if (location.hash === '#pedido') openOrder();
})();
