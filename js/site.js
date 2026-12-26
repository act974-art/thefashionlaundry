/* The Fashion Laundry – comportamenti comuni a tutte le pagine:
   menu del telefono, comparsa allo scorrimento, numeri che contano,
   video di sfondo (versione verticale o orizzontale), trattamenti a scelta, modulo contatti. */
{
  /* Menu del telefono */
  const nav = document.querySelector('.nav');
  const burger = document.querySelector('.burger');
  if (nav && burger) {
    burger.addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    nav.querySelectorAll('.links a').forEach(a => a.addEventListener('click', () => {
      nav.classList.remove('open'); burger.setAttribute('aria-expanded', 'false');
    }));
  }

  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Comparsa allo scorrimento e numeri che contano */
  const count = el => {
    const to = parseInt(el.dataset.to, 10), pre = el.dataset.pre || '', suf = el.dataset.suf || '';
    /* I numeri grandi hanno il punto delle migliaia (5.000); gli anni no (1981) */
    const fmt = n => pre + (el.dataset.group ? String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.') : String(n)) + suf;
    if (still) { el.textContent = fmt(to); return; }
    const from = parseInt(el.dataset.from || '0', 10), t0 = performance.now(), dur = 1600;
    const tick = t => {
      const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(Math.round(from + (to - from) * e));
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  const targets = document.querySelectorAll('.rv, [data-to]');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => entries.forEach(en => {
      if (!en.isIntersecting) return;
      const el = en.target;
      if (el.dataset.to) count(el); else el.classList.add('in');
      io.unobserve(el);
    }), { threshold: .15 });
    targets.forEach(el => io.observe(el));
  } else {
    targets.forEach(el => el.dataset.to ? count(el) : el.classList.add('in'));
  }

  /* Video di sfondo: sceglie la versione verticale sul telefono, parte solo quando si vede */
  const vids = document.querySelectorAll('video[data-l]');
  const portrait = () => window.innerHeight > window.innerWidth;
  vids.forEach(v => {
    v.muted = true; v.playsInline = true; v.loop = true;
    v.removeAttribute('autoplay');
  });
  /* Il file si scarica solo quando il video sta per entrare nello schermo.
     Chi ha chiesto meno animazioni vede l'immagine ferma e non scarica niente. */
  const carica = v => { if (!v.src) v.src = portrait() && v.dataset.p ? v.dataset.p : v.dataset.l; };
  if ('IntersectionObserver' in window && !still) {
    const lo = new IntersectionObserver(entries => entries.forEach(en => {
      if (!en.isIntersecting) return;
      carica(en.target); lo.unobserve(en.target);
    }), { rootMargin: '300px 0px' });
    vids.forEach(v => lo.observe(v));
    const vo = new IntersectionObserver(entries => entries.forEach(en => {
      const v = en.target;
      if (en.isIntersecting) { carica(v); const p = v.play(); if (p) p.catch(() => {}); } else v.pause();
    }), { threshold: .1 });
    vids.forEach(v => vo.observe(v));
  }

  /* Trattamenti: il dettaglio si apre solo quando se ne sceglie uno */
  const list = document.querySelector('.tr-list');
  const pan = document.querySelector('.tr-pan');
  if (list && pan) {
    const btns = [...list.querySelectorAll('button')];
    const show = b => {
      btns.forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
      const sw = b.querySelector('.dot').getAttribute('style');
      /* Se ci sono foto vere del capo, si mostrano al posto del campione disegnato */
      const ph = (b.dataset.photos || '').split('|').filter(Boolean);
      const top = ph.length
        ? '<div class="phs anim"><img src="' + ph[0] + '" alt="' + b.dataset.name + ': capo trattato in reparto">' +
          (ph.length > 1 ? '<div class="th">' + ph.map((p, i) => '<button type="button" aria-label="Foto ' + (i + 1) + '"' + (i ? '' : ' aria-current="true"') + ' data-src="' + p + '"><img src="' + p + '" alt=""></button>').join('') + '</div>' : '') + '</div>'
        : '<div class="sw anim" style="' + sw + '" aria-hidden="true"></div>';
      pan.innerHTML = top +
        '<div class="txt"><h2>' + b.dataset.name + '</h2><p class="it">' + b.dataset.it + '</p>' +
        (b.dataset.come
          ? '<dl class="def"><dt>Come si fa</dt><dd>' + b.dataset.come + '</dd><dt>Effetto</dt><dd>' + b.dataset.eff + '</dd></dl>' +
            '<ul class="tags">' + b.dataset.tipo.split('|').map(x => '<li>' + x + '</li>').join('') + '</ul>'
          : '<p>' + b.dataset.txt + '</p>') +
        (b.dataset.link ? '<a class="btn y" href="' + b.dataset.link + '">Guarda la puntata &rarr;</a> ' : '') +
        '<a class="btn o" href="contatti.html">Richiedi questo effetto</a></div>';
      pan.querySelectorAll('.th button').forEach(t => t.addEventListener('click', () => {
        pan.querySelector('.phs > img').src = t.dataset.src;
        pan.querySelectorAll('.th button').forEach(x => x.removeAttribute('aria-current'));
        t.setAttribute('aria-current', 'true');
      }));
      if (window.innerWidth <= 860) pan.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
    };
    btns.forEach(b => b.addEventListener('click', () => show(b)));
    const want = decodeURIComponent(location.hash.slice(1));
    const pre = btns.find(b => b.id === want);
    if (pre) show(pre);
  }

  /* Modulo contatti: prepara l'email già scritta */
  const form = document.getElementById('form');
  if (form) {
    const err = document.getElementById('err');
    form.addEventListener('submit', e => {
      e.preventDefault();
      const v = id => document.getElementById(id).value.trim();
      const nome = v('f-nome'), azienda = v('f-azienda'), email = v('f-email'), msg = v('f-msg');
      if (!nome || !email || !msg) { err.textContent = 'Compilate nome, email e messaggio.'; return; }
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { err.textContent = "Controllate l'indirizzo email."; return; }
      err.textContent = '';
      const subject = 'Richiesta dal sito' + (azienda ? ' – ' + azienda : '');
      const body = msg + '\n\n' + nome + (azienda ? '\n' + azienda : '') + '\n' + email;
      window.location.href = 'mailto:tacsrl.amministrazione@outlook.it?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
    });
  }

  /* Se parte un video con l'audio, la musica di sottofondo si ferma */
  const m = document.getElementById('music');
  document.querySelectorAll('video[controls]').forEach(v => v.addEventListener('play', () => {
    if (m && m.getAttribute('aria-pressed') === 'true') m.click();
  }));
}
