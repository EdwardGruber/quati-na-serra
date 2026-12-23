// Regras da Trilha da Vaga: agenda de cada carta, rodada, território, altitude e pontos.
// Funções puras: sem tela, sem banco e sem relógio escondido. O dia, o instante e o sorteio entram por parâmetro.
// Dia é texto "AAAA-MM-DD" na hora local. Estado de uma carta: {v, q, u, s, n, e, f, w} (ver PLANO.md, "TV.regras").
// `estados` é sempre um mapa {id da carta: Estado}. Nenhuma função altera o que recebe.
//
// Além do contrato do plano:
// - responder(...) devolve {estado, outros}: `outros` são as cartas que, na reta final, mudaram de dia ou saíram para dar
//   vaga à que acabou de ser respondida. aplicar(...) devolve só o `estado`; quem usa só o aplicar chama podar(ctx, hoje)
//   depois de guardar a resposta (o reconciliar também poda, então a lotação se acerta sozinha a cada abertura).
// - montarRodada devolve em `vencidas` o total de cartas já jogadas cujo dia chegou e em `novas` o de inéditas que as
//   frentes têm hoje, e não só o que entrou na rodada. Na rodada além da terceira do dia (geral.dias[hoje] >= 3) não
//   entra carta inédita.
// - frentes({cartas, temas, estados, geral, hoje}) devolve os temas abertos (até 3), de onde sai o material inédito.
// - Erro de fora (T18): a questão que o jogo ainda não mostrou e cuja última resposta, errada, no Tec ou no simulado, é
//   mais nova que o primeiro dia de jogo não espera a frente do tema. Entra uma por rodada, a mais recente primeiro,
//   numa das duas vagas de aposta, na frente das vencidas (pelo desenho ela é carta de nível 0, que volta em 1 dia).
//   As erradas de antes do jogo continuam esperando a frente. Sem isso, a uma rodada por dia, o erro novo do Tec levava
//   semanas para aparecer, ou não aparecia até a prova.
// - territorio devolve também `atrasadas` (vencidas antes de hoje); `vencidas` inclui as que vencem hoje.
// - Depois da avaliação externa (2026-12-23; PLANO.md, última seção): responder(...) devolve também `motivo` ('fim',
//   'pronta' ou 'lotada') quando a carta não volta mais; lembrar em parte ou acertar na dúvida deixa a carta no nível 2,
//   no máximo, e a traz de volta em 3 dias (1 dia no nível 0); a lotação da reta final é capacidade(geral, estados, hoje),
//   de 10 a 30, e por isso o `ctx` e o reconciliar recebem `geral`; duracao(itens, cartas) estima a rodada em segundos;
//   a questão com `dic` (do gerador) evita a rodada em que está a regra ou o duelo que entrega a resposta dela.
// - Estado estragado (vindo do banco com `q` que não é dia ou `u` que não é data) não lança erro: o `q` vale como
//   "não volta mais" e o `u` como "sem resposta". Um dado ruim não pode impedir o jogo de abrir.
// - Depois da gamificação (2026-12-23; PLANO.md, última seção): ponte, marcos, firmaEm, previsao, zigueZague, comNeblina
//   e arranjar, no fim do arquivo. Nenhuma delas é chamada pelo que vem antes: a agenda e a montagem são as mesmas.
(() => {
'use strict';
const TV = globalThis.TV ??= {};

const PROVA = '2027-02-28', ULTIMO = '2027-02-27', RETA = '2027-02-14';
const INTERVALO = [1, 3, 7, 14, 21], FIRME = 3, RODADAS_DIA = 3, METROS = 10;
const TAMANHO = 10, VAGAS = { regra: 3, duelo: 4, aposta: 2, chefao: 1 };
const FRENTES = 3, FRENTE_POR_CARTA = true;
// Reta final: a lotação de cada dia é o que a pessoa mostrou que joga: 10 cartas vezes a média de rodadas por dia dos
// 14 dias anteriores, entre 10 e 30. Sem história, 10 (uma rodada por dia).
const TETO_RETA = 30, PISO_RETA = 10, JANELA_RETA = 14;
// Lembrar em parte ou acertar na dúvida: a carta deixa de ser firme (nível 2, no máximo) e volta em 3 dias; a de nível 0
// (ou nova) volta em 1 dia.
const MEIO_TETO = 2, MEIO_DIAS = 3;
const CUMES = [2, 6, 12, 20, 28, 38, 48, 60].map((r, i) => ({ n: i + 1, alt: r * TAMANHO * METROS, nome: i < 7 ? (i + 1) + 'º cume' : 'Pico da Prova' }));
const PICO = CUMES[7].alt, ENTRE_CUMES = 1400;

// ---------- datas ----------
// O dia sai dos campos locais da data. A conta de dias usa Date.UTC só como calendário (sem hora, sem fuso, sem horário de verão).
const EH_DIA = /^\d{4}-\d{2}-\d{2}$/;
const doisDig = n => String(n).padStart(2, '0');
const escreve = (a, m, d) => String(a).padStart(4, '0') + '-' + doisDig(m) + '-' + doisDig(d);
const comoData = x => {
  const d = x instanceof Date ? x : new Date(x);
  if (Number.isNaN(d.getTime())) throw new TypeError('Data inválida: ' + x);
  return d;
};
function dia(data) {
  if (typeof data === 'string' && EH_DIA.test(data)) return data;
  const d = data == null ? new Date() : comoData(data);
  return escreve(d.getFullYear(), d.getMonth() + 1, d.getDate());
}
const calendario = d => {
  if (typeof d !== 'string' || !EH_DIA.test(d)) throw new TypeError('Dia inválido: ' + d);
  return [+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)];
};
function soma(d, n) {
  const [a, m, x] = calendario(d), t = new Date(Date.UTC(a, m, x + n));
  return escreve(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}
function entre(a, b) {
  const [a1, m1, d1] = calendario(a), [a2, m2, d2] = calendario(b);
  return Math.round((Date.UTC(a2, m2, d2) - Date.UTC(a1, m1, d1)) / 864e5);
}
const faltam = hoje => entre(hoje, PROVA);
// O que vem do banco pode estar estragado: dia que não é dia vale como nenhum; instante que não é data, também.
const ehDia = d => typeof d === 'string' && EH_DIA.test(d);
const diaDoInstante = u => { try { return u == null ? null : dia(u); } catch { return null; } };
// `u` é um instante, não um dia: aqui o texto em UTC é o certo, porque se compara entre aparelhos.
const instante = agora => comoData(agora).toISOString();

// ---------- estado ----------
const limite = (x, a, b) => Math.min(b, Math.max(a, x | 0));
const limpo = e => ({ v: limite(e.v, 0, INTERVALO.length - 1), q: ehDia(e.q) ? e.q : null, u: e.u ?? null, s: e.s ?? null, n: Math.max(0, e.n | 0), e: Math.max(0, e.e | 0), f: limite(e.f, 0, 2), w: e.w ?? null });
const ultimaDaWiki = carta => [carta.ult?.d, ...(Array.isArray(carta.erros) ? carta.erros : [])].reduce((m, d) => (d && (m == null || d > m) ? d : m), null);

function virtual(carta, estado) {
  if (estado) return estado;
  if (carta.t !== 'questao' || !carta.ult?.d) return null;      // regra e duelo: carta nova
  const v = carta.ult.r === 'certa' ? 1 : 0;
  return { v, q: soma(carta.ult.d, INTERVALO[v]), u: null, s: null, n: 0, e: 0, f: 0, w: ultimaDaWiki(carta) };
}
const vidas = (carta, estado) => Math.max(0, FIRME - (virtual(carta, estado)?.v ?? 0));
const derrubou = (antes, depois) => (antes?.v ?? 0) < FIRME && (depois?.v ?? 0) >= FIRME;

// ---------- reta final: até 30 voltas marcadas por dia, de 14 a 27/02 ----------
function capacidade(geral, estados, hoje) {
  const comeco = primeiroDia(estados, geral);
  if (!ehDia(hoje) || comeco == null) return PISO_RETA;
  const n = Math.min(JANELA_RETA, entre(comeco, hoje));
  if (n <= 0) return PISO_RETA;
  let rodadas = 0;
  for (let i = 1; i <= n; i++) rodadas += Math.max(0, +geral?.dias?.[soma(hoje, -i)] || 0);
  return Math.min(TETO_RETA, Math.max(PISO_RETA, Math.round(TAMANHO * rodadas / n)));
}
function agenda(ctx, fora, hoje) {
  const estados = ctx?.estados ?? {}, temaDe = new Map(), pesoDe = new Map();
  for (const c of ctx?.cartas ?? []) temaDe.set(c.id, c.tema);
  for (const t of ctx?.temas ?? []) pesoDe.set(t.id, +t.peso || 0);
  const peso = (id, tema) => pesoDe.get(tema ?? temaDe.get(id)) ?? 0;
  const dias = new Map();
  for (const id of Object.keys(estados)) {
    const e = estados[id];
    if (id === fora || !e || !ehDia(e.q) || e.q < RETA || e.q > ULTIMO) continue;
    if (temaDe.size && !temaDe.has(id)) continue;                                   // estado de carta que saiu do cartas.json não ocupa vaga
    if (!dias.has(e.q)) dias.set(e.q, []);
    dias.get(e.q).push({ id, v: e.v | 0, f: e.f | 0, peso: peso(id), q: e.q });
  }
  return { dias, peso, teto: ctx?.teto ?? capacidade(ctx?.geral, estados, hoje ?? ctx?.hoje) };
}
// Quem cede a vaga primeiro: sem falsa segurança, mais firme, de tema que menos cai. Negativo: `a` cede antes de `b`.
const cmpCede = (a, b) => (a.f > 0) - (b.f > 0) || b.v - a.v || a.peso - b.peso;
const cmpCedeId = (a, b) => cmpCede(a, b) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const quemCede = lista => (lista ?? []).reduce((m, x) => (m == null || cmpCedeId(x, m) < 0 ? x : m), null);
const lotacao = (ag, d) => ag.dias.get(d)?.length ?? 0;
const cheio = (ag, d) => lotacao(ag, d) >= ag.teto;
const poe = (ag, x) => { if (!ag.dias.has(x.q)) ag.dias.set(x.q, []); ag.dias.get(x.q).push(x); };
const tira = (ag, x) => { const l = ag.dias.get(x.q); l.splice(l.indexOf(x), 1); };
const diasPorVir = hoje => { const l = []; for (let d = soma(hoje, 1) > RETA ? soma(hoje, 1) : RETA; d <= ULTIMO; d = soma(d, 1)) l.push(d); return l; };
const todas = (ag, dias) => dias.flatMap(d => ag.dias.get(d) ?? []);

// A carta `w`, já fora da agenda, procura outro dia: o livre mais perto (depois, então antes); sem vaga, sai a que mais cede.
function realocar(ag, w, dias) {
  const ordem = [...dias.filter(d => d > w.q), ...dias.filter(d => d < w.q).reverse()];
  for (const d of ordem) if (!cheio(ag, d)) { poe(ag, { ...w, q: d }); return { [w.id]: d }; }
  const g = quemCede(todas(ag, dias));
  if (g && cmpCede(g, w) < 0) { tira(ag, g); poe(ag, { ...w, q: g.q }); return { [g.id]: null, [w.id]: g.q }; }
  return { [w.id]: null };
}
// Onde a carta `c` volta. `alvo` é o dia natural; `null` pede o dia mais vazio (a volta antecipada).
function encaixar(ag, c, alvo, hoje, soVaga = false) {
  const dias = diasPorVir(hoje);
  if (!dias.length) return { q: null, outros: {} };
  if (alvo == null) {
    let vazio = dias[0];
    for (const d of dias) if (lotacao(ag, d) <= lotacao(ag, vazio)) vazio = d;     // no empate, o mais perto da prova
    if (!cheio(ag, vazio)) return { q: vazio, outros: {} };
    if (soVaga) return { q: null, outros: {} };
  } else {
    if (!cheio(ag, alvo)) return { q: alvo, outros: {} };
    const w = quemCede(ag.dias.get(alvo));
    if (cmpCede(w, c) < 0) { tira(ag, w); poe(ag, { ...c, q: alvo }); return { q: alvo, outros: realocar(ag, w, dias) }; }
    for (let d = soma(alvo, 1); d <= ULTIMO; d = soma(d, 1)) if (!cheio(ag, d)) return { q: d, outros: {} };
    for (let d = soma(alvo, -1); d > hoje; d = soma(d, -1)) if (d < RETA || !cheio(ag, d)) return { q: d, outros: {} };
  }
  const g = quemCede(todas(ag, dias));                                              // não há vaga em dia nenhum
  if (g && cmpCede(g, c) < 0) return { q: g.q, outros: { [g.id]: null } };
  return { q: null, outros: {} };
}
const comEstado = (voltas, estados) => Object.fromEntries(Object.keys(voltas).map(id => [id, { ...estados[id], q: voltas[id] }]));

// `motivo` diz por que a carta não volta mais: 'fim' (amanhã é a prova), 'pronta' (acerto inteiro na reta final, com a
// volta natural depois da prova) ou 'lotada' (os dias que restam estão cheios de cartas que precisam mais).
function marcar(carta, e, hoje, ctx, inteiro, prazo) {
  const natural = soma(hoje, prazo ?? INTERVALO[e.v]);
  if (natural < RETA) return { q: natural, outros: {}, motivo: null };
  if (hoje >= ULTIMO) return { q: null, outros: {}, motivo: 'fim' };                // no dia da prova não há rodada
  let alvo, soVaga = false;
  if (natural <= ULTIMO) alvo = natural;
  else if (hoje < RETA) alvo = null;                                                // respondida antes da reta: antecipa
  else if (!inteiro) { alvo = null; soVaga = true; }                                // em parte ou na dúvida: mais uma volta, se houver vaga
  else if (e.f > 0) alvo = ULTIMO;                                                  // falsa segurança aberta: ainda precisa de um acerto
  else return { q: null, outros: {}, motivo: 'pronta' };                            // acerto inteiro na reta: já está pronta
  const ag = agenda(ctx, carta.id, hoje);
  const r = encaixar(ag, { id: carta.id, v: e.v, f: e.f, peso: ag.peso(carta.id, carta.tema) }, alvo, hoje, soVaga);
  return { q: r.q, outros: comEstado(r.outros, ctx?.estados ?? {}), motivo: r.q == null ? 'lotada' : null };
}

// Depois de uma resposta: o estado novo da carta e, na reta final, o das cartas que mudaram de dia ou saíram por lotação.
function responder(carta, estado, resposta, agora, ctx) {
  if (agora == null || (typeof agora === 'string' && EH_DIA.test(agora))) throw new TypeError('Falta o instante da resposta (data e hora).');
  const ok = resposta?.ok, certeza = resposta?.certeza ?? null;
  if (ok !== 'certo' && ok !== 'meio' && ok !== 'erro') throw new TypeError('Resposta inválida: ' + ok);
  const hoje = dia(agora), base = limpo(virtual(carta, estado) ?? {});
  const novo = { ...base, u: instante(agora), n: base.n + 1 }, inteiro = ok === 'certo' && certeza !== false;
  let prazo = null;
  if (novo.w == null && carta.t === 'questao') novo.w = ultimaDaWiki(carta);
  if (ok === 'erro') {
    novo.v = 0; novo.e = base.e + 1;
    if (certeza === true) novo.f = 2;
  } else {
    const jaHoje = diaDoInstante(base.u) === hoje;
    if (ok === 'certo' && base.f > 0 && !jaHoje) novo.f = base.f - 1;               // dois acertos, em dias diferentes
    if (inteiro && base.v < INTERVALO.length - 1 && base.s !== hoje) { novo.v = base.v + 1; novo.s = hoje; }
    if (!inteiro) { novo.v = Math.min(base.v, MEIO_TETO); prazo = base.v === 0 ? INTERVALO[0] : MEIO_DIAS; }
  }
  const { q, outros, motivo } = marcar(carta, novo, hoje, ctx, inteiro, prazo);
  novo.q = q;
  return { estado: novo, outros, motivo };
}
const aplicar = (carta, estado, resposta, agora, ctx) => responder(carta, estado, resposta, agora, ctx).estado;

// Acerta a lotação da reta final quando um dia futuro passou de 30 (resposta gravada só com `aplicar`, dois aparelhos, erro de fora).
function podar(ctx, hoje) {
  const ag = agenda(ctx, undefined, hoje), dias = diasPorVir(hoje), voltas = {};
  for (const d of dias) while (lotacao(ag, d) > ag.teto) { const w = quemCede(ag.dias.get(d)); tira(ag, w); Object.assign(voltas, realocar(ag, w, dias)); }
  return comEstado(voltas, ctx?.estados ?? {});
}

// Erro mais novo no Tec ou no simulado derruba a carta; acerto de fora não a sobe. Devolve só os estados que mudaram,
// inclusive os que o `podar` mexeu para a reta final não passar da lotação.
function reconciliar(cartas, estados, hoje, temas, geral) {
  const mudou = {};
  for (const c of cartas ?? []) {
    const e = estados?.[c.id];
    if (c.t !== 'questao' || !e || !Array.isArray(c.erros)) continue;
    const erro = c.erros.reduce((m, d) => (d > (e.w ?? '') && (m == null || d > m) ? d : m), null);
    const respondeu = diaDoInstante(e.u);
    if (erro == null || (respondeu != null && erro < respondeu)) continue;            // o jogo já respondeu depois desse erro
    const volta = soma(erro, 1);
    mudou[c.id] = { ...e, v: 0, q: volta > ULTIMO ? null : volta, w: ultimaDaWiki(c) };
  }
  return Object.assign(mudou, podar({ estados: { ...estados, ...mudou }, cartas, temas, geral }, hoje));
}

// ---------- a rodada ----------
function liberados(temas, geral) {
  const toque = geral?.liberados ?? {}, lib = new Set();
  for (const t of temas ?? []) if (t.estudado || toque[t.id]) lib.add(t.id);
  return lib;
}
const sorteio = (sorte, n) => Math.min(n - 1, Math.max(0, Math.floor(sorte() * n)));
function embaralhar(lista, sorte) {
  const l = [...lista];
  for (let i = l.length - 1; i > 0; i--) { const j = sorteio(sorte, i + 1); [l[i], l[j]] = [l[j], l[i]]; }
  return l;
}
const chaveFam = c => c.tema + '|' + (c.fam ?? c.id);
const errosDe = (c, e) => (Array.isArray(c.erros) && c.erros.length ? c.erros.length : c.ult && c.ult.r !== 'certa' ? 1 : 0) + (e?.e | 0);

// (O erro de fora já jogado não conta em `vistas`: ele entrou sem a frente, e não é por ele que o tema passa a "começado".)
// Camada 1: o que pode aparecer hoje, só de tema liberado. Vencida é a carta já jogada aqui cujo dia chegou. Inédita é a
// que o jogo ainda não mostrou: regra e duelo novos, e questão respondida fora do jogo, a partir do dia em que voltaria.
function separar(cartas, estados, lib, hoje, comeco = null) {
  const vencidas = [], ineditas = [], vistas = new Map(), total = new Map();
  for (const c of cartas ?? []) {
    if (!lib.has(c.tema)) continue;
    total.set(c.tema, (total.get(c.tema) ?? 0) + 1);
    const g = estados?.[c.id];
    if (g) { if (!ehErroDeFora(c, comeco)) vistas.set(c.tema, (vistas.get(c.tema) ?? 0) + 1); if (ehDia(g.q) && g.q <= hoje) vencidas.push({ c, e: g, atraso: entre(g.q, hoje) }); continue; }
    const e = virtual(c, null);
    if (c.t !== 'questao') ineditas.push({ c, e: null, atraso: 0 });
    else if (e && e.q <= hoje) ineditas.push({ c, e, atraso: entre(e.q, hoje) });   // questão sem tentativa nunca aparece
  }
  return { vencidas, ineditas, vistas, total };
}
// Camada 2: a fila das vencidas. Falsa segurança; depois a carta no nível 0 (errou e espera a volta de 1 dia); depois o
// atraso relativo ao prazo (um dia pesa mais numa carta de 1 dia que numa de 21); o nível mais baixo; o tema que mais cai.
const reaprende = x => x.e.v === 0 && x.e.n > 0;
const relativo = x => x.atraso / INTERVALO[limite(x.e.v, 0, INTERVALO.length - 1)];
const prioridade = pesoDe => (a, b) => (b.e.f > 0) - (a.e.f > 0) || reaprende(b) - reaprende(a) || relativo(b) - relativo(a) || a.e.v - b.e.v || (pesoDe.get(b.c.tema) ?? 0) - (pesoDe.get(a.c.tema) ?? 0);
// Camada 3: as frentes. O material inédito só sai de até 3 temas abertos por vez: primeiro os já começados, depois os que
// mais caem por carta (peso do tema dividido pelas cartas dele). Só pelo peso, os dois temas maiores ocupam as frentes e,
// a uma rodada por dia, nada se conquista; com FRENTE_POR_CARTA falso, volta a valer só o peso. Quando todas as cartas de
// uma frente foram vistas, ela deixa de ter inédita e a próxima abre. Tudo sai dos estados: nada a mais é gravado.
function abrir(ineditas, vistas, pesoDe, ordemDe, total) {
  const ids = [...new Set(ineditas.map(x => x.c.tema))];
  const valor = t => (pesoDe.get(t) ?? 0) / (FRENTE_POR_CARTA ? total?.get(t) || 1 : 1);
  return ids.sort((a, b) => ((vistas.get(b) ?? 0) > 0) - ((vistas.get(a) ?? 0) > 0) || valor(b) - valor(a) || (ordemDe.get(a) ?? 1e9) - (ordemDe.get(b) ?? 1e9));
}
function frentes({ cartas, temas, estados, geral, hoje }) {
  const pesoDe = new Map(), ordemDe = new Map();
  (temas ?? []).forEach((t, i) => { pesoDe.set(t.id, +t.peso || 0); ordemDe.set(t.id, i); });
  const { ineditas, vistas, total } = separar(cartas, estados, liberados(temas, geral), hoje, primeiroDia(estados, geral));
  return abrir(ineditas, vistas, pesoDe, ordemDe, total).slice(0, FRENTES);
}
// O primeiro dia de jogo: o mais antigo entre os dias com rodada fechada e os dias das respostas guardadas. Sai do
// que já está guardado; sem jogo nenhum, não há primeiro dia.
function primeiroDia(estados, geral) {
  let m = null;
  const ve = d => { if (ehDia(d) && (m == null || d < m)) m = d; };
  for (const [d, n] of Object.entries(geral?.dias ?? {})) if (n > 0) ve(d);
  for (const e of Object.values(estados ?? {})) ve(diaDoInstante(e?.u));
  return m;
}
// O erro de fora da vez: entre as inéditas (já no dia de voltar), a questão errada depois do começo do jogo, a mais recente.
const ehErroDeFora = (carta, comeco) => comeco != null && carta.t === 'questao' && !!carta.ult && carta.ult.r !== 'certa' && ehDia(carta.ult.d) && carta.ult.d > comeco;
function erroDeFora(ineditas, comeco) {
  let m = null;
  for (const x of ineditas) if (ehErroDeFora(x.c, comeco) && (m == null || x.c.ult.d > m.c.ult.d || (x.c.ult.d === m.c.ult.d && x.c.id < m.c.id))) m = x;
  return m;
}
// Camada 4: o chefão é a questão com mais erros (wiki e jogo) que ainda não chegou ao nível 3.
function chefao(fila) {
  let m = null, erros = 0;
  for (const x of fila) { const k = errosDe(x.c, x.e); if (x.e.v < FIRME && k > erros) { m = x; erros = k; } }
  return m;
}
// Sem chefão entre as vencidas: uma questão inédita das frentes; sem nenhuma, a do primeiro tema da fila que tiver.
function chefaoInedito(ineditas, ordem) {
  for (const grupo of [ordem.slice(0, FRENTES), ...ordem.slice(FRENTES).map(t => [t])]) {
    const x = chefao(ineditas.filter(i => i.c.t === 'questao' && grupo.includes(i.c.tema)));
    if (x) return x;
  }
  return null;
}
// Camada 5: duelos em família. Parte do primeiro da fila e puxa os outros da mesma dupla.
function emFamilia(fila, n) {
  const resto = [...fila], sai = [];
  while (sai.length < n && resto.length) {
    const a = resto.shift(), fam = chaveFam(a.c); sai.push(a);
    for (let i = 0; i < resto.length && sai.length < n;) if (chaveFam(resto[i].c) === fam) sai.push(resto.splice(i, 1)[0]); else i++;
  }
  return sai;
}
// Camada 6: as inéditas em rodízio pelas frentes. A cada rodada a vez começa na primeira frente; quem já deu carta espera.
function proximoTema(ids, rod) {
  let m = null;
  const chave = t => [rod.cont.get(t) ?? 0, -(rod.pesoDe.get(t) ?? 0), rod.ordemDe.get(t) ?? 1e9];
  for (const t of ids) { const k = chave(t); if (m == null || k[0] < m.k[0] || (k[0] === m.k[0] && (k[1] < m.k[1] || (k[1] === m.k[1] && k[2] < m.k[2])))) m = { t, k }; }
  return m ? m.t : null;
}
const conta = (rod, t, n = 1) => rod.cont.set(t, (rod.cont.get(t) ?? 0) + n);
function rodizio(novas, rod, n) {
  const filas = new Map(), sai = [];
  for (const c of novas) { if (!filas.has(c.tema)) filas.set(c.tema, []); filas.get(c.tema).push(c); }
  while (sai.length < n) {
    const t = proximoTema([...filas.keys()].filter(k => filas.get(k).length), rod);
    if (t == null) break;
    sai.push(filas.get(t).shift()); conta(rod, t);
  }
  return sai;
}
// Duelo novo entra com a família: primeiro a que já está na rodada, depois a do tema da vez.
function rodizioFamilias(novos, rod, n, naRodada) {
  const resto = [...novos], sai = [];
  while (sai.length < n && resto.length) {
    let fam = [...naRodada].find(k => resto.some(c => chaveFam(c) === k));
    if (fam == null) { const t = proximoTema([...new Set(resto.map(c => c.tema))], rod); fam = chaveFam(resto.find(c => c.tema === t)); }
    for (let i = 0; i < resto.length && sai.length < n;) if (chaveFam(resto[i]) === fam) { const c = resto.splice(i, 1)[0]; sai.push(c); conta(rod, c.tema); } else i++;
    naRodada.add(fam);
  }
  return sai;
}
// As vagas de inéditas se repartem, uma a uma, entre as partes, até o que cada uma tem de vaga e de carta: [[vagas, cartas], ...].
function repartir(cota, partes) {
  const sai = partes.map(() => 0), teto = partes.map(([vagas, cartas]) => Math.max(0, Math.min(vagas, cartas)));
  for (let andou = true; cota > 0 && andou;) {
    andou = false;
    for (let i = 0; i < partes.length && cota > 0; i++) if (sai[i] < teto[i]) { sai[i]++; cota--; andou = true; }
  }
  return sai;
}
// Camada 7: a ordem dentro de cada parte. Não repete a chave em seguida quando há escolha.
function espalhar(lista, chave, anterior = null, temaDe = chave) {
  const grupos = new Map(), sai = [];
  lista.forEach((x, i) => { const k = chave(x); if (!grupos.has(k)) grupos.set(k, { k, i, itens: [] }); grupos.get(k).itens.push(x); });
  let ultima, ultimoTema = anterior;
  while (sai.length < lista.length) {
    const vivos = [...grupos.values()].filter(g => g.itens.length);
    const outra = vivos.filter(g => g.k !== ultima), outroTema = outra.filter(g => temaDe(g.itens[0]) !== ultimoTema);
    const cand = outroTema.length ? outroTema : outra.length ? outra : vivos;
    const g = cand.reduce((m, x) => (x.itens.length > m.itens.length ? x : m));    // o grupo maior primeiro; no empate, o que veio antes
    const x = g.itens.shift();
    sai.push(x); ultima = g.k; ultimoTema = temaDe(x);
  }
  return sai;
}
const seguidas = (lista, chave) => lista.reduce((n, x, i) => n + (i > 0 && chave(x) === chave(lista[i - 1])), 0);
// Entre as ordens possíveis de uma parte, a que menos repete dentro dela e, depois, nas emendas com as vizinhas.
function ordenarParte(parte, chave, temaDe, antes, depois) {
  if (parte.length < 2) return parte;
  const opcoes = [espalhar(parte, chave, null, temaDe), espalhar(parte, chave, antes, temaDe), espalhar(parte, chave, depois, temaDe).reverse()];
  const nota = l => [seguidas(l, chave), seguidas(l, temaDe) + (antes != null && temaDe(l[0]) === antes) + (depois != null && temaDe(l[l.length - 1]) === depois)];
  return opcoes.map(l => ({ l, n: nota(l) })).reduce((m, x) => (x.n[0] < m.n[0] || (x.n[0] === m.n[0] && x.n[1] < m.n[1]) ? x : m)).l;
}

// As dez cartas da vez: {itens: [{id, papel, ouro}], vencidas, novas}. Sem carta vencida nem inédita, `itens` vem vazio.
// `vencidas` é o total de cartas já jogadas cujo dia chegou; `novas`, o de inéditas que as frentes têm para dar hoje.
function montarRodada({ cartas, temas, estados, geral, hoje, sorte }) {
  if (typeof hoje !== 'string' || !EH_DIA.test(hoje)) throw new TypeError('montarRodada: falta o dia.');
  if (hoje >= PROVA) return { itens: [], vencidas: 0, novas: 0 };                   // no dia da prova não há rodada
  estados = estados ?? {}; sorte = sorte ?? (() => 0);
  const lib = liberados(temas, geral), pesoDe = new Map(), ordemDe = new Map();
  (temas ?? []).forEach((t, i) => { pesoDe.set(t.id, +t.peso || 0); ordemDe.set(t.id, i); });
  const comeco = primeiroDia(estados, geral);
  const { vencidas, ineditas, vistas, total } = separar(cartas, estados, lib, hoje, comeco);
  const ordena = prioridade(pesoDe), fila = embaralhar(vencidas, sorte).sort(ordena);  // o sorteio só desempata
  const usadas = new Set(), pega = x => { usadas.add(x.c.id); return x; };       // x é {c: carta, ...}; a carta também tem um campo `c`
  const livres = t => fila.filter(x => !usadas.has(x.c.id) && (t == null || x.c.t === t));
  const partes = { regra: [], duelo: [], questao: [] };

  // 1. vencidas: as vagas de cada tipo e, depois, as vagas que sobram, para a vencida de qualquer tipo
  let oChefao = chefao(livres('questao')); if (oChefao) pega(oChefao);
  const semIneditas = (geral?.dias?.[hoje] ?? 0) >= RODADAS_DIA;                   // na rodada além da terceira do dia
  const deFora = semIneditas ? null : erroDeFora(ineditas, comeco);
  if (deFora) partes.questao.push(pega(deFora));                                    // o erro novo de fora ocupa uma vaga de aposta
  partes.questao.push(...livres('questao').slice(0, VAGAS.aposta - partes.questao.length).map(pega));
  partes.regra.push(...livres('regra').slice(0, VAGAS.regra).map(pega));
  partes.duelo.push(...emFamilia(livres('duelo'), VAGAS.duelo).map(pega));
  for (const x of livres().slice(0, TAMANHO - usadas.size)) partes[pega(x).c.t].push(x);

  // 2. inéditas: só nas vagas que as vencidas deixaram, só das frentes (fora o erro de fora, acima), e nenhuma na rodada
  //    além da terceira do dia
  const ordem = abrir(ineditas, vistas, pesoDe, ordemDe, total), abertas = ordem.slice(0, FRENTES);
  const dasFrentes = ineditas.filter(x => abertas.includes(x.c.tema));
  let cota = semIneditas ? 0 : TAMANHO - usadas.size;
  const rod = { pesoDe: new Map(), ordemDe: new Map(abertas.map((t, i) => [t, i])), cont: new Map() };
  if (deFora && abertas.includes(deFora.c.tema)) conta(rod, deFora.c.tema);
  if (!oChefao && cota > 0) {
    oChefao = chefaoInedito(ineditas.filter(x => !usadas.has(x.c.id)), ordem);
    if (oChefao) { pega(oChefao); cota--; if (abertas.includes(oChefao.c.tema)) conta(rod, oChefao.c.tema); }
  }
  const familias = new Set(partes.duelo.map(x => chaveFam(x.c)));
  const resta = t => dasFrentes.filter(x => x.c.t === t && !usadas.has(x.c.id));
  const entram = vagas => {
    const [d, r, q] = repartir(cota, [[vagas.duelo, resta('duelo').length], [vagas.regra, resta('regra').length], [vagas.questao, resta('questao').length]]);
    const nr = rodizio(resta('regra').map(x => x.c), rod, r).map(c => pega({ c }));
    const nd = rodizioFamilias(resta('duelo').map(x => x.c), rod, d, familias).map(c => pega({ c }));
    const nq = rodizio(resta('questao').sort(ordena).map(x => x.c), rod, q).map(c => pega({ c }));
    partes.regra.push(...nr); partes.duelo.push(...nd); partes.questao.push(...nq); cota -= nr.length + nd.length + nq.length;
  };
  entram({ regra: VAGAS.regra - partes.regra.length, duelo: VAGAS.duelo - partes.duelo.length, questao: VAGAS.aposta - partes.questao.length });
  if (cota > 0) entram({ regra: cota, duelo: cota, questao: cota });

  // 2b. A questão cuja resposta uma regra ou um duelo desta mesma rodada entrega (campo `dic`, que o gerador põe) dá
  //     lugar a outra da mesma espécie, vencida por vencida e inédita por inédita, quando há outra: acertar o que se
  //     acabou de ler não mostra memória. Sem outra, ela fica. O erro de fora não troca: é exceção com dia marcado.
  const dadas = new Set([...partes.regra, ...partes.duelo].map(x => x.c.id));
  const entrega = x => Array.isArray(x.c.dic) && x.c.dic.some(id => dadas.has(id));
  const semDica = x => !usadas.has(x.c.id) && !entrega(x), jogada = x => !!estados[x.c.id];
  if (dadas.size) {
    partes.questao = partes.questao.map(x => {
      if (x === deFora || !entrega(x)) return x;
      const y = (jogada(x) ? fila : dasFrentes.filter(k => k.c.t === 'questao').sort(ordena)).find(k => k.c.t === 'questao' && semDica(k));
      if (!y) return x;
      usadas.delete(x.c.id); return pega(y);
    });
    // O chefão entregue sai se houver outra questão para entrar; o papel passa à questão da rodada com mais erros que
    // ainda não está firme (sem nenhuma, a rodada fica sem chefão).
    if (oChefao && entrega(oChefao)) {
      const y = (jogada(oChefao) ? fila : dasFrentes.filter(k => k.c.t === 'questao').sort(ordena)).find(k => k.c.t === 'questao' && semDica(k));
      if (y) {
        usadas.delete(oChefao.c.id); partes.questao.push(pega(y));
        const novo = chefao(partes.questao.filter(x => x !== deFora).map(x => ({ x, c: x.c, e: x.e ?? virtual(x.c, null) })).filter(k => k.e));
        oChefao = novo ? novo.x : null;
        if (oChefao) partes.questao = partes.questao.filter(x => x !== oChefao);
      }
    }
  }

  // 3. a ordem: aquecimento, duelos, apostas e o chefão por último
  const tema = x => x.c.tema, fam = x => chaveFam(x.c), ponta = l => (l.length ? tema(l[l.length - 1]) : null);
  const pR = ordenarParte(partes.regra, tema, tema, null, null);
  const pD = ordenarParte(partes.duelo, fam, tema, ponta(pR), null);
  const pA = ordenarParte(partes.questao, tema, tema, ponta(pD) ?? ponta(pR), oChefao ? tema(oChefao) : null);
  const itens = [...pR.map(x => ({ id: x.c.id, papel: 'regra', ouro: false })), ...pD.map(x => ({ id: x.c.id, papel: 'duelo', ouro: false })),
    ...pA.map(x => ({ id: x.c.id, papel: 'aposta', ouro: false })), ...(oChefao ? [{ id: oChefao.c.id, papel: 'chefao', ouro: false }] : [])];

  // 4. a dourada: uma, sorteada, e nunca o chefão
  const podem = itens.filter(i => i.papel !== 'chefao');
  if (podem.length) podem[sorteio(sorte, podem.length)].ouro = true;
  return { itens, vencidas: vencidas.length, novas: dasFrentes.length };
}

// ---------- o mapa ----------
function territorio(tema, { cartas, estados, geral, hoje }) {
  let total = 0, firmes = 0, vencidas = 0, atrasadas = 0, atrasada = false;
  for (const c of cartas ?? []) {
    if (c.tema !== tema.id) continue;
    const e = virtual(c, estados?.[c.id]);
    if (e == null && c.t === 'questao') continue;
    total++;
    if (e == null) continue;
    const firme = e.v >= FIRME;
    if (firme) firmes++;
    if (!ehDia(e.q) || e.q > hoje) continue;
    vencidas++;                                                                     // para jogar hoje
    if (e.q < hoje) atrasadas++;                                                    // a que vence hoje não é atraso
    if (firme && entre(e.q, hoje) > 3) atrasada = true;
  }
  const poucas = total < 4, pct = total ? Math.floor(100 * firmes / total) : 0;
  const cumpre = !poucas && firmes * 5 >= total * 4 && (hoje >= RETA || !atrasada);    // na reta final, atraso não tira a conquista
  const livre = !!tema.estudado || !!geral?.liberados?.[tema.id];
  const estado = !livre ? 'mata' : cumpre ? 'conquistado' : geral?.conquistas?.[tema.id] ? 'risco' : 'disputa';
  return { estado, pct, total, firmes, vencidas, atrasadas, poucas };
}

// ---------- a altitude ----------
const altitude = estados => METROS * Object.values(estados ?? {}).reduce((s, e) => s + Math.max(0, e?.n | 0), 0);
const semNome = k => ({ n: CUMES.length + k, alt: PICO + k * ENTRE_CUMES, nome: 'próximo cume', titulo: 'Cume sem nome', semNome: true });
const cumeDepois = alt => CUMES.find(c => c.alt > alt) ?? semNome(Math.floor((alt - PICO) / ENTRE_CUMES) + 1);
function cumePassado(antes, depois) {
  if (!(depois > antes)) return null;
  let c = null;
  for (const x of CUMES) if (x.alt > antes && x.alt <= depois) c = x;
  const k = Math.floor((depois - PICO) / ENTRE_CUMES);
  if (k >= 1 && PICO + k * ENTRE_CUMES > antes) c = semNome(k);
  return c;
}

// ---------- pontos ----------
function pontos(papel, resposta, { ouro = false, derrubou: caiu = false } = {}) {
  const ok = resposta?.ok, certeza = resposta?.certeza ?? null;
  let p;
  if (papel === 'regra') p = ok === 'certo' ? 2 : ok === 'meio' ? 1 : 0;
  else if (papel === 'duelo') p = ok === 'certo' ? 2 : 0;
  // Certeza: 3 ou -3; dúvida: 2 ou 0. Dizer "tenho certeza" só rende mais acima de 75% de chance de acerto (6p - 3 > 2p).
  else p = ok === 'certo' ? (certeza === false ? 2 : 3) : ok === 'erro' && certeza === true ? -3 : 0;
  if (papel === 'chefao') return caiu ? 10 : p;
  return ouro ? p * 2 : p;                                                          // a dourada dobra o ganho e a perda
}

// Quanto a rodada deve levar, em segundos: pelo tipo e pelo tamanho do texto de cada carta (uns 17 caracteres lidos
// por segundo, mais o tempo de lembrar ou decidir). É estimativa; a segunda chance não entra.
const LIDOS_POR_S = 17, PENSA = { regra: 10, duelo: 6, questao: 12 };
const letras = x => (Array.isArray(x) ? x.join(' ') : String(x ?? '')).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').length;
function duracao(itens, cartas) {
  const porId = typeof cartas?.get === 'function' ? cartas : new Map((cartas ?? []).map(c => [c.id, c]));
  let seg = 0;
  for (const it of itens ?? []) {
    const c = porId.get(it.id); if (!c) continue;
    const texto = c.t === 'regra' ? letras(c.q) + letras(c.p) : c.t === 'duelo' ? letras(c.q) + letras(c.o) + letras(c.a) : letras(c.h) + letras(c.o) + letras(c.a) / 2;
    seg += (PENSA[c.t] ?? 10) + texto / LIDOS_POR_S;
  }
  return Math.round(seg);
}

// ---------- depois da gamificação (2026-12-23; GAMIFICACAO.md, "Decisão") ----------
// Nada daqui muda a agenda, os níveis, os pontos nem as cartas da rodada: são contas sobre o que já aconteceu
// (a ponte), sobre o que a agenda já marcou (a previsão) e sobre a ordem e a neblina, depois da montagem.

// A ponte: a carta voltou no prazo que a agenda marcou e foi lembrada. Devolve o prazo, em dias, do dia da resposta
// anterior no jogo (`u`, em dia local) até a volta marcada (`q`), lidos do estado de ANTES da resposta nova; atrasar
// não aumenta. Zero se não é ponte: resposta que não é acerto inteiro (na questão, vale com certeza ou na dúvida),
// segunda chance, carta que nunca foi respondida no jogo (a estreia da questão que vinha de fora), resposta de fora
// (Tec, simulado) no dia de `u` ou depois dele, questão que uma carta anterior da rodada entregou (`dica`), prazo de
// menos de 3 dias.
const FAIXAS = [3, 7, 14, 21];
const faixa = dias => FAIXAS.reduce((m, f) => (dias >= f ? f : m), 0);
function ponte(carta, estado, resposta, hoje, { volta = false, dica = false } = {}) {
  if (volta || dica || resposta?.ok !== 'certo' || !estado || !ehDia(hoje)) return 0;
  const u = diaDoInstante(estado.u);
  if (u == null || !ehDia(estado.q) || estado.q > hoje) return 0;
  const fora = ultimaDaWiki(carta);
  if (fora != null && fora >= u) return 0;
  const dias = entre(u, estado.q);
  return dias >= FAIXAS[0] ? dias : 0;
}

// A trilha do território: marcos com 1, 3, 6, 10 e 15 cartas diferentes já respondidas e, depois, a cada 10. É conta
// fixa: carta nova no tema não faz o marco andar para trás.
const MARCOS = [1, 3, 6, 10, 15], MARCO_PASSO = 10;
function marcos(n) {
  n = Math.max(0, n | 0);
  const ultimo = MARCOS[MARCOS.length - 1];
  return MARCOS.filter(m => n >= m).length + (n > ultimo ? Math.floor((n - ultimo) / MARCO_PASSO) : 0);
}

// Quando a carta pode ficar firme, se todas as voltas que faltam forem acertos inteiros: o dia, ou null (já é firme,
// nunca foi jogada, não volta mais, ou não dá tempo). Simula com a agenda de verdade (`aplicar`), sem gravar nada.
const meioDia = d => { const [a, m, x] = calendario(d); return new Date(a, m, x, 12); };
function firmaEm(carta, estado, hoje, ctx) {
  let e = estado;
  if (!e || (e.v | 0) >= FIRME) return null;
  for (let k = 0; k < 6; k++) {
    if (!ehDia(e.q)) return null;
    const d = e.q > hoje ? e.q : hoje;
    if (d > ULTIMO) return null;
    e = aplicar(carta, e, { ok: 'certo', certeza: carta.t === 'questao' ? true : null }, meioDia(d), ctx);
    if (e.v >= FIRME) return d;
  }
  return null;
}
// A previsão de um conjunto de cartas (um tema, ou todas): {dia, n, porDia}. `dia` é o primeiro em que alguma carta pode
// ficar firme e `n`, quantas podem nesse dia; `porDia` conta as de cada dia. Só entra carta já jogada e de tema liberado.
// As cartas são simuladas juntas, numa cópia dos estados, pela ordem das voltas: na reta final, duas cartas não ganham
// a mesma vaga. `hoje` é o primeiro dia em que ainda dá para jogar (quem chama passa amanhã, se o dia já acabou).
function previsao(cartas, { estados, temas, geral, hoje, cartas: todas }) {
  const lib = temas ? liberados(temas, geral) : null, alvo = new Set((cartas ?? []).map(c => c.id)), porDia = {};
  const sim = { ...(estados ?? {}) }, ctx = { estados: sim, temas, geral, cartas: todas ?? cartas };
  const quando = c => { const e = sim[c.id]; return e && ehDia(e.q) ? (e.q > hoje ? e.q : hoje) : null; };
  const fila = (todas ?? cartas ?? []).filter(c => sim[c.id] && (sim[c.id].v | 0) < FIRME && (!lib || lib.has(c.tema)) && quando(c) != null);
  for (let passos = 6 * fila.length; fila.length && passos > 0; passos--) {
    let i = -1, d = null;
    fila.forEach((c, k) => { const q = quando(c); if (q != null && (d == null || q < d || (q === d && c.id < fila[i].id))) { i = k; d = q; } });
    if (i < 0 || d > ULTIMO) break;                                                 // o que resta não volta antes da prova
    const c = fila[i], r = responder(c, sim[c.id], { ok: 'certo', certeza: c.t === 'questao' ? true : null }, meioDia(d), ctx);
    sim[c.id] = r.estado; Object.assign(sim, r.outros);
    if (r.estado.v < FIRME) continue;
    fila.splice(i, 1);
    if (alvo.has(c.id)) porDia[d] = (porDia[d] ?? 0) + 1;
  }
  const primeiro = Object.keys(porDia).sort()[0] ?? null;
  return { dia: primeiro, n: primeiro == null ? 0 : porDia[primeiro], porDia };
}

// Zigue-zague: regras e duelos intercalados, em vez de todas as regras e depois todos os duelos. As cartas são as
// mesmas; só a ordem do bloco muda, e cada grupo conserva a sua. Cada duelo fica com menos regras antes dele (ou as
// mesmas), e nenhuma regra fica
// depois de um duelo que pode entregá-la: o do mesmo tema e o que o gerador apontou no `dic` da regra. Só vale com duas
// cartas ou mais depois do bloco, para a segunda chance (que pede duas cartas de distância) não mudar para ninguém.
// E só enquanto nenhuma carta do bloco pode ter a volta marcada na reta final (`estados` e `hoje`): lá o dia de cada
// volta depende da lotação, e a lotação depende da ordem em que as cartas são respondidas. Fora da reta, a agenda de
// cada carta não olha as outras, e trocar a ordem não muda nada.
// Devolve a ordem nova, ou null quando não há zigue-zague a fazer.
function zigueZague(itens, porId, { estados, hoje } = {}) {
  const ehBloco = i => i.papel === 'regra' || i.papel === 'duelo';
  const n = itens.findIndex(i => !ehBloco(i)), bloco = n < 0 ? itens : itens.slice(0, n), resto = n < 0 ? [] : itens.slice(n);
  if (resto.length < 2 || resto.some(ehBloco)) return null;
  const regras = bloco.filter(i => i.papel === 'regra'), duelos = bloco.filter(i => i.papel === 'duelo');
  if (!regras.length || !duelos.length) return null;
  const carta = i => porId?.get?.(i.id) ?? porId?.[i.id] ?? {};
  const maisLonge = i => INTERVALO[Math.min(INTERVALO.length - 1, (virtual(carta(i), estados?.[i.id] ?? null)?.v ?? 0) + 1)];
  if (ehDia(hoje) && bloco.some(i => soma(hoje, maisLonge(i)) >= RETA)) return null;
  const entrega = (d, r) => carta(d).tema === carta(r).tema || (Array.isArray(carta(r).dic) && carta(r).dic.includes(d.id));
  // As regras e os duelos conservam, cada grupo, a ordem que tinham: antes de cada duelo vão as regras até a última
  // que ele entrega (uma regra nunca passa na frente de outra) ou, sem nenhuma, a regra da vez.
  const falta = [...regras], sai = [];
  for (const d of duelos) {
    const ate = falta.reduce((m, r, k) => (entrega(d, r) ? k : m), -1);
    sai.push(...falta.splice(0, Math.max(ate + 1, falta.length ? 1 : 0)), d);
  }
  sai.push(...falta);
  return sai.every((x, k) => x === bloco[k]) ? null : [...sai, ...resto];
}
// A carta com neblina: uma por rodada, entre os duelos e as apostas marcados (`ab`, do gerador); nunca a onça. Sai da
// chave da rodada, e não do sorteio: a mesma rodada dá sempre a mesma carta.
function comNeblina(itens, porId, chave) {
  const podem = itens.filter(i => (i.papel === 'duelo' || i.papel === 'aposta') && (porId?.get?.(i.id) ?? porId?.[i.id])?.ab === true);
  if (!podem.length) return null;
  let h = 5381;
  for (const ch of String(chave ?? '')) h = (h * 33 + ch.codePointAt(0)) >>> 0;
  return podem[h % podem.length].id;
}
// Depois da montagem: a ordem (zigue-zague, rodada sim, rodada não: `vez` é quantas rodadas já foram fechadas) e a
// neblina. Devolve {itens, zz, nb}; os itens são os mesmos objetos, em outra ordem.
function arranjar(itens, { cartas, chave, vez = 0, estados, hoje } = {}) {
  const porId = typeof cartas?.get === 'function' ? cartas : new Map((cartas ?? []).map(c => [c.id, c]));
  const nova = vez % 2 === 1 ? zigueZague(itens, porId, { estados, hoje }) : null;
  return { itens: nova ?? itens, zz: !!nova, nb: comNeblina(itens, porId, chave) };
}

// Quantas cartas voltam no dia. Com `cartas`, conta só as que ainda existem.
function voltam(estados, d, cartas) {
  const existe = cartas ? new Set(cartas.map(c => c.id)) : null;
  return Object.keys(estados ?? {}).reduce((n, id) => n + (estados[id]?.q === d && (!existe || existe.has(id))), 0);
}

TV.regras = {
  PROVA, ULTIMO, RETA, INTERVALO, FIRME, RODADAS_DIA, METROS, CUMES, TAMANHO, VAGAS, FRENTES, TETO_RETA, PISO_RETA, MEIO_TETO, MEIO_DIAS,
  dia, soma, entre, faltam, virtual, aplicar, responder, podar, reconciliar, liberados, frentes, montarRodada, territorio,
  altitude, cumeDepois, cumePassado, pontos, voltam, vidas, derrubou, capacidade, duracao,
  FAIXAS, MARCOS, faixa, ponte, marcos, firmaEm, previsao, zigueZague, comNeblina, arranjar,
  camadas: { primeiroDia, ehErroDeFora, erroDeFora, separar, prioridade, abrir, chefao, chefaoInedito, emFamilia, rodizio, rodizioFamilias, repartir, espalhar, ordenarParte },
};
if (typeof module !== 'undefined') module.exports = TV.regras;
})();
