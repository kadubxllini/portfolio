// Dados dos projetos vêm do próprio HTML (.lista), que também serve de plano B sem WebGL.
import { iniciarPagina } from './pagina.js?v=orbita-67';
import { ensaiarFenda, trocarComFenda } from './fenda.js?v=orbita-67';

const $ = (s) => document.querySelector(s);
const raiz = document.documentElement;

export const projetos = [...document.querySelectorAll('.projeto')].map((el) => ({
  titulo: el.querySelector('h3').textContent,
  tag: el.querySelector('.projeto-tag').textContent,
  desc: el.querySelector('.projeto-descricao').textContent,
  como: el.querySelector('.projeto-como').innerHTML,
  cor: el.dataset.cor,
  tinta: el.dataset.tinta,
  cod: el.querySelector('.projeto-codigo').textContent,
  img: el.querySelector('img').getAttribute('src'),
  link: el.querySelector('.projeto-link').href,
  rotulo: el.querySelector('.projeto-link').textContent,
  // a capa é a primeira foto; as outras vêm da lista .projeto-fotos
  fotos: [
    { img: el.querySelector('img').getAttribute('src'), alt: el.querySelector('img').alt, cap: el.querySelector('.projeto-imagem').textContent },
    ...[...el.querySelectorAll('.projeto-fotos a')].map((a) => ({ img: a.getAttribute('href'), alt: a.dataset.alt, cap: a.textContent })),
  ],
}));

const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Tema */
$('#tema').addEventListener('click', () => {
  const trocar = () => {
    raiz.dataset.tema = raiz.dataset.tema === 'claro' ? 'escuro' : 'claro';
    try { localStorage.setItem('tema', raiz.dataset.tema); } catch { /* navegação privada */ }
  };
  if (!calmo) trocarComFenda(trocar);
  else trocar();
});

/* Topo ganha fundo fora das roletas */
const topo = $('.topo');
const palcos = [...document.querySelectorAll('.palco')];
const aoRolar = () => topo.classList.toggle('solido', !palcos.some((p) => {
  const r = p.getBoundingClientRect();
  return r.top <= 0 && r.bottom >= innerHeight * 0.6;
}));
addEventListener('scroll', aoRolar, { passive: true });
aoRolar();

/* Detalhe */
const dlg = $('#detalhe');
let aberto = 0;

const vestir = (el, p) => { el.style.setProperty('--cor', p.cor); el.style.setProperty('--tinta', p.tinta); };

/* Nome do projeto de ponta a ponta, em uma ou duas linhas: vale a divisão que deixar a letra maior */
function ajustarNome(el, largura, teto) {
  const medir = (texto) => { el.style.fontSize = '100px'; el.innerHTML = '<span></span>'; el.firstChild.textContent = texto; return el.firstChild.offsetWidth / 100; };
  const palavras = el.dataset.nome.split(' ');
  let melhor = { tam: 0 };
  for (let k = 1; k <= palavras.length; k++) {
    const linhas = [palavras.slice(0, k).join(' '), palavras.slice(k).join(' ')].filter(Boolean);
    const tam = Math.min((largura / Math.max(...linhas.map(medir))) * 0.985, teto / linhas.length);
    if (tam > melhor.tam) melhor = { tam, linhas };
  }
  el.replaceChildren(...melhor.linhas.flatMap((l, k) => (k ? [' ', document.createElement('br'), l] : [l])));
  el.style.fontSize = `${melhor.tam}px`;
}
/* Tudo cabe numa tela só: o nome e os textos encolhem um pouco se faltar altura */
function encaixar() {
  const titulo = $('#det-titulo');
  if (!titulo.clientWidth) return;
  ajustarNome(titulo, titulo.clientWidth, innerHeight * (innerWidth > 760 ? 0.21 : 0.13));
  dlg.classList.remove('rola');
  let t = 1;
  const sobra = () => $('.det-feito').getBoundingClientRect().bottom > $('#det-prox').getBoundingClientRect().top - 8;
  do dlg.style.setProperty('--t', t); while (sobra() && (t -= 0.03) > 0.8);
  dlg.classList.toggle('rola', sobra()); // janela pequena demais: aí sim, rola
}
addEventListener('resize', () => { if (dlg.open) encaixar(); });
document.fonts.ready.then(() => { if (dlg.open) encaixar(); });

/* Fotos do projeto: a principal em cima e as miniaturas ao lado da legenda */
let foto = 0;
function mostrarFoto(k, suave = true) {
  const { fotos } = projetos[aberto], img = $('#det-img');
  foto = k;
  img.src = fotos[k].img;
  img.alt = fotos[k].alt;
  $('#det-cap').textContent = fotos[k].cap;
  [...$('#det-fotos').children].forEach((b, n) => b.setAttribute('aria-pressed', n === k));
  if (suave && !calmo) img.animate([{ opacity: .25 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
}
function montarFotos({ fotos }) {
  const varias = fotos.length > 1;
  $('.det-grade figure').classList.toggle('varias', varias);
  $('#det-fotos').replaceChildren(...(varias ? fotos : []).map((f, k) => {
    const b = document.createElement('button'), mini = new Image();
    b.type = 'button';
    b.setAttribute('aria-label', `Foto ${k + 1} de ${fotos.length}: ${f.cap}`);
    mini.src = f.img; mini.alt = '';
    b.append(mini);
    b.addEventListener('click', () => mostrarFoto(k));
    return b;
  }));
  mostrarFoto(0, false);
}
$('#det-img').addEventListener('click', () => {
  const { length } = projetos[aberto].fotos;
  if (length > 1) mostrarFoto((foto + 1) % length);
});

function preencher(i) {
  aberto = i;
  const p = projetos[i], q = projetos[(i + 1) % projetos.length];
  vestir(dlg, p);
  $('#det-titulo').dataset.nome = p.titulo;
  $('#det-desc').textContent = p.desc;
  $('#det-como').innerHTML = p.como;
  $('#det-cod').textContent = p.cod;
  montarFotos(p);
  $('#det-link').href = p.link;
  $('#det-link span').textContent = p.rotulo;
  vestir($('#det-prox'), q);
  $('#det-prox strong').textContent = q.titulo;
  encaixar();
}

const CURVA = 'cubic-bezier(.2,.8,.2,1)';
function entrar(espera = 0) {
  const surgir = (el, y, atraso) => el.animate([{ transform: `translateY(${y}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 450, delay: espera + atraso, easing: CURVA, fill: 'backwards' });
  surgir($('#det-titulo'), 40, 0);
  surgir($('.det-texto'), 20, 70);
  surgir($('#det-prox'), 40, 120);
}

// imagem já decodificada antes de animar, para não engasgar no meio (espera no máximo 150 ms)
const prontas = new Map();
function preparar(i) {
  const { img } = projetos[i];
  if (!prontas.has(img)) { const el = new Image(); el.src = img; prontas.set(img, { el, ok: el.decode().catch(() => {}) }); }
  return Promise.race([prontas.get(img).ok, new Promise((r) => setTimeout(r, 150))]);
}

let abrindo = false, deOnde = 0;
// abrir e fechar são o mesmo movimento, um o contrário do outro
const VIAGEM = { duration: 520, easing: 'cubic-bezier(.5,0,.1,1)' };
function noCartao(c) {
  const r = $('#det-img').getBoundingClientRect(), W = dlg.clientWidth, H = dlg.clientHeight;
  return {
    tela: [{ clipPath: `inset(${c.y}px ${W - c.x - c.w}px ${H - c.y - c.h}px ${c.x}px round 14px)` }, { clipPath: 'inset(0px 0px 0px 0px round 0px)' }],
    imagem: [{ transform: `translate(${c.x - r.x}px, ${c.y - r.y}px) scale(${c.w / r.width}, ${c.h / r.height})` }, { transform: 'none' }],
  };
}
function crescer(de) {
  // o cartão da roleta vira a tela: a cor e a imagem saem dele juntas, e o texto só entra depois
  const q = noCartao(de);
  dlg.animate(q.tela, VIAGEM);
  $('#det-img').animate(q.imagem, VIAGEM);
  $('#det-cap').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 480, fill: 'backwards' });
  entrar(330);
}

/* Ensaio invisível no carregamento: a placa de vídeo prepara a abertura antes, e o primeiro clique sai liso */
let ensaiando = false;
function pararEnsaio() {
  if (!ensaiando) return;
  ensaiando = false;
  dlg.getAnimations({ subtree: true }).forEach((a) => a.cancel());
  dlg.removeAttribute('open');
  dlg.inert = false;
  dlg.style.opacity = '';
}
async function ensaiarAbertura() {
  await preparar(0);
  if (abrindo || dlg.open) return;
  ensaiando = true;
  dlg.inert = true;
  dlg.style.opacity = 0.004;
  dlg.setAttribute('open', '');
  preencher(0);
  crescer({ x: innerWidth * 0.25, y: innerHeight * 0.2, w: innerWidth * 0.4, h: innerWidth * 0.225 });
  setTimeout(pararEnsaio, 1000);
}
export async function abrir(i, de) {
  pararEnsaio();
  if (abrindo || dlg.open) return;
  abrindo = true;
  await preparar(i);
  abrindo = false; deOnde = i;
  setTimeout(preparar, 900, (i + 1) % projetos.length);
  dlg.showModal();
  dlg.focus(); // sem isto o navegador seleciona o X e desenha o anel de foco nele
  preencher(i);
  dlg.scrollTop = 0;
  if (calmo) return;
  if (!de) { entrar(); return; }
  crescer(de);
}

// caminho de volta: o texto sai, e a tela encolhe até o cartão do projeto na roleta
let fechando = false;
async function fechar() {
  if (fechando || trocando) return;
  if (calmo) { dlg.close(); return; }
  fechando = true;
  if (foto) mostrarFoto(0, false); // volta para a capa, que é a imagem do cartão
  const segunda = aberto >= corte, palco = palcos[segunda ? 1 : 0], feitas = [];
  const animar = (el, quadros, opcoes) => { const a = el.animate(quadros, { fill: 'forwards', ...opcoes }); feitas.push(a); return a; };
  try {
    dlg.getAnimations({ subtree: true }).forEach((a) => a.finish());
    for (const s of ['#det-titulo', '.det-texto', '#det-cap', '#det-prox', '.fechar']) animar($(s), [{ opacity: 1 }, { opacity: 0 }], { duration: 140, easing: 'ease-out' });
    const para = await palco.acharCartao?.(aberto - (segunda ? corte : 0), aberto !== deOnde);
    if (para) {
      const q = noCartao(para);
      animar($('#det-img'), q.imagem.reverse(), VIAGEM);
      animar(dlg, q.tela.reverse(), VIAGEM);
    }
    // no fim, a imagem reta se dissolve no cartão curvo que está logo atrás
    await animar(dlg, [{ opacity: 1 }, { opacity: 0 }], para ? { duration: 110, delay: 430 } : { duration: 260 }).finished;
  } finally {
    dlg.close();
    feitas.forEach((a) => a.cancel());
    fechando = false;
  }
}

let trocando = false;
async function irPara(i) {
  if (trocando || fechando) return;
  const faixa = $('#det-prox');
  if (!calmo && i === (aberto + 1) % projetos.length) {
    // a faixa do próximo sobe e toma a tela
    trocando = true;
    const r = faixa.getBoundingClientRect(), pano = document.createElement('div');
    pano.className = 'det-pano'; pano.style.background = projetos[i].cor;
    dlg.append(pano);
    await pano.animate(
      [{ clipPath: `inset(${Math.min(innerHeight, Math.max(0, r.top))}px 0 ${Math.max(0, innerHeight - r.bottom)}px 0)` }, { clipPath: 'inset(0 0 0 0)' }],
      { duration: 420, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'forwards' },
    ).finished.catch(() => {});
    pano.remove(); trocando = false;
  }
  preparar((i + 1) % projetos.length);
  preencher(i);
  dlg.scrollTop = 0;
  if (calmo) return;
  entrar();
  $('.det-grade figure').animate([{ transform: 'translateX(12%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 600, delay: 60, easing: CURVA, fill: 'backwards' });
}

$('.fechar').addEventListener('click', fechar);
dlg.addEventListener('cancel', (e) => { e.preventDefault(); fechar(); }); // tecla Esc
// sem rolagem na tela do projeto, a página de trás também fica parada
for (const ev of ['wheel', 'touchmove']) dlg.addEventListener(ev, (e) => { if (!dlg.classList.contains('rola') && !e.ctrlKey && !(e.touches?.length > 1)) e.preventDefault(); }, { passive: false });
$('#det-prox').addEventListener('click', () => { irPara((aberto + 1) % projetos.length); dlg.focus({ preventScroll: true }); });
dlg.addEventListener('keydown', (e) => {
  if (/^(Arrow(Up|Down)|Page|Home|End)/.test(e.key) && !dlg.classList.contains('rola')) e.preventDefault();
  if (e.key === 'ArrowRight') irPara((aberto + 1) % projetos.length);
  if (e.key === 'ArrowLeft') irPara((aberto - 1 + projetos.length) % projetos.length);
});

iniciarPagina({ calmo });

/* Roletas 3D, com plano B em lista */
const corte = document.querySelectorAll('.principais .projeto').length;
const roletas = [
  { palco: palcos[0], projetos: projetos.slice(0, corte), figura: true },
  { palco: palcos[1], projetos: projetos.slice(corte), primeiro: corte },
];
try {
  const { iniciar, altura } = await import('./orbita.js?v=orbita-67');
  for (const { palco, projetos: ps } of roletas) {
    palco.style.setProperty('--altura-palco', altura(ps.length));
  }
  for (const r of roletas) await iniciar({ ...r, abrir, calmo });
} catch (e) {
  console.warn('Cena 3D indisponível, usando a lista.', e);
  raiz.classList.remove('cena', 'pronta');
  palcos[1].hidden = true;
  $('.lista').before($('#projetos'));
  $('#projetos').style.position = 'static';
}
if (!calmo) { ensaiarFenda(); ensaiarAbertura(); }
