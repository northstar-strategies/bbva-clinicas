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

  const aviso = txt => {
    const a = $('#aviso'); if (!a) return;
    a.textContent = txt; a.classList.add('ver');
    clearTimeout(aviso.t); aviso.t = setTimeout(() => a.classList.remove('ver'), 2600);
  };
  const enfocables = c => $$('a[href], button', c).filter(x => !x.hidden && x.offsetParent !== null);
  function atrapa(c, e) {  // Tab no sale del diálogo abierto
    const f = enfocables(c); if (!f.length) return;
    const a = f[0], z = f[f.length - 1], act = document.activeElement;
    if (!c.contains(act)) { e.preventDefault(); a.focus(); }
    else if (e.shiftKey && act === a) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && act === z) { e.preventDefault(); a.focus(); }
  }
  const sinScroll = el => {  // el velo y el visor no dejan mover la página de atrás
    el.addEventListener('touchmove', e => { if (e.target === el || !e.target.closest('.hoja')) e.preventDefault(); }, { passive: false });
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
    $$('.resto', card).forEach(r => { r.hidden = !abre; });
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
      if (mueve()) G.to('main', { opacity: 0, x: -48 * s, duration: .26, ease: 'power2.in', onComplete: () => { location.href = url; } });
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

  /* ---------- hub: la Osa Mayor en canvas ---------- */
  function cielo() {
    const cv = $('.cielo-c'), dj = $('#cielo'); if (!cv || !dj) return;
    const D = JSON.parse(dj.textContent), ctx = cv.getContext('2d');
    const heroe = cv.parentElement, capa = $('.e-capa'), carta = $('.mini-carta'), btns = $$('.e-btn');
    const porE = Object.fromEntries(gente.map(g => [g.estrella, g]));
    const yoE = ($('.e-btn.dahel') || { dataset: {} }).dataset.estrella;
    const anima = () => !reduce.matches;
    const halo = document.createElement('canvas'); halo.width = halo.height = 128;
    { const h = halo.getContext('2d'), g = h.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, 'rgba(212,237,252,.95)'); g.addColorStop(.3, 'rgba(127,182,232,.36)'); g.addColorStop(1, 'rgba(20,100,165,0)');
      h.fillStyle = g; h.fillRect(0, 0, 128, 128); }
    const radio = m => 1.5 * (1 + (4.2 - m) * .45);
    const par = { x: 0, y: 0, tx: 0, ty: 0 };
    let W = 0, H = 0, pos = {}, fondo = [], sel = null, fugaz = null, prox = 0, raf = 0, enVista = true;
    const t0 = performance.now();

    function medir() {
      const r = cv.getBoundingClientRect(); if (!r.width || !r.height) return;
      W = r.width; H = r.height; const dpr = Math.min(devicePixelRatio || 1, 2);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const L = W >= H ? D.land : D.port;
      // celular: arriba del texto; escritorio: a la derecha del texto
      const [bx, by, bw, bh] = W >= 900 ? [W * .5, H * .14, W * .44, H * .7] : [W * .08, Math.max(80, H * .11), W * .84, H * .39];
      const h = Math.min(bh, bw / L.a), w = h * L.a, ox = bx + (bw - w) / 2, oy = by + (bh - h) / 2;
      pos = {};
      for (const [n, [x, y, m]] of Object.entries(L.s)) pos[n] = { x: ox + x * w, y: oy + y * h, m };
      // shortcut: Alcor está a 12′ de Mizar; se separa para que se vea y se pueda tocar (no es su distancia real)
      const a = pos.Alcor, z = pos.Mizar;
      if (a && z) { const d = Math.hypot(a.x - z.x, a.y - z.y) || 1, k = Math.max(34, w * .06); a.x = z.x + (a.x - z.x) / d * k; a.y = z.y + (a.y - z.y) / d * k; }
      for (const b of btns) { const p = pos[b.dataset.estrella]; if (p) { b.style.setProperty('--x', p.x + 'px'); b.style.setProperty('--y', p.y + 'px'); } }
      fondo = Array.from({ length: W < 700 ? 140 : 240 }, () => ({
        x: Math.random() * W, y: Math.random() * H, r: .3 + Math.random() ** 3 * 1.4, a: .2 + Math.random() * .6,
        f: .5 + Math.random() * 1.6, p: Math.random() * 6.2832, z: .25 + Math.random() * .75 }));
      if (sel) colocaCarta();
      if (!anima()) dibuja(performance.now());
    }

    function etiqueta(n, color, txt) {
      const p = pos[n]; if (!p) return;
      const w = ctx.measureText(txt).width, der = p.x + 18 + w < W - 8;
      ctx.textAlign = der ? 'left' : 'right'; ctx.fillStyle = color;
      ctx.fillText(txt, p.x + (der ? 18 : -18), p.y + 1);
    }

    function dibuja(t) {
      const q = !anima(), s = q ? 99 : (t - t0) / 1000;
      par.x += (par.tx - par.x) * .05; par.y += (par.ty - par.y) * .05;
      ctx.clearRect(0, 0, W, H);
      // estrellas de fondo: titilan y se mueven despacio
      ctx.fillStyle = '#D4EDFC';
      for (const e of fondo) {
        if (!q) { e.x += .02 * e.z; if (e.x > W + 2) e.x = -2; }
        ctx.globalAlpha = e.a * (q ? .8 : .55 + .45 * Math.sin(t / 1000 * e.f + e.p));
        ctx.beginPath(); ctx.arc(e.x + par.x * 12 * e.z, e.y + par.y * 12 * e.z, e.r, 0, 6.2832); ctx.fill();
      }
      // estrella fugaz cada 6 a 10 s
      if (!q) {
        if (!prox) prox = t + 3500 + Math.random() * 2500;
        if (!fugaz && t > prox) {
          const ang = .3 + Math.random() * .5, izq = Math.random() < .5;
          fugaz = { x: W * (.15 + Math.random() * .7), y: H * (.04 + Math.random() * .3), dx: Math.cos(ang) * (izq ? -1 : 1), dy: Math.sin(ang), t };
          prox = t + 6000 + Math.random() * 4000;
        }
        if (fugaz) {
          const e = (t - fugaz.t) / 900;
          if (e >= 1) fugaz = null;
          else {
            const v = Math.min(W, 900) * .5, hx = fugaz.x + fugaz.dx * v * e, hy = fugaz.y + fugaz.dy * v * e, len = 120 * Math.sin(Math.PI * e);
            const g = ctx.createLinearGradient(hx, hy, hx - fugaz.dx * len, hy - fugaz.dy * len);
            g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.globalAlpha = 1; ctx.strokeStyle = g; ctx.lineWidth = 1.4;
            ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx - fugaz.dx * len, hy - fugaz.dy * len); ctx.stroke();
          }
        }
      }
      // la constelación, con un paralaje más leve
      const ox = par.x * 5, oy = par.y * 5;
      if (capa) capa.style.transform = `translate(${ox.toFixed(2)}px,${oy.toFixed(2)}px)`;
      ctx.save(); ctx.translate(ox, oy); ctx.lineCap = 'round';
      const T = D.trazo, segs = T.length - 1, prog = Math.min(1, Math.max(0, (s - .5) / 2.4)) * segs;
      ctx.globalAlpha = 1; ctx.strokeStyle = 'rgba(212,237,252,.42)'; ctx.lineWidth = 1.2; ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(pos[T[0]].x, pos[T[0]].y);
      for (let i = 0; i < segs && i < prog; i++) {
        const a = pos[T[i]], b = pos[T[i + 1]], f = Math.min(1, prog - i);
        ctx.lineTo(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f);
      }
      ctx.stroke();
      // los punteros: de Merak, por Dubhe, a la Polar
      const pp = Math.min(1, Math.max(0, (s - 3.1) / 1.2)), M = pos.Merak, P = pos.Polaris;
      if (pp > 0) {
        ctx.setLineDash([3, 7]); ctx.strokeStyle = 'rgba(212,237,252,.3)';
        ctx.beginPath(); ctx.moveTo(M.x, M.y); ctx.lineTo(M.x + (P.x - M.x) * pp, M.y + (P.y - M.y) * pp); ctx.stroke(); ctx.setLineDash([]);
      }
      const fi = Math.min(1, s / .8), llega = Math.min(1, Math.max(0, (s - 4.2) / .6));
      for (const [n, p] of Object.entries(pos)) {
        const r = radio(p.m), polar = n === 'Polaris', yo = n === yoE, elegida = n === sel;
        let k = polar ? 7 : yo ? 15 : 6, al = fi;
        if (polar) { k *= 1 + llega * (.16 + (q ? 0 : .2 * Math.sin(t / 520))); al *= .5 + .5 * llega; }
        if (yo) k *= 1 + (q ? 0 : .16 * Math.sin(t / 720));
        if (elegida) k *= 1.4;
        const hr = r * k;
        ctx.globalAlpha = al * (yo || elegida || polar ? 1 : .8);
        ctx.drawImage(halo, p.x - hr, p.y - hr, hr * 2, hr * 2);
        ctx.globalAlpha = al; ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(p.x, p.y, r * (yo ? 1.6 : polar ? 1.25 : 1), 0, 6.2832); ctx.fill();
        if (elegida) { ctx.strokeStyle = 'rgba(212,237,252,.85)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(p.x, p.y, 15, 0, 6.2832); ctx.stroke(); }
      }
      ctx.font = '600 12px "IBM Plex Mono", ui-monospace, monospace'; ctx.textBaseline = 'middle';
      ctx.globalAlpha = fi;
      if (yoE && porE[yoE]) etiqueta(yoE, '#D4EDFC', porE[yoE].corto);
      if (sel && sel !== yoE && porE[sel]) etiqueta(sel, '#FFFFFF', porE[sel].corto);
      ctx.globalAlpha = .75 * llega; ctx.font = '500 11px "IBM Plex Mono", ui-monospace, monospace';
      etiqueta('Polaris', '#A9C6E4', 'Polar');
      ctx.restore(); ctx.globalAlpha = 1;
    }

    const corre = () => anima() && enVista && !document.hidden;
    function cuadro(t) { raf = 0; dibuja(t); if (corre()) raf = requestAnimationFrame(cuadro); }
    function arranca() { if (corre()) { if (!raf) raf = requestAnimationFrame(cuadro); } else if (!anima()) dibuja(performance.now()); }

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
      sel = n; btns.forEach(x => x.setAttribute('aria-expanded', String(x === b)));
      carta.innerHTML = `<img src="${esc(g.img)}" alt="" width="62" height="78"><div><span class="mc-e">${esc(g.estrella)} · estrella ${g.num}</span>`
        + `<b>${esc(g.nombre)}</b><small>${esc(g.rol)}</small></div><a href="${esc(g.slug)}/">Ver su tablero ${FLECHA}</a>`;
      carta.hidden = false; colocaCarta();
      if (mueve()) G.fromTo(carta, { opacity: 0, y: 10, scale: .96 }, { opacity: 1, y: 0, scale: 1, duration: .4, ease: 'power3.out' });
      if (teclado) $('a', carta).focus({ preventScroll: true });
      if (!anima()) dibuja(performance.now());
    }
    function cierra(volver) {
      if (!sel) return;
      const b = btns.find(x => x.dataset.estrella === sel);
      sel = null; carta.hidden = true; btns.forEach(x => x.setAttribute('aria-expanded', 'false'));
      if (volver && b) b.focus({ preventScroll: true });
      if (!anima()) dibuja(performance.now());
    }
    btns.forEach(b => { b.setAttribute('aria-expanded', 'false'); b.addEventListener('click', e => abre(b, e.detail === 0)); });
    document.addEventListener('pointerdown', e => { if (sel && !carta.contains(e.target) && !e.target.closest('.e-btn')) cierra(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && sel) cierra(true); });

    heroe.addEventListener('pointermove', e => {
      const r = heroe.getBoundingClientRect();
      par.tx = ((e.clientX - r.left) / r.width - .5) * 2; par.ty = ((e.clientY - r.top) / r.height - .5) * 2;
    }, { passive: true });
    heroe.addEventListener('pointerleave', () => { par.tx = par.ty = 0; });

    new ResizeObserver(medir).observe(cv);
    new IntersectionObserver(([e]) => { enVista = e.isIntersecting; arranca(); }).observe(heroe);
    document.addEventListener('visibilitychange', arranca);
    if (reduce.addEventListener) reduce.addEventListener('change', arranca);
    if (document.fonts) document.fonts.ready.then(() => { if (!anima()) dibuja(performance.now()); });
    medir(); arranca();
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
      if (hub) {
        de('.hub-txt .cargo', { y: 16, opacity: 0, duration: .6 }, .2);
        const h1 = $('.hub-txt h1');
        if (Split && h1) Split.create(h1, { type: 'lines', mask: 'lines', autoSplit: true,
          onSplit: s => G.from(s.lines, { yPercent: 105, duration: .95, stagger: .1, ease: 'power3.out', delay: .3 }) });
        de('.hub-sub', { y: 14, opacity: 0, duration: .6 }, .85);
      } else {
        de('.heroe-cielo', { opacity: 0, duration: 1.2, ease: 'power1.out' }, 0);
        de('.heroe .retrato', { scale: .9, opacity: 0, duration: .9 }, .05);
        de('.heroe .cargo', { y: 14, opacity: 0, duration: .6 }, .25);
        de('.nombre .l', { yPercent: 70, opacity: 0, duration: .75, stagger: .035 }, .3);
        de('.nombre .completo', { y: 12, opacity: 0, duration: .6 }, .55);
        de('.heroe .redes li', { y: 12, scale: .9, opacity: 0, duration: .5, stagger: .06 }, .65);
        de('.estrella-tag', { opacity: 0, duration: .6 }, .8);
        de('.fija', { yPercent: 110, duration: .6 }, .7);
      }
      de('.baja', { opacity: 0, duration: .6 }, 1.1);
      de('.fab', { scale: .5, opacity: 0, duration: .6, ease: 'back.out(1.8)' }, 1);

      // el hero se va al bajar
      if (hub) G.to('.hub-txt', { opacity: 0, ease: 'none', scrollTrigger: { trigger: '.hub-heroe', start: 'top top', end: '65% top', scrub: true } });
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
        const yTxt = () => (vert() ? topTxt() - innerHeight / 2 : -txt.offsetHeight / 2);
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

      // entradas al aparecer
      const revela = $$('.claro > .etq, .nota-pre, .pista-gesto, .cifra-et, .cifra-tx, .por-que, .paso-tx, .claro > .nota, .grafica, .sub-g, .logos li, .met .m, .botones, .siguiente, .otros, .retrato-grande figure, .gl, .aps-carril, .cartas, .mas, .cifra');
      if (revela.length) {
        G.set(revela, { opacity: 0, y: 28 });
        ST.batch(revela, { start: 'top 92%', once: true, onEnter: b => G.to(b, { opacity: 1, y: 0, duration: .7, stagger: .06, ease: 'power3.out', overwrite: true }) });
      }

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
        limpia.push(() => { pts.forEach(p => p.classList.remove('on')); capas.forEach((c, j) => c.classList.toggle('on', j === 0)); });
      });

      // aprendizajes del equipo apilados: la de abajo se hace chica cuando llega la siguiente
      const pila = $$('.pila-c');
      pila.forEach((c, k) => {
        if (k === pila.length - 1) return;
        G.to(c, { scale: .93, ease: 'none', scrollTrigger: { trigger: pila[k + 1], start: 'top 85%', end: () => `top ${16 + (k + 1) * 12 + 60}px`, scrub: true, invalidateOnRefresh: true } });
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

  redes(); visor(); barraFija(); cielo(); movimiento();
})();
