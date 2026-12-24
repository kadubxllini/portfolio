// Dados dos projetos vêm do próprio HTML (.lista), que também serve de plano B sem WebGL.
import { iniciarPagina } from './pagina.js?v=orbita-35';
import { ensaiarFenda, trocarComFenda } from './fenda.js?v=orbita-35';

const $ = (s) => document.querySelector(s);
const raiz = document.documentElement;

export const projetos = [...document.querySelectorAll('.projeto')].map((el) => ({
  titulo: el.querySelector('h3').textContent,
  tag: el.querySelector('.projeto-tag').textContent,
  desc: el.querySelector('.projeto-descricao').textContent,
  cap: el.querySelector('.projeto-imagem').textContent,
  cod: el.querySelector('.projeto-codigo').textContent,
  img: el.querySelector('img').getAttribute('src'),
  alt: el.querySelector('img').alt,
  link: el.querySelector('.projeto-link').href,
  rotulo: el.querySelector('.projeto-link').textContent,
}));

const dois = (n) => String(n).padStart(2, '0');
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

function preencher(i) {
  aberto = i;
  const p = projetos[i];
  $('#det-n').textContent = `${dois(i + 1)} / ${dois(projetos.length)}`;
  $('#det-titulo').textContent = p.titulo;
  $('#det-desc').textContent = p.desc;
  $('#det-tag').textContent = p.tag.split(' / ').join(', ');
  $('#det-cod').textContent = p.cod.replace('Código ', '');
  $('#det-cod').parentElement.hidden = !p.cod;
  $('#det-cap').textContent = p.cap;
  $('#det-img').src = p.img;
  $('#det-img').alt = p.alt;
  $('#det-link').href = p.link;
  $('#det-link span').textContent = p.rotulo;
}

export function abrir(i, de) {
  preencher(i);
  dlg.showModal();
  dlg.scrollTop = 0;
  if (!de || calmo) return;
  const img = $('#det-img');
  const r = img.getBoundingClientRect();
  img.animate(
    [{ transform: `translate(${de.x - r.x}px, ${de.y - r.y}px) scale(${de.w / r.width}, ${de.h / r.height})` }, { transform: 'none' }],
    { duration: 650, easing: 'cubic-bezier(.2,.8,.2,1)' },
  );
}

$('.fechar').addEventListener('click', () => dlg.close());
$('#det-prox').addEventListener('click', () => {
  preencher((aberto + 1) % projetos.length);
  if (!calmo) $('.det-grade').animate([{ opacity: 0, transform: 'translateX(24px)' }, { opacity: 1, transform: 'none' }], { duration: 400, easing: 'cubic-bezier(.2,.8,.2,1)' });
});

iniciarPagina({ calmo });

/* Roletas 3D, com plano B em lista */
const corte = document.querySelectorAll('.principais .projeto').length;
const roletas = [
  { palco: palcos[0], projetos: projetos.slice(0, corte), figura: true },
  { palco: palcos[1], projetos: projetos.slice(corte), primeiro: corte },
];
try {
  const { iniciar, altura } = await import('./orbita.js?v=orbita-35');
  for (const { palco, projetos: ps } of roletas) {
    palco.style.setProperty('--altura-palco', altura(ps.length));
    palco.querySelector('.leg-total').textContent = dois(ps.length);
  }
  for (const r of roletas) await iniciar({ ...r, abrir, calmo, dois });
} catch (e) {
  console.warn('Cena 3D indisponível, usando a lista.', e);
  raiz.classList.remove('cena', 'pronta');
  palcos[1].hidden = true;
  $('.lista').before($('#projetos'));
  $('#projetos').style.position = 'static';
}
if (!calmo) ensaiarFenda();
