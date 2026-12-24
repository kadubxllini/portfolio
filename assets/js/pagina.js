// Comportamento do que vem depois da galeria: menu, tecnologias e cartões.
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

export function iniciarPagina({ calmo }) {
  /* Menu em cápsula: o marcador desliza até a seção da vez */
  const menu = $('.capsula'), abas = [...menu.querySelectorAll('a')];
  const secoes = abas.map((a) => $(a.hash));
  let vez = null, alvo = null, espera;
  const posicionar = () => {
    if (!vez) return;
    menu.style.setProperty('--mx', `${vez.offsetLeft}px`);
    menu.style.setProperty('--mw', `${vez.offsetWidth}px`);
  };
  const marcar = (aba) => {
    if (aba === vez) return;
    vez?.removeAttribute('aria-current');
    vez = aba;
    vez.setAttribute('aria-current', 'location');
    posicionar();
  };
  const sincronizar = () => {
    if (alvo) return;
    let i = 0;
    secoes.forEach((s, k) => { if (s.getBoundingClientRect().top <= innerHeight * 0.4) i = k; });
    if (scrollY + innerHeight >= document.documentElement.scrollHeight - 4) i = secoes.length - 1;
    marcar(abas[i]);
  };
  const soltar = () => { alvo = null; sincronizar(); };
  menu.addEventListener('click', (e) => {
    const aba = e.target.closest('a');
    if (!aba || e.metaKey || e.ctrlKey || e.shiftKey) return;
    alvo = aba; marcar(aba);
    clearTimeout(espera); espera = setTimeout(soltar, 250);
  });
  addEventListener('scroll', () => {
    sincronizar();
    clearTimeout(espera); espera = setTimeout(soltar, 180);
  }, { passive: true });
  new ResizeObserver(posicionar).observe(menu);
  sincronizar();
  document.fonts.ready.then(() => { posicionar(); requestAnimationFrame(() => menu.classList.add('ok')); });

  /* Tecnologias: a primeira fileira vai, a segunda volta; as duas freiam com o cursor em cima */
  const faixa = $('.faixa');
  if (calmo) faixa.style.overflowX = 'auto';
  else {
    const fileiras = $$('.trilho').map((el, i) => {
      const grupo = el.firstElementChild;
      for (let k = 0; k < 2; k++) { const c = grupo.cloneNode(true); c.setAttribute('aria-hidden', 'true'); el.append(c); }
      return { el, grupo, sentido: i % 2 ? -1 : 1 };
    });
    let x = 0, v = 75, meta = 75, antes = 0, quadro = 0;
    const andar = (t) => {
      const dt = Math.min(0.05, (t - antes) / 1000); antes = t;
      v += (meta - v) * (1 - Math.exp(-dt * 2));
      x += v * dt;
      for (const { el, grupo, sentido } of fileiras) {
        const L = grupo.offsetWidth, d = x % L;
        el.style.transform = `translateX(${sentido > 0 ? -d : d - L}px)`;
      }
      quadro = requestAnimationFrame(andar);
    };
    faixa.addEventListener('pointerenter', () => { meta = 0; });
    faixa.addEventListener('pointerleave', () => { meta = 75; });
    new IntersectionObserver(([e]) => {
      cancelAnimationFrame(quadro);
      if (e.isIntersecting) { antes = performance.now(); quadro = requestAnimationFrame(andar); }
    }).observe(faixa);
  }

  /* Cor de cada parte: vira quando a parte passa pelo meio da tela. As camadas de fundo seguem a ordem das partes,
     então basta acender todas até a da vez. O texto troca no meio da passagem, e o topo vai junto.
     Com movimento reduzido nada vira: cada parte fica parada na própria cor */
  const partes = $$('.corpo > :not(.fundos)'), camadas = $$('.fundos i'), pintados = [$('.corpo'), $('.topo')];
  if (calmo) partes.forEach((el) => { if (el.dataset.corDe) el.dataset.tom = el.dataset.corDe; });
  else {
    const noMeio = new Set();
    let atual = 0, troca, fim;
    const olho = new IntersectionObserver((lista) => {
      for (const e of lista) noMeio[e.isIntersecting ? 'add' : 'delete'](e.target);
      const nova = Math.max(0, partes.findLastIndex((el) => noMeio.has(el)));
      if (nova === atual) return;
      atual = nova;
      camadas.forEach((el, k) => el.classList.toggle('on', k < atual));
      clearTimeout(troca); clearTimeout(fim);
      troca = setTimeout(() => {
        const tom = partes[atual].dataset.corDe;
        for (const el of pintados) {
          el.classList.add('virando');
          if (tom) el.dataset.tom = tom; else delete el.dataset.tom;
        }
        fim = setTimeout(() => pintados.forEach((el) => el.classList.remove('virando')), 650);
      }, 260);
    }, { rootMargin: '-55% 0px -45% 0px' });
    partes.forEach((el) => olho.observe(el));
  }

  /* Contato: no computador o mailto costuma não abrir nada, então o e-mail abre o Gmail já preenchido.
     Quem só está selecionando o endereço para copiar não é levado para lá */
  const email = $('.email');
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    email.href = `https://mail.google.com/mail/?view=cm&fs=1&to=${email.textContent}`;
    email.target = '_blank';
    email.rel = 'noopener noreferrer';
  }
  email.addEventListener('click', (e) => { if (getSelection().toString() && getSelection().containsNode(email, true)) e.preventDefault(); });

  if (calmo) return;

  /* Sobre: letras separadas para poderem se espalhar, repetir e virar. O texto inteiro continua lá para leitores de tela */
  const solta = (n) => Math.sin(n * 127.1) * 43758.5453 % 1; // sempre o mesmo sorteio, entre -1 e 1
  $$('.dor').forEach((li, l) => {
    const texto = li.textContent.trim(), leitor = document.createElement('span'), cena = document.createElement('span');
    leitor.className = 'so-leitor'; leitor.textContent = texto;
    cena.setAttribute('aria-hidden', 'true');
    if (li.matches('.repetido')) {
      cena.textContent = texto;
      for (let n = 1; n <= 5; n++) {
        const eco = document.createElement('span');
        eco.className = 'eco'; eco.textContent = texto; eco.style.setProperty('--n', n);
        cena.append(eco);
      }
    } else {
      const dificil = li.matches('.dificil');
      const palavras = texto.split(' ').map(() => document.createElement('span'));
      let w = 0;
      [...texto].forEach((t, k) => {
        if (t === ' ') { w++; return; }
        const s = document.createElement('span'), n = k + l * 31 + 1;
        s.className = 'letra'; s.textContent = t;
        s.style.setProperty('--x', dificil ? (k % 3 === 1 ? 2 : 0) : (solta(n) * 1.1).toFixed(2));
        s.style.setProperty('--y', (solta(n + 7) * 0.75).toFixed(2));
        s.style.setProperty('--g', dificil ? (k % 3 === 2 ? 180 : 0) : Math.round(solta(n + 13) * 75));
        palavras[w].className = 'palavra'; palavras[w].append(s);
      });
      cena.append(...palavras.flatMap((el, k) => (k ? [' ', el] : [el])));
    }
    li.replaceChildren(leitor, cena);
  });

  /* Movimento preso à rolagem: 0 quando entra embaixo, 1 quando chega no lugar.
     Começa um pouco antes do meio da tela. Se a rolagem parar depois disso, termina sozinho, com calma; e só volta a se desfazer depois de sair por baixo da tela */
  const suave = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
  const presos = [
    ...$$('.dor').map((el) => ({ el, de: 0.8, ate: 0.42, aplicar: (p) => el.style.setProperty('--p', p) })),
  ];

  /* Currículo: o personagem desliza até a faixa em que o mouse está, e o nome dela ginga */
  const faixas = $$('.faixas li'), mascote = $('.mascote');
  $$('.faixas h3').forEach((el) => {
    const texto = el.textContent, leitor = document.createElement('span'), cena = document.createElement('span');
    leitor.className = 'so-leitor'; leitor.textContent = texto;
    cena.setAttribute('aria-hidden', 'true');
    cena.append(...[...texto].map((t, k) => {
      if (t === ' ') return ' ';
      const s = document.createElement('span');
      s.className = 'letra'; s.textContent = t;
      s.style.setProperty('--k', k); s.style.setProperty('--s', k % 2 ? 1 : -1);
      return s;
    }));
    el.replaceChildren(leitor, cena);
  });
  const largo = matchMedia('(min-width: 761px)');
  let salto = null;
  const base = (li) => li.offsetTop + li.offsetHeight;
  const altura = (li) => base(li) - base(faixas[0]); // quanto descer a partir da primeira faixa
  const pousar = (y) => mascote.style.setProperty('--y', `${y}px`);
  const pular = (li) => {
    if (!largo.matches || li.matches('.ativa')) return;
    const de = salto?.y ?? altura($('.faixas .ativa'));
    faixas.forEach((f) => f.classList.toggle('ativa', f === li));
    if (salto) cancelAnimationFrame(salto.id);
    const inicio = performance.now(), ate = altura(li);
    const cair = (t) => {
      const k = Math.min(1, Math.max(0, t - inicio) / 480), e = k * k * (3 - 2 * k);
      const y = de + (ate - de) * e;
      pousar(y);
      salto = k < 1 ? { y, id: requestAnimationFrame(cair) } : null;
    };
    salto = { y: de, id: requestAnimationFrame(cair) };
  };
  faixas.forEach((li) => li.addEventListener('pointerenter', () => pular(li)));
  // nas laterais, fora do texto, vale a altura do mouse
  $('#curriculo').addEventListener('pointermove', (e) => {
    const li = faixas.find((f) => { const r = f.getBoundingClientRect(); return e.clientY >= r.top && e.clientY < r.bottom; });
    if (li) pular(li);
  });
  addEventListener('resize', () => pousar(altura($('.faixas .ativa'))));

  let quadro = 0, antes = 0, rolou = 0;
  const andar = (t) => {
    const dt = Math.min(0.05, Math.max(0, t - antes) / 1000), parada = t - rolou > 220;
    antes = t;
    const topos = presos.map(({ el }) => el.getBoundingClientRect().top / innerHeight);
    let falta = false;
    presos.forEach((q, k) => {
      const preso = suave((q.de - topos[k]) / (q.de - q.ate));
      const meta = topos[k] >= 1 ? 0 : parada && topos[k] < q.de ? 1 : Math.max(preso, q.v ?? 0);
      let v = q.v ?? preso;
      v += (meta - v) * (1 - Math.exp(-dt * (parada ? 3.6 : 10)));
      if (Math.abs(meta - v) < 0.002) v = meta;
      if (v !== q.v) { q.v = v; q.aplicar(+v.toFixed(4)); }
      if (v !== meta || (topos[k] < q.de && v < 1)) falta = true;
    });
    quadro = falta ? requestAnimationFrame(andar) : 0;
  };
  const pedir = () => {
    rolou = performance.now();
    if (!quadro) { antes = rolou; quadro = requestAnimationFrame(andar); }
  };
  addEventListener('scroll', pedir, { passive: true });
  addEventListener('resize', pedir);
  pedir();
}
