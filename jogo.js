// Telas e fluxo da Trilha da Vaga. Quem decide é TV.regras e quem guarda é TV.dados: aqui só se desenha a tela,
// se lê o toque e se chama um e outro. Texto do cartas.json entra escapado, menos `h` e `o` de questão.
(() => {
const TV = globalThis.TV ??= {};
const R = () => TV.regras;

const LETRAS = "ABCDE";
const PRAZO_BANCO = 10500; // ms: quanto o aparelho sem progresso espera o banco antes de liberar a primeira rodada
const PAUSA = 300; // ms em que a tela recém-desenhada ignora toque: é o segundo toque de um toque duplo
const DISTANCIA = 2; // cartas que têm de passar entre o erro e a segunda chance: logo depois da resposta, repetir não é lembrar
const VERDE = ["#6fd3cf", "#fff", "#f0b429", "#b9ece8"], BARRO = ["#c8452a", "#7a4a24", "#ffd9cd"];
const COR = { // fundo, texto, alternativa, contorno da escolhida
  regra: ["#6fd3cf", "#0a2a21", "", ""], duelo: ["#124d3c", "#f3fbf8", "", ""],
  questao: ["#f3fbf8", "#0a2a21", "#d9efe9", "#0a2a21"], chefao: ["#071f18", "#f3fbf8", "#17483a", "#f2a63a"] };
const TIPO = { regra: ["Aquecimento", "Tente lembrar antes de virar"], duelo: ["Duelo", "Qual dos dois?"],
  questao: ["Aposta", "Responda e diga se tem certeza"] };
const SEM_REDE = "Sem conexão. Seu progresso está neste aparelho e sobe depois.";
const SEM_CONTA = "Sem acesso à conta. Seu progresso fica neste aparelho; reabra a página para ele subir.";
const SEM_GUARDA = "Este navegador não está guardando todo o seu progresso. Antes de fechar, salve uma cópia, no fim do mapa.";
const MUNDO = { w: 400, h: 960, cy: 533 }; // medidas do desenho de TV.mundo (cenario.js)
const MATO = `<svg class="mato" viewBox="0 0 400 64" preserveAspectRatio="none" aria-hidden="true"><path d="M0 64V30l16 14 8-30 14 28 18-20 6 24 22-26 8 26 20-14 14 20 24-10 20 12 30-4 30 4 22-12 24 10 16-22 18 16 10-28 20 26 8-22 16 24 14-32 10 30 12-16v36z"/></svg>`;

let J = null; // o jogo aberto: o que as telas leem e mudam

/* ---------- miúdos ---------- */
const $ = s => J.app.querySelector(s);
const $$ = s => [...J.app.querySelectorAll(s)];
const esc = t => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const mil = v => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, ".");
const mt = v => mil(v) + " m";
const s = (n, um, mais) => `${n} ${n === 1 ? um : mais}`;
const curta = dia => dia.slice(8) + "/" + dia.slice(5, 7);
const frase = t => t.charAt(0).toUpperCase() + t.slice(1) + ".";
const hoje = () => R().dia(J.agora());
const periodo = () => TV.periodo(J.agora().getHours());
const alt = () => R().altitude(J.estados);
const contexto = () => ({ cartas: J.base.cartas, temas: J.base.temas, estados: J.estados, geral: J.geral, hoje: hoje() });
const nomeCume = c => c.titulo || c.nome;
// "5º cume" e "340 m" não se partem entre duas linhas
const falta = a => { const c = R().cumeDepois(a); return `Faltam ${mt(c.alt - a).replace(" ", "\u00a0")} para o ${c.nome.replace("º ", "º\u00a0")}`; };
function quando(dia) {
  const n = R().entre(hoje(), dia);
  return n <= 0 ? "hoje" : n === 1 ? "amanhã" : `em ${n} dias`;
}

/* ---------- contas que a tela mostra (sem tela; testes/visual.test.js) ---------- */
// O desenho do território. A bandeira só aparece com a conquista de verdade (`estado` vem da regra): tema com 80% das
// cartas firmes e uma atrasada, ou com poucas cartas, fica no acampamento. `jogadas`: cartas do tema já respondidas no jogo.
function estagio(t, jogadas) {
  if (!t || t.estado === "mata") return "mata";
  if (t.estado === "conquistado") return "bandeira";
  if (t.estado === "risco") return "risco";
  if (!jogadas) return "fechada";
  if (!t.firmes) return "aberta";
  return t.firmes * 2 >= t.total ? "acampamento" : "clareira";
}
// O território que mais avançou na rodada: primeiro pelas cartas que ficaram firmes, depois pelas que subiram de nível.
// `temas`: [{ tema, firmes0, firmes1, total, subiram }]. Sem avanço, null.
function maisAvancou(temas) {
  let m = null;
  for (const t of temas) {
    const ganhou = Math.max(0, t.firmes1 - t.firmes0);
    if (!ganhou && !t.subiram) continue;
    if (!m || ganhou > m.ganhou || (ganhou === m.ganhou && t.subiram > m.subiram)) m = { ...t, ganhou };
  }
  return m;
}
// Onde a carta da vez está na trilha do alto. O caminho são as cartas originais da rodada, uma pedra cada; a segunda
// chance não o alonga: o quati espera no fim (p = 1) e a conta é só das repetições. `vivas`: as cartas que ainda valem.
function naRodada(vivas, it) {
  const orig = vivas.filter(x => !x.volta), voltas = vivas.filter(x => x.volta), pedras = orig.length;
  if (it?.volta) return { volta: true, n: voltas.indexOf(it) + 1, de: voltas.length, pedras, feitas: pedras, p: 1 };
  const n = orig.indexOf(it) + 1;
  return { volta: false, n, de: pedras, pedras, feitas: Math.max(0, n - 1), p: pedras > 1 ? Math.max(0, n - 1) / (pedras - 1) : 0 };
}
// A parede do fim da rodada vai do cume anterior (0) ao próximo (1): onde o quati estava antes da rodada e onde chegou.
// Rodada que passou por um cume começa do pé da parede seguinte.
function naParede(alt0, alt1) {
  const base = R().cumePassado(-1, alt1)?.alt ?? 0, topo = R().cumeDepois(alt1).alt;
  const f = a => Math.min(1, Math.max(0, (a - base) / (topo - base)));
  return [f(alt0), f(alt1)];
}

/* ---------- depois da gamificação: o que o registro das rodadas conta e o que a tela escolhe mostrar ---------- */
// `rodadas`: as fechadas, da mais antiga para a mais nova, e a aberta por último. Cada resposta de `resp` é
// [id, ok, certeza] e, desde a gamificação, pode trazer os dias da ponte (ou 0) e as marcas do que aconteceu: "o" a
// onça caiu, "n" nó desfeito, "x" a encruzilhada apareceu na reação, "d" uma carta anterior da rodada entregou a
// resposta (acerto que não prova lembrança). Registro antigo vale como sem ponte e sem marca.
// Devolve: `ultima` (o resultado da última resposta de cada carta), `atado` (errada com certeza, com o nó por desfazer),
// `nos` e `oncas` (cartas com nó desfeito e onças caídas), `enc` (cartas em cuja reação a encruzilhada apareceu),
// `apostas` ([certeza, acertou], em ordem), `maior` (a maior ponte, em dias) e `faixa` (a faixa dela).
// O prazo da ponte guardado numa resposta: inteiro, de 3 dias até o que a agenda pode marcar (21, e um pouco mais
// quando a reta final estica a volta). Qualquer outra coisa vale como sem ponte.
const PONTE_MAX = 45;
const diasDaPonte = x => (Number.isInteger(x?.[3]) && x[3] >= 3 && x[3] <= PONTE_MAX ? x[3] : 0);
const marcasDe = x => (typeof x?.[4] === "string" ? x[4] : "");
// Com `de` (uma história já feita), continua a partir de uma cópia dela, sem mexer no original.
function historia(rodadas, de) {
  const h = de ? { ultima: new Map(de.ultima), atado: new Set(de.atado), nos: new Set(de.nos), oncas: new Set(de.oncas), enc: new Set(de.enc), apostas: [...de.apostas], maior: de.maior, faixa: de.faixa }
    : { ultima: new Map(), atado: new Set(), nos: new Set(), oncas: new Set(), enc: new Set(), apostas: [], maior: 0, faixa: 0 };
  for (const r of rodadas ?? []) for (const x of Array.isArray(r?.resp) ? r.resp : []) {
    if (!Array.isArray(x) || typeof x[0] !== "string") continue;
    const [id, ok, certeza] = x, dias = diasDaPonte(x), m = marcasDe(x);
    h.ultima.set(id, ok);
    if (typeof certeza === "boolean") h.apostas.push([certeza, ok === "certo"]);
    if (ok === "erro" && certeza === true) { h.atado.add(id); h.nos.delete(id); }
    if (m.includes("n")) { h.atado.delete(id); h.nos.add(id); }
    if (m.includes("o")) h.oncas.add(id);
    if (m.includes("x")) h.enc.add(id);
    if (dias > h.maior) h.maior = dias;
  }
  h.faixa = R().faixa(h.maior);
  return h;
}
// A mira: depois de 12 apostas, o que as últimas 30 mostram, sempre em contagem. Lado com menos de 4 não aparece.
// Devolve { certeza: [acertos, apostas] | null, duvida: [...] | null }, ou null.
function mira(apostas) {
  if (!Array.isArray(apostas) || apostas.length < 12) return null;
  const ult = apostas.slice(-30), lado = c => { const l = ult.filter(a => a[0] === c); return l.length >= 4 ? [l.filter(a => a[1]).length, l.length] : null; };
  const certeza = lado(true), duvida = lado(false);
  return certeza || duvida ? { certeza, duvida } : null;
}
// Um acontecimento especial por reação, nesta ordem: a onça que cai, o nó desfeito, a primeira ponte de uma faixa,
// "dessa vez você acertou" e a ponte comum (de 7 dias ou mais; a de 3 dias só aparece no resumo do fim).
function acontecimento({ derrubou, no, dias, primeira, vez }) {
  return derrubou ? "onca" : no ? "no" : dias > 0 && primeira ? "ponte1" : vez ? "vez" : dias >= 7 ? "ponte" : null;
}
// As linhas do fim da rodada: no máximo quatro, com os pontos por último. `cands`: [{ p, l }], em que `p` é a
// prioridade (menor primeiro) e `l` a linha; no empate, vale a ordem em que vieram.
const LINHAS_DO_FIM = 4;
function quatro(cands, pontos) {
  const l = cands.map((c, i) => ({ ...c, i })).sort((a, b) => a.p - b.p || a.i - b.i).slice(0, LINHAS_DO_FIM - (pontos ? 1 : 0)).map(c => c.l);
  return pontos ? [...l, pontos] : l;
}
// A carta foi errada na última vez: no jogo (o registro das rodadas) ou, sem resposta no jogo depois disso, fora dele.
// `e` é o estado guardado da carta (ou nada) e `h`, a história.
function escapou(c, e, h) {
  const fora = c.t === "questao" && c.ult?.d ? c.ult : null;
  if (!e?.u) return !!fora && fora.r !== "certa";
  if (fora && fora.d >= diaDe(e.u)) return fora.r !== "certa";                   // a resposta de fora é a mais nova: vale ela
  return h.ultima.get(c.id) === "erro";
}
// A encruzilhada: quando a rodada traz dois duelos ou mais da mesma família, a reação do último deles (contando as
// segundas chances) mostra as duas frases, lado a lado. Aparece na primeira vez que a família se completa numa rodada;
// depois, só quando houve erro nela na rodada. `it` já tem a resposta. Devolve { lados: [[opção, frase], ...] } e anota
// a marca "x" na resposta da carta, em `r.resp`; ou null. `enc`: as cartas em cuja reação ela já apareceu.
// `vivo(x)`: a carta ainda vale na rodada (a que foi respondida em outro lugar depois do começo é pulada, e não se espera por ela).
function cruza(r, it, { porId, fams, porFam, enc, vivo }) {
  const c = porId[it.id]; if (c?.t !== "duelo" || !c.fam) return null;
  const k = famDe(c), lados = fams?.[k];
  if (!lados || c.o.some(o => typeof lados[o] !== "string")) return null;
  const itens = r.fila.filter(x => { const y = porId[x.id]; return y?.t === "duelo" && y.fam && famDe(y) === k && (x.r || !vivo || vivo(x)); });
  if (itens.filter(x => !x.volta).length < 2 || itens.some(x => !x.r)) return null;
  if (!itens.some(x => x.r[0] === "erro") && (porFam?.[k] || []).some(d => enc.has(d.id))) return null;
  const e = r.resp.findLast(x => x?.[0] === c.id);
  if (e) { e[3] ??= 0; e[4] = (e[4] || "") + "x"; }
  return { lados: Object.keys(lados).map(o => [o, lados[o]]) };
}
const diaDe = u => { const t = Date.parse(u); return Number.isFinite(t) ? R().dia(new Date(t)) : ""; };
const famDe = c => c.tema + "/" + c.fam;
// O que o jogo já viveu: as rodadas fechadas e a aberta. A história das fechadas (`J.passado`) só é refeita quando o
// que está guardado muda (`recebe`) ou uma rodada fecha; a da aberta entra por cima, a cada consulta.
function vivido() {
  J.passado ||= historia(J.dados.historico?.() ?? []);
  const r = J.rodada;
  return r && !J.dados.rodadaFechada?.(r.chave, r.d) ? historia([r], J.passado) : J.passado;
}

/* ---------- troca de tela, toque e teclado ---------- */
function mostra(tela, html) {
  J.aoSair?.(); J.aoSair = null;
  J.passo++; J.tela = tela; J.teclas = null;
  J.app.innerHTML = html;
  marca(); scrollTo(0, 0);
}
const marca = () => { J.desde = performance.now(); };
const cedo = () => performance.now() - J.desde < PAUSA;
// Todo botão passa por aqui: toque que chega cedo demais, ou depois que a tela mudou, não vale.
function toque(el, fn) {
  const p = J.passo;
  el?.addEventListener("click", ev => { if (p === J.passo && !cedo()) fn(ev); });
}
// Só roda se a tela ainda for a mesma.
function depois(ms, fn) { const p = J.passo; setTimeout(() => { if (p === J.passo) fn(); }, ms); }
function foco(el) { el?.focus({ preventScroll: true }); }
// A altura da tela à vista. Fora do navegador (nos testes de jornada) não há tela: a conta segue com um número grande.
const altoDaTela = () => globalThis.innerHeight || 1e6;
// Rola até o fim da página. O pé preso embaixo já está sempre à vista, e pedir para rolar até ele não rola nada.
function aoFim() { scrollTo({ top: document.documentElement.scrollHeight, behavior: J.calmo ? "auto" : "smooth" }); }
function tecla(ev) {
  if (!J || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  if (ev.target.closest?.("textarea,input,select")) return; // quem digita num campo não comanda o jogo
  if (ev.key === "Enter") {
    if (ev.target.closest?.("button,a")) return; // o botão em foco já responde ao Enter
    const b = $("[data-enter]"); if (b) { ev.preventDefault(); b.click(); }
    return;
  }
  J.teclas?.(ev.key.toLowerCase(), ev);
}
// "1" a "5" ou "a" a "e" viram o índice da opção; fora disso, -1.
function indice(k, n) {
  const i = /^[1-9]$/.test(k) ? +k - 1 : k.length === 1 ? LETRAS.toLowerCase().indexOf(k) : -1;
  return i >= 0 && i < n ? i : -1;
}

/* ---------- enfeites da reação ---------- */
function respingo(el, cores, n = 16, forca = 110) {
  if (J.calmo || !el) return;
  const r = el.getBoundingClientRect();
  for (let i = 0; i < n; i++) {
    const g = document.createElement("i"), a = Math.PI * 2 * i / n + Math.random() * .5, d = forca * (.5 + Math.random() * .7);
    g.className = "gota";
    g.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px;background:${cores[i % cores.length]};--t:${7 + Math.random() * 10}px;--x:${Math.cos(a) * d * 1.3}px;--y:${Math.sin(a) * d + 30}px;--r:${Math.random() * 300}deg`;
    document.body.append(g); setTimeout(() => g.remove(), 900);
  }
}
// Vibração curta, só nos prêmios raros (território conquistado, onça caída, cume). Nunca no erro nem no acerto comum.
// Sem toque na página ainda (cena que abre sozinha), o navegador recusaria e reclamaria no console: nem pede.
function vibra() {
  if (J.calmo) return;
  try { const n = globalThis.navigator; if (n.userActivation?.hasBeenActive !== false) n.vibrate?.([20, 60, 20]); } catch { /* aparelho sem vibração */ }
}
// O "+10 m" que sobe do quati da trilha: toda resposta de primeira passada, certa ou errada.
function maisMetros() {
  const tr = $(".trilha"), q = $(".trilha .quati"); if (J.calmo || !tr || !q) return;
  const b = document.createElement("b");
  b.className = "mais"; b.textContent = `+${R().METROS} m`; b.style.left = q.style.left; b.setAttribute("aria-hidden", "true");
  tr.append(b); setTimeout(() => b.remove(), 800);
}
function humor(cls) {
  $(".jogo")?.classList.add("reagiu"); // o alto da carta gruda no alto da tela: a reação se vê mesmo com a página rolada
  const q = $(".trilha .quati"); if (!q) return;
  q.classList.remove("anda", "feliz", "triste", "teima", "fixo"); void q.getBoundingClientRect(); q.classList.add(...cls.split(" "));
}

/* ---------- a linha da rede ---------- */
// "sem-conta" também é o banco recusado no meio do jogo: fica parado até a página reabrir.
// Enquanto o aparelho sem progresso procura o banco, quem fala é a barra de baixo ("Procurando seu progresso.").
// No jogo local (sem `window.claude`: a página no GitHub Pages) não há conta nem banco; o único aviso é o do aparelho
// que não guarda (sem localStorage, bloqueado ou cheio): ali o progresso some ao fechar, e só a cópia o salva.
const textoRede = () => J.local ? (J.dados.guardando?.() === false ? SEM_GUARDA : "") : J.rede === "sem-conta" ? SEM_CONTA : J.procurando ? "" : J.rede === "fora" || J.atrasada ? SEM_REDE : "";
const linhaRede = () => `<p class="rede" id="rede" role="status"${textoRede() ? "" : " hidden"}>${textoRede()}</p>`;
function atualizaRede() {
  const e = J.app.querySelector("#rede"), t = textoRede(); if (!e || e.textContent === t) return;
  e.hidden = !t; e.textContent = t;
}
// Gravação que sobe em um instante não avisa nada; a que fica quatro segundos sem andar, sim.
function vigiaPendentes(n, situ) {
  if (J.procurando && (situ === "ligado" || situ === "sem-conta")) ligou(situ);
  if (situ) J.rede = situ;
  clearTimeout(J.relogioRede);
  if (!n || n < J.pend) J.atrasada = false;
  J.pend = n;
  if (n) J.relogioRede = setTimeout(() => { J.atrasada = J.dados.pendentes() > 0; atualizaRede(); }, 4000);
  atualizaRede();
}

/* ---------- abrir ---------- */
function iniciar(op = {}) {
  const agora = op.agora || (() => new Date());
  let guarda = null; try { guarda = globalThis.localStorage; } catch { /* sem cópia no aparelho */ }
  const usar = nome => globalThis.claude?.use ? globalThis.claude.use(nome) : Promise.resolve(null);
  J = { app: op.raiz, agora, sorte: op.sorte || Math.random, dados: op.dados || TV.dados.criar({ usar, guarda, agora }),
    buscar: op.buscar || (() => fetch("cartas.json", { cache: "no-cache" }).then(r => r.ok ? r.json() : Promise.reject(new Error("cartas " + r.status)))),
    calmo: matchMedia("(prefers-reduced-motion:reduce)").matches,
    base: null, porId: {}, porTema: {}, estados: {}, geral: {}, rede: "ligando", atrasada: false, pend: 0, rodada: null,
    local: false, procurando: false, demorou: false, tela: "", passo: 0, desde: 0, teclas: null, aoSair: null, sel: null, trilha: null, ficou: null, viraDia: 0, ref: null, discAberta: {}, subir: false };
  try { history.scrollRestoration = "manual"; } catch { /* cada tela nasce no alto; a rolagem de antes de recarregar não vale */ }
  // Sem `window.claude`, o jogo é local: o progresso fica só no aparelho, a rodada abre na hora e o banco nem é chamado.
  // Com ele (página no claude.ai, palco e testes com banco falso), vale o caminho do banco, como antes.
  J.local = op.local ?? (!op.dados && !globalThis.claude?.use);
  const guardado = J.dados.abrir();
  recebe(guardado); J.procurando = !J.local && !guardado.tem;
  document.addEventListener("keydown", tecla);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) voltou(); });
  // O instalar.js pergunta aqui antes de recarregar a página para trocar de versão: só com o mapa parado e com tudo
  // guardado no aparelho. Recarregar com progresso só na memória o apagaria.
  TV.podeTrocar = () => ["mapa", "espera", "falha"].includes(J.tela) && !ocupado() && !(J.local && J.dados.guardando?.() === false);
  if (J.local) J.rede = "local";
  else {
    setTimeout(() => { if (J.procurando) ligou(J.dados.situacao?.() === "sem-conta" ? "sem-conta" : "fora"); }, PRAZO_BANCO);
    J.dados.aoPendente(vigiaPendentes);
    Promise.resolve().then(() => J.dados.ligar(aoMudar)).then(r => r, () => "fora").then(ligou);
  }
  carregar();
  return { J, auto, mapa, comecar, seguir, restaurar, acampamento, atual: () => { const r = J.rodada, i = r ? proximo(r) : -1; return i < 0 ? null : r.fila[i]; } };
}
// No jogo local, outra aba do mesmo navegador pode ter jogado enquanto esta ficou para trás (o jogo aberto pela tela
// inicial do iPhone pode guardar à parte do Safari: aí uma não vê a outra, e o caminho é a cópia). Antes de mostrar o
// mapa, de seguir e de aceitar uma resposta, esta aba relê o que a outra guardou: as cartas, o geral e a rodada.
// Devolve true se a rodada desta aba mudou: a carta que está na tela pode não valer mais.
function sincroniza() {
  if (!J.local || !J.base) return false;
  if (J.dados.reler?.()) { recebe(J.dados.abrir()); reconcilia(); }
  const meu = J.rodada, la = J.dados.emCurso(), vale = r => !!r && Array.isArray(r.fila) && typeof r.chave === "string";
  const fechada = r => !!J.dados.rodadaFechada?.(r.chave, r.d), andou = r => r.fila.filter(it => it.r).length;
  if (meu && fechada(meu)) { J.rodada = vale(la) && la.chave !== meu.chave && !fechada(la) ? la : null; J.trilha = null; return true; } // a outra aba fechou esta rodada
  if (!vale(la) || fechada(la)) return false;                                  // nada guardado (ou a gravação falhou): vale a desta aba
  if (!meu) { J.rodada = la; J.trilha = null; return true; }                   // a outra aba começou uma rodada
  if (la.chave !== meu.chave || (andou(la) <= andou(meu) && la.fila.length <= meu.fila.length)) return false;
  J.rodada = la; return true;                                                  // a mesma rodada, mais adiante na outra aba
}
// A página voltou a ser vista: o mapa se refaz; a carta aberta só se refaz se deixou de valer (a outra aba andou, ou
// o dia virou com ela aberta).
function voltou() {
  if (!J.base) return;
  const mudou = sincroniza();
  if (J.tela === "mapa") { if (!ocupado()) mapa({ manter: true }); return; }
  if (J.tela !== "carta") return;
  if (!J.rodada || J.rodada.d !== hoje()) return mapa();
  if (mudou) seguir();
}
// Guarda cópias: o que vem de TV.dados não é mexido aqui.
// Liberar um tema tem volta. O banco só soma em `liberados`, então a volta fica em `toques`: o último toque de cada
// tema, "<instante>+" (liberou) ou "<instante>-" (desfez); na junção vale o texto maior, que é o toque mais novo.
// Dado antigo, sem `toques`, vale como está. Daqui para baixo, `J.geral.liberados` já vem sem os desfeitos.
function recebe({ estados, geral }) {
  const obj = x => x && typeof x === "object" && !Array.isArray(x) ? { ...x } : {};
  const toques = obj(geral?.toques), liberados = obj(geral?.liberados);
  for (const id of Object.keys(liberados)) if (desfeito(toques[id])) delete liberados[id];
  J.estados = { ...estados };
  J.passado = null; // o guardado mudou: a história das rodadas fechadas é relida na próxima consulta
  J.geral = { ...geral, liberados, toques, conquistas: obj(geral?.conquistas), dias: obj(geral?.dias) };
}
const desfeito = t => typeof t === "string" && t.endsWith("-");
// O toque novo é sempre maior que o anterior do mesmo tema, mesmo que o relógio do aparelho tenha andado para trás.
function novoToque(id, sinal) {
  const antes = Date.parse(String(J.geral.toques[id] ?? "").slice(0, -1)), t = Math.max(J.agora().getTime(), Number.isFinite(antes) ? antes + 1 : 0);
  return (J.geral.toques[id] = new Date(t).toISOString() + sinal);
}
function aoMudar(novo) {
  recebe(novo);
  if (J.procurando && J.dados.situacao?.() === "ligado") { J.procurando = J.demorou = false; J.rede = "ligado"; } // o banco respondeu
  if (!J.base) return;
  reconcilia();
  if (J.tela === "mapa") mapa({ manter: true });
}
// Aparelho sem nada guardado e banco que não responde: jogar às cegas repete cartas e derruba níveis que o banco
// conhece. O mapa continua procurando e oferece "Jogar assim mesmo"; se o banco responder antes, segue normal.
function ligou(resultado) {
  const procurava = J.procurando;
  J.rede = resultado;
  if (procurava && resultado === "fora") J.demorou = true; else J.procurando = J.demorou = false;
  if (J.base) reconcilia();
  if (procurava && J.tela === "mapa") mapa({ manter: true }); else atualizaRede();
}
async function carregar() {
  telaEspera();
  const p = J.passo;
  let base = null;
  try { base = confere(await J.buscar()); } catch { /* sem cartas: a tela diz */ }
  if (p !== J.passo) return;
  if (!base) return telaFalha();
  J.base = base;
  J.porId = Object.fromEntries(base.cartas.map(c => [c.id, c]));
  J.cartasMap = new Map(base.cartas.map(c => [c.id, c]));
  J.porTema = {};
  for (const c of base.cartas) (J.porTema[c.tema] ||= []).push(c);
  J.porFam = {}; // os duelos de cada família, pela chave "tema/fam" (a mesma das frases, em `fams`)
  for (const c of base.cartas) if (c.t === "duelo" && c.fam) (J.porFam[famDe(c)] ||= []).push(c);
  abrirJogo();
}
// A placa de uma família fica fincada com dois duelos ou mais, todos firmes (a mesma conta no fim da rodada e no acampamento).
const famFirme = k => (J.porFam[k] || []).length > 1 && J.porFam[k].every(c => (J.estados[c.id]?.v ?? 0) >= R().FIRME);
const nomeFam = k => { const l = J.base.fams?.[k]; return (l ? Object.keys(l) : J.porFam[k]?.[0]?.o || []).join(" e "); };
function confere(b) {
  if (!b || !Array.isArray(b.discs) || !Array.isArray(b.temas) || !Array.isArray(b.cartas)) throw new Error("cartas.json fora do contrato");
  return b;
}
function telaEspera() {
  const per = periodo();
  mostra("espera", `<header class="cena ${per}">${TV.cena(per)}<div class="col"><h1>Trilha da Vaga</h1></div></header><div class="col aviso"><p id="esp" role="status"></p></div>`);
  depois(700, () => { $("#esp").textContent = "Abrindo a trilha…"; });
}
function telaFalha() {
  const per = periodo();
  mostra("falha", `<header class="cena ${per}">${TV.cena(per)}<div class="col"><h1>Trilha da Vaga</h1></div></header>
<div class="col aviso"><h2 tabindex="-1" id="tit">As cartas não chegaram</h2><p role="status">Pode ser a conexão. Seu progresso continua guardado.</p><button class="bt" id="denovo" data-enter>Tentar de novo</button></div>`);
  toque($("#denovo"), carregar); foco($("#tit"));
}
// Erro mais novo na wiki derruba a carta: quem diz quais é a regra; aqui só se grava.
function reconcilia() {
  const mudou = R().reconciliar(J.base.cartas, J.estados, hoje(), J.base.temas, J.geral) || {};
  for (const [id, e] of Object.entries(mudou)) guarda(id, e);
}
// Rodada pela metade: no mesmo dia continua da mesma carta; de outro dia, fecha com o que foi respondido.
function abrirJogo() {
  reconcilia();
  const r = J.dados.emCurso();
  if (r && Array.isArray(r.fila)) { J.rodada = r; if (r.d === hoje()) return seguir(); }
  const c = fechaVelha() || cumeDevido();
  c ? cume(c, () => mapa()) : mapa();
}
// A rodada de outro dia não continua: fecha com o que foi respondido. O mapa diz, numa linha, o que ficou dela;
// devolve o cume alcançado nela, se houve, para a cena aparecer.
function fechaVelha() {
  if (!J.rodada || J.rodada.d === hoje()) return null;
  const res = fechar(); if (!res) return null;
  J.ficou = { d: res.r.d, feitas: res.r.feitas, subiu: res.subiu };
  return res.cume;
}
// `geral.cume` guarda, em seis algarismos, a altitude do cume mais alto cuja cena foi vista até o fim. Cena que a pessoa
// não chegou a ver (fechou a página no meio) volta na abertura seguinte. Dado antigo, sem o campo, não mostra nada.
const seis = v => String(Math.max(0, Math.round(v))).padStart(6, "0");
function cumeVisto() { const v = J.geral.cume; return typeof v === "string" && /^\d{6,}$/.test(v) ? +v : null; }
function cumeDevido() { const v = cumeVisto(); return v == null ? null : R().cumePassado(v, alt()); }
function anotaCume(v) {
  if ((cumeVisto() ?? -1) >= v) return;
  J.geral.cume = seis(v); J.dados.gravarGeral({ cume: seis(v) });
}
function linhaFicou() {
  const f = J.ficou; if (!f) return "";
  const de = R().entre(f.d, hoje()) === 1 ? "de ontem" : "de " + curta(f.d);
  return `<p class="rede ficou" role="status">${f.feitas === 1 ? "Ficou 1 carta respondida" : `Ficaram ${f.feitas} cartas respondidas`} da rodada ${de}: +${mt(f.subiu)}, já na sua altitude.</p>`;
}

/* ---------- mapa ---------- */
function territorios() {
  const c = contexto();
  return Object.fromEntries(J.base.temas.map(t => [t.id, R().territorio(t, c)]));
}
// O dia da conquista fica guardado: é o que separa "em disputa" de "em risco" depois.
function anotaConquistas(terr) {
  const novas = {};
  for (const [id, t] of Object.entries(terr)) if (t.estado === "conquistado" && !J.geral.conquistas[id]) novas[id] = hoje();
  if (!Object.keys(novas).length) return;
  Object.assign(J.geral.conquistas, novas); J.dados.gravarGeral({ conquistas: novas });
}
function agenda(id) {
  const h = hoje(); let novas = 0, venc = 0, prox = null;
  for (const c of J.porTema[id] || []) {
    const e = R().virtual(c, J.estados[c.id] ?? null);
    if (!e) novas++; else if (e.q && e.q <= h) venc++; else if (e.q && (!prox || e.q < prox)) prox = e.q;
  }
  return { novas, venc, prox };
}
// Frente é o tema de onde as cartas novas saem agora (até três por vez); quem escolhe é a regra.
const frentes = () => R().frentes ? R().frentes(contexto()) : [];
function textoAgenda({ novas, venc, prox }, frente) {
  const p = [];
  if (venc) p.push(s(venc, "carta para hoje", "cartas para hoje"));
  if (novas) p.push(frente ? s(novas, "carta nova", "cartas novas") : s(novas, "carta nova espera a vez", "cartas novas esperam a vez"));
  if (prox) p.push(`próxima volta ${quando(prox)}`);
  return (p.length ? frase(p.join("; ")) : "Nenhuma volta marcada.") + (frente ? " Frente aberta: as cartas novas saem daqui." : "");
}
// O que o toque num território mostra: título, texto e, na mata, se dá para liberar.
function infoTema(tema, t, frente) {
  const n = (J.porTema[tema.id] || []).length, firmes = `${t.firmes} de ${s(t.total, "carta firme", "cartas firmes")}`;
  if (t.estado === "mata") return n
    ? { texto: `Na mata: ${s(n, "carta espera", "cartas esperam")} você estudar este tema.`, liberar: true }
    : { texto: "Na mata. As cartas chegam quando você estudar este tema e salvar questões dele." };
  const desfazer = podeDesfazer(tema.id);
  if (!n) return { texto: "Liberado, ainda sem carta. Elas chegam quando você salvar questões deste tema.", desfazer };
  const ag = textoAgenda(agenda(tema.id), frente);
  if (t.estado === "conquistado") return { texto: `Conquistado: ${firmes}. ${ag}` };
  if (t.estado === "risco") return { texto: `Em risco: ${firmes}${t.atrasadas ? `, ${s(t.atrasadas, "atrasada", "atrasadas")}` : ""}. ${ag}` };
  const pv = R().previsao(J.porTema[tema.id], paraPrever()), vistas = jogadas(tema.id);
  return { texto: `Em disputa, ${ESTAGIO[estagio(t, vistas)]}: ${vistas} de ${s(t.total, "carta vista", "cartas vistas")}, ${s(t.firmes, "firme", "firmes")}. ${t.poucas ? "Com poucas cartas, dá para jogar, mas não para conquistar." : "Conquista com 80% firmes."} ${ag}`, previsao: pv.dia ? aPartir(pv) : "", desfazer };
}
// A previsão começa no primeiro dia em que ainda dá para jogar: depois da rodada a mais (a quarta), é amanhã.
const paraPrever = () => { const c = contexto(); return (J.geral.dias[c.hoje] || 0) > R().RODADAS_DIA ? { ...c, hoje: R().soma(c.hoje, 1) } : c; };
// A previsão honesta: o primeiro dia em que alguma carta pode ficar firme, se as voltas que faltam forem acertos.
function aPartir({ dia, n }) {
  const podem = `${s(n, "carta pode", "cartas podem")} ficar ${n === 1 ? "firme" : "firmes"}.`, k = R().entre(hoje(), dia);
  return k <= 0 ? `Hoje, ${podem}` : `A partir de ${k === 1 ? "amanhã" : curta(dia)}, ${podem}`;
}
// Liberar por engano tem volta enquanto nenhuma carta do tema foi jogada nem está na rodada aberta.
function podeDesfazer(id) {
  const tema = J.base.temas.find(t => t.id === id);
  if (!tema || tema.estudado || !J.geral.liberados[id]) return false;
  return !(J.porTema[id] || []).some(c => J.estados[c.id]) && !(J.rodada?.fila || []).some(it => J.porId[it.id]?.tema === id);
}
// O hexágono mostra o estágio do território, não um número: trilha fechada (nenhuma carta respondida), trilha aberta,
// clareira (uma carta firme ou mais), acampamento (metade ou mais) e, só na conquista, a bandeira. O número fica no
// cartão do toque, na lista pelo nome e no nome acessível.
const ESTAGIO = { fechada: "trilha fechada", aberta: "trilha aberta", clareira: "clareira", acampamento: "acampamento" };
const jogadas = id => (J.porTema[id] || []).filter(c => J.estados[c.id]).length;
const desenho = e => e === "mata" || e === "fechada" ? TV.ARV : e === "bandeira" ? TV.BAND : e === "risco" ? '<span class="t sinal">!</span>'
  : e === "aberta" ? TV.TRILHA : e === "clareira" ? TV.CLAREIRA : TV.TENDA;
// A trilha do território em disputa: pedras pela beira, como nas outras trilhas do jogo, duas a mais a cada marco de cartas
// diferentes já respondidas (regras.js, `marcos`) e, no nono marco, fecha a volta. Não anda para trás.
const TRILHA_CHEIA = 9, CAMINHO = "M17 43L6 36.500V13.500L22 4.500L38 13.500V36.500L22 45.500";
const trilhaDoTema = (m, nova = "") => { if (!m) return ""; const d = `pathLength="${TRILHA_CHEIA}" stroke-dasharray="${".01 .49 ".repeat(2 * Math.min(m, TRILHA_CHEIA))}.01 99" d="${CAMINHO}"`; return `<svg class="tr${nova}" viewBox="0 0 44 50" aria-hidden="true"><path class="b" ${d}/><path ${d}/></svg>`; };
function hex(tema, t, novo, frente) {
  const k = { mata: "", disputa: "d", conquistado: "c", risco: "r" }[t.estado] ?? "", pct = Math.round(t.pct || 0), vistas = jogadas(tema.id), e = estagio(t, vistas);
  const fundo = k === "d" ? ` style="background-image:linear-gradient(150deg,rgba(255,255,255,.28),transparent 48%),linear-gradient(to top,var(--agua) ${pct}%,#55aa9b ${pct}%)"` : "";
  const estado = { mata: "na mata", disputa: "em disputa", conquistado: "conquistado", risco: "em risco" }[t.estado] || "";
  return `<button class="hx ${k}${novo ? " novo" : ""}${frente ? " frente" : ""}" data-id="${esc(tema.id)}" aria-label="${esc(tema.curto || tema.nome)}: ${estado}${ESTAGIO[e] ? `, ${ESTAGIO[e]}` : ""}${k === "d" && t.total ? `, ${pct}% das cartas firmes` : ""}${frente ? ", frente aberta" : ""}"${fundo}>${k === "d" ? trilhaDoTema(R().marcos(vistas)) : ""}${desenho(e)}${frente ? '<i class="pg"></i>' : ""}</button>`;
}
function filas(temas, terr, novos, abertas) {
  const f = []; let i = 0, n = 7;
  while (i < temas.length) { f.push(temas.slice(i, i + n)); i += n; n = n === 7 ? 6 : 7; }
  return f.map(l => `<div class="fila">${l.map(t => hex(t, terr[t.id], novos.includes(t.id), abertas.includes(t.id))).join("")}</div>`).join("");
}
// Disciplina com todos os temas na mata vira uma linha, que abre no toque: lá dentro, liberar tema funciona igual.
function regioes(terr, novos, abertas) {
  const cor = ["#0b3a2d", "#124d3c"];
  return J.base.discs.map((d, i) => {
    const temas = J.base.temas.filter(t => t.disc === d.id), mata = temas.length > 0 && temas.every(t => terr[t.id].estado === "mata");
    const cab = `<h2>${esc(d.nome)}</h2><small>${s(d.questoes, "questão", "questões")} na prova${mata ? `, ${s(temas.length, "tema", "temas")} na mata` : ""}</small>`, f = filas(temas, terr, novos, abertas);
    return `${i ? TV.onda(cor[(i - 1) % 2], cor[i % 2]) : ""}<section class="reg" style="background:${cor[i % 2]}"><div class="col">${mata ? `<details class="disc" data-disc="${esc(d.id)}"${J.discAberta[d.id] ? " open" : ""}><summary>${cab}</summary>${f}</details>` : cab + f}</div></section>`;
  }).join("");
}
// Quem leva a um território (a lista pelo nome, a conquista, a linha do fim da rodada) abre antes a disciplina dele.
function vaiAo(id, terr, abertas) {
  const h = $(`.hx[data-id="${CSS.escape(id)}"]`); if (!h) return null;
  const d = h.closest("details"); if (d && !d.open) { d.open = true; J.discAberta[d.dataset.disc] = true; }
  h.scrollIntoView({ block: "center" });
  if (terr) { escolhe(id, terr, abertas); aVista(h); }
  return h;
}
function prazoDaProva() {
  const n = R().entre(hoje(), R().PROVA);
  return n > 1 ? `Faltam ${n} dias para a prova` : n === 1 ? "Falta 1 dia para a prova" : n === 0 ? "Hoje é o dia da prova" : `A prova foi em ${curta(R().PROVA)}`;
}
function proximaVolta() {
  for (let d = R().soma(hoje(), 1); d <= R().ULTIMO; d = R().soma(d, 1)) { const n = R().voltam(J.estados, d, J.base.cartas); if (n) return { d, n }; }
  return null;
}
// O que a barra de baixo diz e oferece agora. Botão só existe quando leva a alguma carta.
function situacao(terr) {
  const h = hoje(), r = J.rodada, lema = "Apenas faça.";
  if (r) { const i = proximo(r), L = lugar(r, i); return { lema, botao: i < 0 ? "Ver o fim da rodada" : `Continuar, ${L.volta ? "segunda chance" : "carta"} ${L.n} de ${L.de}`, vai: continuar }; }
  if (h === R().PROVA) return { lema: "Hoje a subida é lá." };
  if (h > R().PROVA) return { lema: `A prova foi em ${curta(R().PROVA)}.`, sub: "A trilha fica aqui, com tudo o que você subiu." };
  if (J.procurando) return !J.demorou ? { lema: "Procurando seu progresso." }
    : { lema: "Procurando seu progresso.", sub: "A conexão não respondeu. Se você já jogou em outro aparelho, é melhor esperar.", botao: "Jogar assim mesmo", discreto: true, vai: () => { J.procurando = J.demorou = false; comecar(); } };
  const previa = R().montarRodada({ ...contexto(), sorte: () => .5 }), n = previa.itens.length, feitas = J.geral.dias[h] || 0;
  const amanha = R().voltam(J.estados, R().soma(h, 1), J.base.cartas), mata = Object.values(terr).some(t => t.estado === "mata");
  // depois da terceira, no máximo uma a mais, e só com carta vencida: o acúmulo não vira convite para continuar
  if (feitas >= R().RODADAS_DIA) return previa.vencidas > 0 && n && feitas === R().RODADAS_DIA
    ? { lema: "Chega por hoje. A montanha fica aí.", botao: "Mais uma rodada", discreto: true, vai: comecar }
    : { lema: "Chega por hoje. A montanha fica aí.", sub: amanha ? `Amanhã ${s(amanha, "carta volta", "cartas voltam")}.` : "" };
  if (n) return { lema: alt() ? lema : "Toque em Subir e responda às cartas.", botao: `Subir, uns ${s(Math.max(1, Math.round(R().duracao(previa.itens, J.cartasMap) / 60)), "minuto", "minutos")}`, vai: comecar, subir: true };
  if (!R().liberados(J.base.temas, J.geral).size) return { lema: "Nenhum tema liberado ainda.", sub: "Toque num território da mata que você já estudou." };
  const pv = proximaVolta();
  return { lema: feitas ? "Nada mais vence hoje." : "Nada vence hoje.",
    sub: (pv ? `${frase(`${s(pv.n, "carta volta", "cartas voltam")} ${quando(pv.d)}`)}` : "Nenhuma volta marcada.") + (mata ? " Estudou tema novo? Toque nele na mata." : "") };
}
const htmlLema = sit => `<p class="lema">${esc(sit.lema)}</p>${sit.sub ? `<p class="lema sub">${esc(sit.sub)}</p>` : ""}`;
// O que pede atenção, numa linha: os temas em risco e quantas cartas voltam amanhã. Informa; não cobra.
function linhaAtencao(terr) {
  const risco = J.base.temas.filter(t => terr[t.id].estado === "risco").map(t => t.curto || t.nome);
  const amanha = R().soma(hoje(), 1), am = hoje() < R().ULTIMO ? R().voltam(J.estados, amanha, J.base.cartas) : 0, p = [];
  const pv = hoje() < R().PROVA ? R().previsao(J.base.cartas, paraPrever()) : { porDia: {} }, firmam = pv.porDia[amanha] || 0;
  if (risco.length) p.push(`Em risco: ${risco.slice(0, 4).join(", ")}${risco.length > 4 ? ` e mais ${risco.length - 4}` : ""}.`);
  if (am) p.push(`Amanhã ${s(am, "carta volta", "cartas voltam")}${firmam ? `; ${s(firmam, "pode ficar firme", "podem ficar firmes")}` : ""}.`);
  // sem nenhuma carta firme ainda, o mapa diz a primeira data possível
  if (pv.dia && !(am && firmam && pv.dia === amanha) && !Object.values(terr).some(t => t.firmes)) p.push(aPartir(pv));
  return p.length ? `<p class="atencao">${esc(p.join(" "))}</p>` : "";
}
// Os temas liberados, pelo nome: a lista abre e fecha, e o toque num nome leva ao território dele.
function listaTemas(terr) {
  const nome = { disputa: "em disputa", conquistado: "conquistado", risco: "em risco" };
  const l = J.base.temas.filter(t => terr[t.id].estado !== "mata");
  if (!l.length) return "";
  return `<details class="temas" id="temas"${J.listaAberta ? " open" : ""}><summary>${s(l.length, "tema liberado", "temas liberados")}, pelo nome</summary><ul>${l.map(t => { const x = terr[t.id]; return `<li><button class="tl" data-tema="${esc(t.id)}"><b>${esc(t.curto || t.nome)}</b><span>${nome[x.estado]}${x.total ? `, ${Math.round(x.pct)}%` : ""}</span></button></li>`; }).join("")}</ul></details>`;
}
function mapa(op = {}) {
  sincroniza(); // a outra aba pode ter jogado, aberto ou fechado uma rodada
  const c = fechaVelha(); // a rodada de ontem não continua
  if (c) return cume(c, () => mapa());
  const per = periodo(), terr = territorios(), a = alt(), novos = op.novos || [], y = op.manter ? scrollY : 0;
  const foiFoco = document.activeElement, emFoco = foiFoco?.dataset?.id ? `.hx[data-id="${CSS.escape(foiFoco.dataset.id)}"]` : foiFoco?.id ? "#" + CSS.escape(foiFoco.id) : "#tit";
  anotaConquistas(terr);
  const abertas = frentes(), sit = situacao(terr), n = k => Object.values(terr).filter(t => t.estado === k).length, desde = J.desde;
  mostra("mapa", `<header class="cena ${per} toca-quati">${TV.cena(per)}<div class="voo">${TV.tucano()}</div><div class="col"><h1 tabindex="-1" id="tit">Trilha da Vaga</h1><p>${prazoDaProva()}</p></div></header>${linhaRede()}${linhaFicou()}
<div class="col subida"><div class="rotulo">Altitude: o que você já subiu</div>${TV.faixa(a)}<div class="altura"><b class="t">${mt(a)}</b><span><b>${falta(a)}</b>Cada carta respondida sobe ${R().METROS} m, certa ou errada.</span></div><button class="bt2 camp" id="camp">${TV.TENDA}${nomeDoAcampamento()}</button></div>
<div class="col"><div class="rotulo terr">Território: o que ficou firme</div><div class="conta"><span><i style="background:var(--espuma)"></i>${s(n("conquistado"), "conquistado", "conquistados")}</span><span><i style="background:var(--agua)"></i>${n("disputa")} em disputa</span><span><i style="background:var(--terra)"></i>${n("risco")} em risco</span><span><i style="background:radial-gradient(#185641 52%,#5aa892 54%)"></i>${n("mata")} na mata</span>${abertas.length ? `<span><i class="pingo"></i>${s(abertas.length, "frente aberta", "frentes abertas")}</span>` : ""}</div>${linhaAtencao(terr)}${listaTemas(terr)}</div>
${regioes(terr, novos, abertas)}${htmlGuarda()}
<div class="barra">${MATO}<div class="col"><div id="info" role="status">${htmlLema(sit)}</div>${sit.botao ? `<button class="bt${sit.discreto ? " claro" : ""}" id="jogar" data-enter>${esc(sit.botao)}</button>` : ""}</div></div>`);
  J.subir = !!sit.subir;
  toque($("#jogar"), sit.vai);
  toque($("#camp"), acampamento);
  ligaGuarda();
  // o quati da cena responde ao dedo com um pulo. Não é botão: fica fora do teclado e da leitura de tela
  const qc = $(".cena .quati");
  if (qc && !J.calmo) $(".cena .salto")?.addEventListener("click", ev => {
    const g = ev.currentTarget; if (g.classList.contains("pula")) return;
    const p = J.passo; qc.classList.remove("olha"); qc.classList.add("feliz"); g.classList.add("pula");
    setTimeout(() => { if (p === J.passo) { qc.classList.remove("feliz"); qc.classList.add("olha"); g.classList.remove("pula"); } }, 1300);
  });
  $$("details.disc").forEach(d => d.addEventListener("toggle", () => { J.discAberta[d.dataset.disc] = d.open; }));
  $$(".hx").forEach(b => toque(b, () => { escolhe(b.dataset.id, terr, abertas); aVista(b); }));
  $("#temas")?.addEventListener("toggle", ev => { J.listaAberta = ev.target.open; });
  $$(".tl").forEach(b => toque(b, () => foco(vaiAo(b.dataset.tema, terr, abertas))));
  if (op.manter) { J.desde = desde; scrollTo(0, y); if (J.sel) escolhe(J.sel, terr, abertas); foco($(emFoco) || $("#tit")); }
  else { J.sel = null; foco($("#tit")); }
  if (novos.length) festeja(novos[0], op.saiu);
  else if (op.ir) foco(vaiAo(op.ir, terr, abertas));
  // aberto na virada do dia: o prazo, as cartas de hoje e o botão mudam sem esperar um toque
  clearTimeout(J.viraDia);
  const ag = J.agora(), meiaNoite = new Date(ag.getFullYear(), ag.getMonth(), ag.getDate() + 1).getTime() - ag.getTime() + 1500;
  J.viraDia = setTimeout(() => { if (J.tela === "mapa" && !ocupado()) mapa({ manter: true }); }, meiaNoite);
  // o instalar.js escuta: versão nova que esperava o fim da rodada entra agora (não em cima da festa de uma conquista)
  if (!novos.length) { try { document.dispatchEvent(new Event("tv:mapa")); } catch { /* sem eventos: a troca fica para a próxima volta à página */ } }
}
/* ---------- "Seu progresso": a cópia de segurança do jogo local ---------- */
const SEMANA = 7 * 864e5;
// A caixa de restaurar aberta (texto colado, arquivo escolhido) não é desmanchada por um redesenho do mapa.
function ocupado() { const c = J.app.querySelector("#g-caixa"); return !!c && !c.hidden; }
// Lembra da cópia sem cobrar: só se a última tem mais de uma semana e houve resposta depois dela.
function lembrete() {
  const us = Object.values(J.estados).map(e => Date.parse(e?.u)).filter(Number.isFinite); if (!us.length) return "";
  const agora = J.agora().getTime(), copia = Date.parse(J.geral.copia);
  if (Number.isFinite(copia)) return agora - copia > SEMANA && Math.max(...us) > copia ? "A última cópia guardada tem mais de uma semana." : "";
  return agora - Math.min(...us) > SEMANA ? "Você ainda não guardou uma cópia." : "";
}
function htmlGuarda() {
  if (!J.local) return "";
  const l = lembrete(), vazio = !Object.keys(J.estados).length;
  const feito = /^\d{4}-\d{2}-\d{2}$/.test(J.base?.gerado ?? "") ? `<p class="versao">Cartas de ${curta(J.base.gerado)}.</p>` : "";
  return `<section class="guarda" aria-labelledby="g-tit"><div class="col"><h2 id="g-tit" tabindex="-1">Seu progresso</h2><p>Fica guardado só neste celular, neste navegador. Uma cópia em arquivo evita perder tudo se o navegador for limpo.</p>
<p>${vazio ? "Já jogou em outro navegador, ou antes de pôr o jogo na tela inicial? O progresso pode ter ficado lá: salve a cópia lá e toque em Restaurar aqui." : "O jogo aberto pelo ícone da tela inicial pode guardar em lugar separado do navegador. Antes de mudar o jeito de abrir, salve a cópia; depois, restaure do outro lado."}</p>${l ? `<p class="lembra">${l}</p>` : ""}
<div class="gbts"><button class="bt2" id="g-copiar">Copiar progresso</button><button class="bt2" id="g-salvar">Salvar em arquivo</button><button class="bt2" id="g-restaurar">Restaurar</button></div>
<p id="g-aviso" role="status"></p><div id="g-caixa" hidden></div>${feito}</div></section>`;
}
function ligaGuarda() {
  if (!J.local || !$("#g-copiar")) return;
  const passo = J.passo, aqui = () => passo === J.passo, aviso = t => { if (aqui()) $("#g-aviso").textContent = t; };
  const caixa = html => { const c = $("#g-caixa"); c.innerHTML = html; c.hidden = false; $(".barra").hidden = true; marca(); };
  const fecha = () => { const c = $("#g-caixa"); c.hidden = true; c.innerHTML = ""; $(".barra").hidden = false; };
  const anota = () => { const t = J.agora().toISOString(); J.geral.copia = t; J.dados.gravarGeral({ copia: t }); $(".lembra")?.remove(); };
  // sem área de transferência ou sem download: o texto aparece para a pessoa copiar à mão
  const aMao = (texto, frase) => {
    caixa(`<label for="g-texto">${frase}</label><textarea id="g-texto" readonly rows="5">${esc(texto)}</textarea><div class="gbts"><button class="bt2" id="g-fechar">Fechar</button></div>`);
    toque($("#g-fechar"), () => { fecha(); foco($("#g-copiar")); });
    const a = $("#g-texto"); a.focus(); a.select();
  };
  toque($("#g-copiar"), async () => {
    const texto = J.dados.exportar(); aviso("");
    try { await globalThis.navigator.clipboard.writeText(texto); } catch { return aqui() && aMao(texto, "Não deu para copiar sozinho. Selecione o texto e copie:"); }
    if (!aqui()) return;
    // copiar ainda não é ter a cópia: o lembrete só sossega quando a pessoa diz que colou e guardou
    caixa(`<p>O texto está copiado, mas ainda não está guardado. Cole num e-mail para você ou numa nota (o texto é longo, e aplicativo de mensagem pode cortar).</p><div class="gbts"><button class="bt2 cheio" id="g-colei">Já colei e guardei</button><button class="bt2" id="g-fechar">Fechar</button></div>`);
    toque($("#g-fechar"), () => { fecha(); foco($("#g-copiar")); });
    toque($("#g-colei"), () => { fecha(); anota(); aviso("Cópia anotada."); foco($("#g-copiar")); });
    foco($("#g-colei"));
  });
  toque($("#g-salvar"), async () => {
    const texto = J.dados.exportar(), nome = `trilha-${hoje()}.txt`, nav = globalThis.navigator; aviso("");
    // Jogo aberto pela tela inicial do iPhone: ali o download leva a página embora. O arquivo sai pela folha de
    // compartilhar do aparelho (salvar em arquivos, e-mail, nuvem); sem ela, o texto aparece para copiar à mão.
    if (nav.standalone) {
      let arq = null, pode = false;
      try { arq = new File([texto], nome, { type: "text/plain" }); pode = !!nav.canShare({ files: [arq] }); } catch { /* sem a folha */ }
      if (!pode) return aMao(texto, "Aqui não dá para baixar arquivo. Selecione o texto e copie:");
      try { await nav.share({ files: [arq] }); }
      catch (e) { return aqui() && (e?.name === "AbortError" ? aviso("Nada foi salvo.") : aMao(texto, "Não deu para salvar o arquivo. Selecione o texto e copie:")); }
      if (!aqui()) return;
      fecha(); anota(); return aviso("Pronto. Confira se o arquivo ficou onde você escolheu.");
    }
    try {
      const url = URL.createObjectURL(new Blob([texto], { type: "text/plain" })), a = document.createElement("a");
      a.href = url; a.download = nome; a.hidden = true; document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 20000);
    } catch { return aMao(texto, "Não deu para salvar o arquivo. Selecione o texto e copie:"); }
    fecha(); anota(); aviso(`O navegador recebeu o arquivo ${nome}. Confira nos downloads.`);
  });
  toque($("#g-restaurar"), () => {
    aviso("");
    caixa(`<label for="g-colar">Cole aqui o texto da cópia</label><textarea id="g-colar" rows="4" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea><input type="file" id="g-arq" accept=".txt,text/plain" hidden>
<div class="gbts"><button class="bt2" id="g-escolher">Escolher o arquivo</button><button class="bt2 cheio" id="g-conferir">Conferir</button><button class="bt2" id="g-fechar">Cancelar</button></div>`);
    const campo = $("#g-colar"), arq = $("#g-arq");
    toque($("#g-fechar"), () => { fecha(); foco($("#g-restaurar")); });
    toque($("#g-escolher"), () => arq.click());
    arq.addEventListener("change", async () => {
      const f = arq.files?.[0]; if (!f) return;
      if (f.size > 5e6) return aviso("Este arquivo não é uma cópia do progresso.");
      try { const texto = await f.text(); if (aqui() && ocupado()) { campo.value = texto; conferir(); } } catch { aviso("Não deu para ler o arquivo."); }
    });
    const conferir = () => {
      const texto = campo.value, r = J.dados.importar(texto, { ensaio: true });
      if (!r.ok) return aviso(r.erro);
      const feita = Number.isFinite(Date.parse(r.feito)) ? ` de ${curta(R().dia(new Date(r.feito)))}` : "";
      const tem = `Cópia${feita}, com ${s(r.cartas, "carta", "cartas")} e ${s(r.rodadas, "rodada", "rodadas")}.`;
      aviso("");
      if (!r.mudou) { caixa(`<p>${tem} Tudo o que está nela já está neste celular.</p><div class="gbts"><button class="bt2" id="g-fechar">Fechar</button></div>`); toque($("#g-fechar"), () => { fecha(); foco($("#g-restaurar")); }); return foco($("#g-fechar")); }
      caixa(`<p>${tem} Restaurar junta a cópia com o que está neste celular. Nada é apagado.</p><div class="gbts"><button class="bt2 cheio" id="g-sim">Restaurar agora</button><button class="bt2" id="g-fechar">Cancelar</button></div>`);
      toque($("#g-fechar"), () => { fecha(); foco($("#g-restaurar")); });
      toque($("#g-sim"), () => {
        const f = restaurar(texto);
        if (f.erro) return aviso(f.erro);
        mapa();
        $("#g-aviso").textContent = f.dito;
        scrollTo(0, document.documentElement.scrollHeight); foco($("#g-tit")); // o fim da página: a barra presa não cobre o aviso
      });
      foco($("#g-sim"));
    };
    toque($("#g-conferir"), conferir);
    foco(campo);
  });
}
// Junta a cópia com o que há aqui e devolve o que dizer. Restaurar na memória não é guardar: se o aparelho não gravou,
// a cópia original continua sendo a única, e a frase diz isso.
function restaurar(texto) {
  const f = J.dados.importar(texto);
  if (!f.ok) return { erro: f.erro };
  recebe(J.dados.abrir()); reconcilia(); J.sel = null;
  adotaCurso(f.curso);
  return { dito: f.guardado === false || J.dados.guardando?.() === false
    ? "Restaurado só na memória: este navegador não guardou. Não apague a cópia."
    : "Progresso restaurado e guardado neste aparelho." };
}
// A rodada pela metade que veio na cópia: entra se aqui não há outra aberta e se ela ainda não foi fechada. De hoje,
// continua; de outro dia, o mapa a fecha com o que foi respondido.
function adotaCurso(c) {
  if (!c || J.rodada || J.dados.emCurso() || J.dados.rodadaFechada?.(c.chave, c.d)) return;
  if (!Array.isArray(c.resp) || !Number.isFinite(c.feitas) || !c.fila.every(it => it && typeof it.id === "string")) return;
  if (!c.resp.every(x => Array.isArray(x) && typeof x[0] === "string" && typeof x[1] === "string")) return; // resposta estragada: a rodada não entra
  J.rodada = c; J.trilha = null; J.dados.gravarEmCurso(c);
}
function escolhe(id, terr, abertas, aviso) {
  const tema = J.base.temas.find(t => t.id === id), b = $(`.hx[data-id="${CSS.escape(id)}"]`);
  if (!tema || !b) { J.sel = null; return; }
  J.sel = id;
  $$(".hx.on").forEach(x => x.classList.remove("on")); b.classList.add("on");
  const inf = aviso ? { texto: aviso } : infoTema(tema, terr[id], abertas.includes(id));
  $("#info").innerHTML = `<div class="info"><b>${esc(tema.curto || tema.nome)}</b><span>${esc(inf.texto)}</span>${inf.previsao ? `<span class="prev">${esc(inf.previsao)}</span>` : ""}${J.subir && !aviso && terr[id].estado !== "mata" ? '<span class="mistura">A rodada mistura os temas da vez.</span>' : ""}${inf.liberar ? '<button class="bt" id="liberar">Já estudei este tema</button>' : inf.desfazer ? '<button class="bt desfaz" id="desfazer">Desfazer: ainda não estudei</button>' : ""}</div>`;
  // a caixa nasce debaixo do dedo: o segundo toque de um toque duplo no território não pode cair no botão
  const t0 = performance.now(), calma = fn => () => { if (performance.now() - t0 >= PAUSA) fn(); };
  toque($("#liberar"), calma(() => liberar(id)));
  toque($("#desfazer"), calma(() => desfazer(id)));
}
// O território escolhido não fica escondido atrás da barra de baixo, que cresce com a caixa.
function aVista(b) {
  const r = b.getBoundingClientRect(), teto = $(".barra").getBoundingClientRect().top - 8;
  if (r.bottom > teto) scrollBy(0, r.bottom - teto);
}
function liberar(id) {
  if (J.geral.liberados[id]) return;
  J.geral.liberados[id] = hoje(); J.dados.gravarGeral({ liberados: { [id]: hoje() }, toques: { [id]: novoToque(id, "+") } });
  refaz(id);
}
function desfazer(id) {
  if (!podeDesfazer(id)) return;
  delete J.geral.liberados[id]; J.dados.gravarGeral({ toques: { [id]: novoToque(id, "-") } });
  refaz(id);
}
function refaz(id) {
  J.sel = id; mapa({ manter: true }); marca(); // o botão novo nasce no lugar do antigo: toque duplo não o alcança
  const b = $(`.hx[data-id="${CSS.escape(id)}"]`); if (b) aVista(b);
  foco($("#desfazer") || $("#liberar") || $(`.hx[data-id="${CSS.escape(id)}"]`));
}
// A conquista acontece no próprio mapa: o território cresce, vira para claro, a bandeira finca, respinga, o quati
// pula ao lado, e tudo volta ao tamanho normal (estilo.css, `novo`). Nada disso segura o toque.
function festeja(id, saiu) {
  const h = vaiAo(id); if (!h) return;
  escolhe(id, null, null, saiu ? "Saiu do risco. Fica seu enquanto você voltar nos dias certos." : "Conquistado agora. Fica seu enquanto você voltar nos dias certos.");
  if (J.calmo) return;
  // na beira da tela, o território cresce para dentro; o quati fica do lado que tem espaço
  const fila = h.parentElement, x = h.offsetLeft + h.offsetWidth / 2, larg = fila.offsetWidth, dir = x < larg / 2;
  // na primeira fila da disciplina, cresce para baixo, sem cobrir o nome dela
  h.style.transformOrigin = `${x < 70 ? "0" : x > larg - 70 ? "100%" : "50%"} ${fila.previousElementSibling?.classList.contains("fila") ? "50%" : "0"}`;
  const q = document.createElement("div");
  q.className = "festa" + (dir ? " dir" : ""); q.setAttribute("aria-hidden", "true"); q.innerHTML = TV.quati("feliz");
  q.style.left = `${Math.max(0, Math.min(larg - 62, dir ? x + 50 : x - 112))}px`; q.style.top = `${h.offsetTop - 4}px`;
  fila.append(q); depois(1700, () => q.remove());
  depois(750, () => { respingo(h, VERDE, 22, 120); vibra(); }); // quando a bandeira finca
}

/* ---------- a rodada ---------- */
function comecar() {
  if (sincroniza() && J.rodada) return continuar(); // a outra aba já abriu a rodada de agora: é ela que continua
  J.ficou = null;
  const m = R().montarRodada({ ...contexto(), sorte: J.sorte }), agora = J.agora();
  if (!m.itens.length) return mapa();
  const terr = territorios(), temas = [...new Set(m.itens.map(x => J.porId[x.id].tema))];
  const chave = agora.toISOString().replace(/\D/g, "").slice(0, 14) + "-" + Math.floor(J.sorte() * 46656).toString(36);
  // Depois da montagem, e sem mexer no sorteio: a ordem (zigue-zague, rodada sim, rodada não) e a carta com neblina.
  // As duas ficam na fila guardada: reabrir a página não muda nenhuma. `resg` são as cartas erradas na última vez (o
  // fim da rodada só fala delas se forem quatro ou mais; antes, o nome seria pista).
  const vez = Object.values(J.geral.dias).reduce((n, k) => n + (+k || 0), 0), arr = R().arranjar(m.itens, { cartas: J.cartasMap, chave, vez, estados: J.estados, hoje: hoje() });
  const h = vivido(), resg = m.itens.filter(x => escapou(J.porId[x.id], J.estados[x.id], h)).map(x => x.id);
  J.rodada = { v: 1, chave,
    d: R().dia(agora), h: agora.toISOString(), alt0: alt(), n0: m.itens.length, fila: arr.itens.map(x => ({ id: x.id, papel: x.papel, ouro: !!x.ouro, ...(x.id === arr.nb ? { nb: 1 } : {}) })),
    resp: [], pts: 0, certas: 0, feitas: 0, falsas: 0, errou: 0, chefao: null, terr0: Object.fromEntries(temas.map(t => [t, terr[t].estado])),
    ...(arr.zz ? { zz: 1 } : {}), ...(resg.length >= RESGATE ? { resg } : {}) };
  J.trilha = null;
  // De onde a rodada partiu, só na memória: as cartas firmes de cada tema e o nível de cada carta. É o que deixa o fim
  // dizer qual território mais avançou. Rodada retomada depois de fechar a página não tem essa referência, e não diz.
  const fams = [...new Set(m.itens.map(x => J.porId[x.id]).filter(c => c.t === "duelo" && c.fam).map(famDe))];
  J.ref = { chave: J.rodada.chave, firmes: Object.fromEntries(temas.map(t => [t, terr[t].firmes])),
    niveis: Object.fromEntries(m.itens.map(x => [x.id, R().virtual(J.porId[x.id], J.estados[x.id] ?? null)?.v ?? 0])),
    vistas: Object.fromEntries(temas.map(t => [t, jogadas(t)])), fams: Object.fromEntries(fams.map(k => [k, famFirme(k)])) };
  J.dados.gravarEmCurso(J.rodada);
  seguir();
}
// A carta foi errada na última vez: no jogo (o registro das rodadas) ou, sem resposta no jogo depois disso, fora dele.
const RESGATE = 4;
function continuar() {
  if (J.rodada?.d !== hoje()) return mapa();
  seguir();
}
// A primeira carta ainda sem resposta. Carta que sumiu do cartas.json é pulada, e também a que, em rodada retomada,
// já foi respondida em outro aparelho depois do começo desta rodada (a segunda chance não entra nessa conta).
function feitaFora(r, it) { return !it.r && !it.volta && Date.parse(J.estados[it.id]?.u) > Date.parse(r.h); }
const viva = (r, it) => J.porId[it.id] && !feitaFora(r, it);
function proximo(r) { return r.fila.findIndex(it => !it.r && viva(r, it)); }
// Onde a carta está na rodada, entre as que ainda valem (naRodada).
function lugar(r, i) { return naRodada(r.fila.filter(it => viva(r, it)), r.fila[i]); }
function seguir() {
  sincroniza();
  if (!J.rodada || J.rodada.d !== hoje()) return mapa(); // virou o dia (ou a outra aba fechou a rodada): ela não continua
  const i = proximo(J.rodada);
  i < 0 ? encerrar() : carta(i);
}
function guarda(id, estado) {
  const c = J.porId[id]; if (!c) return;
  J.estados[id] = J.dados.gravarCarta(c.tema, id, estado) || estado;
}
// A resposta vale uma vez: a regra decide, os dados guardam e a rodada anota. Devolve o que a reação mostra.
// Antes de valer, confere se a carta ainda é a da vez: a outra aba pode ter respondido (a rodada é relida), o banco
// pode ter trazido a resposta de outro aparelho, e o dia pode ter virado com a carta aberta. Se não é, a tela vai para
// onde o jogo está de verdade e o toque não conta.
function passou(it) {
  const mudou = sincroniza(), r = J.rodada;
  if (r && r.d === hoje() && !mudou && r.fila.includes(it) && !feitaFora(r, it)) return false;
  !r || r.d !== hoje() ? mapa() : seguir();
  return true;
}
function responder(it, resposta) {
  if (it.r || passou(it)) return null;
  const r = J.rodada, c = J.porId[it.id];
  it.r = [resposta.ok, resposta.certeza];
  if (it.volta) { const cruz = encruzilhada(r, it); J.dados.gravarEmCurso(r); return { pts: 0, cruz }; }
  const atual = J.estados[c.id] ?? null, antes = R().virtual(c, atual), h = vivido();
  // A ponte se mede no estado de antes da resposta, e não vale se uma carta já respondida nesta rodada entregou esta.
  const dica = Array.isArray(c.dic) && r.fila.some(x => x !== it && x.r && c.dic.includes(x.id));
  const dias = R().ponte(c, atual, resposta, hoje(), { dica });
  const { estado: novo, outros, motivo } = R().responder(c, atual, resposta, J.agora(), contexto());
  guarda(c.id, novo);
  for (const [id, e] of Object.entries(outros || {})) guarda(id, e); // na reta final, a agenda de outras cartas muda junto
  const v0 = antes?.v ?? 0, derrubou = it.papel === "chefao" && R().derrubou(antes, novo);
  const pts = R().pontos(it.papel, resposta, { ouro: it.ouro, derrubou });
  // O nó só se desfaz quando a carta errada com certeza fica firme; "dessa vez" é o primeiro acerto dela, em outro dia.
  // Com a resposta entregue por uma carta anterior da rodada (`dica`), o acerto segue a agenda de sempre, mas não prova
  // lembrança: não há ponte, nó desfeito nem "dessa vez", e a marca "d" o tira do resgate.
  const no = !dica && v0 < R().FIRME && novo.v >= R().FIRME && h.atado.has(c.id), vez = !dica && resposta.ok === "certo" && (atual?.f | 0) === 2 && novo.f === 1;
  const marcas = (derrubou ? "o" : "") + (no ? "n" : "") + (dica && resposta.ok === "certo" ? "d" : "");
  r.pts += pts; r.feitas++; r.resp.push([c.id, resposta.ok, resposta.certeza, ...(dias || marcas ? [dias] : []), ...(marcas ? [marcas] : [])]);
  if (resposta.ok === "certo") r.certas++;
  // a segunda chance só existe com cartas no meio: repetir logo depois de ver a resposta não testa a memória
  const denovo = resposta.ok === "erro" && r.fila.slice(r.fila.indexOf(it) + 1).filter(x => !x.r && viva(r, x)).length >= DISTANCIA;
  if (resposta.ok === "erro") { r.errou++; if (denovo) r.fila.push({ id: it.id, papel: it.papel, volta: true }); if (resposta.certeza) r.falsas++; }
  if (it.papel === "chefao") r.chefao = { id: c.id, v0, v1: novo.v, vidas: R().vidas(c, novo) };
  const cruz = encruzilhada(r, it); // depois de saber se a carta volta: a segunda chance também conta
  J.dados.gravarEmCurso(r);
  return { pts, v0, novo, derrubou, motivo, volta: denovo, primeiroErro: resposta.ok === "erro" && r.errou === 1, dias, cruz,
    evento: acontecimento({ derrubou, no, dias, primeira: dias > 0 && R().faixa(dias) > h.faixa, vez }) };
}
const encruzilhada = (r, it) => cruza(r, it, { porId: J.porId, fams: J.base.fams, porFam: J.porFam, enc: vivido().enc, vivo: x => viva(r, x) });
// Fecha a rodada: grava o registro e a conta do dia em que ela começou. Devolve o resumo para o fim.
function fechar() {
  const r = J.rodada; J.rodada = null; J.dados.gravarEmCurso(null);
  if (!r || !r.feitas || J.dados.rodadaFechada?.(r.chave, r.d)) return null; // fechada uma vez (aqui ou na outra aba), não fecha de novo
  const alt1 = alt(), rodadas = (J.geral.dias[r.d] || 0) + 1;
  J.geral.dias[r.d] = rodadas;
  J.dados.gravarRodada({ chave: r.chave, d: r.d, h: r.h, alt0: r.alt0, alt1, pts: r.pts, certas: r.certas, feitas: r.feitas, resp: r.resp });
  J.dados.gravarGeral({ dias: { [r.d]: rodadas } });
  J.passado = null;
  pedeGuardaFirme();
  const terr = territorios(); anotaConquistas(terr);
  const mudou = Object.entries(r.terr0 || {}).filter(([t, e]) => terr[t] && terr[t].estado !== e).map(([t, e]) => ({ tema: t, de: e, para: terr[t].estado }));
  const subiu = r.feitas * R().METROS, ref = J.ref?.chave === r.chave ? J.ref : null;
  J.ref = null;
  const avanco = ref && maisAvancou(Object.keys(ref.firmes).filter(t => terr[t]).map(t => ({ tema: t, firmes0: ref.firmes[t], firmes1: terr[t].firmes, total: terr[t].total,
    subiram: r.resp.filter(([id]) => J.porId[id]?.tema === t && (J.estados[id]?.v ?? 0) > (ref.niveis[id] ?? 0)).length })));
  // o trecho de trilha que a rodada abriu (o tema que passou de um marco) e as famílias de duelos que ficaram firmes
  const trecho = ref?.vistas ? Object.keys(ref.vistas).filter(t => terr[t]).map(t => ({ tema: t, antes: ref.vistas[t], vistas: jogadas(t), total: terr[t].total }))
    .filter(x => R().marcos(x.vistas) > R().marcos(x.antes)).sort((a, b) => (b.vistas - b.antes) - (a.vistas - a.antes))[0] || null : null;
  const placas = ref?.fams ? Object.keys(ref.fams).filter(k => !ref.fams[k] && famFirme(k)) : [];
  const pontes = r.resp.map(diasDaPonte).filter(d => d > 0);
  const fugidas = Array.isArray(r.resg) ? r.resp.filter(x => r.resg.includes(x?.[0])) : [], voltaram = fugidas.filter(x => x[1] === "certo" && !marcasDe(x).includes("d")).length;
  return { r, alt1, subiu, rodadas, mudou, avanco, trecho, placas, pontes, resgate: fugidas.length >= RESGATE && voltaram ? [voltaram, fugidas.length] : null,
    mesmoDia: r.d === hoje(), cume: R().cumePassado(alt1 - subiu, alt1) };
}
// Depois da primeira rodada, pede ao navegador, uma vez em cada aparelho, que não apague o que o jogo guarda quando
// faltar espaço. A marca de que já pediu fica só no aparelho: o pedido vale para ele, não para a conta.
function pedeGuardaFirme() {
  try {
    const g = globalThis.localStorage;
    if (g.getItem("tv:firme")) return;
    g.setItem("tv:firme", hoje()); // o dia do pedido; o que o navegador respondeu entra depois: "+" concedeu, "-" negou
    globalThis.navigator.storage.persist().then(ok => { try { g.setItem("tv:firme", hoje() + (ok ? "+" : "-")); } catch { /* fica só o pedido */ } }).catch(() => {});
  } catch { /* sem cópia no aparelho ou sem esse pedido no navegador: fica como está */ }
}
function encerrar() {
  const res = fechar();
  if (!res) return mapa();
  res.cume ? cume(res.cume, () => fim(res)) : fim(res);
}

/* ---------- a carta ---------- */
function cabecalho(it, c, chefe) {
  if (chefe) return "";
  const L = it.volta ? lugar(J.rodada, J.rodada.fila.indexOf(it)) : null;
  const [t, sub] = L ? [`Segunda chance, ${L.n} de ${L.de}`, "Sem valer pontos"] : TIPO[c.t];
  return `<div class="tipo"><h2 class="t" tabindex="-1" id="tit">${t}</h2><span>${sub}</span></div>`;
}
function errosDoChefao(c) {
  const d = [...(c.erros || [])].sort().map(curta);
  if (!d.length) return "A questão mais teimosa da vez.";
  if (d.length === 1) return `Você errou esta em ${d[0]}.`;
  if (d.length === 2) return `Você errou esta em ${d[0]} e em ${d[1]}.`;
  return `Você errou esta ${d.length} vezes, a última em ${d.at(-1)}.`;
}
// Neblina: numa carta da rodada (marcada na fila, `nb`), as opções começam cobertas. A situação aparece inteira, e o
// botão abre na hora, sem espera, sem bônus e sem perguntar se a pessoa lembrou. As opções só entram na página depois
// do toque. `na` guarda que a neblina já foi aberta: reabrir a página não a fecha de novo.
const comNeblina = it => !!it.nb && !it.na && !it.volta && !it.r;
const neblina = (alto, q) => `<div class="nebl${q ? " q" : ""}" id="nb" style="min-height:${alto}px"><p>Tente lembrar antes de ver as opções.</p><button class="bt claro" id="ver" data-enter>Ver as opções</button></div>`;
const lados = c => `<div class="lados">${(Math.random() < .5 ? [0, 1] : [1, 0]).filter(i => i < c.o.length).map(i => `<button class="lado" data-i="${i}">${esc(c.o[i])}</button>`).join("")}<span class="ou" aria-hidden="true">ou</span></div>`;
const alternativas = c => `<div class="alts">${c.o.map((o, i) => `<button class="alt" data-i="${i}" aria-pressed="false"><b>${LETRAS[i]}</b><span>${o}</span></button>`).join("")}</div><div class="aposta" id="pe"></div>`;
function corpo(it, c, chefe) {
  if (c.t === "regra") return `<div class="meio"><div class="carta" id="ct"><h3 class="t">${esc(c.q)}</h3></div></div><div id="pe" class="pe-fixo"><button class="bt" id="virar" data-enter>Já tentei, virar a carta</button></div>`;
  const nb = comNeblina(it);
  if (c.t === "duelo") return `<div class="meio perto"><h3 class="sit">${esc(c.q)}</h3></div>${nb ? neblina(234) : lados(c)}`;
  const origem = c.or ? `<p class="orig">${esc(c.or)}</p>` : "", enun = `<div class="enun">${c.h}</div>`;
  if (!chefe) return `<div class="sobre">${origem}</div>${enun}${nb ? neblina(Math.min(260, 61 * c.o.length), true) : alternativas(c)}`;
  const v = R().vidas(c, J.estados[c.id] ?? null);
  return `<div class="toca">${TV.onca("surge")}${MATO}</div><div class="chefe-t"><h2 class="t" tabindex="-1" id="tit">${it.volta ? "Segunda chance" : "A onça voltou"}</h2><div class="vidas" role="img" aria-label="${s(v, "vida", "vidas")}">${TV.PATA.repeat(v)}</div></div>
<p class="erros">${it.volta ? "Sem valer pontos." : errosDoChefao(c)}</p>${origem}${enun}${alternativas(c)}`;
}
function topoDaCarta(i) {
  // o quati (62 px, centrado no `left`) anda de 20 px até encostar no marco do fim, sem cobri-lo, em qualquer largura.
  // Uma pedra por carta original: cheia na respondida, apagada na que falta, sem cor de certo ou errado.
  const r = J.rodada, L = lugar(r, i), p = L.p, de = J.trilha ?? 0;
  const chega = R().cumePassado(r.alt0, r.alt0 + r.n0 * R().METROS);
  const pedras = Array.from({ length: L.pedras }, (_, k) => `<i class="pd${k < L.feitas ? " ok" : ""}" style="left:${naTrilha(L.pedras > 1 ? k / (L.pedras - 1) : 0)}"></i>`).join("");
  J.trilha = p;
  return { p, de, html: `<div class="topo"><button id="sair" aria-label="Sair da rodada e voltar ao mapa">×</button><div class="trilha${r.zz ? " zz" : ""}" role="img" aria-label="${L.volta ? "Segunda chance" : "Carta"} ${L.n} de ${L.de}">${pedras}${TV.quati(p !== de ? "anda" : "", `left:${naTrilha(de)}`)}<i class="fimt">${chega ? TV.BAND : TV.MARCO}</i></div><div class="placa"><div class="pts"><span class="sv">Pontos: </span><b>${r.pts}</b></div><div class="altm"><span class="sv">Altitude: </span><b>${mt(alt())}</b></div></div></div>` };
}
const naTrilha = f => `calc(20px + ${+f.toFixed(4)}*(100% - 71px))`;
function carta(i) {
  const r = J.rodada, it = r.fila[i], c = J.porId[it.id], chefe = it.papel === "chefao" && c.t === "questao";
  const [fundo, tx, cAlt, cSel] = COR[chefe ? "chefao" : c.t], topo = topoDaCarta(i);
  mostra("carta", `<div class="jogo${chefe ? " chefao" : ""}" style="--fundo:${fundo};--tx:${tx};--alt:${cAlt};--sel:${cSel}"><div class="col">${topo.html}<div class="palco">${cabecalho(it, c, chefe)}${it.ouro ? `<div class="ouro">${TV.tucano("pousa")}Carta dourada: vale o dobro</div>` : ""}${corpo(it, c, chefe)}</div>
<div class="folha" id="folha" hidden><div class="txt" id="reacao" role="status"></div></div><div class="pe-folha" id="pf" hidden><button class="bt tinta" id="vai">Continuar</button></div></div></div>`);
  toque($("#sair"), () => mapa());
  toque($("#vai"), seguir);
  const q = $(".trilha .quati");
  if (topo.p !== topo.de) { void q.getBoundingClientRect(); q.style.left = naTrilha(topo.p); depois(720, () => q.classList.remove("anda")); }
  const liga = () => ({ regra: ligaRegra, duelo: ligaDuelo, questao: ligaQuestao })[c.t](it, c, chefe);
  if (!comNeblina(it)) liga();
  else {
    if (c.t === "questao") arrumaTabelas();
    toque($("#ver"), () => {
      if (it.r || passou(it)) return; // a outra aba andou: a rodada guardada lá não é coberta pela desta
      it.na = 1; J.dados.gravarEmCurso(J.rodada);
      $("#nb").outerHTML = c.t === "duelo" ? lados(c) : alternativas(c);
      $(".palco").classList.add("abriu"); marca(); liga(); foco($("#tit"));
    });
  }
  foco($("#tit"));
}
function placar(g) {
  const p = $(".pts"), a = $(".altm"), pb = $(".pts b"), ab = $(".altm b");
  pb.textContent = J.rodada.pts; if (g.pts) p.classList.add("bate");
  if (ab.textContent !== mt(alt())) { ab.textContent = mt(alt()); a.classList.add("bate"); }
}
const sinal = g => g ? `, ${g > 0 ? "+" : "−"}${Math.abs(g)}` : "";
// Só no primeiro erro da rodada; nas outras respostas, quem diz é o "+10 m" que sobe do quati.
const subiuTexto = (g, tag = "p") => g.primeiroErro ? `<${tag} class="mesmo">Subiu ${R().METROS} m do mesmo jeito.</${tag}>` : "";

/* regra: lembrar, virar, marcar os pontos lembrados */
function ligaRegra(it, c) {
  toque($("#virar"), () => {
    $("#ct").classList.add("vira", "virada");
    $("#ct").insertAdjacentHTML("beforeend", `<div class="r"><span class="dica">Toque no que você lembrou:</span><div class="pontos">${c.p.map(x => `<button class="pt" aria-pressed="false">${esc(x)}</button>`).join("")}</div>${c.f ? `<div class="fonte">${esc(c.f)}</div>` : ""}</div>`);
    $("#pe").innerHTML = '<div class="nota" id="nota" role="status"></div><button class="bt claro" id="ok" data-enter></button>';
    const ps = $$(".pt"), ok = $("#ok"), n = () => ps.filter(x => x.getAttribute("aria-pressed") === "true").length;
    const rotulo = () => { const k = n(); ok.textContent = !k ? "Não lembrei" : k < ps.length ? "Lembrei em parte" : "Lembrei tudo"; ok.className = "bt" + (k === ps.length ? "" : " claro"); };
    const vira = b => { if (it.r) return; b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") !== "true"); rotulo(); };
    rotulo(); marca();
    aoFim(); // em tela baixa, os pontos sobem para cima do botão; a pergunta já foi lida
    foco(ps[0]); // o botão de virar, que tinha o foco, saiu da tela
    ps.forEach(b => toque(b, () => vira(b)));
    J.teclas = k => { const j = indice(k, ps.length); if (j >= 0) vira(ps[j]); };
    toque(ok, () => { const k = n(); reageRegra(it, !k ? "erro" : k < ps.length ? "meio" : "certo"); });
  });
}
function reageRegra(it, ok) {
  const g = responder(it, { ok, certeza: null }); if (!g) return;
  J.teclas = null; $$(".pt").forEach(b => b.disabled = true);
  placar(g); humor(ok === "erro" ? "teima fixo" : "feliz");
  if (!it.volta) maisMetros();
  if (ok === "certo") respingo($("#ok"), VERDE);
  if (ok === "certo" && g.evento === "ponte1") {
    // a primeira ponte de uma faixa espera o toque, como a regra não lembrada
    $("#nota").className = "nota feita";
    $("#nota").innerHTML = `<b>Lembrei tudo${sinal(g.pts)}</b>${feito(g)}`;
    $("#ok").outerHTML = '<button class="bt tinta" id="vai2">Continuar</button>';
    marca(); toque($("#vai2"), seguir); foco($("#vai2")); atravessa();
    return aoFim();
  }
  if (ok === "certo" || (ok === "meio" && it.volta)) {
    $("#nota").innerHTML = esc((ok === "certo" ? "Lembrei tudo" : "Lembrei em parte") + sinal(g.pts)) + (ok === "certo" ? feito(g) : "");
    if (g.evento !== "ponte") { $("#ok").disabled = true; return depois(ok === "certo" ? 750 : 1100, seguir); }
    // a ponte comum fica um instante a mais na tela; quem não quer esperar toca em "Continuar"
    $("#ok").outerHTML = '<button class="bt tinta" id="vai2">Continuar</button>';
    marca(); toque($("#vai2"), seguir);
    return depois(1700, seguir);
  }
  // em parte ou nada: a nota diz quando a carta volta e fica na tela até o toque
  $("#nota").className = ok === "erro" ? "nota nao" : "nota nao parte";
  $("#nota").innerHTML = ok === "meio"
    ? `<span><b>Lembrei em parte${sinal(g.pts)}.</b> ${g.novo.v < g.v0 ? "Ela deixa de contar como firme. " : ""}${volta(g)}</span>`
    : `<span><b>Não lembrei.</b> ${it.volta ? voltaDaCarta(it) : aposErro(g)}</span>${it.volta ? "" : subiuTexto(g, "span")}`;
  $("#ok").outerHTML = '<button class="bt tinta" id="vai2">Continuar</button>';
  marca(); toque($("#vai2"), seguir); foco($("#vai2"));
  aoFim();
}

/* duelo: um toque num dos dois */
function ligaDuelo(it, c) {
  const L = $$(".lado");
  const escolha = j => {
    const ok = j === c.c, g = responder(it, { ok: ok ? "certo" : "erro", certeza: null }); if (!g) return;
    J.teclas = null;
    L.forEach(x => { x.classList.add(+x.dataset.i === c.c ? "venceu" : "caiu"); x.disabled = true; });
    $(".lados").classList.add("dito"); // não "fim": essa classe é a da tela do fim da rodada, e o espaçamento dela encolhia as placas
    folha(it, c, g, esc(c.o[c.c]));
    const tocado = L.find(x => +x.dataset.i === j);
    depois(60, () => ok ? respingo(tocado, VERDE) : respingo(tocado, BARRO, 8, 60));
  };
  // o lado de cada opção é sorteado a cada vez: `j` é a opção (como no cartas.json), não a posição na tela
  L.forEach(b => toque(b, () => escolha(+b.dataset.i)));
  J.teclas = k => { const p = indice(k, L.length); if (p >= 0 && !cedo()) escolha(+L[p].dataset.i); };
}

/* questão: marcar a alternativa e apostar; na segunda chance, só confirmar */
function ligaQuestao(it, c, chefe) {
  const A = $$(".alt"); let sel = -1;
  arrumaTabelas();
  const marcar = i => {
    if (it.r) return;
    sel = i; A.forEach((x, j) => { x.classList.toggle("sel", j === i); x.setAttribute("aria-pressed", j === i); });
    $("#pe").innerHTML = it.volta ? `<p>Alternativa ${LETRAS[i]}.</p><button class="bt" data-s="">Responder</button>`
      : `<p tabindex="-1">Alternativa ${LETRAS[i]}. Quanto você aposta?</p><div class="dois"><button class="bt" data-s="0">Estou na dúvida</button><button class="bt" data-s="1">Tenho certeza</button></div>`;
    marca();
    const B = $$("#pe button");
    B.forEach(b => toque(b, () => apostar(b.dataset.s === "" ? null : b.dataset.s === "1")));
    // na aposta, o foco vai para a pergunta, e não para um dos dois botões: nenhum nasce marcado
    $("#pe").scrollIntoView({ block: "nearest" }); foco(it.volta ? B[0] : $("#pe p"));
  };
  const apostar = certeza => {
    const ok = sel === c.c, g = responder(it, { ok: ok ? "certo" : "erro", certeza }); if (!g) return;
    J.teclas = null;
    A.forEach((y, j) => { y.classList.remove("sel"); y.disabled = true; if (j === c.c) y.classList.add("certa"); else if (j === sel) y.classList.add("falsa"); });
    $("#pe").remove();
    const mostraFolha = () => folha(it, c, g, `${LETRAS[c.c]}) ${c.o[c.c]}`, chefe, ok ? "" : `Você marcou ${LETRAS[sel]}.`);
    // a onça só reage ao erro (ruge) e à vida perdida (recua); acerto que não tira vida é um acerto comum
    if (!chefe || (ok && !perdeuVida(g))) { mostraFolha(); if (ok) depois(60, () => respingo(A[sel], VERDE)); return; }
    reageOnca(ok, g, c); depois(J.calmo ? 700 : 1050, () => { $(".onca").classList.remove("ruge"); mostraFolha(); });
  };
  A.forEach((b, i) => toque(b, () => marcar(i)));
  J.teclas = (k, ev) => {
    const i = indice(k, A.length); if (i >= 0) return marcar(i);
    if (k === "arrowleft" || k === "arrowright") { const B = $$("#pe .dois button"); if (B.length) { ev.preventDefault(); foco(B[k === "arrowright" ? 1 : 0]); } }
  };
}
// Tabela larga rola dentro de si, sem empurrar a tela para o lado.
function arrumaTabelas() {
  $$(".enun table, .alt table").forEach(t => {
    if (t.closest(".rolar")) return; // já arrumada (a questão com neblina arruma o enunciado antes das alternativas)
    const d = document.createElement("div"); d.className = "rolar";
    if (!t.closest("button")) { d.tabIndex = 0; d.setAttribute("role", "group"); d.setAttribute("aria-label", "Tabela da questão"); }
    t.replaceWith(d); d.append(t);
    // tabela mais larga que a tela: uma linha diz que ela rola (dentro de alternativa, a dica vai junto no botão)
    if (d.scrollWidth > d.clientWidth + 4) { const a = document.createElement("span"); a.className = "rola-dica"; a.textContent = "A tabela continua para o lado: deslize."; d.after(a); }
  });
}
const perdeuVida = g => !!g.novo && g.novo.v > g.v0;
// A onça obedece às próprias vidas: no acerto que tira vida, recua e uma pata cai; na última, some atrás do mato e as
// patas saem todas; no erro, ruge, e as patas que faltavam reaparecem uma a uma.
function reageOnca(ok, g, c) {
  const o = $(".onca"), v = $(".vidas"), fica = R().vidas(c, g.novo), caiu = ok && !fica;
  const tem = () => [...v.children].filter(x => !x.classList.contains("sai"));
  $(".toca").scrollIntoView({ block: "center" });
  o.classList.remove("surge"); void o.getBoundingClientRect(); o.classList.add(caiu ? "cai" : ok ? "leva" : "ruge");
  if (ok) {
    (caiu ? tem() : tem().slice(-1)).forEach(x => x.classList.add("sai"));
    respingo(o, VERDE, caiu ? 30 : 20, caiu ? 170 : 130);
    if (caiu) vibra();
  } else for (let k = 0, n = fica - tem().length; k < n; k++) v.insertAdjacentHTML("beforeend", TV.PATA.replace("<svg", `<svg class="volta" style="animation-delay:${250 + k * 120}ms"`));
  v.setAttribute("aria-label", s(fica, "vida", "vidas"));
}
// Quando a carta volta de verdade (o dia que a agenda marcou), ou por que não volta mais.
const SEM_VOLTA = { fim: "Não volta mais: a prova é amanhã.", pronta: "Esta já está pronta para a prova.",
  lotada: "Não volta antes da prova: os dias que restam estão cheios de cartas que precisam mais." };
const volta = g => g.novo?.q ? `Volta ${quando(g.novo.q)}.` : SEM_VOLTA[g.motivo] || "Não volta antes da prova.";
const aposErro = g => g.volta ? (g.novo?.q ? `Volta no fim da rodada e de novo ${quando(g.novo.q)}.` : `Volta no fim da rodada. ${volta(g)}`) : volta(g);
function voltaDaCarta(it) { const q = J.estados[it.id]?.q; return q ? `Ela volta ${quando(q)}.` : "Ela não volta antes da prova."; }
// O que acontece depois desta resposta: `onca` é o recado da onça (vida perdida, vidas de volta), que vai logo abaixo
// da explicação; `volta` é quando a carta volta, na linha miúda do fim da folha.
function destino(it, g, chefe) {
  const [ok, certeza] = it.r;
  if (it.volta) return { volta: ok === "certo" ? "" : voltaDaCarta(it) };
  if (ok === "erro") return { volta: aposErro(g), onca: chefe && g.v0 > 0 ? (g.v0 === 1 ? "A onça recupera a vida que tinha perdido." : "A onça recupera as vidas que tinha perdido.") : "" };
  const subiu = g.novo.v > g.v0, desceu = g.novo.v < g.v0;
  if (chefe) {
    const v = R().vidas(J.porId[it.id], g.novo);
    if (g.derrubou || (subiu && !v)) return { onca: "Esta carta ficou firme.", volta: volta(g) };
    if (subiu) return { onca: `A onça perdeu uma vida. ${v === 1 ? "Falta um acerto, em outro dia." : `Faltam ${v} acertos, em dias diferentes.`}`, volta: volta(g) };
    return { onca: certeza === false ? "Acerto na dúvida não tira vida." : "Ela já perdeu uma vida hoje. A próxima, só em outro dia.", volta: volta(g) };
  }
  if (certeza === false) return { volta: (desceu ? "Na dúvida, a carta deixa de contar como firme. " : "Na dúvida, a carta não sobe de nível. ") + volta(g) };
  const noTeto = g.v0 >= R().INTERVALO.length - 1;
  return { volta: subiu || noTeto ? volta(g) : "Ela já subiu de nível hoje. " + volta(g) };
}
// O acontecimento da reação (um só; quem escolhe é `acontecimento`). A onça que cai já tem a cena dela.
// `parado`: a reação já teve a cena da onça (uma vida perdida); a ponte aparece pronta, com o quati do outro lado.
function feito(g, parado) {
  const dias = `Você lembrou depois de ${g.dias} dias.`;
  if (g.evento === "no") return `<div class="feito"><div class="nc">${TV.no()}${TV.quati("feliz")}</div><p><b>Nó desfeito.</b> Você corrigiu um erro que parecia certo.</p></div>`;
  if (g.evento === "ponte1") return `<div class="feito"><div class="pc${parado ? " parado" : ""}">${TV.ponte()}${TV.quati(J.calmo || parado ? "" : "anda")}</div><p><b>${dias}</b> É a primeira vez que você atravessa tanto tempo.</p></div>`;
  if (g.evento === "vez") return '<p class="feito um"><b>Dessa vez você acertou.</b> Antes, tinha certeza e errou.</p>';
  if (g.evento === "ponte") return `<p class="feito um">${TV.PONTE}<b>${dias}</b></p>`;
  return "";
}
// O quati atravessa a ponte e para do outro lado (estilo.css, .pc); as pernas param com ele.
function atravessa() { const q = $(".pc .quati"); if (q && !J.calmo) depois(1500, () => q.classList.remove("anda")); }
// A encruzilhada: as duas placas, lado a lado, cada uma com a circunstância que decide.
const cruzamento = cz => cz ? `<div class="cruz"><h4 class="t">O que distingue os dois</h4><div class="cz">${cz.lados.map(([o, f]) => `<div><b>${esc(o)}</b><span>${esc(f)}</span></div>`).join("")}</div></div>` : "";
// A folha da reação, nesta ordem: o resultado; no erro, o que a pessoa marcou e a resposta certa em destaque; o porquê;
// o recado da onça; o aviso de falsa segurança; e uma linha miúda com a volta da carta e a fonte. Ela entra no fim da
// página e rola com ela: por mais longa que seja a explicação, subir a tela mostra de novo a questão, a alternativa
// certa e a marcada. Só o botão de continuar fica preso embaixo.
function folha(it, c, g, resposta, chefe, marcou = "") {
  const ok = it.r[0] === "certo", falsa = !ok && it.r[1] === true && !it.volta, d = destino(it, g, chefe);
  $("#reacao").innerHTML = `<h3 class="t">${g.derrubou ? "A onça caiu" : ok ? "Certo" : "Não foi dessa vez"}${sinal(g.pts)}</h3>` + feito(g, chefe && perdeuVida(g))
    + (ok ? "" : `${marcou ? `<p class="marcou">${marcou}</p>` : ""}<div class="resp"><span class="sv">Resposta certa: </span>${resposta}</div>`)
    + `<p>${esc(c.a)}</p>${cruzamento(g.cruz)}${d.onca ? `<p>${d.onca}</p>` : ""}`
    + (falsa ? '<p class="seg"><b>Falsa segurança.</b> Você tinha certeza. Esta carta ganha prioridade.</p>' : "")
    + (ok || it.volta ? "" : subiuTexto(g))
    + (d.volta || c.f ? `<p class="miudo">${d.volta || ""}${c.f ? `<span>${esc(c.f)}</span>` : ""}</p>` : "");
  const f = $("#folha"), pf = $("#pf"); f.classList.toggle("nao", !ok); f.hidden = pf.hidden = false;
  placar(g); humor(ok ? "feliz" : "teima fixo"); marca();
  if (!it.volta) maisMetros();
  atravessa();
  foco($("#vai"));
  // cabe inteira: vai até o fim da página; não cabe: o título da folha sobe até perto do alto, e o resto rola
  if (f.offsetHeight + pf.offsetHeight <= altoDaTela() - 60) return aoFim();
  // a conta é pela posição no papel: a folha entra deslizando, e medir a caixa no meio do movimento erraria o alvo
  const topo = $(".topo"), grudado = globalThis.getComputedStyle?.(topo).position === "sticky";
  let y = -(grudado ? topo.offsetHeight + 8 : 12); for (let e = f; e; e = e.offsetParent) y += e.offsetTop;
  scrollTo({ top: y, behavior: J.calmo ? "auto" : "smooth" });
}

/* ---------- fim da rodada ---------- */
// Cada linha: [cor, desenho, título, texto, tema]. Com `tema`, a linha é um botão que leva ao território no mapa.
// São quatro, no máximo, com os pontos por último (`quatro`). A primeira é o destaque, um só: a conquista; sem ela, a
// placa fincada (todos os duelos de uma família firmes), o resgate (quatro ou mais cartas erradas na última vez, com
// alguma de volta), o território que ganhou carta firme, o trecho de trilha que se abriu, ou o território em que cartas
// subiram de nível. O resto entra pela ordem de importância.
function linhasDoFim(res) {
  const { r } = res, C = [], nome = id => { const t = J.base.temas.find(x => x.id === id); return t?.curto || t?.nome || id; };
  const poe = (p, l) => C.push({ p, l }), a = res.avanco, tr = res.trecho, ganhou = res.mudou.find(m => m.para === "conquistado");
  const doTema = t => desenho(estagio(territorios()[t], jogadas(t)));
  if (ganhou) poe(0, ["c", TV.BAND, nome(ganhou.tema), ganhou.de === "risco" ? "Saiu do risco" : "Território conquistado"]);
  else if (res.placas?.length) poe(0, ["c", TV.TRILHA, "Placa fincada", nomeFam(res.placas[0]) + (res.placas.length > 1 ? `, e mais ${res.placas.length - 1}` : "")]);
  else if (res.resgate) poe(0, ["d", res.resgate[0], res.resgate[0] === 1 ? `1 de ${res.resgate[1]} cartas resgatada` : `${res.resgate[0]} de ${res.resgate[1]} cartas resgatadas`, "Você acertou o que tinha errado da última vez"]);
  else if (a?.ganhou) poe(0, ["d", doTema(a.tema), nome(a.tema), `Agora, ${a.firmes1} de ${s(a.total, "carta firme", "cartas firmes")}`, a.tema]);
  // as pedras que já havia, e por cima, um instante depois, as do trecho novo
  else if (tr) poe(0, ["d", doTema(tr.tema) + trilhaDoTema(R().marcos(tr.antes)) + trilhaDoTema(R().marcos(tr.vistas), " nova"), nome(tr.tema), `Você abriu mais um trecho. ${tr.vistas} de ${s(tr.total, "carta vista", "cartas vistas")}`, tr.tema]);
  else if (a) poe(0, ["d", doTema(a.tema), nome(a.tema), s(a.subiram, "carta subiu de nível", "cartas subiram de nível"), a.tema]);
  if (res.cume) poe(1, ["c", TV.BAND, nomeCume(res.cume), `Alcançado nesta rodada, a ${mt(res.cume.alt)}`]);
  for (const m of res.mudou) if (m.para === "risco") poe(2, ["r", "!", nome(m.tema), "Ficou em risco"]);
  if (r.chefao && J.porId[r.chefao.id]) poe(!r.chefao.vidas ? 3 : r.chefao.v1 > r.chefao.v0 ? 5 : 8, textoChefao(r.chefao, nome));
  const pt = res.pontes || [];
  if (pt.length) poe(4, ["d", TV.PONTE, pt.length === 1 ? "1 carta resistiu ao tempo" : `${pt.length} cartas resistiram ao tempo`, pt.length === 1 ? `Depois de ${Math.max(...pt)} dias` : `A maior distância: ${Math.max(...pt)} dias`]);
  if (r.falsas) poe(6, ["r", r.falsas, "Falsa segurança", r.falsas === 1 ? "Uma carta que você errou com certeza" : `${r.falsas} cartas que você errou com certeza`]);
  const amanha = R().soma(hoje(), 1), am = R().voltam(J.estados, amanha, J.base.cartas), firmam = am ? R().previsao(J.base.cartas, paraPrever()).porDia[amanha] || 0 : 0;
  if (am) poe(7, ["d", am, am === 1 ? "Volta amanhã" : "Voltam amanhã", firmam ? s(firmam, "pode ficar firme", "podem ficar firmes") : "As erradas de hoje e as que a agenda marcou"]);
  return quatro(C, ["o", (r.pts < 0 ? "−" : "") + Math.abs(r.pts), Math.abs(r.pts) === 1 ? "Ponto" : "Pontos", `${r.certas} de ${s(r.feitas, "carta", "cartas")} de primeira`]);
}
function textoChefao(ch, nome) {
  const v = ch.vidas, onca = `Onça de ${nome(J.porId[ch.id]?.tema)}`;
  if (!v) return ["c", TV.PATA, onca, "Caiu: a carta ficou firme"];
  if (ch.v1 > ch.v0) return ["o", v, onca, `Perdeu uma vida, ${v === 1 ? "falta uma" : `faltam ${v}`}`];
  return ["o", v, onca, v === R().FIRME ? "Continua com três vidas" : `Continua com ${s(v, "vida", "vidas")}`];
}
function fim(res) {
  const { r, alt1, subiu, rodadas } = res, per = periodo(), limite = R().RODADAS_DIA, ult = res.mesmoDia && rodadas >= limite;
  const ruim = r.feitas > 3 && r.certas / r.feitas < .5, ganhos = res.mudou.filter(m => m.para === "conquistado"), novos = ganhos.map(m => m.tema);
  const [f0, f1] = naParede(alt1 - subiu, alt1), desenhoDe = i => String(i).startsWith("<svg") ? i.replace("<svg", '<svg width="26" height="26"') : i;
  const linha = ([k, i, b, t, tema], n) => { const dentro = `<i style="background:${cor[k][0]};color:${cor[k][1]}">${desenhoDe(i)}</i><p><b>${esc(b)}</b><span>${esc(t)}</span></p>`;
    return tema ? `<button class="ir" data-tema="${esc(tema)}" style="--i:${n}" aria-label="${esc(b)}: ${esc(t)}. Ver no mapa">${dentro}<em aria-hidden="true">›</em></button>` : `<div style="--i:${n}">${dentro}</div>`; };
  const cor = { c: ["var(--espuma)", "#0a2a21"], r: ["var(--terra)", "#fff"], o: ["#f2a63a", "#0a2a21"], d: ["var(--agua)", "#0a2a21"] };
  const conta = !res.mesmoDia ? "Esta rodada contou para o dia em que começou."
    : `${["Primeira", "Segunda", "Terceira"][rodadas - 1] || "Mais uma"} rodada de hoje${ult ? ". A montanha fica aí." : "; o limite é três."}`;
  mostra("fim", `<header class="cena ${per} baixa">${TV.parede(per, ult ? "acampa" : "escala", J.calmo ? f1 : f0)}</header>${linhaRede()}<div class="col fim"><h2 tabindex="-1" id="tit">${ult ? "Chega por hoje" : res.resgate && !ganhos.length && !res.placas?.length ? "Resgate" : "Fim da rodada"}</h2><div class="t placar" id="pl" role="img" aria-label="Subiu ${mt(subiu)}">+0 m</div><p class="onde">${mt(alt1)}. ${falta(alt1)}.</p>${ruim ? '<p class="seco">Rodada difícil. Você subiu do mesmo jeito.</p>' : ""}<p>${conta}</p>
<div class="linhas">${linhasDoFim(res).map(linha).join("")}</div><div class="pe-fim"><button class="bt" id="mp" data-enter>${novos.length ? "Ver o que conquistei" : "Voltar ao mapa"}</button></div></div>`);
  toque($("#mp"), () => mapa({ novos, saiu: ganhos[0]?.de === "risco" }));
  $$(".linhas .ir").forEach(b => toque(b, () => mapa({ ir: b.dataset.tema })));
  // o quati sobe a parede de onde estava até onde chegou, junto com a contagem dos metros
  const q = $(".sobe-q"); if (q && !J.calmo && f1 !== f0) { void q.getBoundingClientRect(); q.style.transform = TV.paredeLugar(f1); }
  foco($("#tit")); contaMetros(subiu);
}
function contaMetros(subiu) {
  const f = v => { const e = $("#pl"); if (e) e.textContent = `+${mil(v)} m`; };
  if (J.calmo) return f(subiu);
  const p = J.passo, t0 = performance.now(), dura = 770;
  const t = setInterval(() => {
    if (p !== J.passo) return clearInterval(t);
    const k = Math.min(1, (performance.now() - t0) / dura); f(Math.round(subiu * k));
    if (k >= 1) { clearInterval(t); respingo($("#pl"), VERDE, 20, 140); }
  }, 32);
}

/* ---------- o acampamento: o que já existe, e só isso ---------- */
// A cena ganha uma coisa a cada cume passado; embaixo, até cinco linhas, só do que existe. Nada aqui é guardado: sai
// da altitude, dos estados das cartas e do registro das rodadas. Na véspera da prova, o título é "O que você leva".
const nomeDoAcampamento = () => hoje() === R().ULTIMO ? "O que você leva" : "Acampamento";
// Os nomes, sem repetir e sem contar o que ficou de fora: onça e nó não viram número.
function listaCurta(l, n = 3) { const u = [...new Set(l)]; return u.slice(0, n).join(", ") + (u.length > n ? " e outros" : ""); }
const COM_ARTIGO = { "lampião": "o lampião", rede: "a rede", fogueira: "a fogueira", varal: "o varal", luneta: "a luneta", canoa: "a canoa", mastro: "o mastro", "bandeira dourada": "a bandeira dourada" };
function linhasDoAcampamento() {
  const h = vivido(), L = [], firme = id => J.porId[id] && (J.estados[id]?.v ?? 0) >= R().FIRME;
  const temaDe = id => { const t = J.base.temas.find(x => x.id === J.porId[id].tema); return t?.curto || t?.nome || ""; };
  if (h.maior) L.push(["d", TV.PONTE, `${h.maior} dias`, "O maior tempo que uma lembrança sua aguentou"]);
  const oncas = [...new Set([...h.oncas].filter(firme).map(temaDe))];
  if (oncas.length) L.push(["o", TV.PATA, oncas.length === 1 ? "Onça que caiu" : "Onças que caíram", listaCurta(oncas)]);
  const placas = Object.keys(J.porFam).filter(famFirme).map(nomeFam);
  if (placas.length) L.push(["c", TV.TRILHA, placas.length === 1 ? "Placa fincada" : "Placas fincadas", listaCurta(placas, 2)]);
  const nos = [...new Set([...h.nos].filter(id => J.porId[id]).map(temaDe))];
  if (nos.length) L.push(["d", TV.NO, nos.length === 1 ? "Nó desfeito" : "Nós desfeitos", listaCurta(nos)]);
  const m = mira(h.apostas);
  if (m) L.push(["o", TV.MIRA, "A mira", [m.certeza && `Com certeza, você acertou ${m.certeza[0]} de ${m.certeza[1]}.`, m.duvida && `Na dúvida, ${m.certeza ? "" : "você acertou "}${m.duvida[0]} de ${m.duvida[1]}.`].filter(Boolean).join(" ")]);
  return L;
}
function acampamento() {
  const per = periodo(), a = alt(), n = R().CUMES.filter(c => c.alt <= a).length, tem = TV.coisas(n), L = linhasDoAcampamento();
  const cena = "A barraca e o quati" + (tem.length ? `, com ${tem.length === 1 ? tem[0] : tem.slice(0, -1).join(", ") + " e " + tem.at(-1)}` : "") + ".";
  const cor = { c: ["var(--espuma)", "#0a2a21"], o: ["#f2a63a", "#0a2a21"], d: ["var(--agua)", "#0a2a21"] };
  mostra("acampa", `<header class="cena ${per} baixa" role="img" aria-label="${esc(cena)}">${TV.acampamento(per, n)}</header><div class="col fim acampa"><h2 tabindex="-1" id="tit">${nomeDoAcampamento()}</h2>
<p class="onde">${mt(a)}.${n ? ` Você passou por ${n === 1 ? "um cume" : `${n} cumes`}.` : ""}</p><p>${n ? `O último deixou aqui ${COM_ARTIGO[tem.at(-1)] || esc(tem.at(-1))}.` : "O acampamento-base, ao pé da serra."}</p>
${L.length ? `<div class="linhas">${L.map(([k, i, b, t], j) => `<div style="--i:${j}"><i style="background:${cor[k][0]};color:${cor[k][1]}">${i.replace("<svg", '<svg width="26" height="26"')}</i><p><b>${esc(b)}</b><span>${esc(t)}</span></p></div>`).join("")}</div>` : ""}
<div class="pe-fim"><button class="bt claro" id="mp" data-enter>Voltar ao mapa</button></div></div>`);
  toque($("#mp"), () => mapa()); foco($("#tit"));
}

/* ---------- a cena do cume: primeiro o caminho feito; num toque, a serra que vem ---------- */
function cume(c, segue) {
  const per = periodo(), firmes = Object.values(territorios()).filter(t => t.estado === "conquistado").length;
  const px = R().cumeDepois(c.alt), pico = R().CUMES.at(-1).alt, ult = c.alt >= pico;
  mostra("cume", `<div class="pico ceu ${per}" data-e="a"><div class="mundo">${TV.mundo(c)}</div><div class="painel"><div class="col" id="pn" role="status"></div></div></div>`);
  const P = $(".pico"), W = $(".mundo"), pn = $("#pn");
  // em tela baixa o mundo encolhe um pouco, para caberem o quati e as Cataratas (antes) e o Pico da Prova (depois)
  const pos = () => {
    // deitado, a cena é mais alta que a tela e o painel fica preso embaixo da tela: a conta é pelo que se vê
    const s0 = W.clientWidth / MUNDO.w, reg = Math.min(P.clientHeight, altoDaTela()) - $(".painel").offsetHeight;
    const k = Math.max(.72, Math.min(1, reg / (602 * s0), .86 * reg / ((MUNDO.cy - 34) * s0))), e = s0 * k, cy = MUNDO.cy * e;
    W.style.setProperty("--k", k);
    W.style.setProperty("--y", -(P.dataset.e === "a" ? Math.max(0, Math.min(cy - Math.max(.24 * reg, 176 * e), MUNDO.h * e - reg)) : Math.max(0, cy - .86 * reg)) + "px");
  };
  const adiante = () => {
    P.dataset.e = "b"; $(".qcume")?.classList.replace("tras", "frente");
    pn.innerHTML = `<h2 class="t">Tem mais montanha</h2><p>${ult ? "Essas ainda não têm nome." : px.alt >= pico ? `A próxima é o Pico da Prova, ${mt(pico)}.` : `Próximo: ${esc(px.nome)}, ${mt(px.alt)}. Lá no fundo, o Pico da Prova.`}</p><button class="bt" id="sg">Seguir</button>`;
    pos(); marca(); toque($("#sg"), () => { anotaCume(c.alt); segue(); }); foco($("#sg"));
  };
  pn.innerHTML = `<h2 class="t">${esc(nomeCume(c))}, ${mt(c.alt)}</h2><p>Olhe de onde você saiu.</p><p class="sub">${s(Math.round(c.alt / R().METROS), "carta respondida", "cartas respondidas")}.${firmes ? ` ${s(firmes, "território firme", "territórios firmes")}.` : ""}${ult ? ` A prova é em ${curta(R().PROVA)}.` : ""}</p><button class="bt claro" id="ad">Olhar adiante</button>`;
  if (cumeVisto() == null) anotaCume(c.alt - 1); // a cena ficou devendo: se a página fechar antes do "Seguir", ela volta
  pos(); addEventListener("resize", pos); J.aoSair = () => removeEventListener("resize", pos);
  depois(2000, vibra); // quando a bandeira do topo finca
  toque($("#ad"), adiante); foco($("#ad"));
}

/* ---------- para o palco de teste: responde a carta da vez sem tocar na tela ---------- */
// como: "certo", "erro", "meio" (regra), "duvida" (questão certa, sem certeza), "falsa" (questão errada, com certeza).
function auto(como = "certo") {
  const r = J.rodada, i = r ? proximo(r) : -1; if (i < 0) return false;
  const it = r.fila[i], questao = J.porId[it.id].t === "questao";
  const ok = como === "duvida" ? "certo" : como === "falsa" ? "erro" : como === "meio" && J.porId[it.id].t !== "regra" ? "certo" : como;
  responder(it, { ok, certeza: !questao || it.volta ? null : como !== "duvida" && como !== "erro" });
  return proximo(r) >= 0;
}

TV.jogo = { iniciar, estagio, maisAvancou, naRodada, naParede, historia, mira, acontecimento, quatro, escapou, cruza, RESGATE };
})();
