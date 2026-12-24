import * as THREE from 'three';

const NA_ORBITA = 7;      // quantos cartões giram em volta da figura
const PASSO = 0.55;       // telas de rolagem por projeto
const ALT = 10;           // altura do mundo visível em z = 0
const FOV = 28;
const DIST = ALT / 2 / Math.tan((FOV * Math.PI) / 360);
const PROP = 1366 / 768;

const limitar = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const suave = (x) => { x = limitar(x); return x * x * (3 - 2 * x); };
const mix = (a, b, t) => a + (b - a) * t;

/* O rastro é um campo de alturas: o cursor pinta um cone e ele vai baixando.
   Tudo acima de LINHA fica em cores; a borda vira o anel líquido. */
const CAMPO = /* glsl */ `
  uniform sampler2D uRastro; uniform vec2 uRes; uniform float uT, uTudo, uClaro;
  const float LINHA = .42;
  float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
  float ruido(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
  float campo(vec2 s){ vec2 q = s*vec2(uRes.x/uRes.y,1.);
    float v = texture2D(uRastro, s).r;
    float n = ruido(q*7.+uT*.5)*.6 + ruido(q*26.-uT*.8)*.4 - .5;
    return v + n*.13*smoothstep(0.,.25,v)*(1.-smoothstep(.75,1.,v)); }
  // direção da borda pelo campo liso (sem o ruído), perdendo força onde ele é quase plano
  vec2 rumo(vec2 s){ vec2 p = 5./uRes;
    vec2 g = vec2(texture2D(uRastro,s+vec2(p.x,0.)).r-texture2D(uRastro,s-vec2(p.x,0.)).r,
                  texture2D(uRastro,s+vec2(0.,p.y)).r-texture2D(uRastro,s-vec2(0.,p.y)).r);
    return g/(length(g)+.03); }
`;

const VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
/* Cartão como folha: enrola num cilindro (uCurva) e a ponta que vem atrás se atrasa e torce (uFlexao) */
const VERT_FOLHA = /* glsl */ `
  varying vec2 vUv; varying float vLuz; uniform float uCurva, uFlexao;
  void main(){
    vUv = uv; vec3 p = position;
    float c = max(uCurva, .001), a = c*p.x, f = abs(uFlexao);
    p.x = sin(a)/c; p.z = (cos(a)-1.)/c;
    float w = smoothstep(-.35,.5, position.x*sign(uFlexao));
    p.z -= f*w*w*(.2 + position.y*.26);
    p.x -= uFlexao*w*w*.035;
    vLuz = -f*w*(.2 + position.y*.2);
    gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`;
const VERT_TELA = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }`;

const FRAG_RASTRO = /* glsl */ `
  varying vec2 vUv; uniform sampler2D uAntes; uniform vec2 uA, uB; uniform float uRaio, uDt, uAtivo, uProp;
  void main(){
    vec2 p = vUv*vec2(uProp,1.), ab = uB-uA;
    float t = clamp(dot(p-uA,ab)/max(dot(ab,ab),1e-6),0.,1.);
    float d = distance(p, uA+ab*t);
    float v = max(texture2D(uAntes,vUv).r - uDt*.42, 0.);
    gl_FragColor = vec4(max(v, clamp(1.35-d/uRaio,0.,1.)*uAtivo),0.,0.,1.);
  }`;

const FRAG_CARTAO = CAMPO + /* glsl */ `
  varying vec2 vUv; varying float vLuz; uniform sampler2D uImg; uniform float uRev, uAlfa, uSemente, uNitidez;
  // 4 amostras por pixel no nível mais nítido da textura: encolhe sem borrar as letras nem serrilhar
  vec3 nitida(vec2 u){ vec2 a = dFdx(vUv), b = dFdy(vUv);
    return (texture2D(uImg,u+a*.125+b*.375,-1.).rgb + texture2D(uImg,u-a*.125-b*.375,-1.).rgb
          + texture2D(uImg,u+a*.375-b*.125,-1.).rgb + texture2D(uImg,u-a*.375+b*.125,-1.).rgb)*.25; }
  float lum(vec2 u){ return dot(texture2D(uImg,u).rgb, vec3(.3,.59,.11)); }
  void main(){
    vec2 prop = vec2(${PROP.toFixed(4)},1.);
    vec2 q = abs((vUv-.5)*prop) - prop*.5 + .055;
    float sd = length(max(q,0.)) + min(max(q.x,q.y),0.) - .055;
    float aa = fwidth(sd);
    float forma = 1.-smoothstep(-aa, 0., sd);
    if (forma*uAlfa < .003) discard;

    float v = campo(gl_FragCoord.xy/uRes);
    float pincel = smoothstep(LINHA-.02, LINHA+.05, v);
    float onda = length((vUv-.5)*prop) + ruido(vUv*5.+uSemente)*.25;
    float proprio = smoothstep(0.,.22, uRev*1.5 - onda);
    float cor = max(max(pincel, proprio), uTudo);

    // refração com separação de cores na borda do líquido
    vec2 g = rumo(gl_FragCoord.xy/uRes);
    float borda = exp(-abs(v-LINHA)*9.)*(1.-max(proprio,uTudo));
    vec2 des = g*borda*.028;
    vec3 foto = nitida(vUv+des);
    foto = clamp(foto + (foto - texture2D(uImg,vUv+des,.6).rgb)*uNitidez, 0., 1.); // devolve o contraste das letras
   
    foto.r = mix(foto.r, texture2D(uImg,vUv+des*1.6).r, borda); foto.b = mix(foto.b, texture2D(uImg,vUv+des*.4).b, borda);

    // versão planta técnica
    vec2 px = max(fwidth(vUv)*.8, vec2(1./1366.,1./768.));
    float l = lum(vUv);
    float gx = lum(vUv+vec2(px.x,0.))-lum(vUv-vec2(px.x,0.));
    float gy = lum(vUv+vec2(0.,px.y))-lum(vUv-vec2(0.,px.y));
    float traco = clamp(length(vec2(gx,gy))*2.2,0.,1.);
    vec2 c = vUv*prop*13.; vec2 gr = abs(fract(c-.5)-.5)/fwidth(c);
    float grade = (1.-min(min(gr.x,gr.y),1.))*.09;
    vec3 esc = mix(vec3(.085,.115,.165), vec3(.42,.50,.60), pow(l,1.3)) + (vec3(.62,.72,.84))*traco*(1.-l*.75)*.6 + grade - traco*l*.22;
    vec3 cla = mix(vec3(.60,.66,.75), vec3(.86,.90,.96), pow(l,1.3)) - traco*.34 - grade;
    vec3 planta = mix(esc, cla, uClaro);

    vec3 col = mix(planta, foto, cor);
    float fio = smoothstep(-aa*2.4,-aa*1.2,sd);
    col = mix(col, mix(vec3(.72,.80,.92), vec3(.98), uClaro), fio*.5);
    gl_FragColor = vec4(col*(1.+vLuz), forma*uAlfa*mix(.9,1.,cor));
  }`;

const FRAG_FIGURA = CAMPO + /* glsl */ `
  varying vec2 vUv; uniform sampler2D uImg; uniform float uAlfa;
  void main(){
    float v = campo(gl_FragCoord.xy/uRes);
    float cor = max(smoothstep(LINHA-.02, LINHA+.05, v), uTudo);
    vec2 g = rumo(gl_FragCoord.xy/uRes);
    vec2 des = g*exp(-abs(v-LINHA)*9.)*.012*(1.-uTudo);
    vec4 t = texture2D(uImg, vUv+des);
    float a = t.a;
    float l = dot(t.rgb, vec3(.34,.56,.10));
    vec3 cinza = pow(l,1.12)*vec3(.92,.98,1.08);
    // o tronco se dissolve no fundo: assim o texto por cima continua legível
    a *= (uRes.x < uRes.y ? smoothstep(.10,.42,vUv.y) : smoothstep(.02,.38,vUv.y));
    gl_FragColor = vec4(mix(cinza, t.rgb, cor), a*uAlfa);
  }`;

const FRAG_ANEL = CAMPO + /* glsl */ `
  varying vec2 vUv; uniform float uAnel;
  void main(){
    float v = campo(vUv), d = abs(v-LINHA);
    float nucleo = exp(-d*48.), halo = exp(-d*13.);
    float f = ruido(vUv*4.+uT*.25), k = ruido(vUv*3.+9.-uT*.2);
    vec3 c = mix(vec3(.86,.91,1.), vec3(.36,.80,.88), smoothstep(.45,.8,f));
    c = mix(c, vec3(.40,.45,1.), smoothstep(.5,.85,k));
    c = mix(c, c*.45, uClaro);
    float a = (nucleo*.8 + halo*.34)*(1.-uTudo)*uAnel*smoothstep(.04,.2,v);
    gl_FragColor = vec4(c*a, a*mix(.35,1.,uClaro));
  }`;

export const altura = (n) => `${(1 + (n - 1) * PASSO + 0.35 + 1) * 100}vh`;

/* Uma roleta: cartões em órbita que viram galeria com a rolagem.
   Com `figura`, a abertura fica em cinza e o cursor revela as cores; sem ela, tudo já nasce colorido. */
export async function iniciar({ palco, projetos, primeiro = 0, figura = false, abrir, calmo }) {
  const $ = (s) => palco.querySelector(s);
  const tela = $('.tela'), canvas = $('.cena3d'), nome = $('.nome');
  const abertura = $('.abertura'), legenda = $('.legenda'), setas = $('.setas'), pontos = $('.pontos'), etiqueta = $('.etiqueta');
  const N = projetos.length, G = Math.min(NA_ORBITA, N);

  const r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  r.outputColorSpace = THREE.LinearSRGBColorSpace; // as cores já saem prontas dos shaders
  r.setClearColor(0, 0);

  const cena = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(FOV, 1, 1, 80);
  cam.position.z = DIST;

  /* Rastro (vai e volta entre duas texturas) */
  const opc = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
  let ra = new THREE.WebGLRenderTarget(4, 4, opc), rb = new THREE.WebGLRenderTarget(4, 4, opc);
  const comum = { uRastro: { value: null }, uRes: { value: new THREE.Vector2() }, uT: { value: 0 }, uTudo: { value: figura ? 0 : 1 }, uAnel: { value: 1 }, uClaro: { value: 0 } };
  const quad = new THREE.PlaneGeometry(2, 2);
  const matRastro = new THREE.ShaderMaterial({
    vertexShader: VERT_TELA, fragmentShader: FRAG_RASTRO, depthTest: false, depthWrite: false,
    uniforms: { uAntes: { value: null }, uA: { value: new THREE.Vector2() }, uB: { value: new THREE.Vector2() }, uRaio: { value: 0.155 }, uDt: { value: 0 }, uAtivo: { value: 0 }, uProp: { value: 1 } },
  });
  const cenaRastro = new THREE.Scene();
  const qr = new THREE.Mesh(quad, matRastro); qr.frustumCulled = false; cenaRastro.add(qr);

  /* Texturas */
  const carregador = new THREE.TextureLoader();
  // internet ruim: tenta mais duas vezes antes de desistir de uma imagem
  const baixar = async (url) => {
    for (const espera of [400, 1200]) {
      try { return await carregador.loadAsync(url); } catch { await new Promise((ok) => setTimeout(ok, espera)); }
    }
    return carregador.loadAsync(url);
  };
  const textura = async (url) => {
    const t = await baixar(url);
    t.anisotropy = Math.min(16, r.capabilities.getMaxAnisotropy());
    return t;
  };
  // se a imagem de um projeto não vier, só o cartão dele fica liso, na cor do projeto
  const lisa = (cor) => {
    const n = new THREE.Color(cor).getHex(), t = new THREE.DataTexture(new Uint8Array([n >> 16, (n >> 8) & 255, n & 255, 255]), 1, 1);
    t.needsUpdate = true;
    return t;
  };
  const [figTex, ...texs] = await Promise.all([figura ? textura('assets/figura.webp?v=9') : null, ...projetos.map((p) => textura(p.img).catch(() => lisa(p.cor)))]);

  /* Figura */
  const fig = figura && new THREE.Mesh(new THREE.PlaneGeometry(figTex.image.width / figTex.image.height, 1), new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG_FIGURA, transparent: true, depthTest: false, depthWrite: false,
    uniforms: { ...comum, uImg: { value: figTex }, uAlfa: { value: 1 } },
  }));
  if (fig) cena.add(fig);

  /* Cartões: folhas de largura 1, dobradas no shader */
  const geo = new THREE.PlaneGeometry(1, 1 / PROP, 40, 8);
  const cartoes = texs.map((t, i) => {
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      vertexShader: VERT_FOLHA, fragmentShader: FRAG_CARTAO, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { ...comum, uImg: { value: t }, uRev: { value: 0 }, uAlfa: { value: 1 }, uSemente: { value: i * 3.7 }, uCurva: { value: 0.84 }, uFlexao: { value: 0 }, uNitidez: { value: 0.55 } },
    }));
    m.userData.i = i;
    cena.add(m);
    return m;
  });

  /* Linha da órbita */
  const pts = [];
  const orbita = new THREE.LineLoop(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x8fa3c4, transparent: true, opacity: 0.28, depthTest: false }));
  orbita.renderOrder = -900;
  cena.add(orbita);

  const anel = new THREE.Mesh(quad, new THREE.ShaderMaterial({
    vertexShader: VERT_TELA, fragmentShader: FRAG_ANEL, transparent: true, depthTest: false, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: comum,
  }));
  anel.frustumCulled = false; anel.renderOrder = 9999; cena.add(anel);

  /* Medidas */
  let W = 1, H = 1, LM = 1, retrato = false, Rx = 1, Rz = 1, topoPalco = 0;
  const naOrbita = (th) => {
    const x = Math.sin(th) * Rx, z = Math.cos(th) * Rz;
    return [x, (retrato ? -2.2 : -1.05) - z * (retrato ? 0.2 : 0.245) - x * 0.07, z];
  };
  function medir() {
    W = tela.clientWidth; H = tela.clientHeight; LM = (ALT * W) / H; retrato = W < H * 0.95;
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    r.setSize(W, H, false);
    r.getDrawingBufferSize(comum.uRes.value);
    cam.aspect = W / H; cam.updateProjectionMatrix();
    const e = Math.min(1, 420 / H);
    ra.setSize(Math.round(W * e), Math.round(H * e)); rb.setSize(Math.round(W * e), Math.round(H * e));
    matRastro.uniforms.uProp.value = W / H;
    matRastro.uniforms.uRaio.value = retrato ? 0.105 : 0.155;
    Rx = Math.min(LM * 0.37, 7.4); Rz = Math.min(5.2, Rx * 0.95);
    pts.length = 0;
    for (let i = 0; i < 128; i++) { const [x, y, z] = naOrbita((i / 128) * Math.PI * 2); pts.push(new THREE.Vector3(x * 1.1, y, z)); }
    orbita.geometry.setFromPoints(pts);
    topoPalco = palco.getBoundingClientRect().top + scrollY;
  }

  /* Rolagem */
  const irPara = (i) => {
    const y = i < 0 ? 0 : innerHeight * (1 + i * PASSO);
    scrollTo({ top: topoPalco + y, behavior: calmo ? 'auto' : 'smooth' });
  };

  for (let i = 0; i < N; i++) pontos.append(document.createElement('i'));
  let atual = -1;
  function legendar(i) {
    if (i === atual) return;
    atual = i;
    const p = projetos[i], t = $('.leg-titulo');
    t.textContent = p.titulo;
    t.classList.remove('troca'); void t.offsetWidth; t.classList.add('troca');
    $('.leg-tag').textContent = p.tag;
    $('.ant').disabled = false;
    $('.prox').disabled = i === N - 1;
    [...pontos.children].forEach((d, k) => d.classList.toggle('on', k === i));
  }
  $('.ant').addEventListener('click', () => irPara(atual - 1));
  $('.prox').addEventListener('click', () => irPara(Math.min(N - 1, atual + 1)));

  /* Ponteiro */
  const rato = { x: 0, y: 0, dentro: false, quando: -1e9 };
  const mover = (e) => {
    const q = tela.getBoundingClientRect();
    rato.x = e.clientX - q.left; rato.y = e.clientY - q.top;
    rato.dentro = rato.y >= 0 && rato.y <= H; rato.quando = performance.now();
  };
  addEventListener('pointermove', mover, { passive: true });
  addEventListener('pointerdown', mover, { passive: true });
  document.addEventListener('pointerleave', () => { rato.dentro = false; });
  const raio = new THREE.Raycaster(), v2 = new THREE.Vector2();
  function sobre(x, y) {
    v2.set((x / W) * 2 - 1, 1 - (y / H) * 2);
    raio.setFromCamera(v2, cam);
    const alvos = raio.intersectObjects(fig ? [...cartoes, fig] : cartoes).filter((h) => h.object.visible);
    alvos.sort((a, b) => b.object.renderOrder - a.object.renderOrder);
    for (const h of alvos) {
      if (h.object !== fig) return h.object;
      // a figura só bloqueia onde não é transparente (cabeça e tronco)
      if (fig.material.uniforms.uAlfa.value > 0.5 && h.uv.x > 0.25 && h.uv.x < 0.76) return null;
    }
    return null;
  }
  const caixa = (m) => {
    const p = new THREE.Vector3(), q = tela.getBoundingClientRect();
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) {
      p.set(a, b / PROP, -0.045).applyMatrix4(m.matrixWorld).project(cam);
      const x = ((p.x + 1) / 2) * W, y = ((1 - p.y) / 2) * H;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    return { x: x0 + q.left, y: y0 + q.top, w: x1 - x0, h: y1 - y0 };
  };
  canvas.addEventListener('click', (e) => {
    const q = tela.getBoundingClientRect();
    const m = sobre(e.clientX - q.left, e.clientY - q.top);
    if (m) abrir(primeiro + m.userData.i, caixa(m));
  });
  $('.leg-abrir').addEventListener('click', () => abrir(primeiro + atual, caixa(cartoes[atual])));

  // onde está o cartão de um projeto; se pedirem, a roleta vai até ele na hora, sem passar pelos outros
  palco.acharCartao = async (i, ir) => {
    if (ir) {
      scrollTo({ top: topoPalco + innerHeight * (1 + i * PASSO), behavior: 'instant' });
      rolagem = scrollY; pAntes = null; flexao = impulso = 0; entrada = 1;
      for (let k = 0; k < 2; k++) await new Promise((ok) => requestAnimationFrame(ok));
    }
    return cartoes[i].visible ? caixa(cartoes[i]) : null;
  };

  let tudo = figura ? 0 : 1;
  $('.revelar')?.addEventListener('click', (e) => {
    tudo = tudo ? 0 : 1;
    e.currentTarget.setAttribute('aria-checked', String(!!tudo));
  });

  /* Quadro */
  let entrada = calmo ? 1 : 0, pAntes = null, flexao = 0, impulso = 0;
  let antes = performance.now(), T = 0, giro = 0, rolagem = scrollY, px = 0, py = 0, pincelOn = false, marcado = null;
  const A = new THREE.Vector2(), B = new THREE.Vector2();

  function quadro(agora) {
    const dt = Math.min(0.05, (agora - antes) / 1000); antes = agora;
    T += dt; entrada = Math.min(1, entrada + dt / 1.1);
    comum.uT.value = calmo ? 0 : T;
    comum.uTudo.value = mix(comum.uTudo.value, tudo, 1 - Math.exp(-dt * 6));
    comum.uClaro.value = document.documentElement.dataset.tema === 'claro' ? 1 : 0;

    rolagem = calmo ? scrollY : mix(rolagem, scrollY, 1 - Math.exp(-dt * 11));
    const s = Math.max(0, (rolagem - topoPalco) / innerHeight);
    const h = limitar(s);                              // 0 abertura, 1 galeria
    const bruto = limitar((s - 1) / PASSO, 0, N - 1);
    // cada projeto descansa um pouco, sem travar de vez
    const p = Math.floor(bruto) + mix(bruto % 1, suave(((bruto % 1) - 0.12) / 0.76), 0.8);
    // a flexão segue a velocidade por uma mola: dobra ao passar e balança de leve ao parar
    if (!calmo && dt > 0) {
      const puxa = limitar((p - (pAntes ?? p)) / dt / 2.2, -1, 1);
      impulso += ((puxa - flexao) * 110 - impulso * 12) * dt;
      flexao += impulso * dt;
    }
    pAntes = p;

    /* pincel: cursor, ou um passeio automático quando ninguém mexe */
    const parado = agora - rato.quando > 2600;
    let on = rato.dentro && !(parado && s < 0.4 && !calmo);
    let bx = rato.x, by = rato.y;
    if (fig && !on && !calmo && s < 0.4) {
      on = true;
      bx = W * (0.5 + 0.34 * Math.sin(T * 0.75));
      by = H * (0.55 + 0.17 * Math.sin(T * 1.5 + 0.6));
    }
    const k = 1 - Math.exp(-dt * 16);
    if (!pincelOn) { px = bx; py = by; }
    const ax = px, ay = py;
    px = mix(px, bx, k); py = mix(py, by, k);
    pincelOn = on;
    const u = matRastro.uniforms;
    u.uA.value = A.set(ax / H, 1 - ay / H); u.uB.value = B.set(px / H, 1 - py / H);
    u.uDt.value = dt; u.uAtivo.value = on ? 1 : 0; u.uAntes.value = ra.texture;
    r.setRenderTarget(rb); r.render(cenaRastro, cam); r.setRenderTarget(null);
    [ra, rb] = [rb, ra];
    comum.uRastro.value = ra.texture;

    /* figura e nome */
    if (!calmo) giro += dt * 0.09;
    const mx = rato.dentro ? rato.x / W - 0.5 : 0, my = rato.dentro ? rato.y / H - 0.5 : 0;
    const some = suave(h * 1.7);
    comum.uAnel.value = 1 - some; // na galeria tudo já está em cores
    if (fig) {
      const hf = retrato ? 6.6 : 7.3;
      fig.scale.setScalar(hf);
      fig.position.set(mix(fig.position.x, mx * 0.25, 0.06), -5 + hf / 2 - some * 3, 0);
      fig.rotation.y = mix(fig.rotation.y, mx * 0.16, 0.06);
      fig.material.uniforms.uAlfa.value = 1 - some;
      fig.visible = some < 0.99;
    }
    nome.style.opacity = 1 - suave(h * 1.5) ;
    nome.style.transform = `translateY(${-h * 6}vh)`;
    orbita.material.opacity = 0.28 * (1 - some) * entrada;

    /* cartões: da órbita para a galeria */
    const larg = retrato ? LM * 0.9 : Math.min(LM * 0.46, 8.8);
    const lo = (retrato ? 1.75 : Math.min(3, LM * 0.169)) * (fig ? 1 : 1.35);
    for (const m of cartoes) {
      const i = m.userData.i, noAnel = i < G, d = i - p, ad = Math.abs(d);
      const t = suave(h * 1.25 - Math.min(i, 5) * 0.05);
      const th = (i / G) * Math.PI * 2 - 0.45 + giro + h * 0.8;
      const [ox, oy, oz] = noAnel ? naOrbita(th) : [LM, 0, -4];
      const sd = Math.min(ad, 1);
      const lado = limitar(d, -1, 1), passa = Math.sin(sd * Math.PI); // passa: 1 no meio do caminho
      const gx = retrato ? d * LM * 0.93 : -LM * 0.02 + d * (larg * 0.9 + LM * 0.055);
      const gy = (retrato ? 0.9 : 0.95) - sd * 0.1;
      m.position.set(mix(ox, gx, t), mix(oy, gy, t) + Math.sin(t * Math.PI) * 0.5, mix(oz, -sd * 0.5, t));
      m.rotation.set(mix(-0.04, my * 0.08, t), mix(Math.sin(th) * 0.62, lado * 0.3 + Math.sign(d) * passa * 0.16 - 0.04 + mx * 0.1, t), mix(-Math.sin(th) * 0.09 + 0.02, Math.sin(t * Math.PI) * 0.14, t));
      m.scale.setScalar(mix(lo, larg * (1 - suave(sd) * 0.2), t));
      m.renderOrder = Math.round(m.position.z * 100) || 1;
      const uu = m.material.uniforms;
      uu.uCurva.value = mix(0.84, 0.36 + sd * 0.4 + passa * 0.75 + Math.abs(flexao) * 0.35, t);
      uu.uFlexao.value = flexao * t;
      uu.uAlfa.value = (noAnel ? 1 : t) * suave(entrada * 1.8 - i * 0.1);
      uu.uRev.value = suave((h - 0.4 - Math.min(i, 5) * 0.03) / 0.45);
      m.visible = uu.uAlfa.value > 0.01 && Math.abs(m.position.x) < LM * 1.3;
      m.updateMatrixWorld();
    }

    /* textos */
    const naGaleria = h > 0.72;
    abertura.style.opacity = 1 - suave(h * 2.4);
    abertura.hidden = h > 0.45;
    legenda.hidden = setas.hidden = pontos.hidden = !naGaleria;
    if (naGaleria) legendar(Math.round(p));

    /* etiqueta do cartão sob o cursor */
    const alvo = rato.dentro && canvas.matches(':hover') ? sobre(rato.x, rato.y) : null;
    if (alvo !== marcado) {
      marcado = alvo;
      etiqueta.classList.toggle('on', !!alvo);
      canvas.style.cursor = alvo ? 'pointer' : '';
      if (alvo) etiqueta.textContent = `Abrir ${projetos[alvo.userData.i].titulo}`;
    }
    if (alvo) etiqueta.style.transform = `translate(${Math.min(rato.x + 16, W - etiqueta.offsetWidth - 12)}px, ${Math.max(8, rato.y - 44)}px)`;

    // durante a fenda, a cópia da página mostra esta mesma cena no tema antigo
    const { copia } = canvas;
    if (copia) {
      const agoraClaro = comum.uClaro.value;
      comum.uClaro.value = copia.claro;
      r.render(cena, cam);
      copia.ctx.clearRect(0, 0, canvas.width, canvas.height); copia.ctx.drawImage(canvas, 0, 0);
      comum.uClaro.value = agoraClaro;
    }
    r.render(cena, cam);
  }

  addEventListener('resize', medir);
  if (figura) document.documentElement.classList.add('pronta');
  medir();
  if (figura && location.hash && location.hash !== '#inicio') document.querySelector(location.hash)?.scrollIntoView({ behavior: 'instant' });

  /* só desenha com o palco na tela */
  new IntersectionObserver(([e]) => {
    antes = performance.now();
    r.setAnimationLoop(e.isIntersecting ? quadro : null);
  }).observe(tela);
}
