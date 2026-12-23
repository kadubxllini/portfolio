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

  /* Cartões inclinam com o mouse */
  if (calmo || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  $$('.inclina').forEach((c) => {
    c.addEventListener('pointermove', (e) => {
      const r = c.getBoundingClientRect();
      c.style.setProperty('--ix', `${(0.5 - (e.clientY - r.top) / r.height) * 5}deg`);
      c.style.setProperty('--iy', `${((e.clientX - r.left) / r.width - 0.5) * 5}deg`);
    });
    c.addEventListener('pointerleave', () => { c.style.removeProperty('--ix'); c.style.removeProperty('--iy'); });
  });
}
