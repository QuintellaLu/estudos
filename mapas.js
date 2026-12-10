'use strict';
/* =========================================================
   Mapas mentais: editor e montagem automática
   (carregado depois de app.js; usa as funções de lá)
   ========================================================= */

const CORES_MAPA = ['#8b5cc7', '#3b7dd8', '#16a085', '#d98b1c', '#e05d8c', '#d35400', '#2e8b57', '#b03a7a'];
let mapaAtualId = null, mapaSel = null, mapaZoom = 1, mapaCentrar = false, mapaColar = false, mapaAjustar = false;

/* ---------- transformar texto em tópicos numa árvore ---------- */
// Aceita listas com recuo (espaços/tab), marcadores (-, *, •, 1.) e títulos (#, ##)
function lerTopicos(texto) {
  const itens = [];
  texto.replace(/\r/g, '').split('\n').forEach(linha => {
    if (!linha.trim()) return;
    const recuo = linha.match(/^[ \t]*/)[0].replace(/\t/g, '    ').length;
    let t = linha.trim(), chave;
    const tit = t.match(/^(#{1,6})\s+(.*)$/);
    if (tit) { chave = -100 + tit[1].length; t = tit[2]; }
    else { chave = recuo; t = t.replace(/^([-*+•–]|\d+[.)])\s+/, ''); }
    t = t.replace(/\*\*(.+?)\*\*/g, '$1').replace(/__(.+?)__/g, '$1').replace(/`/g, '').trim();
    if (t) itens.push({ chave, texto: t });
  });
  const raiz = { filhos: [] }, pilha = [{ chave: -Infinity, no: raiz }];
  itens.forEach(it => {
    while (pilha.length > 1 && pilha[pilha.length - 1].chave >= it.chave) pilha.pop();
    const no = { texto: it.texto, filhos: [] };
    pilha[pilha.length - 1].no.filhos.push(no);
    pilha.push({ chave: it.chave, no });
  });
  // se tudo estiver dentro de um único tópico principal, ele vira o próprio centro
  if (raiz.filhos.length === 1 && raiz.filhos[0].filhos.length) return { titulo: raiz.filhos[0].texto, filhos: raiz.filhos[0].filhos };
  return { titulo: '', filhos: raiz.filhos };
}
function arvoreParaNos(filhos, paiId, nos, raizId) {
  filhos.forEach(f => {
    const n = { id: uid(), texto: f.texto, pai: paiId };
    if (paiId === raizId) n.lado = ladoMaisLeve(nos, raizId);
    nos.push(n);
    arvoreParaNos(f.filhos, n.id, nos, raizId);
  });
}
function contaSub(nos, id) { return nos.filter(n => n.pai === id).reduce((s, n) => s + 1 + contaSub(nos, n.id), 0); }
function ladoMaisLeve(nos, raizId) {
  let d = 0, e = 0;
  nos.filter(n => n.pai === raizId).forEach(n => { const peso = 1 + contaSub(nos, n.id); if (n.lado === 'e') e += peso; else d += peso; });
  return e < d ? 'e' : 'd';
}

/* ---------- montar mapa a partir das aulas e conteúdos ---------- */
function topicosDaMateria(materiaId) {
  const cont = vivos('conteudos').filter(c => c.materiaId === materiaId)
    .sort((a, b) => (a.data || '').localeCompare(b.data || '') || (a.titulo || '').localeCompare(b.titulo || ''));
  return cont.map(c => ({ texto: c.titulo, filhos: c.notas ? lerTopicos(c.notas).filhos : [] }));
}

/* ---------- pedido pronto para a IA ---------- */
function pedidoIA(assunto, materiaNome) {
  return `Monte um mapa mental para eu estudar "${assunto || '[escreva aqui o assunto]'}"${materiaNome ? ` (matéria: ${materiaNome})` : ''}.
Responda SOMENTE com uma lista em tópicos, sem introdução e sem conclusão:
- um tópico por linha, começando com "- "
- use 2 espaços de recuo para cada nível abaixo
- no máximo 4 níveis e de 5 a 8 ramos principais
- frases curtas (até 8 palavras), com os pontos que mais caem em prova
Se eu colar um texto ou resumo abaixo, use só o conteúdo dele.`;
}

/* ---------- tela de cadastro (lista de mapas) ---------- */
TELAS.mapas = {
  titulo: 'Mapas mentais', col: 'mapas', novo: 'Novo mapa mental',
  ajuda: 'Crie mapas mentais por matéria. O site pode montar o mapa com as suas aulas e conteúdos, ou a partir de tópicos que você colar (por exemplo, uma resposta do Claude).',
  campos: [
    { k: 'titulo', l: 'Assunto do mapa', req: 1 },
    { k: 'materiaId', l: 'Matéria', t: 'mat' },
    { k: 'origem', l: 'Como montar', t: 'opc', o: ['Com as minhas aulas e conteúdos da matéria', 'Colando tópicos (ex.: resposta do Claude)', 'Em branco'], soNovo: 1 },
    { k: 'topicos', l: 'Tópicos para colar (só se escolheu "Colando tópicos")', t: 'area', soNovo: 1 }
  ],
  padrao: () => ({ materiaId: est('mapas').mat || '' }),
  titulo_item: x => `<a href="#mapa/${x.id}">${esc(x.titulo)}</a>`,
  chips: x => [mat(x.materiaId), `${Math.max(0, (x.nos || []).length - 1)} ideias`],
  acoes: x => [['abrirmapa', 'Abrir', '']],
  topo: () => {
    const s = est('mapas');
    return `<div class="card"><h3>${ic('ia')}Quer que a IA monte o mapa para você?</h3>
      <ol class="passos">
        <li>Escreva o assunto e toque em <b>Copiar pedido</b>.</li>
        <li>Cole no Claude (se quiser, cole junto seu resumo ou o texto da aula) e envie.</li>
        <li>Copie a resposta, toque em <b>+ Novo mapa mental</b>, escolha <b>Colando tópicos</b> e cole.</li>
      </ol>
      <div class="barra-acoes" style="margin:0"><input type="text" id="assuntoIA" placeholder="Ex.: Insuficiência cardíaca" value="${esc(s.assuntoIA || '')}">
      <button class="btn sec" data-act="copiarpedido">Copiar pedido</button></div>
      <p class="legenda">Ou me mande o material aqui na conversa que eu monto o mapa e coloco no seu site.</p></div>`;
  },
  aoSalvar: (x, antigo) => {
    const origem = x.origem, topicos = x.topicos;
    delete x.origem; delete x.topicos;
    if (antigo) { poe('mapas', x); return; }
    const raiz = { id: uid(), texto: '', pai: null };
    x.nos = [raiz];
    let arvore = [];
    if (origem && origem.startsWith('Com as minhas')) {
      arvore = topicosDaMateria(x.materiaId);
      if (!arvore.length) aviso('Essa matéria ainda não tem aulas ou conteúdos cadastrados; o mapa começou em branco.');
    } else if (origem && origem.startsWith('Colando')) {
      arvore = lerTopicos(topicos || '').filhos;
      if (!arvore.length) aviso('Não encontrei tópicos no texto colado; o mapa começou em branco.');
    }
    arvoreParaNos(arvore, raiz.id, x.nos, raiz.id);
    poe('mapas', x);
    mapaSel = raiz.id;
    setTimeout(() => { location.hash = 'mapa/' + x.id; });
  }
};

/* ---------- editor ---------- */
const mapa = () => pega('mapas', mapaAtualId);
const noDe = (m, id) => m.nos.find(n => n.id === id);
const filhosDe = (m, id) => m.nos.filter(n => n.pai === id);
const raizDe = m => m.nos.find(n => !n.pai);
function nivel(m, n) { let k = 0; while (n.pai) { n = noDe(m, n.pai); k++; } return k; }
function corRamo(m, n) {
  if (!n.pai) return null;
  if (n.cor) return n.cor;
  const p = noDe(m, n.pai);
  if (!p.pai) return CORES_MAPA[filhosDe(m, p.id).indexOf(n) % CORES_MAPA.length];
  return corRamo(m, p);
}
function textoNo(m, n) { return n.pai ? n.texto : m.titulo; }

function telaMapa() {
  const m = mapa();
  if (!m) return `<div class="vazio">Mapa não encontrado. <a href="#mapas">Voltar para os mapas</a></div>`;
  return `<div class="mapa-cab"><a class="btn peq sec" href="#mapas">← Mapas</a><h2 style="margin:0">${ic('mapas')}${esc(m.titulo)}</h2>${m.materiaId ? chipHTML(mat(m.materiaId)) : ''}</div>
  <div class="mapa-barra">
    <button class="btn peq" data-act="m-filho" title="Tab">+ Ideia</button>
    <button class="btn peq sec" data-act="m-irmao" title="Enter">+ Ao lado</button>
    <button class="btn peq sec" data-act="m-editar">Escrever</button>
    <button class="btn peq sec" data-act="m-cor">Cor</button>
    <button class="btn peq sec" data-act="m-recolher">Abrir/fechar ramo</button>
    <button class="btn peq sec" data-act="m-colar">Colar tópicos</button>
    <button class="btn peq perigo" data-act="m-apagar" title="Delete">Apagar</button>
    <span class="mapa-zoom"><button class="btn peq sec" data-act="m-zoom" data-z="-1" aria-label="Diminuir">−</button><button class="btn peq sec" data-act="m-zoom" data-z="0" title="Ajustar à tela">${Math.round(mapaZoom * 100)}%</button><button class="btn peq sec" data-act="m-zoom" data-z="1" aria-label="Aumentar">+</button></span>
  </div>
  ${mapaColar ? `<div class="card"><h3>Colar tópicos dentro da ideia selecionada</h3>
    <textarea id="colarTxt" placeholder="- Tópico&#10;  - Subtópico"></textarea>
    <div class="barra-acoes" style="margin:8px 0 0"><button class="btn" data-act="m-colarok">Adicionar ao mapa</button><button class="btn sec" data-act="m-colar">Cancelar</button></div></div>` : ''}
  <p class="legenda">Toque numa ideia para selecionar e toque de novo para escrever. No computador: Tab cria ideia dentro, Enter cria ao lado, Delete apaga.</p>
  <div class="mapa-area" id="mapaArea"><div class="mapa-tamanho" id="mapaTamanho"><div class="mapa-tela" id="mapaTela"><svg id="mapaLinhas" xmlns="http://www.w3.org/2000/svg"></svg></div></div></div>`;
}

function desenharMapa() {
  const m = mapa(), tela = $('#mapaTela');
  if (!m || !tela) return;
  tela.querySelectorAll('.no').forEach(e => e.remove());
  tela.style.width = '6000px'; tela.style.height = '6000px'; // espaço livre para medir as ideias no tamanho real
  const raiz = raizDe(m);
  if (!mapaSel || !noDe(m, mapaSel)) mapaSel = raiz.id;
  const filhosVis = n => n.recolhido ? [] : filhosDe(m, n.id);
  const vis = [], visita = n => { vis.push(n); filhosVis(n).forEach(visita); };
  visita(raiz);
  const el = {}, W = {}, H = {};
  vis.forEach(n => {
    const d = document.createElement('div');
    const nv = nivel(m, n), cor = corRamo(m, n), escondidos = n.recolhido ? contaSub(m.nos, n.id) : 0;
    d.className = 'no ' + (nv === 0 ? 'raiz' : nv === 1 ? 'n1' : 'n2') + (n.id === mapaSel ? ' sel' : '');
    d.dataset.no = n.id;
    if (cor) d.style.setProperty('--cr', cor);
    d.innerHTML = `<span class="txt">${esc(textoNo(m, n))}</span>${escondidos ? `<span class="mais">+${escondidos}</span>` : ''}`;
    tela.appendChild(d); el[n.id] = d;
  });
  vis.forEach(n => { W[n.id] = el[n.id].offsetWidth; H[n.id] = el[n.id].offsetHeight; });

  const VG = 12, HG = 46, alt = {};
  const calc = n => { const k = filhosVis(n); const s = k.reduce((a, c) => a + calc(c), 0) + VG * Math.max(0, k.length - 1); return (alt[n.id] = Math.max(H[n.id], s)); };
  calc(raiz);
  const pos = {}, lado = {};
  const coloca = (n, borda, topo, s) => {
    const x = s > 0 ? borda : borda - W[n.id];
    pos[n.id] = { x, y: topo + alt[n.id] / 2 - H[n.id] / 2 }; lado[n.id] = s;
    const k = filhosVis(n), tot = k.reduce((a, c) => a + alt[c.id], 0) + VG * Math.max(0, k.length - 1);
    let y = topo + (alt[n.id] - tot) / 2;
    k.forEach(c => { coloca(c, s > 0 ? x + W[n.id] + HG : x - HG, y, s); y += alt[c.id] + VG; });
  };
  pos[raiz.id] = { x: -W[raiz.id] / 2, y: -H[raiz.id] / 2 };
  const ramos = filhosVis(raiz);
  [[ramos.filter((n, i) => (n.lado || (i % 2 ? 'e' : 'd')) === 'd'), 1], [ramos.filter((n, i) => (n.lado || (i % 2 ? 'e' : 'd')) === 'e'), -1]].forEach(([lista, s]) => {
    const tot = lista.reduce((a, c) => a + alt[c.id], 0) + VG * 2 * Math.max(0, lista.length - 1);
    let y = -tot / 2;
    lista.forEach(c => { coloca(c, s * (W[raiz.id] / 2 + HG * 1.4), y, s); y += alt[c.id] + VG * 2; });
  });

  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  vis.forEach(n => { const p = pos[n.id]; x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x + W[n.id]); y1 = Math.max(y1, p.y + H[n.id]); });
  const M = 40, dx = M - x0, dy = M - y0, larg = x1 - x0 + 2 * M, altura = y1 - y0 + 2 * M;
  vis.forEach(n => { el[n.id].style.left = (pos[n.id].x + dx) + 'px'; el[n.id].style.top = (pos[n.id].y + dy) + 'px'; });

  const svg = $('#mapaLinhas');
  svg.setAttribute('width', larg); svg.setAttribute('height', altura);
  svg.innerHTML = vis.filter(n => n.pai).map(n => {
    const p = noDe(m, n.pai), pp = pos[p.id], cp = pos[n.id], s = lado[n.id];
    const ax = (s > 0 ? pp.x + W[p.id] : pp.x) + dx, ay = pp.y + H[p.id] / 2 + dy;
    const bx = (s > 0 ? cp.x : cp.x + W[n.id]) + dx, by = cp.y + H[n.id] / 2 + dy;
    const mx = (ax + bx) / 2, larguraLinha = p.pai ? 2 : 3.5;
    return `<path d="M${ax},${ay} C${mx},${ay} ${mx},${by} ${bx},${by}" fill="none" stroke="${esc(corRamo(m, n))}" stroke-width="${larguraLinha}" stroke-linecap="round" opacity=".85"/>`;
  }).join('');

  tela.style.width = larg + 'px'; tela.style.height = altura + 'px';
  if (mapaAjustar) {
    mapaAjustar = false;
    const area = $('#mapaArea');
    mapaZoom = Math.max(0.4, Math.min(1, +(Math.min(area.clientWidth / larg, area.clientHeight / altura)).toFixed(2)));
    const zb = document.querySelector('.mapa-zoom [data-z="0"]'); if (zb) zb.textContent = Math.round(mapaZoom * 100) + '%';
  }
  tela.style.transform = `scale(${mapaZoom})`;
  const tam = $('#mapaTamanho'); tam.style.width = larg * mapaZoom + 'px'; tam.style.height = altura * mapaZoom + 'px';
  if (mapaCentrar) {
    mapaCentrar = false;
    const area = $('#mapaArea');
    area.scrollLeft = (pos[raiz.id].x + dx + W[raiz.id] / 2) * mapaZoom - area.clientWidth / 2;
    area.scrollTop = (pos[raiz.id].y + dy + H[raiz.id] / 2) * mapaZoom - area.clientHeight / 2;
  }
}

function mudaMapa(fn) {
  const m = mapa(); if (!m) return;
  const c = { ...m, nos: m.nos.map(n => ({ ...n })) };
  if (fn(c) === false) return;
  poe('mapas', c);
  desenharMapa();
}
function novaIdeia(paiId, ladoIgual) {
  let novoId;
  mudaMapa(m => {
    const pai = noDe(m, paiId); pai.recolhido = false;
    const n = { id: uid(), texto: '', pai: paiId };
    if (!pai.pai) n.lado = ladoIgual || ladoMaisLeve(m.nos, pai.id);
    m.nos.push(n); novoId = n.id; mapaSel = n.id;
  });
  escreverNo(novoId, true);
}
function escreverNo(id, novo) {
  const d = document.querySelector(`.no[data-no="${id}"] .txt`); if (!d) return;
  const m = mapa(), n = noDe(m, id), antes = textoNo(m, n);
  d.contentEditable = 'true'; d.focus();
  const r = document.createRange(); r.selectNodeContents(d); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  let cancelado = false;
  d.onkeydown = e => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); d.blur(); }
    else if (e.key === 'Escape') { cancelado = true; d.blur(); }
    else if (e.key === 'Tab') { e.preventDefault(); d.blur(); novaIdeia(id); }
    e.stopPropagation();
  };
  d.onblur = () => {
    d.contentEditable = 'false';
    const t = cancelado ? antes : d.innerText.replace(/\s+\n/g, '\n').trim();
    if (!t && novo) { mudaMapa(m2 => { m2.nos = m2.nos.filter(x => x.id !== id); mapaSel = n.pai; }); return; }
    if (!t || t === antes) { desenharMapa(); return; }
    mudaMapa(m2 => { const x = noDe(m2, id); if (x.pai) x.texto = t; else m2.titulo = t; });
  };
}
function apagarNo(id) {
  const m = mapa(), n = noDe(m, id);
  if (!n.pai) return aviso('O centro do mapa não pode ser apagado. Para apagar o mapa inteiro, use a lista de mapas.');
  const qtd = contaSub(m.nos, id);
  if (qtd && !confirm(`Apagar esta ideia e as ${qtd} ideia(s) dentro dela?`)) return;
  const fora = new Set([id]); let mudou = true;
  while (mudou) { mudou = false; m.nos.forEach(x => { if (x.pai && fora.has(x.pai) && !fora.has(x.id)) { fora.add(x.id); mudou = true; } }); }
  mudaMapa(m2 => { m2.nos = m2.nos.filter(x => !fora.has(x.id)); mapaSel = n.pai; });
}
function selecionaNo(id) {
  mapaSel = id;
  document.querySelectorAll('.no.sel').forEach(e => e.classList.remove('sel'));
  const d = document.querySelector(`.no[data-no="${id}"]`); if (d) d.classList.add('sel');
}

const editandoNo = () => document.activeElement && document.activeElement.isContentEditable;

function acaoMapa(act, b) {
  const m = mapa(); if (!m) return;
  const n = noDe(m, mapaSel) || raizDe(m);
  switch (act) {
    case 'm-filho': novaIdeia(n.id); break;
    case 'm-irmao': if (!n.pai) novaIdeia(n.id); else novaIdeia(n.pai, n.lado); break;
    case 'm-editar': escreverNo(n.id); break;
    case 'm-apagar': apagarNo(n.id); break;
    case 'm-cor': {
      if (!n.pai) return aviso('Escolha uma ideia (não o centro) para mudar a cor do ramo.');
      const atual = corRamo(m, n), i = CORES_MAPA.indexOf(atual);
      mudaMapa(m2 => { noDe(m2, n.id).cor = CORES_MAPA[(i + 1) % CORES_MAPA.length]; });
      break;
    }
    case 'm-recolher': {
      if (!filhosDe(m, n.id).length) return aviso('Esta ideia não tem nada dentro para fechar.');
      mudaMapa(m2 => { const x = noDe(m2, n.id); x.recolhido = !x.recolhido; });
      break;
    }
    case 'm-zoom': {
      const z = +b.dataset.z;
      if (z === 0) mapaAjustar = true; else mapaZoom = Math.min(2, Math.max(0.4, +(mapaZoom + z * 0.15).toFixed(2)));
      b.closest('.mapa-zoom').children[1].textContent = Math.round(mapaZoom * 100) + '%';
      mapaCentrar = z === 0;
      desenharMapa(); break;
    }
    case 'm-colar': mapaColar = !mapaColar; render(); break;
    case 'm-colarok': {
      const arv = lerTopicos($('#colarTxt').value);
      const lista = arv.titulo ? [{ texto: arv.titulo, filhos: arv.filhos }] : arv.filhos;
      if (!lista.length) return aviso('Não encontrei tópicos no texto.');
      mapaColar = false;
      const alvo = n.id;
      const c = { ...m, nos: m.nos.map(x => ({ ...x })) };
      noDe(c, alvo).recolhido = false;
      if (!n.pai) arvoreParaNos(lista, alvo, c.nos, alvo);
      else { const tmp = []; arvoreParaNos(lista, alvo, tmp, null); c.nos.push(...tmp); }
      poe('mapas', c); aviso('Tópicos adicionados ✔'); render(); break;
    }
  }
}

/* ---------- ligações com o resto do site ---------- */
$('#main').addEventListener('click', e => {
  const no = e.target.closest('.no');
  if (!no || e.target.closest('[contenteditable=true]')) return;
  if (no.dataset.no === mapaSel) escreverNo(mapaSel); else selecionaNo(no.dataset.no);
});
document.addEventListener('keydown', e => {
  if (!location.hash.startsWith('#mapa/') || editandoNo() || mapaColar) return;
  if (e.target.closest && e.target.closest('input,textarea,select')) return;
  const m = mapa(); if (!m || !mapaSel) return;
  const n = noDe(m, mapaSel); if (!n) return;
  if (e.key === 'Tab') { e.preventDefault(); novaIdeia(n.id); }
  else if (e.key === 'Enter') { e.preventDefault(); acaoMapa('m-irmao'); }
  else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); apagarNo(n.id); }
  else if (e.key === 'F2') { e.preventDefault(); escreverNo(n.id); }
});
