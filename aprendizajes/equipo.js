/* North Star × BBVA · El equipo: interacción del hub y de los tableros (las páginas las arma LinkedIn aprendizajes/armar_equipo.py).
   Sin GSAP o con «reducir movimiento» no se pone la clase .mov: todo queda estático y legible, y la hoja de redes,
   el visor de fotos, las estrellas y «Leer más» funcionan igual. Solo se animan transform y opacity. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const raiz = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const G = window.gsap, ST = window.ScrollTrigger, Split = window.SplitText;
  const mueve = () => !!G && !reduce.matches;
  const ty = (el, y) => (G ? G.set(el, { y }) : (el.style.transform = y ? `translateY(${y}px)` : ''));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const FLECHA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M5 12h14M13 6l6 6-6 6"/></svg>';
  const gente = JSON.parse(($('#personas') || {}).textContent || '[]');
  const fino = matchMedia('(hover: hover) and (pointer: fine)');
  // transiciones entre páginas (Chrome y Edge 126+, Safari 18.2+; los demás navegan normal): la foto que se toca se vuelve el retrato del tablero
  const VT = 'onpageswap' in window;
  const llegaConVT = VT && (() => {  // al recargar no hay transición aunque el referrer siga ahí
    try { const r = new URL(document.referrer), n = performance.getEntriesByType('navigation')[0];
      return r.origin === location.origin && r.pathname.includes('/aprendizajes/') && !(n && n.type === 'reload'); } catch (_) { return false; }
  })();

  // ScrollTrigger deja un requestAnimationFrame vivo para siempre (_rafBugFix): obliga al navegador a recalcular estilos cada cuadro
  // aunque nada se mueva, y en celular eso traba. Corre solo mientras hay scroll o toque reciente; si GSAP le cambia el nombre, no se toca.
  if (ST) {
    const raf = requestAnimationFrame.bind(window); let ult = performance.now(), dormido = null;
    const despierta = () => { ult = performance.now(); if (dormido) { const f = dormido; dormido = null; raf(f); } };
    ['scroll', 'wheel', 'touchstart', 'pointerdown', 'keydown', 'resize'].forEach(t => addEventListener(t, despierta, { passive: true, capture: true }));
    window.requestAnimationFrame = cb => (cb && cb.name === '_rafBugFix' && performance.now() - ult > 1500 ? ((dormido = cb), 0) : raf(cb));
  }

  const aviso = (txt, liga) => {  // con liga (al volver de publicar) dura más y se puede tocar
    const a = $('#aviso'); if (!a) return;
    a.textContent = txt; a.classList.toggle('con-liga', !!liga);
    if (liga) a.append(' · ', Object.assign(document.createElement('a'), { href: liga, target: '_blank', rel: 'noopener', textContent: 'Ver publicación' }));
    a.classList.add('ver');
    clearTimeout(aviso.t); aviso.t = setTimeout(() => a.classList.remove('ver'), liga ? 9000 : 2600);
  };
  const enfocables = c => $$('a[href], button, textarea', c).filter(x => !x.hidden && x.offsetParent !== null);
  function atrapa(c, e) {  // Tab no sale del diálogo abierto
    const f = enfocables(c); if (!f.length) return;
    const a = f[0], z = f[f.length - 1], act = document.activeElement;
    if (!c.contains(act)) { e.preventDefault(); a.focus(); }
    else if (e.shiftKey && act === a) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && act === z) { e.preventDefault(); a.focus(); }
  }
  // fundido de 0 a la opacidad que ya tenía cada elemento. Valores finales explícitos: un from() que aún no empieza cuando
  // ScrollTrigger se refresca al cargar se reinicia leyendo su propio 0 como valor final y el elemento queda invisible.
  const fundido = (tl, els, vars, at) => {
    els = els.filter(Boolean); if (!els.length) return;
    const op = els.map(e => parseFloat(getComputedStyle(e).opacity) || 1);
    tl.fromTo(els, { opacity: 0 }, { ...vars, opacity: i => op[i], clearProps: 'opacity' }, at);
  };
  const sinScroll = el => {  // el velo y el visor no dejan mover la página de atrás
    el.addEventListener('touchmove', e => { if (e.target === el || !e.target.closest('.hoja, .comp-caja')) e.preventDefault(); }, { passive: false });
    el.addEventListener('wheel', e => e.preventDefault(), { passive: false });
  };

  /* ---------- copiar enlace y «Leer más» ---------- */
  $$('[data-copiar]').forEach(b => b.addEventListener('click', async () => {
    const url = location.origin + location.pathname;
    try { await navigator.clipboard.writeText(url); aviso('Enlace copiado'); } catch { aviso(url); }
  }));
  $$('.leer').forEach(b => b.addEventListener('click', e => {
    e.preventDefault();
    const card = b.closest('.ap'), abre = b.getAttribute('aria-expanded') !== 'true';
    const restos = $$('.resto', card);
    restos.forEach(r => { r.hidden = !abre; });
    if (abre && G) G.fromTo(restos, { opacity: 0 }, { opacity: 1, duration: .55, ease: 'power2.out', clearProps: 'opacity' });  // fundido: también con «reducir movimiento»
    b.setAttribute('aria-expanded', String(abre)); b.textContent = abre ? 'Leer menos' : 'Leer más';
    if (ST && raiz.classList.contains('mov')) ST.refresh();
  }));

  /* ---------- botón flotante y hoja de redes ---------- */
  function redes() {
    const fab = $('.fab'), hoja = $('#hoja-redes'), velo = $('.velo');
    if (!fab || !hoja || !velo) return;
    const conRaton = matchMedia('(hover: hover) and (pointer: fine)');
    const escritorio = () => innerWidth >= 900;
    let abierta = false, porHover = false, tCierre = 0;
    sinScroll(velo);

    function abrir(modo) {
      clearTimeout(tCierre);
      if (abierta) { if (modo === 'click' && porHover) { porHover = false; $('.cerrar', hoja).focus({ preventScroll: true }); } return; }
      abierta = true; porHover = modo === 'hover';
      fab.setAttribute('aria-expanded', 'true'); hoja.hidden = false; velo.hidden = porHover;
      if (mueve()) {
        G.killTweensOf([hoja, velo]);
        if (escritorio()) G.fromTo(hoja, { opacity: 0, y: 14, scale: .97 }, { opacity: 1, y: 0, scale: 1, duration: .42, ease: 'power3.out', transformOrigin: '100% 100%' });
        else G.fromTo(hoja, { y: hoja.offsetHeight }, { y: 0, duration: .62, ease: 'back.out(1.15)' });  // resorte suave
        if (!porHover) G.fromTo(velo, { opacity: 0 }, { opacity: 1, duration: .3 });
        G.fromTo($$('.rr', hoja), { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: .45, stagger: .04, ease: 'power3.out', delay: .08 });
        G.fromTo($$('.rr .red', hoja), { scale: .4, opacity: 0 }, { scale: 1, opacity: 1, duration: .42, stagger: .025, ease: 'back.out(2)', delay: .16 });
      } else if (G) G.set([hoja, velo], { clearProps: 'transform,opacity' });
      if (!porHover) $('.cerrar', hoja).focus({ preventScroll: true });
    }
    function cerrar(devolver = true) {
      if (!abierta) return;
      abierta = false; porHover = false; fab.setAttribute('aria-expanded', 'false');
      const dentro = hoja.contains(document.activeElement);
      const fin = () => { hoja.hidden = true; velo.hidden = true; if (G) G.set([hoja, velo, ...$$('.rr, .rr .red', hoja)], { clearProps: 'transform,opacity' }); };
      if (mueve()) {
        G.killTweensOf([hoja, velo]);
        if (escritorio()) G.to(hoja, { opacity: 0, y: 10, duration: .2, ease: 'power2.in', onComplete: fin });
        else G.to(hoja, { y: hoja.offsetHeight + 60, duration: .3, ease: 'power2.in', onComplete: fin });
        G.to(velo, { opacity: 0, duration: .25 });
      } else fin();
      if (dentro && devolver) fab.focus({ preventScroll: true });
    }
    fab.addEventListener('click', () => (abierta && !porHover ? cerrar() : abrir('click')));
    $('.cerrar', hoja).addEventListener('click', () => cerrar());
    velo.addEventListener('click', () => cerrar());
    document.addEventListener('pointerdown', e => { if (abierta && !hoja.contains(e.target) && !fab.contains(e.target)) cerrar(false); });
    document.addEventListener('keydown', e => {
      if (!abierta) return;
      if (e.key === 'Escape') cerrar();
      else if (e.key === 'Tab' && !porHover) atrapa(hoja, e);
    });
    // escritorio: se abre al pasar el ratón y se cierra al salir
    const salir = e => { if (e.pointerType === 'mouse' && porHover) tCierre = setTimeout(() => cerrar(false), 320); };
    fab.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && conRaton.matches) abrir('hover'); });
    fab.addEventListener('pointerleave', salir);
    hoja.addEventListener('pointerenter', () => clearTimeout(tCierre));
    hoja.addEventListener('pointerleave', salir);
    // celular: se cierra deslizando hacia abajo
    let y0 = null, dy = 0, t0 = 0;
    hoja.addEventListener('touchstart', e => { if (escritorio() || hoja.scrollTop > 0) { y0 = null; return; } y0 = e.touches[0].clientY; dy = 0; t0 = e.timeStamp; }, { passive: true });
    hoja.addEventListener('touchmove', e => {
      if (y0 === null) return;
      dy = e.touches[0].clientY - y0;
      if (dy > 0) { e.preventDefault(); ty(hoja, dy); }
    }, { passive: false });
    hoja.addEventListener('touchend', e => {
      if (y0 === null) return;
      const vel = dy / Math.max(1, e.timeStamp - t0); y0 = null;
      if (dy > 90 || vel > .6) cerrar();
      else if (dy > 0) mueve() ? G.to(hoja, { y: 0, duration: .45, ease: 'back.out(1.6)' }) : ty(hoja, 0);
    });
  }

  /* ---------- visor de fotos a pantalla completa ---------- */
  function visor() {
    const v = $('.visor'), dj = $('.gl-datos'); if (!v || !dj) return;
    const datos = JSON.parse(dj.textContent);
    const img = $('img', v), cap = $('figcaption', v), fig = $('.visor-fig', v), fondo = $('.visor-fondo', v);
    const ant = $('.visor-ant', v), sig = $('.visor-sig', v);
    let i = 0, abierto = false, origen = null;
    ant.hidden = sig.hidden = datos.length < 2;
    sinScroll(v);
    const pinta = () => { const d = datos[i]; img.src = d.src; img.width = d.w; img.height = d.h; img.alt = d.pie; cap.textContent = `${d.pie} · ${i + 1} de ${datos.length}`; };
    function abrir(k, btn) {
      i = k; origen = btn; pinta(); v.hidden = false; abierto = true;
      if (mueve()) {
        G.killTweensOf([fig, fondo]);
        G.fromTo(fondo, { opacity: 0 }, { opacity: 1, duration: .3 });
        G.fromTo(fig, { opacity: 0, scale: .94, y: 0 }, { opacity: 1, scale: 1, duration: .45, ease: 'power3.out' });
      }
      $('.visor-x', v).focus({ preventScroll: true });
    }
    function cerrar() {
      if (!abierto) return; abierto = false;
      const fin = () => { v.hidden = true; if (G) G.set([fig, fondo, img], { clearProps: 'transform,opacity' }); else { fig.style.transform = ''; fondo.style.opacity = ''; } if (origen) origen.focus({ preventScroll: true }); };
      if (mueve()) { G.to(fondo, { opacity: 0, duration: .22 }); G.to(fig, { opacity: 0, scale: .96, duration: .22, onComplete: fin }); } else fin();
    }
    function paso(s) {
      i = (i + s + datos.length) % datos.length; pinta();
      if (mueve()) G.fromTo(img, { opacity: 0, x: s * 36 }, { opacity: 1, x: 0, duration: .38, ease: 'power3.out' });
    }
    $$('.gl-b').forEach(b => b.addEventListener('click', () => abrir(+b.dataset.i, b)));
    $('.visor-x', v).addEventListener('click', cerrar);
    fondo.addEventListener('click', cerrar);
    ant.addEventListener('click', () => paso(-1)); sig.addEventListener('click', () => paso(1));
    document.addEventListener('keydown', e => {
      if (!abierto) return;
      if (e.key === 'Escape') cerrar();
      else if (e.key === 'ArrowLeft') paso(-1);
      else if (e.key === 'ArrowRight') paso(1);
      else if (e.key === 'Tab') atrapa(v, e);
    });
    // gestos: hacia abajo cierra (la foto sigue al dedo), a los lados cambia de foto
    let x0 = 0, y0 = 0, dx = 0, dy = 0, eje = null;
    v.addEventListener('touchstart', e => { const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; dx = dy = 0; eje = null; }, { passive: true });
    v.addEventListener('touchmove', e => {
      const t = e.touches[0]; dx = t.clientX - x0; dy = t.clientY - y0;
      if (!eje && Math.hypot(dx, dy) > 10) eje = Math.abs(dy) > Math.abs(dx) ? 'y' : 'x';
      if (eje === 'y' && dy > 0) { ty(fig, dy); fondo.style.opacity = String(Math.max(.25, 1 - dy / 380)); }
    }, { passive: true });
    v.addEventListener('touchend', () => {
      if (eje === 'y') {
        if (dy > 110) cerrar();
        else { fondo.style.opacity = ''; mueve() ? G.to(fig, { y: 0, duration: .4, ease: 'back.out(1.6)' }) : ty(fig, 0); }
      } else if (eje === 'x' && Math.abs(dx) > 60) paso(dx < 0 ? 1 : -1);
    });
  }

  /* ---------- barra fija: deslizar para ir al integrante anterior o siguiente ---------- */
  function barraFija() {
    const fija = $('.fija'); if (!fija) return;
    const ir = (url, s) => {
      if (mueve() && !VT) G.to('main', { opacity: 0, x: -48 * s, duration: .26, ease: 'power2.in', onComplete: () => { location.href = url; } });
      else location.href = url;
    };
    let x0 = 0, y0 = 0;
    fija.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    fija.addEventListener('touchend', e => {
      const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
      if (Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(dy)) ir(dx < 0 ? fija.dataset.sig : fija.dataset.ant, dx < 0 ? 1 : -1);
    }, { passive: true });
    addEventListener('pageshow', e => { if (e.persisted && G) G.set('main', { clearProps: 'transform,opacity' }); });
  }

  /* ---------- estrellas que titilan y estrellas fugaces (hub y tableros) ----------
     Solo opacidad y transform, con CSS y Web Animations: el compositor las mueve sin tocar el hilo principal. */
  function titileo(cont, n, maxY) {
    const fr = document.createDocumentFragment();
    for (let k = 0; k < n; k++) {
      const i = document.createElement('i'); i.className = 'tw'; i.setAttribute('aria-hidden', 'true');
      i.style.cssText = `--x:${(Math.random() * 100).toFixed(1)}%;--y:${(Math.random() * maxY).toFixed(1)}%;--s:${(1.3 + Math.random() * 1.8).toFixed(1)}px;`
        + `--d:${(2.4 + Math.random() * 3.6).toFixed(2)}s;--dl:${(-Math.random() * 5).toFixed(2)}s`;
      fr.appendChild(i);
    }
    cont.appendChild(fr);
  }
  function fugaces(heroe, el) {
    let t = 0, activo = false;
    const una = () => {
      const W = heroe.clientWidth, H = heroe.clientHeight, d = Math.min(W, 900) * .45;
      const a = (18 + Math.random() * 30) * Math.PI / 180, s = Math.random() < .5 ? 1 : -1;
      const x0 = W * (.15 + Math.random() * .7), y0 = H * (.05 + Math.random() * .3), dx = Math.cos(a) * s * d, dy = Math.sin(a) * d;
      const th = Math.atan2(dy, dx) * 180 / Math.PI;
      const T = (x, y, sx) => `translate(${(x - 140).toFixed(1)}px,${y.toFixed(1)}px) rotate(${th.toFixed(1)}deg) scaleX(${sx})`;
      el.animate([{ transform: T(x0, y0, .2), opacity: 0 }, { transform: T(x0 + dx * .45, y0 + dy * .45, 1), opacity: 1, offset: .45 }, { transform: T(x0 + dx, y0 + dy, .3), opacity: 0 }],
        { duration: 950, easing: 'cubic-bezier(.3,.1,.4,1)' });
    };
    const sigue = () => { clearTimeout(t); if (activo) t = setTimeout(() => { una(); sigue(); }, 4500 + Math.random() * 6500); };
    return { on() { if (!activo) { activo = true; t = setTimeout(() => { una(); sigue(); }, 1800); } }, off() { activo = false; clearTimeout(t); } };
  }
  // pausa lo que se mueve cuando el hero no está a la vista o la pestaña está oculta
  function enReposo(heroe, on, off) {
    let ver = true;
    const toca = () => { const si = ver && !document.hidden; heroe.classList.toggle('quieto', !si); si ? on() : off(); };
    new IntersectionObserver(([e]) => { ver = e.isIntersecting; toca(); }).observe(heroe);
    document.addEventListener('visibilitychange', toca);
    return toca;
  }

  /* ---------- hub: la Osa Mayor ----------
     El canvas pinta el fondo de estrellas una sola vez por tamaño. La constelación es SVG (líneas) y botones (estrellas y nombres).
     Las etiquetas se acomodan solas para no encimarse; la de Dahel va arriba de su estrella y más grande. */
  function cielo() {
    const heroe = $('.hub-heroe'), dj = $('#cielo'); if (!heroe || !dj) return;
    const D = JSON.parse(dj.textContent);
    const cv = $('.cielo-c', heroe), fondoC = $('.cielo-fondo-c', heroe), osa = $('.osa', heroe), svg = $('.osa-svg', heroe);
    const tr = $('.osa-tr', heroe), pt = $('.osa-pt', heroe), viajero = $('.viajero', heroe), carta = $('.mini-carta', heroe), txt = $('.hub-txt', heroe);
    const btns = $$('.e-btn', heroe), polar = $('.e-polar', heroe), yoB = $('.e-btn.dahel', heroe);
    const porE = Object.fromEntries(gente.map(g => [g.estrella, g]));
    const nodo = n => (n === 'Polaris' ? polar : btns.find(b => b.dataset.estrella === n));
    let W = 0, H = 0, pos = {}, sel = null, vivo = false, anims = [];
    const fug = fugaces(heroe, $('.fugaz', heroe));

    titileo(fondoC, innerWidth < 700 ? 14 : 22, 62);
    [...btns, polar].forEach((b, k) => { b.style.setProperty('--d', (3.6 + (k % 4) * .55).toFixed(2) + 's'); b.style.setProperty('--dl', (-k * .7).toFixed(1) + 's'); });

    function pintaFondo() {
      const w = fondoC.clientWidth, h = fondoC.clientHeight; if (!w || !h) return;
      const dpr = Math.min(devicePixelRatio || 1, 2), ctx = cv.getContext('2d');
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#D4EDFC';
      for (let k = 0, n = w < 700 ? 150 : 260; k < n; k++) {
        const y = Math.random() * h;
        ctx.globalAlpha = (.18 + Math.random() * .62) * (1 - y / h * .45);
        ctx.beginPath(); ctx.arc(Math.random() * w, y, .3 + Math.random() ** 3 * 1.4, 0, 6.2832); ctx.fill();
      }
    }

    function etiquetas(cajaTxt) {
      const orden = [yoB, polar, ...D.trazo.map(nodo), nodo('Alcor')].filter((x, k, a) => x && a.indexOf(x) === k);
      const med = orden.map(el => { const e = $('.e-nom', el); return { el, e, w: e.offsetWidth, h: e.offsetHeight, p: pos[el === polar ? 'Polaris' : el.dataset.estrella] }; });
      const cajas = Object.values(pos).map(p => ({ x: p.x - 8, y: p.y - 8, w: 16, h: 16 })).concat(cajaTxt ? [cajaTxt] : []);
      // las líneas también estorban: puntos cada 7 px a lo largo del trazo y de los punteros
      const tramos = D.trazo.slice(1).map((n, k) => [pos[D.trazo[k]], pos[n]]).concat([[pos.Merak, pos.Polaris]]);
      for (const [a, b] of tramos) for (let d = Math.hypot(b.x - a.x, b.y - a.y), t = 7; t < d - 7; t += 7)
        cajas.push({ x: a.x + (b.x - a.x) * t / d - 2, y: a.y + (b.y - a.y) * t / d - 2, w: 4, h: 4 });
      const choca = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
      for (const m of med) {
        if (!m.p) continue;
        const yo = m.el === yoB, g = yo ? 18 : 11, { w, h } = m;
        const cand = yo ? [[-w / 2, -g - h], [-w * .15, -g - h], [-w * .85, -g - h], [g + 6, -h / 2], [-w - g - 6, -h / 2], [-w / 2, g], [-w * .15, g], [-w * .85, g]]
          : [[g, -h / 2], [-w - g, -h / 2], [-w / 2, g - 1], [-w / 2, -g - h + 1], [g - 5, g - 7], [g - 5, -g - h + 7], [-w - g + 5, g - 7], [-w - g + 5, -g - h + 7]];
        let mejor = null, costo = Infinity;
        for (const [dx, dy] of cand) {
          const c = { x: m.p.x + dx, y: m.p.y + dy, w, h }; let s = 0;
          for (const o of cajas) s += choca(c, o);
          s += (Math.max(0, 8 - c.x) + Math.max(0, c.x + w - W + 8)) * h * 4 + (Math.max(0, 58 - c.y) + Math.max(0, c.y + h - H + 8)) * w * 4;
          if (s < costo) { costo = s; mejor = [dx, dy, c]; if (!s) break; }
        }
        const c = mejor[2]; cajas.push({ x: c.x - 5, y: c.y - 4, w: c.w + 10, h: c.h + 8 });  // aire entre etiquetas
        m.e.style.setProperty('--lx', mejor[0].toFixed(1) + 'px'); m.e.style.setProperty('--ly', mejor[1].toFixed(1) + 'px');
      }
    }

    function medir() {
      const r = heroe.getBoundingClientRect(); if (!r.width || !r.height) return;
      W = r.width; H = r.height;
      const t = txt.getBoundingClientRect(), cajaTxt = { x: t.left - r.left - 6, y: t.top - r.top - 10, w: t.width + 12, h: t.height + 16 };
      const L = W >= H ? D.land : D.port;
      // celular: entre la barra y el texto; escritorio: a la derecha del texto
      const [bx, by, bw, bh] = W >= 900 ? [W * .5, H * .14, W * .44, H * .7] : [W * .07, Math.max(84, H * .1), W * .86, Math.min(H * .46, cajaTxt.y - Math.max(84, H * .1) - 34)];
      const h = Math.min(bh, bw / L.a), w = h * L.a, ox = bx + (bw - w) / 2, oy = by + (bh - h) / 2;
      pos = {};
      for (const [n, [x, y, m]] of Object.entries(L.s)) pos[n] = { x: ox + x * w, y: oy + y * h, m };
      // shortcut: Alcor está a 12′ de Mizar; se separa para que se vea y se pueda tocar (no es su distancia real)
      const a = pos.Alcor, z = pos.Mizar;
      if (a && z) { const d = Math.hypot(a.x - z.x, a.y - z.y) || 1, k = Math.max(30, w * .07); a.x = z.x + (a.x - z.x) / d * k; a.y = z.y + (a.y - z.y) / d * k; }
      for (const [n, p] of Object.entries(pos)) { const el = nodo(n); if (el) { el.style.setProperty('--x', p.x.toFixed(1) + 'px'); el.style.setProperty('--y', p.y.toFixed(1) + 'px'); } }
      svg.setAttribute('viewBox', `0 0 ${W.toFixed(1)} ${H.toFixed(1)}`);
      tr.setAttribute('points', D.trazo.map(n => `${pos[n].x.toFixed(1)},${pos[n].y.toFixed(1)}`).join(' '));
      pt.setAttribute('x1', pos.Merak.x.toFixed(1)); pt.setAttribute('y1', pos.Merak.y.toFixed(1));
      pt.setAttribute('x2', pos.Polaris.x.toFixed(1)); pt.setAttribute('y2', pos.Polaris.y.toFixed(1));
      etiquetas(W >= 900 ? cajaTxt : null);
      pintaFondo();
      if (sel) colocaCarta();
      if (vivo) viaje();
    }

    // la luz que recorre la Osa: del mango, por el cuenco y los punteros, hasta la Polar; se detiene un momento en Megrez (Dahel)
    function viaje() {
      anims.forEach(x => x.cancel()); anims = [];
      if (!mueve()) return;
      const pts = D.viaje.map(n => ({ n, ...pos[n] })), seg = pts.slice(1).map((p, k) => Math.hypot(p.x - pts[k].x, p.y - pts[k].y));
      const pausa = seg.reduce((s, x) => s + x, 0) * .22, total = seg.reduce((s, x) => s + x, 0) + pausa, MOV = .56, T = 10000;
      const fr = []; let acc = 0, enMegrez = 0;
      const tf = p => `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`;
      pts.forEach((p, k) => {
        if (k) acc += seg[k - 1];
        fr.push({ transform: tf(p), opacity: k ? 1 : 0, offset: acc / total * MOV });
        if (p.n === 'Megrez') { enMegrez = acc / total * MOV; acc += pausa; fr.push({ transform: tf(p), opacity: 1, offset: acc / total * MOV }); }
      });
      const fin = pts[pts.length - 1];
      fr.push({ transform: tf(fin), opacity: 0, offset: MOV + .05 }, { transform: tf(fin), opacity: 0, offset: 1 });
      const o = { duration: T, iterations: Infinity, delay: 400 };
      anims.push(viajero.animate(fr, o));
      const golpe = (el, at, k) => el && anims.push(el.animate([{ transform: 'scale(1)', offset: 0 }, { transform: 'scale(1)', offset: at }, { transform: `scale(${k})`, offset: Math.min(.99, at + .025) },
        { transform: 'scale(1)', offset: Math.min(.995, at + .1) }, { transform: 'scale(1)', offset: 1 }], o));
      golpe($('.e-nuc', yoB), enMegrez + .01, 1.8);
      golpe($('.e-nuc', polar), MOV - .005, 2.6);  // al núcleo: el halo ya «respira» con CSS y dos animaciones de transform en el mismo elemento sacan ambas del compositor
    }

    function colocaCarta() {
      const p = pos[sel]; if (!p) return;
      const cw = carta.offsetWidth, ch = carta.offsetHeight;
      let y = p.y + 30; if (y + ch > H - 12) y = p.y - ch - 30;
      carta.style.left = Math.min(Math.max(12, p.x - cw / 2), W - cw - 12) + 'px';
      carta.style.top = Math.max(12, y) + 'px';
    }
    function abre(b, teclado) {
      const n = b.dataset.estrella, g = porE[n]; if (!g) return;
      if (sel === n) return cierra();
      sel = n; btns.forEach(x => { x.setAttribute('aria-expanded', String(x === b)); x.classList.toggle('sel', x === b); });
      carta.innerHTML = `<img src="${esc(g.img)}" alt="" width="62" height="78"><div><span class="mc-e">${esc(g.estrella)} · estrella ${g.num}</span>`
        + `<b>${esc(g.nombre)}</b><small>${esc(g.rol)}</small></div><a href="${esc(g.slug)}/">Ver su tablero ${FLECHA}</a>`;
      carta.hidden = false; colocaCarta();
      if (mueve()) G.fromTo(carta, { opacity: 0, y: 10, scale: .96 }, { opacity: 1, y: 0, scale: 1, duration: .4, ease: 'power3.out' });
      if (teclado) $('a', carta).focus({ preventScroll: true });
    }
    function cierra(volver) {
      if (!sel) return;
      const b = btns.find(x => x.dataset.estrella === sel);
      sel = null; carta.hidden = true; btns.forEach(x => { x.setAttribute('aria-expanded', 'false'); x.classList.remove('sel'); });
      if (volver && b) b.focus({ preventScroll: true });
    }
    btns.forEach(b => { b.setAttribute('aria-expanded', 'false'); b.addEventListener('click', e => abre(b, e.detail === 0)); });
    document.addEventListener('pointerdown', e => { if (sel && !carta.contains(e.target) && !e.target.closest('.e-btn')) cierra(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && sel) cierra(true); });

    // entrada: el fondo aparece, las estrellas se encienden en el orden del trazo, la línea se dibuja, los punteros llegan a la Polar
    // y al final los nombres; el de Dahel al último. Después solo queda lo que mueve el compositor.
    function entrada() {
      const vive = () => {
        vivo = true; heroe.classList.add('vivo');
        G.set($$('.e-halo, .e-nuc, .e-nom', heroe), { clearProps: 'transform,opacity' });
        viaje();
        enReposo(heroe, () => { fug.on(); anims.forEach(x => x.play()); }, () => { fug.off(); anims.forEach(x => x.pause()); })();
      };
      const orden = [...new Set([...D.trazo, 'Alcor'])].map(nodo).filter(Boolean);
      const halos = orden.map(b => $('.e-halo', b)), nucs = orden.map(b => $('.e-nuc', b));
      const noms = orden.filter(b => b !== yoB).map(b => $('.e-nom', b)), M = pos.Merak, Pl = pos.Polaris;
      if (G && reduce.matches) {  // «reducir movimiento»: las estrellas se encienden con fundido y luego solo titilan
        const tl = G.timeline({ defaults: { ease: 'power1.out' }, onComplete: () => { heroe.classList.add('vivo'); enReposo(heroe, () => {}, () => {})(); } });
        fundido(tl, [fondoC], { duration: 1.4 }, 0);
        fundido(tl, [...nucs, ...halos], { duration: .6, stagger: .06 }, .2);
        fundido(tl, [tr, pt], { duration: 1.2 }, .8);
        fundido(tl, $$('.e-halo, .e-nuc', polar), { duration: .8 }, 1.4);
        fundido(tl, [...noms, $('.e-nom', polar), $('.e-nom', yoB)], { duration: .6, stagger: .06 }, 1.5);
        return;
      }
      if (!mueve()) return;
      const L = tr.getTotalLength();
      G.timeline({ defaults: { ease: 'power3.out' }, onComplete: vive })
        .from(fondoC, { opacity: 0, duration: 1.4, ease: 'power1.out' }, 0)
        .from(nucs, { scale: 0, duration: .55, stagger: .12, ease: 'back.out(3)' }, .25)
        .from(halos, { scale: 0, opacity: 0, duration: .9, stagger: .12 }, .25)
        .fromTo(tr, { strokeDasharray: L, strokeDashoffset: L }, { strokeDashoffset: 0, duration: 2, ease: 'power2.inOut', onComplete: () => G.set(tr, { clearProps: 'strokeDasharray,strokeDashoffset' }) }, .35)
        .fromTo(pt, { attr: { x2: M.x, y2: M.y } }, { attr: { x2: Pl.x, y2: Pl.y }, duration: 1, ease: 'power2.inOut' }, 2.2)
        .from($$('.e-halo, .e-nuc', polar), { scale: 0, opacity: 0, duration: .7, ease: 'back.out(2.4)' }, 3.05)
        .from([...noms, $('.e-nom', polar)], { opacity: 0, scale: .85, duration: .5, stagger: .07 }, 2.4)
        .from($('.e-nom', yoB), { opacity: 0, scale: .55, duration: .8, ease: 'back.out(2)' }, 3.3)
        .fromTo($('.e-halo', yoB), { scale: 1 }, { scale: 1.6, duration: .45, yoyo: true, repeat: 1, ease: 'power2.inOut' }, 3.3);
    }

    // escritorio: paralaje con el ratón (transform de dos capas)
    if (mueve() && matchMedia('(hover: hover) and (pointer: fine)').matches) {
      const q = (el, p) => G.quickTo(el, p, { duration: 1.1, ease: 'power3' });
      const ox = q(osa, 'x'), oy = q(osa, 'y'), fx = q(fondoC, 'x'), fy = q(fondoC, 'y');
      heroe.addEventListener('pointermove', e => {
        const r = heroe.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        ox(x * 12); oy(y * 12); fx(x * 30); fy(y * 30);
      }, { passive: true });
      heroe.addEventListener('pointerleave', () => { ox(0); oy(0); fx(0); fy(0); });
    }

    let pend = 0, ancho = 0;
    new ResizeObserver(() => { const w = heroe.clientWidth; if (w === ancho && vivo) return; ancho = w; cancelAnimationFrame(pend); pend = requestAnimationFrame(medir); }).observe(heroe);
    if (document.fonts) document.fonts.ready.then(medir);
    medir(); entrada(); polvo(heroe);
  }

  /* ---------- tablero individual: el hero también vive ---------- */
  function heroePersona() {
    const h = $('.persona .heroe'); if (!h) return;
    titileo($('.heroe-cielo', h), 12, 70);
    const f = document.createElement('i'); f.className = 'fugaz'; f.setAttribute('aria-hidden', 'true'); h.appendChild(f);
    if (G && reduce.matches) { setTimeout(() => { h.classList.add('vivo'); enReposo(h, () => {}, () => {})(); }, 1300); return; }  // solo titileo
    if (!mueve()) return;
    const fug = fugaces(h, f);
    setTimeout(() => { h.classList.add('vivo'); enReposo(h, fug.on, fug.off)(); }, 1300);
    polvo(h);
    // las estrellas de su constelación se encienden una por una; la suya al final, más grande
    const sv = $('.cielo-fondo', h);
    if (sv) {
      const gs = $$('g', sv), yo = $('g.yo', sv), resto = gs.filter(g => g !== yo);
      G.timeline({ defaults: { ease: 'back.out(2.6)' }, delay: .35 })
        .from(resto.map(g => $('.nucleo', g)), { scale: 0, transformOrigin: '50% 50%', duration: .5, stagger: .09 }, 0)
        .from(resto.map(g => $('.halo', g)), { scale: 0, opacity: 0, transformOrigin: '50% 50%', duration: .8, stagger: .09, ease: 'power3.out' }, 0)
        .from($$('.tr, .pt', sv), { opacity: 0, duration: 1.2, ease: 'power1.out' }, .5)
        .from(yo ? [$('.nucleo', yo), $('.halo', yo)] : [], { scale: 0, transformOrigin: '50% 50%', duration: 1, ease: 'elastic.out(1, .45)' }, .9);
    }
    // escritorio: el retrato se inclina hacia el ratón, como una tarjeta en la mano
    const ret = $('.retrato', h);
    if (ret && fino.matches) {
      G.set(ret, { transformPerspective: 900 });
      const rx = G.quickTo(ret, 'rotationX', { duration: .9, ease: 'power3' }), ry = G.quickTo(ret, 'rotationY', { duration: .9, ease: 'power3' });
      h.addEventListener('pointermove', e => {
        const r = h.getBoundingClientRect(); ry(((e.clientX - r.left) / r.width - .5) * 16); rx(((e.clientY - r.top) / r.height - .5) * -11);
      }, { passive: true });
      h.addEventListener('pointerleave', () => { rx(0); ry(0); });
    }
  }

  /* ---------- compartir: la tarjeta 1080×1350 como imagen y el texto del post ----------
     LinkedIn muestra chica la vista previa de una liga; una imagen ocupa todo el ancho del feed. Ninguna página puede pasarle imagen y texto juntos,
     así que hay dos caminos:
     · Con servidor (body[data-publicar], LinkedIn aprendizajes/compartir/): la ventana enseña la tarjeta y el texto editable, y «Publicar en LinkedIn»
       manda el texto al worker, que pide permiso, sube la tarjeta y publica. Al volver, ?publicado=urn… o ?error=…
     · Sin servidor: en celular un solo toque copia el texto con la liga y abre el menú con la tarjeta (la app de LinkedIn tira el texto; se pega);
       en escritorio la ventana descarga la tarjeta y abre el editor de LinkedIn con el texto.
     Sin JS queda el enlace share-offsite del href. */
  const PUB = (document.body.dataset.publicar || '').replace(/\/$/, '');
  const linkedin = (texto, url) => 'https://www.linkedin.com/feed/?shareActive=true&text=' + encodeURIComponent(`${texto} ${url}`);
  const tactil = () => matchMedia('(pointer: coarse)').matches && !!navigator.share;
  const imgs = {};
  const trae = src => (imgs[src] ||= fetch(src).then(r => (r.ok ? r.blob() : Promise.reject(r.status))));
  const PASOS = ['Se descarga la tarjeta y se abre LinkedIn con el texto y la liga ya escritos.', 'En LinkedIn, toca el ícono de imagen y elige la tarjeta.', 'Publica.'];
  let comp = null, compDe = null;
  const cierra = () => { if (!comp) return; comp.hidden = true; if (compDe) compDe.focus({ preventScroll: true }); };
  async function compartirImagen() {  // celular: el toque del botón es el gesto que pide navigator.share
    const { url, texto, img, nombre } = compDe.dataset, todo = `${texto}\n${url}`;
    if (navigator.clipboard) navigator.clipboard.writeText(todo).catch(() => {});  // sin await: el menú de compartir necesita el mismo toque
    aviso('Texto con la liga copiado: en LinkedIn, mantén presionado y pega');
    try {
      const b = await trae(img).catch(() => null);
      const f = b && new File([b], nombre || 'north-star.jpg', { type: b.type || 'image/jpeg' });
      if (f && navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f], text: todo });
      else await navigator.share({ title: document.title, text: texto, url });
      cierra();
    } catch (err) { if (err && err.name === 'NotAllowedError') aviso('La imagen ya está lista: toca Compartir otra vez'); }
  }
  function aMano() {  // escritorio sin servidor, o «otra forma» con servidor
    if (tactil()) return compartirImagen();
    const d = Object.assign(document.createElement('a'), { href: compDe.dataset.img, download: compDe.dataset.nombre });
    document.body.appendChild(d); d.click(); d.remove();
    open(linkedin(compDe.dataset.texto, compDe.dataset.url), '_blank', 'noopener');
    cierra(); aviso('Tarjeta descargada: agrégala con el ícono de imagen de LinkedIn');
  }
  function publica() {  // navegación normal (no fetch): LinkedIn pide permiso en su propia página y regresa aquí
    const ta = $('.comp-texto', comp), texto = ta.value.trim();
    if (!texto) { ta.focus(); return; }
    const f = Object.assign(document.createElement('form'), { method: 'POST', action: PUB + '/publicar', hidden: true });
    const campos = { slug: document.body.dataset.slug || 'equipo', texto, volver: location.origin + location.pathname };
    for (const [k, v] of Object.entries(campos)) f.appendChild(Object.assign(document.createElement('input'), { type: 'hidden', name: k, value: v }));
    const b = $('.comp-pub', comp); b.disabled = true; b.lastChild.textContent = 'Abriendo LinkedIn…';
    document.body.appendChild(f); f.submit();
  }
  function ventana() {
    if (comp) return comp;
    comp = document.createElement('div');
    comp.className = 'comp'; comp.hidden = true;
    comp.setAttribute('role', 'dialog'); comp.setAttribute('aria-modal', 'true'); comp.setAttribute('aria-labelledby', 'comp-t');
    comp.innerHTML = '<div class="comp-fondo"></div><div class="comp-caja"><img class="comp-img" alt="La tarjeta que se va a compartir" width="1080" height="1350">'
      + '<div class="comp-tx"><div class="hoja-tope"><h2 id="comp-t"></h2><button class="cerrar" type="button" aria-label="Cerrar">'
      + '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button></div>'
      + '<p class="comp-intro"></p><div class="comp-edita"><label class="comp-l" for="comp-texto">Texto del post</label>'
      + '<textarea id="comp-texto" class="comp-texto" rows="7" maxlength="2900" spellcheck="true"></textarea><p class="comp-cuenta" aria-live="polite"></p></div>'
      + '<ol class="comp-pasos"></ol><div class="botones"><button class="btn pri comp-pub" type="button"></button><a class="btn comp-ir" href="#"></a>'
      + '<button class="btn comp-liga" type="button">Solo la liga</button></div></div></div>';
    document.body.appendChild(comp);
    $('.cerrar', comp).addEventListener('click', cierra);
    $('.comp-fondo', comp).addEventListener('click', cierra);
    sinScroll(comp);
    comp.addEventListener('keydown', e => { if (e.key === 'Escape') cierra(); else if (e.key === 'Tab') atrapa(comp, e); });
    const ta = $('.comp-texto', comp), cuenta = () => { $('.comp-cuenta', comp).textContent = `${ta.value.length.toLocaleString('es-MX')} de 2,900 caracteres`; };
    ta.addEventListener('input', cuenta); comp.cuenta = cuenta;
    $('.comp-pub', comp).addEventListener('click', publica);
    $('.comp-ir', comp).addEventListener('click', e => { e.preventDefault(); aMano(); });
    $('.comp-liga', comp).addEventListener('click', async () => {
      const { url, texto } = compDe.dataset;
      if (tactil()) { try { await navigator.share({ title: document.title, text: texto, url }); } catch (_) { /* cancelado */ } }
      else open(linkedin(texto, url), '_blank', 'noopener');
      cierra();
    });
    return comp;
  }

  $$('[data-compartir]').forEach(a => a.addEventListener('click', e => {
    const { url, texto, img } = a.dataset;
    e.preventDefault(); compDe = a;
    if (!img) return tactil() ? navigator.share({ title: document.title, text: texto, url }).catch(() => {}) : open(linkedin(texto, url), '_blank', 'noopener');
    const cel = tactil();
    if (!PUB && cel) return compartirImagen();  // un solo toque: menú del teléfono con la tarjeta y el texto copiado
    const v = ventana(), svg = $('svg', a) ? $('svg', a).outerHTML : '';
    if (cel) trae(img).catch(() => {});
    $('.comp-img', v).src = img; v.classList.toggle('pub', !!PUB);
    $('#comp-t', v).textContent = PUB ? 'Publícalo en LinkedIn' : 'Compártelo con la imagen grande';
    $('.comp-intro', v).textContent = PUB ? 'Revisa o cambia el texto. Se publica en tu perfil con la tarjeta grande; la primera vez LinkedIn te pide permiso.'
      : 'En LinkedIn la vista previa de una liga sale chica. Como imagen, la tarjeta ocupa todo el ancho del feed.';
    $('.comp-edita', v).hidden = $('.comp-pub', v).hidden = !PUB;
    $('.comp-pasos', v).hidden = $('.comp-liga', v).hidden = !!PUB;
    $('.comp-pasos', v).innerHTML = PASOS.map(t => `<li>${esc(t)}</li>`).join('');
    if (PUB) { $('.comp-texto', v).value = `${texto}\n${url}`; v.cuenta(); const b = $('.comp-pub', v); b.disabled = false; b.innerHTML = svg + '<span>Publicar en LinkedIn</span>'; }
    $('.comp-ir', v).className = 'btn comp-ir' + (PUB ? '' : ' pri');
    $('.comp-ir', v).innerHTML = PUB ? (cel ? 'Compartir solo la imagen' : 'Hacerlo a mano') : svg + 'Descargar imagen y abrir LinkedIn';
    v.hidden = false; $('.cerrar', v).focus({ preventScroll: true });
    if (mueve()) G.fromTo($('.comp-caja', v), { opacity: 0, y: 18, scale: .97 }, { opacity: 1, y: 0, scale: 1, duration: .45, ease: 'power3.out' });
  }));
  // celular sin servidor: la tarjeta se baja en cuanto la página está quieta, para que el primer toque ya la comparta
  if (!PUB && tactil() && $('[data-compartir][data-img]')) {
    const baja = () => trae($('[data-compartir][data-img]').dataset.img).catch(() => {});
    if (window.requestIdleCallback) requestIdleCallback(baja, { timeout: 4000 }); else setTimeout(baja, 2500);
  }

  // de regreso del worker: ?publicado=urn:li:share:… o ?error=…
  {
    const q = new URLSearchParams(location.search), id = q.get('publicado'), er = q.get('error');
    if (id || er) {
      history.replaceState(null, '', location.pathname + location.hash);
      const ERR = { cancelado: 'No se publicó: cancelaste el permiso en LinkedIn', vencido: 'Pasó mucho tiempo; toca Compartir otra vez',
        origen: 'No se pudo publicar desde aquí', largo: 'El texto es muy largo para publicarlo desde aquí' };
      if (id) aviso('Publicado en tu LinkedIn', /^urn:li:(share|ugcPost):\d+$/.test(id) ? `https://www.linkedin.com/feed/update/${id}/` : '');
      else aviso(ERR[er] || 'LinkedIn no lo aceptó; intenta otra vez o compártelo a mano');
    }
  }

  /* ---------- carriles horizontales: la tarjeta del centro crece; las fotos tienen paralaje ---------- */
  function carril(cont, items, aplica) {
    if (!cont || !items.length) return () => {};
    let pend = false;
    const upd = () => {
      pend = false;
      const r = cont.getBoundingClientRect(), c = r.left + r.width / 2;
      const ds = items.map(it => { const b = it.getBoundingClientRect(); return Math.max(-1.5, Math.min(1.5, (b.left + b.width / 2 - c) / (b.width || 1))); });
      items.forEach((it, k) => aplica(it, ds[k]));
    };
    const pide = () => { if (!pend) { pend = true; requestAnimationFrame(upd); } };
    cont.addEventListener('scroll', pide, { passive: true }); addEventListener('resize', pide); upd();
    return () => { cont.removeEventListener('scroll', pide); removeEventListener('resize', pide); items.forEach(i => { i.style.transform = ''; }); };
  }

  /* ---------- cifras que cuentan hacia arriba (el HTML ya trae el valor final) ---------- */
  const num = (x, d) => Math.abs(x).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  function textoCuenta(el, x) {
    const pre = el.dataset.pre || '', d = +el.dataset.dec || 0, r = +x.toFixed(d);
    return (pre === '+' ? '' : pre) + (r < 0 ? '−' : pre === '+' ? '+' : '') + num(r, d) + (el.dataset.suf || '');
  }

  /* ---------- de una página a otra: la foto que se toca se convierte en el retrato del tablero que abre ----------
     El CSS nombra «retrato» al retrato del hero; al salir, ese nombre pasa a la foto tocada (carta, siguiente, equipo, hoja de redes)
     y se le quita al retrato propio si no está a la vista, para que la foto no vuele desde fuera de la pantalla. */
  function puente() {
    if (!VT) return;
    let tocado = null;
    document.addEventListener('click', e => { tocado = e.target.closest('a[href]'); }, true);
    const aLaVista = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight; };
    const nombrados = [];
    const nombra = (el, n) => { el.style.viewTransitionName = n; nombrados.push(el); };
    addEventListener('pageswap', e => {
      if (!e.viewTransition || !mueve()) return;
      const destino = e.activation && e.activation.entry && e.activation.entry.url, propio = $('.heroe .retrato');
      const aPersona = !!destino && /\/aprendizajes\/[a-z-]+\/$/.test(new URL(destino).pathname);
      const mismo = tocado && destino && tocado.href.split('#')[0] === destino.split('#')[0];
      const foto = mismo && aPersona && ($('.c-foto', tocado) || $('img', tocado) || $('img', tocado.closest('.mini-carta, .rr') || tocado));
      if (foto && aLaVista(foto)) { nombra(foto, 'retrato'); if (propio) nombra(propio, 'none'); }
      else if (propio && (!aPersona || !aLaVista(propio))) nombra(propio, 'none');
    });
    addEventListener('pageshow', () => { nombrados.splice(0).forEach(el => { el.style.viewTransitionName = ''; }); tocado = null; });
  }

  /* ---------- polvo de estrellas: el ratón deja chispas en el cielo y un toque suelta un puñado ----------
     Un grupo fijo de 22 puntos que se reciclan; cada chispa es una animación de transform y opacidad (compositor). */
  function polvo(zona) {
    if (!zona) return;
    const pool = Array.from({ length: 22 }, () => { const i = document.createElement('i'); i.className = 'polvo'; i.setAttribute('aria-hidden', 'true'); zona.appendChild(i); return i; });
    let k = 0, ult = 0, px = null, py = null;
    const chispa = (x, y, ang, dist, dur, s) => {
      const el = pool[k++ % pool.length], dx = Math.cos(ang) * dist, dy = Math.sin(ang) * dist;
      el.animate([{ transform: `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${s.toFixed(2)})`, opacity: 1 },
        { transform: `translate(${(x + dx).toFixed(1)}px,${(y + dy).toFixed(1)}px) scale(0)`, opacity: 0 }], { duration: dur, easing: 'cubic-bezier(.2,.7,.3,1)' });
    };
    const punto = e => { const r = zona.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    zona.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || !mueve() || e.timeStamp - ult < 22) return;
      const [x, y] = punto(e), v = px === null ? 0 : Math.hypot(x - px, y - py); ult = e.timeStamp; px = x; py = y;
      if (v > 4) chispa(x, y, Math.PI / 2 + (Math.random() - .5) * 1.8, 20 + Math.random() * 36, 800 + Math.random() * 600, .7 + Math.random() * .8);
    }, { passive: true });
    zona.addEventListener('pointerleave', () => { px = py = null; });
    zona.addEventListener('pointerdown', e => {
      if (!mueve() || e.target.closest('a, button, .mini-carta')) return;
      const [x, y] = punto(e);
      for (let j = 0; j < 10; j++) chispa(x, y, j / 10 * Math.PI * 2 + Math.random() * .5, 30 + Math.random() * 40, 750 + Math.random() * 450, .55 + Math.random() * .6);
    }, { passive: true });
  }

  /* ---------- etiquetas que se descifran: de signos al azar a su texto, letra por letra (fuente mono: el ancho no cambia) ----------
     El lector de pantalla lee el texto real (.sr); lo que cambia está en un span con aria-hidden. */
  const SIGNOS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789+−%/·';
  function descifra(el, retraso = 0, dur = 750) {
    const fin = el.textContent; if (!fin.trim() || fin.length > 60 || el.children.length || el.dataset.cifrado) return null;  // con hijos (el subrol de Humberto) no se toca
    el.dataset.cifrado = '1';
    const sr = Object.assign(document.createElement('span'), { className: 'sr', textContent: fin });
    const vis = Object.assign(document.createElement('span'), { textContent: fin }); vis.setAttribute('aria-hidden', 'true');
    el.textContent = ''; el.append(sr, vis);
    const azar = () => SIGNOS[Math.random() * SIGNOS.length | 0];
    return () => {
      const t0 = performance.now() + retraso * 1000; let ult = 0;
      const paso = () => {
        const t = performance.now();
        if (t < t0) return requestAnimationFrame(paso);
        const p = Math.min(1, (t - t0) / dur);
        if (p >= 1) { vis.textContent = fin; return; }
        if (t - ult > 45) {  // como mucho ~22 cambios por segundo: cada uno recalcula el layout de una línea corta
          ult = t; const n = Math.floor(p * fin.length);
          vis.textContent = fin.slice(0, n) + Array.from(fin.slice(n), c => (c === ' ' ? ' ' : azar())).join('');
        }
        requestAnimationFrame(paso);
      };
      requestAnimationFrame(paso);
    };
  }

  /* ---------- luz que sigue al ratón en tarjetas (escritorio) ---------- */
  function luces() {
    if (!fino.matches) return;
    $$('.carta, .siguiente, .ap, .ci-c, .cita').forEach(el => {
      el.classList.add('luz');
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--mx', (e.clientX - r.left).toFixed(0) + 'px'); el.style.setProperty('--my', (e.clientY - r.top).toFixed(0) + 'px');
      }, { passive: true });
    });
  }

  /* ---------- con «reducir movimiento»: nada se desplaza ni crece, pero la página no queda muerta ----------
     Solo fundidos (opacidad), el titileo lento de las estrellas y las cifras que cuentan, como recomienda Apple para ese ajuste. */
  function suave() {
    if (!G || !ST) return;
    G.registerPlugin(ST);
    G.matchMedia().add('(prefers-reduced-motion: reduce)', () => {
      raiz.classList.add('suave');
      const hub = !!$('.hub-heroe');
      const tl = G.timeline({ defaults: { ease: 'power1.out', duration: .8 } });
      const de = (s, at, d) => fundido(tl, $$(s), { duration: d || .8, stagger: .08 }, at);
      de('.barra', 0); de(hub ? '.hub-txt .cargo' : '.heroe .cargo', .2); de(hub ? '.hub-txt h1' : '.nombre', .35, 1.1);
      de(hub ? '.hub-sub' : '.nombre .completo', .7); if (!hub) { de('.heroe-cielo', 0, 1.6); de('.heroe .retrato', .1, 1.2); de('.heroe .redes li', .8); }
      const revela = $$('.claro > .etq, .claro h2:not(.sr), .nota-pre, .cifra, .cifra-et, .cifra-tx, .por-que, .paso-tx, .paso-mas, .grafica, .sub-g, .logos li, .met .m, .tec li, .botones, .siguiente, .otros, .gl li, .aps-carril, .cartas, .ap.pila-c, .ci-p, .fl, .fl-det > li, .cargo-mas p, .final-tx p, .cita, .hp, .cuadres, .pasos-d > li');
      G.set(revela, { opacity: 0 });
      ST.batch(revela, { start: 'top 94%', once: true, onEnter: b => G.to(b, { opacity: 1, duration: .7, stagger: .07, ease: 'power1.out', overwrite: 'auto' }) });
      const cuentas = $$('[data-cuenta]').map(el => ({ el, fin: el.textContent }));
      cuentas.forEach(({ el, fin }) => {
        const o = { x: 0 }; let ult = 0; el.textContent = textoCuenta(el, 0);
        G.to(o, { x: parseFloat(el.dataset.cuenta), duration: 1.4, ease: 'power2.out', scrollTrigger: { trigger: el, start: 'top 94%', once: true },
          onUpdate: () => { const t = performance.now(), s = textoCuenta(el, o.x); if (t - ult > 60 && s !== el.textContent) { el.textContent = s; ult = t; } },
          onComplete: () => { el.textContent = fin; } });
      });
      $$('.cifra').forEach(c => ST.create({ trigger: c, start: 'top 92%', once: true, onEnter: () => c.classList.add('on') }));
      return () => { raiz.classList.remove('suave'); cuentas.forEach(({ el, fin }) => { el.textContent = fin; }); };
    });
  }

  /* ---------- todo lo que se mueve (solo con permiso de movimiento) ---------- */
  function movimiento() {
    if (!G || !ST) return;
    G.registerPlugin(ST); if (Split) G.registerPlugin(Split);
    ST.config({ ignoreMobileResize: true });
    const mm = G.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      raiz.classList.add('mov');
      const limpia = [];
      const hay = s => $$(s).length > 0;
      const hub = !!$('.hub-heroe');

      // entrada del hero
      const tl = G.timeline({ defaults: { ease: 'power3.out' } });
      const de = (s, vars, at) => { const t = $$(s); if (t.length) tl.from(t, vars, at); };
      de('.barra', { opacity: 0, duration: .6 }, 0);
      const cargo = $(hub ? '.hub-txt .cargo' : '.heroe .cargo'), cifraCargo = cargo && descifra(cargo, hub ? .25 : .3, 900);
      if (cifraCargo) cifraCargo();
      if (hub) {
        de('.hub-txt .cargo', { y: 16, opacity: 0, duration: .6 }, .2);
        const h1 = $('.hub-txt h1');
        if (Split && h1) Split.create(h1, { type: 'lines', mask: 'lines', autoSplit: true,
          onSplit: s => G.from(s.lines, { yPercent: 105, duration: .95, stagger: .1, ease: 'power3.out', delay: .3 }) });
        de('.hub-sub', { y: 14, opacity: 0, duration: .6 }, .85);
      } else {
        de('.heroe-cielo', { opacity: 0, duration: 1.2, ease: 'power1.out' }, 0);
        // si llegó con transición de página, el retrato ya viene volando desde la foto que se tocó
        if (!llegaConVT) de('.heroe .retrato', { scale: .86, opacity: 0, rotation: -3, duration: 1.1, ease: 'expo.out' }, .05);
        de('.heroe .cargo', { y: 14, opacity: 0, duration: .6 }, .25);
        // el nombre sube palabra por palabra detrás de una máscara (palabras enteras: conservan el kerning)
        de('.nombre .wi', { yPercent: 115, duration: 1.15, stagger: .12, ease: 'expo.out' }, .3);
        de('.nombre .completo', { y: 12, opacity: 0, duration: .6 }, .55);
        de('.heroe .redes li', { y: 12, scale: .9, opacity: 0, duration: .5, stagger: .06 }, .65);
        de('.fija', { yPercent: 110, duration: .6 }, .7);
        // un destello cruza el retrato una vez
        const br = $('.brillo-r');
        if (br) tl.fromTo(br, { x: 0, opacity: 1 }, { x: () => br.parentElement.offsetWidth * 1.9, duration: 1.2, ease: 'power2.inOut' }, .95).set(br, { opacity: 0 });
      }
      de('.baja', { opacity: 0, duration: .6 }, 1.1);
      de('.fab', { scale: .5, opacity: 0, duration: .6, ease: 'back.out(1.8)' }, 1);

      // el hero se va al bajar
      if (hub) {
        const st = { trigger: '.hub-heroe', start: 'top top', end: 'bottom top', scrub: true };
        G.to('.hub-txt', { opacity: 0, ease: 'none', scrollTrigger: { trigger: '.hub-heroe', start: 'top top', end: '65% top', scrub: true } });
        G.to('.osa', { yPercent: -14, ease: 'none', scrollTrigger: st });  // la constelación sube más rápido que el fondo: profundidad
        G.to('.cielo-fondo-c', { yPercent: 7, ease: 'none', scrollTrigger: { ...st } });
      }
      else if (hay('.heroe .retrato')) {
        const st = { trigger: '.heroe', start: 'top top', end: 'bottom top', scrub: true };
        G.to('.heroe .retrato', { yPercent: 16, ease: 'none', scrollTrigger: st });
        G.to('.heroe-txt', { y: -50, ease: 'none', scrollTrigger: { ...st } });
      }

      // foto que crece de tarjeta a pantalla completa, el texto pasa encima y sale con una máscara
      $$('.foto-scroll').forEach(sec => {
        const [marco, mov, img, osc, velo, txt, pie] = ['.fs-marco', '.fs-mov', '.fs-img', '.fs-oscuro', '.fs-velo', '.fs-texto', '.fs-pie'].map(s => $(s, sec));
        // celular vertical: la foto sube y el texto queda abajo, sobre negro; horizontal: el texto pasa encima de la foto con velo
        const vert = () => innerHeight > innerWidth * 1.1;
        const topTxt = () => Math.min(64 + marco.offsetHeight + 24, innerHeight - (document.body.classList.contains('persona') ? 96 : 28) - txt.offsetHeight);
        const yTxt = () => (vert() ? topTxt() - innerHeight / 2 : innerHeight / 2 - txt.offsetHeight - (document.body.classList.contains('persona') ? 120 : 56));
        const yMarco = () => (vert() ? topTxt() - 24 - marco.offsetHeight - (innerHeight - marco.offsetHeight) / 2 : 0);
        G.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: sec, start: 'top top', end: 'bottom bottom', scrub: .5, invalidateOnRefresh: true } })
          .fromTo(marco, { scale: .62 }, { scale: 1, duration: .35 }, 0)
          .fromTo(img, { scale: 1.25 }, { scale: 1, duration: .35 }, 0)
          .fromTo(osc, { opacity: sec.classList.contains('desde-negro') ? 1 : 0 }, { opacity: 1, duration: .25 }, .05)
          .fromTo(pie, { opacity: 0 }, { opacity: 1, duration: .1 }, .25)
          .fromTo(velo, { opacity: 0 }, { opacity: () => (vert() ? 0 : 1), duration: .2 }, .3)
          .fromTo(marco, { y: 0 }, { y: yMarco, duration: .3 }, .32)
          .fromTo(txt, { y: () => innerHeight * .5 }, { y: yTxt, duration: .35 }, .3)
          .fromTo(txt, { opacity: 0 }, { opacity: 1, duration: .1 }, .3)
          .to(txt, { y: () => yTxt() - innerHeight * .22, opacity: 0, duration: .18 }, .82)
          .to(pie, { opacity: 0, duration: .1 }, .82)
          .to(marco, { yPercent: -100, duration: .18 }, .82)
          .to(mov, { yPercent: 100, duration: .18 }, .82)
          .to(osc, { opacity: 0, duration: .12 }, .88);
      });

      // títulos por líneas con máscara
      if (Split) $$('.claro h2:not(.sr)').forEach(h => Split.create(h, { type: 'lines', mask: 'lines', autoSplit: true,
        onSplit: s => G.from(s.lines, { yPercent: 110, duration: .85, stagger: .08, ease: 'power3.out', scrollTrigger: { trigger: h, start: 'top 90%', toggleActions: 'play none none none' } }) }));

      // párrafos largos: suben línea por línea detrás de una máscara. En celular (y sin SplitText) entran enteros con el resto:
      // decenas de líneas con máscara bajaban los cuadros por segundo al hacer scroll con CPU lenta (medido el 6-dic)
      const PARRAFOS = '.paso-tx, .paso-mas, .cargo-mas p, .final-tx:not(.solo) p, .cifra-tx', lineas = Split && fino.matches;
      // aria 'none': las líneas y palabras quedan enteras, así el lector de pantalla lee el párrafo normal (un aria-label en <p> no siempre se lee)
      if (lineas) $$(PARRAFOS).forEach(p => Split.create(p, { type: 'lines', mask: 'lines', autoSplit: true, aria: 'none',
        onSplit: s => G.from(s.lines, { yPercent: 105, duration: .9, stagger: .07, ease: 'power3.out', scrollTrigger: { trigger: p, start: 'top 90%', once: true } }) }));

      // entradas al aparecer
      const revela = $$('.claro > .etq, .tec li, .tec-h, .nota-pre, .pista-gesto, .cifra-et, .por-que, .claro > .nota, .grafica, .sub-g, .met .m, .botones, .siguiente, .otros, .retrato-grande figure, .aps-carril, .mas, .cifra, .ci-p, .fl-det > li, .cita, .cuadres, .pasos-d > li'
        + (lineas ? '' : ', ' + PARRAFOS));
      if (revela.length) {
        G.set(revela, { opacity: 0, y: 28 });
        ST.batch(revela, { start: 'top 92%', once: true, onEnter: b => G.to(b, { opacity: 1, y: 0, duration: .7, stagger: .06, ease: 'power3.out', overwrite: true }) });
      }

      // etiquetas de sección: se descifran al llegar (con ratón; en celular cada cambio de texto recalculaba el layout en pleno scroll)
      if (fino.matches) $$('.claro > .etq, .siguiente .etq').forEach(el => { const go = descifra(el); if (go) ST.create({ trigger: el, start: 'top 92%', once: true, onEnter: go }); });

      // logos: brotan en cascada (con ratón, además con un leve giro); al terminar se limpia el transform para que el hover funcione
      $$('.logos').forEach(ul => G.from($$('li', ul), { opacity: 0, y: 22, ...(fino.matches ? { scale: .72, rotation: () => G.utils.random(-8, 8) } : { scale: .9 }), duration: .75, ease: 'back.out(1.7)', clearProps: 'transform',
        stagger: { amount: .5, grid: 'auto', from: 'start' }, scrollTrigger: { trigger: ul, start: 'top 90%', once: true } }));

      // galería: con ratón cada foto se destapa de abajo hacia arriba; en celular la galería entera sube y aparece
      // (clip-path repinta la foto en cada cuadro y una animación por foto sumaba trabajo en pleno scroll)
      $$('.gl').forEach(gl => {
        const st = { trigger: gl, start: 'top 88%', once: true };
        if (!fino.matches) return G.from(gl, { opacity: 0, y: 40, duration: .9, ease: 'power3.out', clearProps: 'transform', scrollTrigger: st });
        G.fromTo($$('.gl-b', gl), { clipPath: 'inset(100% 0% 0% 0% round 22px)' }, { clipPath: 'inset(0% 0% 0% 0% round 22px)', duration: 1.15, ease: 'expo.out', stagger: .14, clearProps: 'clipPath', scrollTrigger: st });
        G.from($$('p', gl), { opacity: 0, y: 10, duration: .6, stagger: .14, delay: .45, scrollTrigger: { ...st } });
      });

      // el dato: el subrayado se dibuja y la unidad llega después de la cifra (las dos en CSS, con la clase .on)
      $$('.cifra, .cuadres').forEach(c => ST.create({ trigger: c, start: 'top 90%', once: true, onEnter: () => c.classList.add('on') }));  // .cuadres: los cierres se encienden uno por uno (CSS)

      // hub: las cartas llegan deslizándose como una mano de cartas; las fotos saltan después
      if (hay('.cartas')) {
        const st = { trigger: '.cartas', start: 'top 88%', once: true };
        G.from('.cartas', { x: () => Math.min(innerWidth * .55, 520), opacity: 0, duration: 1.4, ease: 'expo.out', scrollTrigger: st });  // fuera de «revela»: su overwrite mataría este tween
        G.from('.carta .c-foto', { scale: .6, opacity: 0, duration: .9, stagger: .09, delay: .25, ease: 'back.out(1.6)', scrollTrigger: { ...st } });
        G.from('.carta .mini', { opacity: 0, rotation: -20, duration: 1, stagger: .09, delay: .4, ease: 'power3.out', clearProps: 'transform,opacity', scrollTrigger: { ...st } });
      }

      // «Siguiente integrante»: la flecha empuja tres veces cuando aparece
      $$('.siguiente').forEach(s => ST.create({ trigger: s, start: 'top 85%', once: true, onEnter: () => s.classList.add('on') }));

      // barra de avance arriba
      if (hay('.progreso')) G.to('.progreso', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: .3 } });

      // gráficas: las barras crecen desde el cero una vez (SVG pequeño, menos de un segundo)
      $$('.grafica svg').forEach(svg => {
        const st = { trigger: svg, start: 'top 88%', once: true };
        if (svg.querySelector('.b-neu')) G.from($$('.b-neu, .b-neg', svg), { scaleY: 0, transformOrigin: (i, el) => (el.classList.contains('b-neg') ? '50% 0%' : '50% 100%'), duration: .7, stagger: .025, ease: 'power3.out', scrollTrigger: st });
        else {
          const h = $$('.b-pos, .b-neg, .s-cart, .s-ref, .rango, .r-tot, .r-det', svg);
          if (h.length) G.from(h, { scaleX: 0, transformOrigin: (i, el) => (el.classList.contains('b-neg') ? '100% 50%' : '0% 50%'), duration: .9, stagger: .04, ease: 'power3.out', scrollTrigger: { ...st } });
        }
        const cel = $$('.ok, .mal', svg);
        if (cel.length) G.from(cel, { opacity: 0, duration: .25, stagger: .004, scrollTrigger: { ...st } });
        const mv = $$('.marca-v', svg);
        if (mv.length) G.from(mv, { scale: 0, transformOrigin: '50% 50%', duration: .6, stagger: .15, ease: 'back.out(3)', delay: .5, scrollTrigger: { ...st } });
      });

      // versiones del vigilante: una tras otra
      if (hay('.vers li')) G.from('.vers li', { scale: .5, opacity: 0, duration: .4, stagger: .05, ease: 'back.out(2.4)', scrollTrigger: { trigger: '.vers', start: 'top 90%', once: true } });

      // la cita y el «lo que sigue» se encienden palabra por palabra al leerlos
      if (Split) $$('.cita p, .final-tx.solo p').forEach(el => Split.create(el, { type: 'words', autoSplit: true, aria: 'none',
        onSplit: s => G.fromTo(s.words, { opacity: .14 }, { opacity: 1, stagger: .1, ease: 'none', scrollTrigger: { trigger: el, start: 'top 85%', end: 'bottom 50%', scrub: true } }) }));

      // cifras que cuentan
      const cuentas = $$('[data-cuenta]').map(el => ({ el, fin: el.textContent }));
      cuentas.forEach(({ el, fin }) => {
        const o = { x: 0 }; let ult = 0; el.textContent = textoCuenta(el, 0);
        // cada cambio de texto obliga a recalcular el layout: se escribe como mucho cada 50 ms y solo si cambió
        G.to(o, { x: parseFloat(el.dataset.cuenta), duration: 1.6, ease: 'power2.out', scrollTrigger: { trigger: el, start: 'top 92%', once: true },
          onUpdate: () => { const t = performance.now(), s = textoCuenta(el, o.x); if (t - ult > 50 && s !== el.textContent) { el.textContent = s; ult = t; } },
          onComplete: () => { el.textContent = fin; } });
      });
      limpia.push(() => cuentas.forEach(({ el, fin }) => { el.textContent = fin; }));

      // qué hacía: la foto fija cambia con fundido en cada punto
      $$('.hacia').forEach(sec => {
        const capas = $$('.hf-capa', sec), pts = $$('.hp', sec);
        const activa = k => { pts.forEach((p, j) => p.classList.toggle('on', j === k)); capas.forEach((c, j) => c.classList.toggle('on', j === k % capas.length)); };
        pts.forEach((p, k) => ST.create({ trigger: p, start: 'top 62%', end: 'bottom 62%', onToggle: s => { if (s.isActive) activa(k); } }));
        // un riel a la izquierda se llena conforme avanza el día
        const ol = $('.hps', sec);
        if (ol && pts.length > 1) {
          const riel = Object.assign(document.createElement('li'), { className: 'hp-riel', innerHTML: '<i></i>' }); riel.setAttribute('aria-hidden', 'true');
          ol.prepend(riel);
          G.fromTo(riel.firstChild, { scaleY: 0 }, { scaleY: 1, ease: 'none', scrollTrigger: { trigger: ol, start: 'top 62%', end: 'bottom 62%', scrub: .4 } });
          limpia.push(() => riel.remove());
        }
        limpia.push(() => { pts.forEach(p => p.classList.remove('on')); capas.forEach((c, j) => c.classList.toggle('on', j === 0)); });
      });

      // aprendizajes apilados: cada tarjeta entra desde abajo y, cuando llega la siguiente, la de abajo se hace chica y se ladea como en un mazo
      const pila = $$('.pila-c');
      if (pila.length) {
        G.set(pila, { opacity: 0, y: 70 });
        ST.batch(pila, { start: 'top 94%', once: true, onEnter: b => G.to(b, { opacity: 1, y: 0, duration: .9, stagger: .08, ease: 'power3.out', overwrite: 'auto' }) });
      }
      pila.forEach((c, k) => {
        if (k === pila.length - 1) return;
        G.to(c, { scale: .93, rotation: k % 2 ? 1.4 : -1.4, ease: 'none', scrollTrigger: { trigger: pila[k + 1], start: 'top 85%', end: () => `top ${16 + (k + 1) * 12 + 60}px`, scrub: true, invalidateOnRefresh: true } });
      });

      // carriles
      limpia.push(carril($('.cartas'), $$('.carta'), (it, d) => {
        const a = Math.min(1, Math.abs(d)), r = Math.max(-1, Math.min(1, d));
        it.style.transform = `translateY(${(a * 18).toFixed(1)}px) rotate(${(r * 3.5).toFixed(2)}deg) scale(${(1 - a * .08).toFixed(3)})`;
      }));
      limpia.push(carril($('.aps-carril'), $$('.aps-carril .ap'), (it, d) => {
        const a = Math.min(1, Math.abs(d)); it.style.transform = `scale(${(1 - a * .05).toFixed(3)})`;
      }));
      limpia.push(carril($('.gl'), $$('.gl-img'), (it, d) => {
        it.style.transform = `translateX(${(Math.max(-1, Math.min(1, d)) * -6).toFixed(2)}%)`;
      }));

      if (document.fonts) document.fonts.ready.then(() => ST.refresh());
      return () => { limpia.forEach(f => f()); raiz.classList.remove('mov'); };
    });

    // «Bajar» con desplazamiento suave
    $$('.baja').forEach(a => a.addEventListener('click', e => {
      const t = $(a.getAttribute('href')); if (!t || !mueve()) return;
      e.preventDefault(); t.scrollIntoView({ behavior: 'smooth' });
    }));
  }

  /* ---------- Dahel: cómo viajaba cada dato. Los haces se trazan entre los nodos (cambian con el ancho);
     los pulsos que viajan son CSS (stroke-dashoffset) y solo corren con la sección a la vista ---------- */
  function flujo() {
    const fl = $('.fl'); if (!fl) return;
    const svg = $('.fl-svg', fl), nodos = {}, NSV = 'http://www.w3.org/2000/svg', T = 4, F = .16;  // ciclo de 4 s; cada pulso viaja el 16%
    $$('.fl-n', fl).forEach(n => { nodos[n.dataset.k] = n; });
    const aristas = JSON.parse(fl.dataset.aristas);
    const mk = (tag, at) => { const e = document.createElementNS(NSV, tag); Object.entries(at).forEach(([k, v]) => e.setAttribute(k, v)); return e; };
    // cada nodo destella cuando le llega su primer pulso (los de origen, cuando sale el suyo)
    const llega = {};
    aristas.forEach(([a, b, t]) => { llega[b] = Math.min(llega[b] ?? 9, t + F); });
    aristas.forEach(([a, , t]) => { if (!(a in llega)) llega[a] = t; });
    Object.entries(nodos).forEach(([k, n]) => n.style.setProperty('--t', ((llega[k] || 0) * T).toFixed(2) + 's'));
    let W0 = 0, H0 = 0;
    const dibuja = () => {
      // medidas de layout (offset*): no cambian con la escala de la entrada
      const W = fl.offsetWidth, H = fl.offsetHeight; if (!W) return;
      if (Math.abs(W - W0) < 1 && Math.abs(H - H0) < 1 && svg.firstChild) return;
      W0 = W; H0 = H;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.replaceChildren();
      const caja = n => ({ width: n.offsetWidth, height: n.offsetHeight, x: n.offsetLeft + n.offsetWidth / 2, y: n.offsetTop + n.offsetHeight / 2 });
      aristas.forEach(([a, b, t, doble]) => {
        const A = caja(nodos[a]), B = caja(nodos[b]);
        const ax = A.x, ay = A.y, bx = B.x, by = B.y;
        let d;
        if (Math.abs(bx - ax) > Math.abs(by - ay) * .9) {  // de lado a lado (compu): sale por un costado y entra por el otro
          const s = Math.sign(bx - ax), x1 = ax + s * A.width / 2, x2 = bx - s * B.width / 2, m = (x2 - x1) / 2;
          d = `M${x1.toFixed(1)} ${ay.toFixed(1)}C${(x1 + m).toFixed(1)} ${ay.toFixed(1)} ${(x2 - m).toFixed(1)} ${by.toFixed(1)} ${x2.toFixed(1)} ${by.toFixed(1)}`;
        } else {  // de arriba abajo (celular)
          const s = Math.sign(by - ay), y1 = ay + s * A.height / 2, y2 = by - s * B.height / 2, m = (y2 - y1) / 2;
          d = `M${ax.toFixed(1)} ${y1.toFixed(1)}C${ax.toFixed(1)} ${(y1 + m).toFixed(1)} ${bx.toFixed(1)} ${(y2 - m).toFixed(1)} ${bx.toFixed(1)} ${y2.toFixed(1)}`;
        }
        const g = mk('g', { class: 'fl-e', 'data-a': a, 'data-b': b });
        g.append(mk('path', { d, class: 'fl-a', pathLength: 100 }));
        const pulso = (extra, seg) => ['fl-p fl-halo', 'fl-p'].forEach(c => {
          const pth = mk('path', { d, class: c + extra, pathLength: 100 }); pth.style.animationDelay = (seg * T).toFixed(2) + 's'; g.append(pth);
        });
        pulso('', t);
        if (doble) pulso(' vuelta', t + F + .01 - (1 - F));  // la réplica le contesta al vigilante: el pulso regresa (animación en reversa)
        svg.append(g);
      });
    };
    let pend = 0;
    if ('ResizeObserver' in window) new ResizeObserver(() => { cancelAnimationFrame(pend); pend = requestAnimationFrame(dibuja); }).observe(fl);
    if (document.fonts) document.fonts.ready.then(dibuja);
    dibuja();

    // al pasar el ratón (o tocar) por un nodo o su tarjeta se iluminan sus haces y su explicación
    const det = $$('.fl-det > li');
    const foco = k => {
      fl.classList.toggle('foco', !!k);
      Object.entries(nodos).forEach(([j, n]) => n.classList.toggle('on', j === k));
      $$('.fl-e', svg).forEach(e => e.classList.toggle('on', !!k && (e.dataset.a === k || e.dataset.b === k)));
      det.forEach(li => li.classList.toggle('on', li.dataset.k === k));
    };
    [...Object.values(nodos), ...det].forEach(el => {
      el.addEventListener('pointerenter', () => foco(el.dataset.k)); el.addEventListener('pointerleave', () => foco(null));
    });

    // los pulsos: solo con permiso de movimiento, después de la entrada y con el diagrama a la vista
    const permiso = matchMedia('(prefers-reduced-motion: no-preference)');
    let visible = false, listo = false;
    const pon = () => fl.classList.toggle('vivo', visible && listo && permiso.matches);
    new IntersectionObserver(es => { visible = es[0].isIntersecting; pon(); }).observe(fl);
    if (permiso.addEventListener) permiso.addEventListener('change', pon);
    const entra = () => { listo = true; pon(); };
    if (G && ST && raiz.classList.contains('mov')) {
      const orden = Object.keys(nodos).sort((a, b) => (llega[a] || 0) - (llega[b] || 0)).map(k => nodos[k]);
      G.set(orden, { opacity: 0, scale: .72 });
      ST.create({ trigger: fl, start: 'top 82%', once: true, onEnter: () => {
        dibuja();
        G.timeline({ onComplete: entra })
          .to(orden, { opacity: 1, scale: 1, duration: .75, stagger: .13, ease: 'back.out(1.7)', clearProps: 'opacity,transform' }, 0)
          .fromTo($$('.fl-a', svg), { strokeDasharray: 100, strokeDashoffset: 100 }, { strokeDashoffset: 0, duration: 1, stagger: .13, ease: 'power2.inOut', clearProps: 'strokeDasharray,strokeDashoffset' }, .3);
      } });
    } else entra();
  }

  redes(); visor(); barraFija(); cielo(); heroePersona(); movimiento(); suave(); flujo(); puente(); luces();
})();
