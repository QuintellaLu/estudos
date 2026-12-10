'use strict';
/* =========================================================
   Estudos da Veronica — site pessoal de estudos (medicina)
   Dados ficam só no aparelho (localStorage).
   Backup e troca de aparelho por arquivo (baixar/carregar cópia).
   ========================================================= */

const KEY = 'veronica-estudos-dados-v1';
const SKEY = 'veronica-estudos-backup-v1';
const ARQ = 'estudos-dados.json';
const COLS = ['materias','conteudos','cronograma','sessoes','questoes','revisoes','cards','erros','simulados','redacoes','mapas'];
const DIAS = ['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'];
const DIAS_CURTOS = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
const INTERVALOS_REVISAO = [1, 7, 30];
const CORES = ['#d6457f','#c0392b','#2e8b57','#8e44ad','#d98b1c','#16a085','#d35400','#7f8c8d','#b03a7a','#3b7dd8'];

/* ---------- utilidades ---------- */
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const agora = () => new Date().toISOString();
const z = n => String(n).padStart(2, '0');
const dataLocal = d => d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate());
const hoje = () => dataLocal(new Date());
const somaDias = (s, n) => { const d = new Date(s + 'T12:00'); d.setDate(d.getDate() + n); return dataLocal(d); };
const br = s => s ? s.split('-').reverse().join('/') : '';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norma = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const pct = (a, t) => t ? Math.round(100 * a / t) : 0;
const horas = min => { min = Math.round(min || 0); const h = Math.floor(min / 60), m = min % 60; return h ? (m ? `${h}h${z(m)}` : `${h}h`) : `${m}min`; };
const $ = s => document.querySelector(s);

function aviso(t) {
  const a = $('#aviso'); a.textContent = t; a.classList.add('on');
  clearTimeout(aviso.t); aviso.t = setTimeout(() => a.classList.remove('on'), 2600);
}

/* ---------- dados ---------- */
function normaliza(d) { d = d && typeof d === 'object' ? d : {}; COLS.forEach(c => { if (!Array.isArray(d[c])) d[c] = []; }); return d; }
function carregar() { try { return normaliza(JSON.parse(localStorage.getItem(KEY))); } catch (e) { return normaliza({}); } }
let db = carregar();
function gravarLocal() { localStorage.setItem(KEY, JSON.stringify(db)); }
function salvar() { gravarLocal(); agendarSync(); }
const vivos = c => db[c].filter(x => !x.deleted);
const pega = (c, id) => db[c].find(x => x.id === id && !x.deleted);
function poe(c, item) {
  item.updatedAt = agora();
  const i = db[c].findIndex(x => x.id === item.id);
  if (i >= 0) db[c][i] = item; else db[c].push(item);
  salvar();
}
function apaga(c, id) { poe(c, { id, deleted: true }); }

/* ---------- matérias e horários do semestre (2026/2), já carregados na primeira visita ---------- */
(function sementeSemestre() {
  const FLAG = 'veronica-semente-2026-2';
  if (localStorage.getItem(FLAG)) return;
  const t = '2026-01-01T00:00:00.000Z'; // data antiga: qualquer edição dela ou backup carregado vence
  const M = [
    ['sem-med', 'Semiologia Médica', 'Ciclo clínico', '#d6457f', 'SEM MED · Prática 2 · PR 5 · SL 550-A'],
    ['sem-ped', 'Semiologia Médica Pediátrica', 'Ciclo clínico', '#8e44ad', 'SEM PED E PEU · Prática 1 · PR 5 · SL 550'],
    ['cien-ino', 'Ciência, Inovação e Empreendedorismo', 'Outro', '#3b7dd8', 'CIEN INO EMPRE · PR 4 · SL 414'],
    ['pat-aplic', 'Patologia Aplicada', 'Ciclo clínico', '#c0392b', 'PAT APLIC · Prática 1 · PR 5 · SL 550-B'],
    ['gen-cito', 'Genética', 'Ciclo básico', '#16a085', 'GEN CITO · Prática 1 · PR 5 · SL 554'],
    ['intel-emoc', 'Inteligência Emocional', 'Outro', '#d98b1c', 'INTEL EMOC · optativa'],
    ['med-fam', 'Medicina de Família IV', 'Ciclo clínico', '#2e8b57', 'MED FAM IV · Prática 1 · PR 4 · SL 409']
  ];
  const sala = { 'sem-med': 'PR 5 · SL 550-A', 'sem-ped': 'PR 5 · SL 550', 'cien-ino': 'PR 4 · SL 414', 'pat-aplic': 'PR 5 · SL 550-B', 'gen-cito': 'PR 5 · SL 554', 'intel-emoc': '', 'med-fam': 'PR 4 · SL 409' };
  const H = [ // dia (1=seg), início, fim, matéria
    [1, '10:06', '12:00', 'sem-med'], [1, '13:30', '17:30', 'sem-med'],
    [2, '08:00', '12:00', 'sem-med'], [2, '13:30', '17:30', 'cien-ino'],
    [3, '08:00', '12:00', 'pat-aplic'], [3, '13:30', '17:30', 'sem-ped'],
    [4, '08:00', '12:00', 'med-fam'], [4, '13:30', '17:30', 'gen-cito'],
    [5, '08:00', '12:00', 'intel-emoc']
  ];
  const ja = c => new Set(db[c].map(x => x.id));
  const jm = ja('materias'), jc = ja('cronograma');
  M.forEach(([id, nome, area, cor, notas]) => { if (!jm.has('m-' + id)) db.materias.push({ id: 'm-' + id, nome, area, cor, notas, updatedAt: t }); });
  H.forEach(([dia, inicio, fim, m]) => { const id = `h-${dia}-${inicio.replace(':', '')}`; if (!jc.has(id)) db.cronograma.push({ id, dia: String(dia), inicio, fim, materiaId: 'm-' + m, atividade: 'Aula' + (sala[m] ? ' · ' + sala[m] : ''), updatedAt: t }); });
  gravarLocal(); localStorage.setItem(FLAG, '1');
})();

// junta duas versões dos dados: para cada item fica a versão editada por último
function juntar(a, b) {
  const r = normaliza({});
  COLS.forEach(c => {
    const m = new Map();
    [...(a[c] || []), ...(b[c] || [])].forEach(x => {
      if (!x || !x.id) return;
      const o = m.get(x.id);
      if (!o || (x.updatedAt || '') > (o.updatedAt || '')) m.set(x.id, x);
    });
    r[c] = [...m.values()];
  });
  return r;
}

const materia = id => pega('materias', id);
const nomeMateria = id => materia(id)?.nome || '(sem matéria)';
const corMateria = id => materia(id)?.cor || '#7f8c8d';
const materiasOrdenadas = () => vivos('materias').sort((a, b) => (a.area || '').localeCompare(b.area || '') || a.nome.localeCompare(b.nome));

/* ---------- sincronização (Gist privado do GitHub) ---------- */
let sync = {}; /* sem sincronização nesta versão */
const salvarConfigSync = () => {};
const ultimoBackup = () => localStorage.getItem(SKEY) || '';
let timerSync = null, sincronizando = false, pendente = false;

function statusSync(t) { $('#syncStatus').textContent = t; }
function atualizaStatusSync() {
  if (!sync.token) statusSync(ultimoBackup() ? 'backup em ' + br(ultimoBackup()).slice(0, 5) : 'sem backup ainda');
  else if (sync.ultima) statusSync('☁️ sincronizado ' + new Date(sync.ultima).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }));
  else statusSync('☁️ conectado');
}
function agendarSync() {
  if (!sync.token) return;
  statusSync('☁️ salvando…');
  clearTimeout(timerSync); timerSync = setTimeout(sincronizar, 2500);
}
async function gh(caminho, opcoes = {}) {
  const r = await fetch('https://api.github.com' + caminho, {
    ...opcoes,
    headers: { Authorization: 'Bearer ' + sync.token, Accept: 'application/vnd.github+json', ...(opcoes.body ? { 'Content-Type': 'application/json' } : {}) }
  });
  if (r.status === 401) throw new Error('A chave do GitHub não é válida ou expirou.');
  if (r.status === 404) throw new Error('Não encontrei o arquivo de dados (a chave precisa da permissão "gist").');
  if (!r.ok) throw new Error('O GitHub respondeu com erro ' + r.status + '.');
  return r.json();
}
async function acharOuCriarGist() {
  for (let p = 1; p <= 10; p++) {
    const lista = await gh('/gists?per_page=100&page=' + p);
    const g = lista.find(g => g.files && g.files[ARQ]);
    if (g) return g.id;
    if (lista.length < 100) break;
  }
  const g = await gh('/gists', { method: 'POST', body: JSON.stringify({ description: 'Dados do meu site de estudos (não apagar)', public: false, files: { [ARQ]: { content: JSON.stringify(db) } } }) });
  return g.id;
}
async function sincronizar() {
  if (!sync.token) return;
  if (sincronizando) { pendente = true; return; }
  sincronizando = true; statusSync('☁️ sincronizando…');
  try {
    if (!sync.gist) { sync.gist = await acharOuCriarGist(); salvarConfigSync(); }
    const g = await gh('/gists/' + sync.gist);
    const f = g.files[ARQ];
    let texto = '{}';
    if (f) texto = f.truncated ? await (await fetch(f.raw_url)).text() : f.content;
    const remoto = normaliza(JSON.parse(texto || '{}'));
    const antes = canon(db);
    db = juntar(db, remoto);
    gravarLocal();
    const depois = canon(db);
    if (depois !== canon(remoto)) {
      await gh('/gists/' + sync.gist, { method: 'PATCH', body: JSON.stringify({ files: { [ARQ]: { content: JSON.stringify(db) } } }) });
    }
    sync.ultima = agora(); sync.erro = ''; salvarConfigSync(); atualizaStatusSync();
    if (antes !== depois && !formAberto()) render();
  } catch (e) {
    sync.erro = e.message; salvarConfigSync();
    statusSync('⚠️ erro ao sincronizar');
    console.error(e);
  } finally {
    sincronizando = false;
    if (pendente) { pendente = false; agendarSync(); }
  }
}
const formAberto = () => Object.values(ui).some(s => s.aberto) || !!sessaoFlash || !!(document.activeElement && (document.activeElement.isContentEditable || (document.activeElement.closest && document.activeElement.closest('main form'))));
const canon = d => JSON.stringify(COLS.map(c => [...(d[c] || [])].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sincronizar(); });
setInterval(() => { if (document.visibilityState === 'visible') sincronizar(); }, 120000);

/* ---------- definição das telas de cadastro ---------- */
// tipos de campo: txt, area, data, num, opc, mat, chk, hora, dia, cor
const STATUS_CONT = ['A fazer', 'Estudando', 'Concluído'];
const TELAS = {
  materias: {
    titulo: 'Matérias', col: 'materias', novo: 'Nova matéria',
    ajuda: 'Cadastre aqui as matérias da faculdade. Elas aparecem em todas as outras telas.',
    campos: [
      { k: 'nome', l: 'Nome', req: 1 },
      { k: 'area', l: 'Área', t: 'opc', o: ['Ciclo básico', 'Ciclo clínico', 'Internato', 'Outro'] },
      { k: 'cor', l: 'Cor', t: 'cor' },
      { k: 'notas', l: 'Observações (professor, livro, módulo, datas de prova…)', t: 'area' }
    ],
    padrao: () => ({ area: 'Ciclo básico', cor: CORES[vivos('materias').length % CORES.length] }),
    titulo_item: x => `<span class="bolinha" style="background:${esc(x.cor)}"></span>${esc(x.nome)}`,
    chips: x => {
      const cont = vivos('conteudos').filter(c => c.materiaId === x.id);
      const feitos = cont.filter(c => c.status === 'Concluído').length;
      const q = vivos('questoes').filter(c => c.materiaId === x.id);
      const t = q.reduce((s, c) => s + (+c.total || 0), 0), a = q.reduce((s, c) => s + (+c.acertos || 0), 0);
      return [x.area, cont.length ? `${feitos}/${cont.length} conteúdos` : '', t ? `${pct(a, t)}% de acerto` : ''];
    },
    ordem: (a, b) => (a.area || '').localeCompare(b.area || '') || a.nome.localeCompare(b.nome),
    semFiltroMateria: 1
  },
  conteudos: {
    titulo: 'Aulas e conteúdos', col: 'conteudos', novo: 'Nova aula ou conteúdo',
    ajuda: 'Liste as aulas e os assuntos de cada matéria. Ao marcar como “Concluído”, o site agenda revisões automáticas para daqui a 1, 7 e 30 dias.',
    campos: [
      { k: 'titulo', l: 'Aula ou assunto', req: 1 },
      { k: 'materiaId', l: 'Matéria', t: 'mat' },
      { k: 'status', l: 'Situação', t: 'opc', o: STATUS_CONT },
      { k: 'data', l: 'Data (aula ou estudo)', t: 'data' },
      { k: 'fonte', l: 'Fonte (professor, cursinho, livro, link)' },
      { k: 'notas', l: 'Anotações', t: 'area' }
    ],
    padrao: () => ({ status: 'A fazer' }),
    titulo_item: x => esc(x.titulo),
    chips: x => [mat(x.materiaId), { t: x.status, c: x.status === 'Concluído' ? 'ok' : x.status === 'Estudando' ? 'alerta' : '' }, br(x.data), x.fonte],
    acoes: x => x.status !== 'Concluído' ? [['concluir', '✓ Concluir', 'ok']] : [],
    filtroStatus: STATUS_CONT,
    ordem: (a, b) => STATUS_CONT.indexOf(a.status) - STATUS_CONT.indexOf(b.status) || (b.data || '').localeCompare(a.data || ''),
    aoSalvar: (x, antigo) => { if (x.status === 'Concluído' && antigo?.status !== 'Concluído') criarRevisoes(x); }
  },
  cronograma: {
    titulo: 'Cronograma da semana', col: 'cronograma', novo: 'Novo horário',
    ajuda: 'Monte sua semana: cada bloco é um horário fixo de estudo. Toque num bloco do quadro para editar.',
    campos: [
      { k: 'dia', l: 'Dia da semana', t: 'dia' },
      { k: 'inicio', l: 'Começa', t: 'hora', req: 1 },
      { k: 'fim', l: 'Termina', t: 'hora' },
      { k: 'materiaId', l: 'Matéria', t: 'mat' },
      { k: 'atividade', l: 'O que fazer (ex.: aula, questões, revisão)' }
    ],
    padrao: () => ({ dia: String(new Date().getDay()) }),
    titulo_item: x => `${DIAS[x.dia]} · ${esc(x.inicio)}${x.fim ? '–' + esc(x.fim) : ''}`,
    chips: x => [mat(x.materiaId), x.atividade],
    ordem: (a, b) => (+a.dia) - (+b.dia) || (a.inicio || '').localeCompare(b.inicio || ''),
    topo: () => quadroSemana()
  },
  sessoes: {
    titulo: 'Horas de estudo', col: 'sessoes', novo: 'Registrar estudo',
    ajuda: 'Registre quanto tempo estudou. Isso alimenta os gráficos de horas e a sua sequência de dias.',
    campos: [
      { k: 'data', l: 'Data', t: 'data', req: 1 },
      { k: 'materiaId', l: 'Matéria', t: 'mat' },
      { k: 'minutos', l: 'Minutos estudados', t: 'num', req: 1 },
      { k: 'notas', l: 'O que estudou', t: 'area' }
    ],
    padrao: () => ({ data: hoje(), minutos: 60 }),
    titulo_item: x => `${horas(x.minutos)} de ${esc(nomeMateria(x.materiaId))}`,
    chips: x => [br(x.data)],
    det: x => x.notas
  },
  questoes: {
    titulo: 'Questões', col: 'questoes', novo: 'Registrar questões',
    ajuda: 'Anote cada bloco de questões que resolver: quantas fez e quantas acertou. Errou alguma importante? Use o Caderno de erros.',
    campos: [
      { k: 'data', l: 'Data', t: 'data', req: 1 },
      { k: 'materiaId', l: 'Matéria', t: 'mat' },
      { k: 'assunto', l: 'Assunto' },
      { k: 'total', l: 'Questões feitas', t: 'num', req: 1 },
      { k: 'acertos', l: 'Acertos', t: 'num', req: 1 },
      { k: 'fonte', l: 'Fonte (banco de questões, prova antiga, residência, livro)' }
    ],
    padrao: () => ({ data: hoje() }),
    validar: x => (+x.acertos > +x.total) ? 'Os acertos não podem passar do total de questões.' : '',
    titulo_item: x => `${esc(x.acertos)}/${esc(x.total)} · ${esc(nomeMateria(x.materiaId))}`,
    chips: x => { const p = pct(x.acertos, x.total); return [{ t: p + '%', c: p >= 70 ? 'ok' : p >= 50 ? 'alerta' : 'ruim' }, br(x.data), x.assunto, x.fonte]; }
  },
  revisoes: {
    titulo: 'Revisões', col: 'revisoes', novo: 'Nova revisão',
    ajuda: 'As revisões são criadas sozinhas quando você conclui um conteúdo (1, 7 e 30 dias depois). Você também pode criar à mão.',
    campos: [
      { k: 'titulo', l: 'O que revisar', req: 1 },
      { k: 'materiaId', l: 'Matéria', t: 'mat' },
      { k: 'data', l: 'Data marcada', t: 'data', req: 1 },
      { k: 'feita', l: 'Já fiz', t: 'chk' }
    ],
    padrao: () => ({ data: hoje() }),
    titulo_item: x => esc(x.titulo),
    chips: x => [mat(x.materiaId), x.etapa ? `${x.etapa}ª revisão` : '', { t: br(x.data), c: !x.feita && x.data < hoje() ? 'ruim' : !x.feita && x.data === hoje() ? 'alerta' : '' }],
    classe: x => x.feita ? 'feito' : x.data < hoje() ? 'atrasado' : x.data === hoje() ? 'hoje' : '',
    acoes: x => x.feita ? [] : [['feita', '✓ Feita', 'ok'], ['adiar', '+1 dia', 'sec']],
    alternar: { l: 'Mostrar as já feitas', f: x => !x.feita },
    ordem: (a, b) => (a.feita ? 1 : 0) - (b.feita ? 1 : 0) || (a.data || '').localeCompare(b.data || '')
  },
  erros: {
    titulo: 'Caderno de erros', col: 'erros', novo: 'Anotar erro',
    ajuda: 'Para cada questão que errou: o que caiu, por que errou e qual é o certo. Releia antes das provas.',
    campos: [
      { k: 'data', l: 'Data', t: 'data' },
      { k: 'materiaId', l: 'Matéria', t: 'mat' },
      { k: 'assunto', l: 'Assunto', req: 1 },
      { k: 'motivo', l: 'Por que errei', t: 'opc', o: ['Não sabia o conteúdo', 'Esqueci', 'Falta de atenção', 'Interpretação', 'Pegadinha', 'Tempo', 'Outro'] },
      { k: 'questao', l: 'A questão (ou resumo dela)', t: 'area' },
      { k: 'correcao', l: 'O que é o certo / o que aprendi', t: 'area' },
      { k: 'revisado', l: 'Já revisei', t: 'chk' }
    ],
    padrao: () => ({ data: hoje(), motivo: 'Não sabia o conteúdo' }),
    titulo_item: x => esc(x.assunto),
    chips: x => [mat(x.materiaId), x.motivo, br(x.data), x.revisado ? { t: 'revisado', c: 'ok' } : ''],
    det: x => [x.questao && '❓ ' + x.questao, x.correcao && '✅ ' + x.correcao].filter(Boolean).join('\n'),
    acoes: x => x.revisado ? [] : [['revisado', '✓ Revisei', 'ok']],
    alternar: { l: 'Mostrar os já revisados', f: x => !x.revisado }
  },
  simulados: {
    titulo: 'Simulados', col: 'simulados', novo: 'Registrar simulado',
    ajuda: 'Anote cada simulado ou prova antiga que fizer, para acompanhar a evolução.',
    campos: [
      { k: 'nome', l: 'Nome / prova', req: 1 },
      { k: 'data', l: 'Data', t: 'data', req: 1 },
      { k: 'tipo', l: 'Tipo', t: 'opc', o: ['Prova da faculdade', 'Simulado', 'Prova de residência', 'Outro'] },
      { k: 'total', l: 'Total de questões', t: 'num', req: 1 },
      { k: 'acertos', l: 'Acertos', t: 'num', req: 1 },
      { k: 'tempo', l: 'Tempo gasto (minutos)', t: 'num' },
      { k: 'notas', l: 'Pontos fortes e fracos', t: 'area' }
    ],
    padrao: () => ({ data: hoje(), tipo: 'Prova da faculdade' }),
    validar: x => (+x.acertos > +x.total) ? 'Os acertos não podem passar do total de questões.' : '',
    titulo_item: x => esc(x.nome),
    chips: x => { const p = pct(x.acertos, x.total); return [{ t: `${x.acertos}/${x.total} · ${p}%`, c: p >= 70 ? 'ok' : p >= 50 ? 'alerta' : 'ruim' }, x.tipo, br(x.data), x.tempo ? horas(x.tempo) : '']; },
    det: x => x.notas,
    semFiltroMateria: 1
  },
  redacoes: {
    titulo: 'Redações', col: 'redacoes', novo: 'Registrar redação',
    ajuda: 'Guarde o tema, a nota e os comentários de cada redação ou discursiva.',
    campos: [
      { k: 'tema', l: 'Tema', req: 1 },
      { k: 'data', l: 'Data', t: 'data', req: 1 },
      { k: 'nota', l: 'Nota', t: 'num' },
      { k: 'notaMax', l: 'Nota máxima', t: 'num' },
      { k: 'texto', l: 'Texto (opcional)', t: 'area' },
      { k: 'comentarios', l: 'Correção e o que melhorar', t: 'area' }
    ],
    padrao: () => ({ data: hoje(), notaMax: 100 }),
    titulo_item: x => esc(x.tema),
    chips: x => [br(x.data), x.nota !== '' && x.nota != null ? { t: `nota ${x.nota}${x.notaMax ? '/' + x.notaMax : ''}`, c: 'ok' } : ''],
    det: x => x.comentarios,
    semFiltroMateria: 1
  },
  cards: {
    titulo: 'Flashcards', col: 'cards', novo: 'Novo flashcard',
    campos: [
      { k: 'materiaId', l: 'Matéria', t: 'mat' },
      { k: 'frente', l: 'Frente (pergunta)', t: 'area', req: 1 },
      { k: 'verso', l: 'Verso (resposta)', t: 'area', req: 1 }
    ],
    padrao: () => ({}),
    titulo_item: x => esc(x.frente),
    chips: x => [mat(x.materiaId), x.due ? 'próxima: ' + br(x.due) : 'novo'],
    det: x => x.verso
  }
};
const mat = id => id ? { t: nomeMateria(id), cor: corMateria(id) } : '';

function criarRevisoes(c) {
  const base = c.data && c.data <= hoje() ? hoje() : (c.data || hoje());
  INTERVALOS_REVISAO.forEach((d, i) => poe('revisoes', { id: uid(), titulo: c.titulo, materiaId: c.materiaId, conteudoId: c.id, etapa: i + 1, data: somaDias(base, d), feita: false }));
  aviso(`Revisões agendadas para daqui a ${INTERVALOS_REVISAO.join(', ')} dias 👍`);
}

/* ---------- estado da tela ---------- */
const ui = {};
const est = p => ui[p] || (ui[p] = { busca: '', mat: '', status: '', mostrar: false, edit: null, aberto: false });

/* ---------- formulário genérico ---------- */
function campoHTML(f, v) {
  const id = 'f_' + f.k, req = f.req ? ' required' : '';
  v = v ?? '';
  let inp;
  switch (f.t) {
    case 'area': inp = `<textarea name="${f.k}" id="${id}"${req}>${esc(v)}</textarea>`; break;
    case 'data': inp = `<input type="date" name="${f.k}" id="${id}" value="${esc(v)}"${req}>`; break;
    case 'hora': inp = `<input type="time" name="${f.k}" id="${id}" value="${esc(v)}"${req}>`; break;
    case 'num': inp = `<input type="number" inputmode="decimal" step="any" min="0" name="${f.k}" id="${id}" value="${esc(v)}"${req}>`; break;
    case 'cor': inp = `<input type="color" name="${f.k}" id="${id}" value="${esc(v || '#d6457f')}">`; break;
    case 'chk': return `<label class="chk"><input type="checkbox" name="${f.k}" ${v ? 'checked' : ''}> ${esc(f.l)}</label>`;
    case 'opc': inp = `<select name="${f.k}" id="${id}">${f.o.map(o => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`; break;
    case 'dia': inp = `<select name="${f.k}" id="${id}">${DIAS.map((d, i) => `<option value="${i}" ${String(i) === String(v) ? 'selected' : ''}>${d}</option>`).join('')}</select>`; break;
    case 'mat': {
      const ms = materiasOrdenadas();
      inp = `<select name="${f.k}" id="${id}"><option value="">— escolha —</option>${ms.map(m => `<option value="${m.id}" ${m.id === v ? 'selected' : ''}>${esc(m.nome)}${m.area ? ' (' + esc(m.area) + ')' : ''}</option>`).join('')}</select>`;
      if (!ms.length) inp += `<small>Cadastre primeiro em <a href="#materias">Matérias</a>.</small>`;
      break;
    }
    default: inp = `<input type="text" name="${f.k}" id="${id}" value="${esc(v)}"${req}>`;
  }
  return `<label class="${f.t === 'area' ? 'largo' : ''}" for="${id}">${esc(f.l)}${inp}</label>`;
}
function formHTML(p, item) {
  const cfg = TELAS[p];
  return `<div class="card"><h3>${item.id ? 'Editar' : esc(cfg.novo)}</h3>
    <form class="form" data-form="${p}" data-id="${item.id || ''}">
      ${cfg.campos.filter(f => !(item.id && f.soNovo)).map(f => campoHTML(f, item[f.k])).join('')}
      <div class="largo barra-acoes" style="margin:0">
        <button class="btn" type="submit">Salvar</button>
        <button class="btn sec" type="button" data-act="cancelar" data-p="${p}">Cancelar</button>
      </div>
    </form></div>`;
}
function lerForm(form, p) {
  const cfg = TELAS[p];
  const id = form.dataset.id;
  const antigo = id ? pega(cfg.col, id) : null;
  const x = antigo ? { ...antigo } : { id: uid() };
  cfg.campos.forEach(f => {
    const el = form.elements[f.k];
    if (!el) return;
    if (f.t === 'chk') x[f.k] = el.checked;
    else if (f.t === 'num') x[f.k] = el.value === '' ? '' : Number(el.value);
    else x[f.k] = el.value.trim();
  });
  return { x, antigo };
}

/* ---------- lista genérica ---------- */
function chipHTML(c) {
  if (!c) return '';
  if (typeof c === 'string') return `<span class="chip">${esc(c)}</span>`;
  if (c.cor) return `<span class="chip"><span class="bolinha" style="background:${esc(c.cor)}"></span>${esc(c.t)}</span>`;
  return `<span class="chip ${c.c || ''}">${esc(c.t)}</span>`;
}
function itemHTML(p, x) {
  const cfg = TELAS[p];
  const acoes = (cfg.acoes ? cfg.acoes(x) : []).map(([a, l, c]) => `<button class="btn peq ${c || ''}" data-act="${a}" data-p="${p}" data-id="${x.id}">${l}</button>`).join('');
  const det = cfg.det ? cfg.det(x) : '';
  return `<div class="item ${cfg.classe ? cfg.classe(x) : ''}">
    <div class="corpo"><div class="tit">${cfg.titulo_item(x)}</div>
      <div class="chips">${(cfg.chips ? cfg.chips(x) : []).map(chipHTML).join('')}</div>
      ${det ? `<div class="det">${esc(det)}</div>` : ''}</div>
    <div class="acoes">${acoes}
      <button class="btn peq sec" data-act="editar" data-p="${p}" data-id="${x.id}">Editar</button>
      <button class="btn peq perigo" data-act="apagar" data-p="${p}" data-id="${x.id}" aria-label="Apagar">🗑</button>
    </div></div>`;
}
function filtrar(p) {
  const cfg = TELAS[p], s = est(p);
  let itens = vivos(cfg.col);
  if (s.mat) itens = itens.filter(x => x.materiaId === s.mat);
  if (s.status) itens = itens.filter(x => x.status === s.status);
  if (cfg.alternar && !s.mostrar) itens = itens.filter(cfg.alternar.f);
  if (s.busca) {
    const b = norma(s.busca);
    itens = itens.filter(x => norma(cfg.campos.map(f => f.t === 'mat' ? nomeMateria(x[f.k]) : x[f.k]).join(' ')).includes(b));
  }
  return itens.sort(cfg.ordem || ((a, b) => (b.data || '').localeCompare(a.data || '') || (b.updatedAt || '').localeCompare(a.updatedAt || '')));
}
function barraFiltros(p) {
  const cfg = TELAS[p], s = est(p);
  return `<div class="barra-acoes">
    <button class="btn" data-act="novo" data-p="${p}">+ ${esc(cfg.novo)}</button>
    <input type="search" placeholder="Buscar…" data-filtro="busca" data-p="${p}" value="${esc(s.busca)}">
    ${cfg.semFiltroMateria ? '' : `<select data-filtro="mat" data-p="${p}"><option value="">Todas as matérias</option>${materiasOrdenadas().map(m => `<option value="${m.id}" ${m.id === s.mat ? 'selected' : ''}>${esc(m.nome)}</option>`).join('')}</select>`}
    ${cfg.filtroStatus ? `<select data-filtro="status" data-p="${p}"><option value="">Todas as situações</option>${cfg.filtroStatus.map(o => `<option ${o === s.status ? 'selected' : ''}>${o}</option>`).join('')}</select>` : ''}
    ${cfg.alternar ? `<label class="chk"><input type="checkbox" data-filtro="mostrar" data-p="${p}" ${s.mostrar ? 'checked' : ''}> ${cfg.alternar.l}</label>` : ''}
  </div>`;
}
function listaHTML(p) {
  const itens = filtrar(p);
  return `<div class="lista" id="lista-${p}">${itens.length ? itens.map(x => itemHTML(p, x)).join('') : '<div class="vazio">Nada por aqui ainda.</div>'}</div>`;
}
function telaColecao(p) {
  const cfg = TELAS[p], s = est(p);
  let h = `<h2>${ic(p)}${esc(cfg.titulo)}</h2>`;
  if (cfg.ajuda) h += `<p class="legenda">${esc(cfg.ajuda)}</p>`;
  if (p === 'materias') h += sugestoesMaterias();
  if (cfg.topo) h += cfg.topo();
  if (s.aberto) h += formHTML(p, s.edit ? (pega(cfg.col, s.edit) || {}) : cfg.padrao());
  h += barraFiltros(p) + listaHTML(p);
  return h;
}

/* ---------- matérias sugeridas ---------- */
const SUGESTOES = {
  'Ciclo básico': ['Anatomia', 'Fisiologia', 'Bioquímica', 'Histologia', 'Embriologia', 'Genética', 'Imunologia', 'Microbiologia', 'Parasitologia', 'Farmacologia', 'Patologia'],
  'Ciclo clínico': ['Semiologia', 'Clínica Médica', 'Cardiologia', 'Pneumologia', 'Gastroenterologia', 'Nefrologia', 'Endocrinologia', 'Infectologia', 'Neurologia', 'Pediatria', 'Ginecologia e Obstetrícia', 'Cirurgia', 'Psiquiatria', 'Saúde Coletiva']
};
function sugestoesMaterias() {
  const falta = Object.keys(SUGESTOES).filter(a => !vivos('materias').some(m => m.area === a));
  if (!falta.length) return '';
  const rot = { 'Ciclo básico': '+ Matérias do ciclo básico', 'Ciclo clínico': '+ Matérias do ciclo clínico' };
  return `<div class="card"><h3>Começar rápido</h3>
    <p class="legenda">Quer adicionar uma lista inicial? Depois é só apagar ou renomear o que não servir.</p>
    <div class="barra-acoes" style="margin:0">
      ${falta.map(a => `<button class="btn sec" data-act="sugerir" data-area="${a}">${rot[a]}</button>`).join('')}
    </div></div>`;
}

/* ---------- cronograma: quadro da semana ---------- */
function quadroSemana() {
  const blocos = vivos('cronograma');
  const ordemDias = [1, 2, 3, 4, 5, 6, 0];
  const hj = new Date().getDay();
  return `<div class="semana" style="margin-bottom:16px">${ordemDias.map(d => {
    const bs = blocos.filter(b => +b.dia === d).sort((a, b) => (a.inicio || '').localeCompare(b.inicio || ''));
    return `<div class="dia ${d === hj ? 'hoje' : ''}"><h4>${DIAS[d]}</h4>${bs.map(b => `<div class="bloco" style="background:${esc(corMateria(b.materiaId))}" data-act="editar" data-p="cronograma" data-id="${b.id}">${esc(b.inicio)}${b.fim ? '–' + esc(b.fim) : ''} ${esc(materia(b.materiaId)?.nome || '')}${b.atividade ? ' · ' + esc(b.atividade) : ''}</div>`).join('') || '<span class="legenda">livre</span>'}</div>`;
  }).join('')}</div>`;
}

/* ---------- flashcards ---------- */
let sessaoFlash = null;
const cardsParaHoje = () => vivos('cards').filter(c => !c.due || c.due <= hoje());
function telaFlashcards() {
  const s = est('cards');
  const devidos = cardsParaHoje();
  let h = `<h2>${ic('flashcards')}Flashcards</h2>
    <p class="legenda">Revisão espaçada no estilo do Anki: cartões que você acerta voltam cada vez mais tarde; os que erra voltam logo.</p>`;
  if (sessaoFlash && sessaoFlash.fila.length) {
    const c = pega('cards', sessaoFlash.fila[0]);
    if (!c) { sessaoFlash.fila.shift(); return telaFlashcards(); }
    h += `<div class="card"><div class="legenda">${sessaoFlash.fila.length} na fila · ${esc(nomeMateria(c.materiaId))}</div>
      <div class="flash">${esc(c.frente)}</div>
      ${sessaoFlash.virado ? `<hr><div class="flash">${esc(c.verso)}</div>
        <div class="flash-botoes">
          <button class="btn perigo" data-act="resp" data-q="0">Errei</button>
          <button class="btn sec" data-act="resp" data-q="1">Difícil</button>
          <button class="btn" data-act="resp" data-q="2">Bom</button>
          <button class="btn ok" data-act="resp" data-q="3">Fácil</button>
        </div>` : `<button class="btn" style="width:100%" data-act="virar">Mostrar resposta</button>`}
      <p style="text-align:center"><button class="btn peq sec" data-act="sairflash">Parar por hoje</button></p></div>`;
    return h;
  }
  if (sessaoFlash) { sessaoFlash = null; h += `<div class="card">🎉 Você terminou os cartões de hoje!</div>`; }
  h += `<div class="grade" style="margin-bottom:16px">
    <div class="card"><div class="numero">${devidos.length}</div><div class="legenda">cartões para revisar hoje</div>
      <p><button class="btn" data-act="estudarflash" ${devidos.length ? '' : 'disabled'}>Estudar agora</button></p></div>
    <div class="card"><h3>Adicionar vários de uma vez</h3>
      <p class="legenda">Um cartão por linha, no formato <code>pergunta | resposta</code>.</p>
      <select id="loteMat"><option value="">— matéria —</option>${materiasOrdenadas().map(m => `<option value="${m.id}">${esc(m.nome)}</option>`).join('')}</select>
      <textarea id="loteTxt" placeholder="Qual o maior osso do corpo? | Fêmur"></textarea>
      <p><button class="btn sec" data-act="lote">Adicionar cartões</button></p></div></div>`;
  if (s.aberto) h += formHTML('cards', s.edit ? (pega('cards', s.edit) || {}) : {});
  h += barraFiltros('cards') + listaHTML('cards');
  return h;
}
function responderCard(c, q) {
  let iv = +c.intervalo || 0, ef = +c.facilidade || 2.5;
  if (q === 0) { iv = 0; ef = Math.max(1.3, ef - 0.2); }
  else if (q === 1) { iv = Math.max(1, Math.round(iv * 1.2)); ef = Math.max(1.3, ef - 0.15); }
  else if (q === 2) { iv = iv < 1 ? 1 : iv < 3 ? 3 : Math.round(iv * ef); }
  else { iv = iv < 1 ? 4 : Math.round(iv * ef * 1.3); ef += 0.15; }
  poe('cards', { ...c, intervalo: iv, facilidade: +ef.toFixed(2), due: somaDias(hoje(), iv), reps: (+c.reps || 0) + 1 });
}

/* ---------- painel ---------- */
function diasEstudados() {
  return new Set([...vivos('sessoes'), ...vivos('questoes')].map(x => x.data).filter(Boolean));
}
function sequencia() {
  const ds = diasEstudados(); let d = hoje(), n = 0;
  if (!ds.has(d)) d = somaDias(d, -1);
  while (ds.has(d)) { n++; d = somaDias(d, -1); }
  return n;
}
function telaPainel() {
  const hj = hoje(), dsem = new Date().getDay(), semanaAtras = somaDias(hj, -6);
  const blocos = vivos('cronograma').filter(b => +b.dia === dsem).sort((a, b) => (a.inicio || '').localeCompare(b.inicio || ''));
  const revs = vivos('revisoes').filter(r => !r.feita && r.data <= hj).sort((a, b) => a.data.localeCompare(b.data));
  const q7 = vivos('questoes').filter(q => q.data >= semanaAtras);
  const t7 = q7.reduce((s, q) => s + (+q.total || 0), 0), a7 = q7.reduce((s, q) => s + (+q.acertos || 0), 0);
  const min7 = vivos('sessoes').filter(s => s.data >= semanaAtras).reduce((s, x) => s + (+x.minutos || 0), 0);
  const nCards = cardsParaHoje().length;
  const errosAbertos = vivos('erros').filter(e => !e.revisado).length;
  const primeiraVez = !vivos('materias').length;
  return `<h2>Olá, Veronica! Hoje é ${DIAS[dsem].toLowerCase()}, ${br(hj)}</h2>
  ${primeiraVez ? `<div class="card"><h3>👋 Primeiros passos</h3><ol class="passos">
    <li>Cadastre suas <a href="#materias">matérias</a> (tem listas prontas do ciclo básico e do clínico).</li>
    <li>Monte seu <a href="#cronograma">cronograma da semana</a>.</li>
    <li>De vez em quando, baixe uma <a href="#config">cópia de segurança</a>.</li></ol></div>` : ''}
  <div class="grade stats" style="margin-bottom:16px">
    <div class="card"><div class="numero">${ic('fogo')}${sequencia()}</div><div class="legenda">dias seguidos estudando</div></div>
    <div class="card"><div class="numero">${horas(min7)}</div><div class="legenda">estudadas nos últimos 7 dias</div></div>
    <div class="card"><div class="numero">${t7 ? pct(a7, t7) + '%' : '—'}</div><div class="legenda">de acerto em ${t7} questões (7 dias)</div></div>
  </div>
  <div class="grade" style="margin-bottom:16px">
    <div class="card"><h3>${ic('cronograma')}Hoje no cronograma</h3>${blocos.length ? blocos.map(b => `<div class="bloco" style="background:${esc(corMateria(b.materiaId))}">${esc(b.inicio)}${b.fim ? '–' + esc(b.fim) : ''} · ${esc(materia(b.materiaId)?.nome || '')}${b.atividade ? ' · ' + esc(b.atividade) : ''}</div>`).join('') : '<p class="legenda">Nada marcado para hoje.</p>'}
      <a href="#cronograma" class="legenda">ver semana</a></div>
    <div class="card"><h3>${ic('revisoes')}Revisões para hoje (${revs.length})</h3>
      ${revs.slice(0, 6).map(r => `<div class="item ${r.data < hj ? 'atrasado' : 'hoje'}" style="margin-bottom:6px"><div class="corpo"><div class="tit">${esc(r.titulo)}</div><div class="chips">${chipHTML(mat(r.materiaId))}${r.data < hj ? chipHTML({ t: 'atrasada', c: 'ruim' }) : ''}</div></div><div class="acoes"><button class="btn peq ok" data-act="feita" data-p="revisoes" data-id="${r.id}">✓</button></div></div>`).join('') || '<p class="legenda">Tudo em dia! 🎉</p>'}
      ${revs.length > 6 ? `<a href="#revisoes" class="legenda">ver todas</a>` : ''}</div>
    <div class="card"><h3>${ic('flashcards')}Flashcards</h3><div class="numero">${nCards}</div><div class="legenda">para revisar hoje</div>
      <p><a class="btn sec" href="#flashcards">Abrir flashcards</a></p>
      <h3 style="margin-top:14px">${ic('erros')}Caderno de erros</h3><div class="legenda">${errosAbertos} erro(s) ainda não revisado(s)</div></div>
  </div>
  <div class="card"><h3>${ic('raio')}Registro rápido</h3>
    <form class="form" data-form="rapido">
      ${campoHTML({ k: 'materiaId', l: 'Matéria', t: 'mat' }, '')}
      ${campoHTML({ k: 'minutos', l: 'Minutos estudados', t: 'num' }, '')}
      ${campoHTML({ k: 'total', l: 'Questões feitas', t: 'num' }, '')}
      ${campoHTML({ k: 'acertos', l: 'Acertos', t: 'num' }, '')}
      <div class="largo"><button class="btn" type="submit">Registrar de hoje</button></div>
    </form></div>`;
}

/* ---------- desempenho ---------- */
function barrasHTML(itens, fmt) {
  if (!itens.length) return '<p class="legenda">Ainda sem dados.</p>';
  const max = Math.max(...itens.map(i => i.max ?? i.v), 1);
  return `<div class="barras">${itens.map(i => `<div class="barra"><span class="rot" title="${esc(i.l)}">${esc(i.l)}</span><div class="trilho"><div class="enchimento" style="width:${Math.max(1, 100 * i.v / max)}%;background:${esc(i.cor || 'var(--pri)')}"></div></div><span>${fmt(i)}</span></div>`).join('')}</div>`;
}
function colunasHTML(itens, fmt, max) {
  if (!itens.some(i => i.v)) return '<p class="legenda">Ainda sem dados.</p>';
  max = max || Math.max(...itens.map(i => i.v), 1);
  return `<div class="colunas">${itens.map(i => `<div class="col" title="${esc(i.l)}: ${esc(fmt(i))}"><span>${i.v ? esc(fmt(i)) : ''}</span><div class="v" style="height:${100 * i.v / max}%"></div><span>${esc(i.l)}</span></div>`).join('')}</div>`;
}
function inicioSemana(s) { const d = new Date(s + 'T12:00'); const w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return dataLocal(d); }
function telaDesempenho() {
  const s = est('desempenho'); if (!s.periodo) s.periodo = '30';
  const desde = s.periodo === 'tudo' ? '0000' : somaDias(hoje(), -(+s.periodo) + 1);
  const ms = materiasOrdenadas();
  const qs = vivos('questoes').filter(q => q.data >= desde);
  const ses = vivos('sessoes').filter(q => q.data >= desde);
  const porMat = ms.map(m => {
    const q = qs.filter(x => x.materiaId === m.id);
    const t = q.reduce((a, x) => a + (+x.total || 0), 0), ac = q.reduce((a, x) => a + (+x.acertos || 0), 0);
    const min = ses.filter(x => x.materiaId === m.id).reduce((a, x) => a + (+x.minutos || 0), 0);
    return { m, t, ac, p: pct(ac, t), min };
  });
  const acerto = porMat.filter(x => x.t).sort((a, b) => a.p - b.p).map(x => ({ l: x.m.nome, v: x.p, max: 100, cor: x.m.cor, t: x.t }));
  const horasMat = porMat.filter(x => x.min).sort((a, b) => b.min - a.min).map(x => ({ l: x.m.nome, v: x.min, cor: x.m.cor }));
  // últimas 8 semanas
  const semanas = []; let ini = inicioSemana(hoje());
  for (let i = 7; i >= 0; i--) semanas.push(somaDias(ini, -7 * i));
  const todasQ = vivos('questoes'), todasS = vivos('sessoes');
  const semAcerto = semanas.map((w, i) => { const fim = semanas[i + 1] || '9999'; const q = todasQ.filter(x => x.data >= w && x.data < fim); const t = q.reduce((a, x) => a + (+x.total || 0), 0); return { l: br(w).slice(0, 5), v: pct(q.reduce((a, x) => a + (+x.acertos || 0), 0), t), t }; });
  const semHoras = semanas.map((w, i) => { const fim = semanas[i + 1] || '9999'; return { l: br(w).slice(0, 5), v: todasS.filter(x => x.data >= w && x.data < fim).reduce((a, x) => a + (+x.minutos || 0), 0) }; });
  const sims = vivos('simulados').sort((a, b) => a.data.localeCompare(b.data)).slice(-12).map(x => ({ l: br(x.data).slice(0, 5), v: pct(x.acertos, x.total) }));
  const reds = vivos('redacoes').filter(r => r.nota !== '' && r.nota != null).sort((a, b) => a.data.localeCompare(b.data)).slice(-12).map(x => ({ l: br(x.data).slice(0, 5), v: x.notaMax ? Math.round(100 * x.nota / x.notaMax) : +x.nota, n: x.nota, mx: x.notaMax }));
  const motivos = {}; vivos('erros').filter(e => e.data >= desde).forEach(e => { motivos[e.motivo || 'Outro'] = (motivos[e.motivo || 'Outro'] || 0) + 1; });
  const errosMat = ms.map(m => ({ l: m.nome, v: vivos('erros').filter(e => e.materiaId === m.id && e.data >= desde).length, cor: m.cor })).filter(x => x.v).sort((a, b) => b.v - a.v);
  const pior = acerto.filter(a => a.t >= 10)[0];
  return `<h2>${ic('desempenho')}Desempenho</h2>
  <div class="barra-acoes"><select data-filtro="periodo" data-p="desempenho">
    ${[['7', 'Últimos 7 dias'], ['30', 'Últimos 30 dias'], ['90', 'Últimos 3 meses'], ['tudo', 'Desde o começo']].map(([v, l]) => `<option value="${v}" ${s.periodo === v ? 'selected' : ''}>${l}</option>`).join('')}
  </select></div>
  ${pior ? `<div class="card">💡 Ponto de atenção: <b>${esc(pior.l)}</b> está com ${pior.v}% de acerto. Vale reforçar com revisão e mais questões.</div>` : ''}
  <div class="grade">
    <div class="card"><h3>% de acerto por matéria</h3>${barrasHTML(acerto, i => i.v + '%')}</div>
    <div class="card"><h3>Horas por matéria</h3>${barrasHTML(horasMat, i => horas(i.v))}</div>
    <div class="card"><h3>Acerto por semana</h3>${colunasHTML(semAcerto, i => i.v + '%', 100)}</div>
    <div class="card"><h3>Horas por semana</h3>${colunasHTML(semHoras, i => horas(i.v))}</div>
    <div class="card"><h3>Simulados (% de acerto)</h3>${colunasHTML(sims, i => i.v + '%', 100)}</div>
    <div class="card"><h3>Erros por matéria</h3>${barrasHTML(errosMat, i => String(i.v))}</div>
    <div class="card"><h3>Por que estou errando</h3>${barrasHTML(Object.entries(motivos).sort((a, b) => b[1] - a[1]).map(([l, v]) => ({ l, v })), i => String(i.v))}</div>
  </div>`;
}

/* ---------- sincronizar e backup ---------- */
function telaConfig() {
  const ub = ultimoBackup();
  const temaAtual = document.documentElement.dataset.tema, icAtual = document.documentElement.dataset.icones;
  const temas = [['rosa', 'Rosa', 'linear-gradient(120deg,#e0558d,#f59ab8)'], ['lilas', 'Caderno lilás', 'linear-gradient(120deg,#9b6fd6,#e48bb5)'], ['clinico', 'Clínico moderno', 'linear-gradient(120deg,#14213d 50%,#0f8b8d 50%)'], ['aconchego', 'Aconchegante', 'linear-gradient(120deg,#f6f0e6 50%,#c0674a 50%)']];
  return `<h2>${ic('config')}Configurações e backup</h2>
  <div class="card"><h3>${ic('visual')}Visual do site</h3>
    <div class="barra-acoes" style="margin:0">${temas.map(([id, nome, fundo]) => `<button class="btn ${id === temaAtual ? '' : 'sec'}" data-act="tema" data-tema="${id}"><span class="bolinha" style="background:${fundo};width:14px;height:14px"></span>${nome}${id === temaAtual ? ' ✓' : ''}</button>`).join('')}</div>
    <h3 style="margin-top:16px">Estilo dos ícones</h3>
    <div class="barra-acoes" style="margin:0">${[['linha', 'Traço fino'], ['duo', 'Preenchido suave'], ['bolinha', 'Bolinhas coloridas'], ['emoji', 'Emojis']].map(([id, nome]) => `<button class="btn ${id === icAtual ? '' : 'sec'}" data-act="icones" data-icones="${id}">${nome}${id === icAtual ? ' ✓' : ''}</button>`).join('')}</div>
    <p class="legenda">O visual fica guardado em cada aparelho.</p></div>
  <div class="card"><h3>${ic('nuvem')}Onde ficam seus dados</h3>
    <p>Tudo o que você cadastra fica guardado <b>só neste aparelho</b>, dentro do navegador. Ninguém mais vê, nem precisa de conta ou senha.</p>
    <p class="legenda">Por isso vale baixar uma cópia de vez em quando (uma vez por semana é ótimo). Se o navegador for limpo ou o celular trocado, é com ela que você recupera tudo.</p>
    <p class="legenda">Último backup: <b>${ub ? br(ub) : 'ainda não fez'}</b></p>
  </div>
  <div class="card"><h3>${ic('backup')}Cópia de segurança</h3>
    <p class="legenda">Baixe um arquivo com todos os seus dados, ou carregue um arquivo baixado antes (ele é somado ao que já existe, nada é apagado).</p>
    <div class="barra-acoes"><button class="btn" data-act="exportar">Baixar cópia</button>
    <label class="btn sec" style="flex-direction:row">Carregar cópia<input type="file" accept=".json,application/json" id="importar" hidden></label></div>
  </div>
  <div class="card"><h3>${ic('celular')}Passar para outro aparelho</h3>
    <ol class="passos">
      <li>No aparelho antigo, toque em <b>Baixar cópia</b>.</li>
      <li>Mande o arquivo para você mesma (WhatsApp, e-mail ou Drive).</li>
      <li>No aparelho novo, abra o site, venha nesta tela e toque em <b>Carregar cópia</b>, escolhendo esse arquivo.</li>
    </ol>
    <p class="legenda">Os dados não se atualizam sozinhos entre aparelhos: o ideal é escolher um aparelho principal para estudar.</p>
    <p class="legenda">Dica: no celular, use “Adicionar à tela de início” (no iPhone, pelo botão Compartilhar do Safari; no Android, pelo menu ⋮ do Chrome). Ele abre como um aplicativo.</p></div>`;
}

/* ---------- roteamento e eventos ---------- */
const ROTAS = { painel: telaPainel, flashcards: telaFlashcards, desempenho: telaDesempenho, config: telaConfig };
function paginaAtual() { const p = location.hash.slice(1) || 'painel'; return (ROTAS[p] || TELAS[p]) ? p : 'painel'; }
function render() {
  if (!document.querySelector('.menu .ic')) pintaIcones();
  const h = location.hash.slice(1);
  if (h.startsWith('mapa/')) {
    const id = h.slice(5);
    if (mapaAtualId !== id) { mapaAtualId = id; mapaSel = null; mapaCentrar = true; mapaAjustar = true; mapaColar = false; }
    $('#main').innerHTML = telaMapa();
    document.querySelectorAll('.menu a').forEach(a => a.classList.toggle('ativo', a.getAttribute('href') === '#mapas'));
    desenharMapa();
    return;
  }
  const p = paginaAtual();
  $('#main').innerHTML = ROTAS[p] ? ROTAS[p]() : telaColecao(p);
  document.querySelectorAll('.menu a').forEach(a => a.classList.toggle('ativo', a.getAttribute('href') === '#' + p));
}
function telaDoForm(p) { return p === 'cards' ? 'flashcards' : p; }

window.addEventListener('hashchange', () => { $('#menu').classList.remove('aberto'); window.scrollTo(0, 0); render(); });
$('#menuBtn').addEventListener('click', () => $('#menu').classList.toggle('aberto'));

$('#main').addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const { act, p, id } = b.dataset;
  const cfg = TELAS[p];
  if (act && act.startsWith('m-')) return acaoMapa(act, b);
  switch (act) {
    case 'abrirmapa': location.hash = 'mapa/' + id; break;
    case 'copiarpedido': {
      const assunto = $('#assuntoIA').value.trim(); est('mapas').assuntoIA = assunto;
      const txt = pedidoIA(assunto, est('mapas').mat ? nomeMateria(est('mapas').mat) : '');
      (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => aviso('Pedido copiado! Agora cole no Claude 👍'), () => { prompt('Copie o pedido abaixo:', txt); });
      break;
    }
    case 'novo': Object.assign(est(p), { aberto: true, edit: null }); render(); window.scrollTo(0, 0); break;
    case 'editar': Object.assign(est(p), { aberto: true, edit: id }); render(); window.scrollTo(0, 0); break;
    case 'cancelar': Object.assign(est(p), { aberto: false, edit: null }); render(); break;
    case 'apagar': {
      if (!confirm('Apagar este item?')) return;
      apaga(cfg.col, id);
      if (p === 'materias') aviso('Matéria apagada. Os registros dela continuam guardados.');
      render(); break;
    }
    case 'concluir': { const x = pega('conteudos', id); poe('conteudos', { ...x, status: 'Concluído', data: x.data || hoje() }); criarRevisoes(x); render(); break; }
    case 'feita': { const x = pega('revisoes', id); poe('revisoes', { ...x, feita: true, feitaEm: hoje() }); aviso('Revisão feita ✔'); render(); break; }
    case 'adiar': { const x = pega('revisoes', id); poe('revisoes', { ...x, data: somaDias(x.data < hoje() ? hoje() : x.data, 1) }); render(); break; }
    case 'revisado': { const x = pega('erros', id); poe('erros', { ...x, revisado: true }); render(); break; }
    case 'sugerir': {
      const area = b.dataset.area, ja = new Set(vivos('materias').map(m => norma(m.nome)));
      SUGESTOES[area].forEach((nome, i) => { if (!ja.has(norma(nome))) poe('materias', { id: uid(), nome, area, cor: CORES[(i + (area === 'Ciclo clínico' ? 4 : 0)) % CORES.length] }); });
      aviso('Matérias adicionadas'); render(); break;
    }
    case 'estudarflash': { const fila = cardsParaHoje().map(c => c.id).sort(() => Math.random() - .5); sessaoFlash = { fila, virado: false }; render(); break; }
    case 'virar': sessaoFlash.virado = true; render(); break;
    case 'resp': {
      const q = +b.dataset.q, cid = sessaoFlash.fila.shift(), c = pega('cards', cid);
      if (c) { responderCard(c, q); if (q === 0) sessaoFlash.fila.push(cid); }
      sessaoFlash.virado = false; render(); break;
    }
    case 'sairflash': sessaoFlash = null; render(); break;
    case 'lote': {
      const mid = $('#loteMat').value, linhas = $('#loteTxt').value.split('\n');
      let n = 0;
      linhas.forEach(l => { const i = l.indexOf('|'); if (i < 0) return; const f = l.slice(0, i).trim(), v = l.slice(i + 1).trim(); if (f && v) { poe('cards', { id: uid(), materiaId: mid, frente: f, verso: v }); n++; } });
      aviso(n ? `${n} cartão(ões) adicionados` : 'Nenhuma linha no formato pergunta | resposta'); if (n) render(); break;
    }
    case 'icones': localStorage.setItem('veronica-icones', b.dataset.icones); document.documentElement.dataset.icones = b.dataset.icones; pintaIcones(); render(); break;
    case 'tema': localStorage.setItem('veronica-tema', b.dataset.tema); document.documentElement.dataset.tema = b.dataset.tema; render(); break;
    case 'syncagora': sincronizar().then(render); break;
    case 'desconectar': if (confirm('Desconectar este aparelho? Os dados continuam salvos no GitHub e neste aparelho.')) { sync = {}; salvarConfigSync(); atualizaStatusSync(); render(); } break;
    case 'exportar': {
      const blob = new Blob([JSON.stringify(db, null, 1)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `estudos-veronica-backup-${hoje()}.json`; a.click();
      localStorage.setItem(SKEY, hoje()); atualizaStatusSync(); setTimeout(render, 300);
      setTimeout(() => URL.revokeObjectURL(a.href), 1000); break;
    }
  }
});

$('#main').addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.target, p = form.dataset.form;
  if (p === 'token') {
    sync = { token: form.elements.token.value.trim() }; salvarConfigSync();
    statusSync('☁️ conectando…');
    await sincronizar();
    if (sync.erro) { aviso(sync.erro); sync = {}; salvarConfigSync(); atualizaStatusSync(); }
    else aviso('Conectado! Seus dados agora sincronizam ☁️');
    render(); return;
  }
  if (p === 'rapido') {
    const g = k => form.elements[k].value;
    const mid = g('materiaId'), min = +g('minutos'), t = +g('total'), a = +g('acertos');
    if (!min && !t) return aviso('Preencha os minutos ou as questões.');
    if (a > t) return aviso('Os acertos não podem passar do total.');
    if (min) poe('sessoes', { id: uid(), data: hoje(), materiaId: mid, minutos: min });
    if (t) poe('questoes', { id: uid(), data: hoje(), materiaId: mid, total: t, acertos: a });
    aviso('Registrado! 💪'); render(); return;
  }
  const cfg = TELAS[p]; if (!cfg) return;
  const { x, antigo } = lerForm(form, p);
  const erro = cfg.validar && cfg.validar(x);
  if (erro) return aviso(erro);
  poe(cfg.col, x);
  if (cfg.aoSalvar) cfg.aoSalvar(x, antigo);
  Object.assign(est(p), { aberto: false, edit: null });
  aviso('Salvo ✔'); render();
});

function aplicaFiltro(el) {
  const p = el.dataset.p, k = el.dataset.filtro;
  est(p)[k] = el.type === 'checkbox' ? el.checked : el.value;
  if (k === 'busca') { const l = document.getElementById('lista-' + p); if (l) l.outerHTML = listaHTML(p); }
  else render();
}
$('#main').addEventListener('input', e => { if (e.target.dataset.filtro === 'busca') aplicaFiltro(e.target); });
$('#main').addEventListener('change', e => {
  if (e.target.dataset.filtro && e.target.dataset.filtro !== 'busca') aplicaFiltro(e.target);
  if (e.target.id === 'importar' && e.target.files[0]) {
    const r = new FileReader();
    r.onload = () => {
      try { db = juntar(db, normaliza(JSON.parse(r.result))); salvar(); aviso('Cópia carregada ✔'); render(); }
      catch (err) { aviso('Esse arquivo não parece ser uma cópia do site.'); }
    };
    r.readAsText(e.target.files[0]);
  }
});

window.addEventListener('DOMContentLoaded', () => { atualizaStatusSync(); render(); sincronizar(); });
