/* Troca de tema como uma fenda. A página de verdade muda de tema na hora e segue funcionando;
   por cima fica uma cópia viva dela no tema antigo, e é essa cópia que racha e se abre. */
const RISCO = 220, PAUSA = 120, ABRE = 960; // ms: corta a tela, segura forçando, estoura e escancara
const ESTOURO = RISCO + PAUSA;
const PONTOS = 90;

const limitar = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const suave = (x) => { x = limitar(x); return x * x * (3 - 2 * x); };
const mix = (a, b, t) => a + (b - a) * t;
const sorte = (a, b) => a + Math.random() * (b - a);

/* Contorno de rasgo: retas quebradas em vários tamanhos, de -1 a 1 */
function rasgo(passos) {
  const y = new Float32Array(PONTOS + 1);
  let peso = 0;
  for (const [n, forca] of passos) {
    const v = Array.from({ length: n + 2 }, () => sorte(-1, 1));
    for (let i = 0; i <= PONTOS; i++) {
      const p = (i / PONTOS) * n, k = Math.floor(p);
      y[i] += mix(v[k], v[k + 1], p - k) * forca;
    }
    peso += forca;
  }
  return y.map((x) => x / peso);
}

/* Cópia da página no tema antigo, que acompanha rolagem, textos, estilos e a cena 3D */
function copiarPagina(tema) {
  const caixa = document.createElement('div'), rolo = document.createElement('div');
  caixa.className = 'copia'; caixa.dataset.tema = tema; caixa.inert = true; caixa.setAttribute('aria-hidden', 'true');
  caixa.style.width = `${document.documentElement.clientWidth}px`;
  caixa.append(rolo);

  const par = new WeakMap(), telas = [];
  const parear = (a, b) => {
    par.set(a, b);
    if (a.localName === 'canvas') { b.width = a.width; b.height = a.height; telas.push([a, b]); }
    if (a.localName === 'img' && a.complete) {
      const q = a.getBoundingClientRect();
      if (q.bottom > 0 && q.top < innerHeight) { b.decoding = 'sync'; b.loading = 'eager'; }
    }
    for (let i = 0; i < a.children.length; i++) parear(a.children[i], b.children[i]);
  };
  for (const el of document.querySelectorAll('body > header, body > main, body > footer')) {
    const c = el.cloneNode(true); parear(el, c); rolo.append(c);
  }
  for (const [a, b] of telas) a.copia = { ctx: b.getContext('2d'), claro: tema === 'claro' ? 1 : 0 };

  const espelho = new MutationObserver((lista) => {
    for (const m of lista) {
      const a = m.type === 'characterData' ? m.target.parentElement : m.target, b = a && par.get(a);
      if (!b || a.localName === 'canvas') continue;
      if (m.type === 'attributes') {
        const v = a.getAttribute(m.attributeName);
        if (v === null) b.removeAttribute(m.attributeName); else b.setAttribute(m.attributeName, v);
      } else {
        b.replaceChildren(...[...a.childNodes].map((n) => n.cloneNode(true)));
        for (let i = 0; i < a.children.length; i++) parear(a.children[i], b.children[i]);
      }
    }
  });
  espelho.observe(document.body, { subtree: true, attributes: true, childList: true, characterData: true });

  document.documentElement.append(caixa); // fora do body, para o espelho não ver a si mesmo
  rolo.scrollTop = scrollY;
  return {
    caixa,
    rolar() { if (rolo.scrollTop !== scrollY) rolo.scrollTop = scrollY; },
    tirar() { espelho.disconnect(); for (const [a] of telas) delete a.copia; caixa.remove(); },
  };
}

let encerrar = null;

// Ensaio invisível no carregamento: a placa de vídeo já deixa o efeito pronto e o primeiro clique sai liso
export const ensaiarFenda = () => { if (!encerrar) trocarComFenda(() => {}, true); };

export function trocarComFenda(trocar, ensaio = false) {
  encerrar?.(); // clicou de novo no meio: conclui a anterior e começa outra
  const antigo = document.documentElement.dataset.tema === 'claro' ? 'claro' : 'escuro';
  const claro = antigo === 'escuro'; // o tema que aparece lá dentro

  const W = document.documentElement.clientWidth, H = innerHeight, L = Math.hypot(W, H);
  const ux = W / L, uy = -H / L;          // ao longo do corte
  const nx = uy, ny = -ux;                // para o lado de cima
  const longe = (W * H) / L;              // do corte até o canto mais distante
  const porte = limitar(L / 1800, 0.45, 1.3);

  const copia = copiarPagina(antigo);
  const tela = document.createElement('canvas');
  const dpr = Math.min(devicePixelRatio, 1.5, Math.sqrt(2.1e6 / (W * H)));
  tela.width = W * dpr; tela.height = H * dpr;
  tela.className = 'fenda'; tela.setAttribute('aria-hidden', 'true');
  tela.style.width = `${W}px`; tela.style.height = `${H}px`;
  if (ensaio) tela.style.opacity = 0.004;
  const g = tela.getContext('2d');
  g.lineJoin = 'round';

  const meio = rasgo([[7, 1], [26, 0.8], [70, 0.35]]);
  const lados = [1, -1].map((sinal) => ({ sinal, dente: rasgo([[14, 0.8], [40, 1], [88, 0.6]]), labio: rasgo([[20, 1], [80, 0.8]]) }));
  const ramo = (x, y, passo, giro, n) => {
    const pts = [[x, y]];
    for (let i = 0; i < n; i++) { giro += sorte(-0.45, 0.45); x += Math.cos(giro) * passo * sorte(0.6, 1.3); y += Math.sin(giro) * passo * sorte(0.6, 1.3); pts.push([x, y]); }
    return pts;
  };
  const galhos = Array.from({ length: 20 }, (_, k) => {
    const lado = k % 2 ? 1 : -1, passo = sorte(18, 58) * porte, giro = lado * sorte(0.4, 1.15);
    const tronco = ramo(0, 0, passo, giro, 5), [x, y] = tronco[2];
    return { s: 0.03 + (k + Math.random()) * 0.046, ramos: [tronco, ramo(x, y, passo * 0.6, giro + sorte(0.5, 0.9) * (Math.random() < 0.5 ? -1 : 1), 3)] };
  });
  const lascas = Array.from({ length: 84 }, (_, k) => {
    const lado = Math.random() < 0.5 ? 1 : -1, forca = sorte(0.25, 1) ** 1.6, tam = (k % 9 ? sorte(4, 17) : sorte(20, 34)) * porte, n = Math.random() < 0.6 ? 3 : 4;
    return {
      s: sorte(0.03, 0.97), lado, vn: lado * forca * 1900 * porte, vs: sorte(-300, 480) * porte, gira: sorte(-13, 13),
      pts: Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.283 + sorte(-0.5, 0.5), r = tam * sorte(0.45, 1); return [Math.cos(a) * r, Math.sin(a) * r * 0.75]; }),
    };
  });
  const riscos = Array.from({ length: 70 }, (_, k) => ({ s: sorte(0, 1), lado: k % 2 ? 1 : -1, vai: sorte(0.25, 1) * longe * 1.1, comp: sorte(60, 260) * porte, larg: sorte(0.8, 3.2) * porte, torto: sorte(-0.14, 0.14), atraso: sorte(0, 70) }));

  const em = (s, d) => [s * W + nx * d, H - s * H + ny * d];
  function estado(t) {
    const ponta = limitar(t / RISCO) * 1.2;
    const bate = (quando, dura) => (t < quando ? 0 : Math.exp(-(t - quando) / dura));
    const golpe = Math.max(0.55 * bate(RISCO, 80), bate(ESTOURO, 130)); // o corte atravessa; depois a página cede
    const a = limitar((t - ESTOURO) / ABRE);
    const e = 1 - (1 - a ** 1.35) ** 1.85;                          // estoura e vai freando
    const estalo = t < RISCO ? 0 : suave((t - RISCO) / 40);
    const vao = estalo * 8 * porte + e * longe * 1.2, solta = suave((a - 0.12) / 0.5);
    const viva = limitar(vao / (70 * porte));
    const pares = lados.map(({ sinal, dente, labio }) => {
      const dentro = [], fora = [];
      for (let i = 0; i <= PONTOS; i++) {
        const s = -0.12 + (i / PONTOS) * 1.24;
        const olho = Math.sin(Math.PI * limitar(s)) ** 0.85;       // abre primeiro no meio
        const vale = mix(olho, 1, solta);
        const fio = (0.8 + 1.8 * olho) * porte * suave((ponta - s) / 0.1);
        const d = Math.max(0, fio + (fio > 0 ? vao * vale + dente[i] * 19 * porte * viva * vale : 0));
        const base = meio[i] * 24 * porte;
        const l = (6.5 + labio[i] * 5.5) * porte * viva * vale;
        dentro.push(em(s, base + sinal * d)); fora.push(em(s, base + sinal * (d + l)));
      }
      return { dentro, fora };
    });
    // treme um pouco enquanto corta, forte no estouro, e morre no zero
    const treme = Math.min(11 * porte, 11) * Math.max(0.16 * suave(t / 60) * (t < ESTOURO), 0.5 * bate(RISCO, 90), bate(ESTOURO, 200)) * (1 - suave((t - ESTOURO - 480) / 200));
    const dx = treme * (Math.sin(t * 0.115) + 0.5 * Math.sin(t * 0.217 + 1)) / 1.5, dy = treme * (Math.cos(t * 0.137) + 0.5 * Math.sin(t * 0.251)) / 1.5;
    return { pares, ponta, golpe, vao, viva, dx, dy };
  }

  const linha = (pts, comeca = true) => pts.forEach(([x, y], i) => (i || !comeca ? g.lineTo(x, y) : g.moveTo(x, y)));
  const contorno = (a, b) => { g.beginPath(); linha(a); linha([...b].reverse(), false); g.closePath(); };
  // só o desfoque: a linha é desenhada fora da tela e a sombra dela cai no lugar
  function nevoa(pts, larg, borrao, cor) {
    if (pts.length < 2) return;
    g.save(); g.lineWidth = larg; g.strokeStyle = '#000';
    g.shadowColor = cor; g.shadowBlur = borrao * dpr; g.shadowOffsetX = W * 3 * dpr;
    g.beginPath(); linha(pts.map(([x, y]) => [x - W * 3, y])); g.stroke(); g.restore();
  }

  const luz = claro ? '244,248,255' : '6,9,15';                           // o que vaza do outro lado
  const papel = claro ? ['#46546f', '#8fa0bf'] : ['#ffffff', '#aab5c8'];  // espessura da página que rasgou
  function desenhar({ pares: [c, b], ponta, golpe, vao, viva, dx, dy }, t) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    if (golpe > 0.02) { // clarão que nasce do corte e morre nos cantos
      const [x1, y1] = em(0.5, longe), [x2, y2] = em(0.5, -longe), brilho = g.createLinearGradient(x1, y1, x2, y2);
      for (const [p, a] of [[0, 0], [0.2, 0.08], [0.36, 0.34], [0.5, 1], [0.64, 0.34], [0.8, 0.08], [1, 0]]) brilho.addColorStop(p, `rgba(${luz},${a * 0.95 * golpe})`);
      g.fillStyle = brilho; g.fillRect(0, 0, W, H);
    }
    g.translate(dx, dy);
    const visto = (p) => p.dentro.filter((_, i) => -0.12 + (i / PONTOS) * 1.24 < ponta);

    // claridade (ou escuridão) que escapa, com um clarão na hora do golpe
    const a = 0.34 + 0.6 * golpe;
    nevoa(visto(c), mix(6, 20, viva) * porte + 60 * golpe * porte, mix(14, 34, viva) * porte + 46 * golpe * porte, `rgba(${luz},${a})`);
    if (vao > 12 * porte) nevoa(b.dentro, (20 + 40 * golpe) * porte, (34 + 30 * golpe) * porte, `rgba(${luz},${a})`);

    // trincas menores, que somem quando a fenda passa por elas
    if (viva < 1) {
      g.strokeStyle = `rgba(${luz},${0.9 * (1 - viva)})`; 
      for (const { s, ramos } of galhos) {
        const k = suave((ponta - s) / 0.2); if (!k) continue;
        const [x, y] = em(s, meio[Math.round(((s + 0.12) / 1.24) * PONTOS)] * 24 * porte);
        ramos.forEach((pts, r) => { g.lineWidth = (r ? 1 : 1.9) * porte; g.beginPath(); linha(pts.map(([p, q]) => [x + (ux * p + nx * q) * k, y + (uy * p + ny * q) * k])); g.stroke(); });
      }
    }
    // sombra da página sobre o que está atrás; pesa mais embaixo da borda de cima
    g.save(); contorno(c.dentro, b.dentro); g.clip();
    if (viva < 1) { g.fillStyle = `rgba(${luz},${1 - viva})`; g.fillRect(-20, -20, W + 40, H + 40); }
    const sombra = claro ? 'rgba(20,30,55,.42)' : 'rgba(0,0,0,.85)';
    if (viva > 0.05) nevoa(c.dentro.map(([x, y]) => [x + 5 * porte, y + 12 * porte]), 46 * porte * viva, 42 * porte * viva, sombra);
    g.restore();

    // espessura rasgada
    if (vao > 0) for (const p of [c, b]) {
      contorno(p.dentro, p.fora); g.fillStyle = papel[0]; g.fill();
      g.strokeStyle = papel[1]; g.lineWidth = 1; g.beginPath(); linha(p.dentro); g.stroke();
    }
    // riscos de velocidade cuspidos pelo estouro
    for (const q of riscos) {
      const p = (t - ESTOURO - q.atraso) / 300; if (p <= 0 || p >= 1) continue;
      const frente = q.vai * (1 - (1 - p) ** 3), tras = Math.max(0, frente - q.comp * (1 - p * 0.5));
      const [x1, y1] = em(q.s + (q.torto * tras) / L, q.lado * tras), [x2, y2] = em(q.s + (q.torto * frente) / L, q.lado * frente), w = q.larg * (1 - p);
      g.fillStyle = `rgba(${luz},${0.75 * (1 - p)})`; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2 + ux * w, y2 + uy * w); g.lineTo(x2 - ux * w, y2 - uy * w); g.closePath(); g.fill();
    }
    // lascas arrancadas no estouro
    const v = (t - ESTOURO) / 1000;
    if (v > 0) for (const q of lascas) {
      const some = 1 - suave((v - 0.45) / 0.42); if (!some) continue;
      const [x, y] = em(q.s, meio[Math.round(((q.s + 0.12) / 1.24) * PONTOS)] * 24 * porte + q.vn * (1 - Math.exp(-v * 3.4)) / 3.4);
      g.save(); g.translate(x + ux * q.vs * v, y + uy * q.vs * v + 1000 * porte * v * v); g.rotate(q.gira * v); g.scale(some, some);
      g.beginPath(); linha(q.pts); g.closePath(); g.fillStyle = claro ? '#1b2437' : '#e6ebf4'; g.fill();
      g.strokeStyle = papel[1]; g.lineWidth = 1; g.stroke(); g.restore();
    }
  }

  // As duas páginas tremem juntas, presas uma na outra, e param onde estavam; quem troca as cores é o recorte
  const blocos = document.querySelectorAll('body > header, body > main, body > footer, .copia > div > *');
  function aplicar({ pares: [c, b], dx, dy }) {
    const tremor = Math.abs(dx) + Math.abs(dy) < 0.05 ? 'none' : `${dx.toFixed(1)}px ${dy.toFixed(1)}px`;
    for (const el of blocos) el.style.translate = tremor;
    const furo = [...c.dentro, ...[...b.dentro].reverse(), c.dentro[0]].map(([x, y]) => `${(x + dx).toFixed(1)}px ${(y + dy).toFixed(1)}px`);
    copia.caixa.style.clipPath = `polygon(evenodd,0 0,${W}px 0,${W}px ${H}px,0 ${H}px,0 0,${furo.join(',')},0 0)`;
  }

  let antes = null, t = 0, id = 0;
  const fim = () => {
    cancelAnimationFrame(id); removeEventListener('resize', fim);
    copia.tirar(); tela.remove(); encerrar = null;
    for (const el of blocos) el.style.removeProperty('translate');
    document.documentElement.classList.remove('tremendo');
  };
  function quadro() {
    const agora = performance.now();
    t += ensaio ? 90 : Math.min(50, agora - (antes ?? agora)); antes = agora; // um tranco do computador não pula o corte
    if (t >= ESTOURO + ABRE) return fim();
    id = requestAnimationFrame(quadro);
    copia.rolar();
    const q = estado(t);
    if (ensaio) q.dx = q.dy = 0;
    aplicar(q); desenhar(q, t);
  }
  encerrar = fim;
  addEventListener('resize', fim);
  document.documentElement.append(tela);
  document.documentElement.classList.add('tremendo');
  trocar();
  id = requestAnimationFrame(quadro);
}
