'use strict';
/* Grade horária 2026/2 (Medicina, 4º período) — incluída uma única vez.
   IDs fixos e data antiga: se ela apagar ou editar algo, a mudança dela sempre vale. */
(function () {
  const QUANDO = '2026-12-10T00:00:00.000Z';
  const MATERIAS = [
    ['g262-semmed', 'Semiologia Médica', '#8b5cc7'],
    ['g262-semped', 'Semiologia Médica Pediátrica', '#e05d8c'],
    ['g262-cie', 'Ciência, Inovação e Empreendedorismo', '#d98b1c'],
    ['g262-pat', 'Patologia Aplicada', '#c0392b'],
    ['g262-gen', 'Genética', '#16a085'],
    ['g262-intel', 'Inteligência Emocional', '#3b7dd8'],
    ['g262-medfam', 'Medicina de Família IV', '#2e8b57']
  ];
  // [dia (0=dom), início, fim, matéria, sala]
  const AULAS = [
    [1, '10:06', '12:00', 'g262-semmed', 'Sala PR5 · SL 550-A'],
    [1, '13:30', '17:30', 'g262-semmed', 'Sala PR5 · SL 550-A'],
    [2, '08:00', '12:00', 'g262-semmed', 'Prática 2'],
    [2, '13:30', '17:30', 'g262-cie', 'Sala PR4 · SL 414'],
    [3, '08:00', '12:00', 'g262-pat', 'Sala PR5 · SL 550-B'],
    [3, '13:30', '17:30', 'g262-semped', 'Sala PR5 · SL 550'],
    [4, '08:00', '12:00', 'g262-medfam', 'Sala PR4 · SL 409'],
    [4, '13:30', '17:30', 'g262-gen', 'Sala PR5 · SL 554'],
    [5, '08:00', '12:00', 'g262-intel', '']
  ];
  const existe = (c, id) => db[c].some(x => x.id === id);
  const idReal = {};
  let mudou = false;
  MATERIAS.forEach(([id, nome, cor]) => {
    const igual = vivos('materias').find(m => m.id !== id && norma(m.nome) === norma(nome));
    if (igual && !existe('materias', id)) { idReal[id] = igual.id; return; }
    idReal[id] = id;
    if (!existe('materias', id)) { db.materias.push({ id, nome, area: 'Faculdade', cor, notas: 'Grade 2026/2', updatedAt: QUANDO }); mudou = true; }
  });
  AULAS.forEach(([dia, inicio, fim, mid, sala], i) => {
    const id = 'g262-aula' + i;
    if (existe('cronograma', id)) return;
    db.cronograma.push({ id, dia: String(dia), inicio, fim, materiaId: idReal[mid], atividade: 'Aula' + (sala ? ' · ' + sala : ''), updatedAt: QUANDO });
    mudou = true;
  });
  if (mudou) salvar();
})();
