// Trilha da Vaga: o progresso, no aparelho e no banco da página (tarefa T3).
//
// TV.dados.criar({usar, guarda, agora}) devolve:
//   abrir()                      na hora, só do aparelho: {estados, geral, tem}
//   ligar(aoMudar)               conecta ao banco e junta; resolve "ligado", "sem-conta" ou "fora" em até 10 s
//   gravarCarta(tema, id, estado), gravarGeral(parte), gravarRodada(rodada)
//   emCurso(), gravarEmCurso(rodada|null)      a rodada pela metade, só no aparelho
//   pendentes(), aoPendente(fn)  fn(quantas, situacao); devolve a função que desliga o aviso
//   situacao()                   "ligando", "ligado", "fora" ou "sem-conta"
//   tentar()                     tenta subir agora o que falta (já é chamado ao voltar a rede e ao voltar à aba)
//   fechar()                     solta escutas e temporizadores (para teste e palco); o aparelho fica como está
//   exportar()                   um texto com tudo o que está guardado (cartas, geral e rodadas), para a pessoa copiar
//   importar(texto, {ensaio})    confere o texto e JUNTA com o que há, pelas regras da junção; nunca apaga.
//                                Devolve {ok: true, feito, cartas, rodadas, mudou, guardado, curso} ou {ok: false, erro}.
//                                `guardado` é false se o aparelho não gravou tudo; `curso` é a rodada pela metade que
//                                a cópia trazia (quem decide se ela continua é o jogo).
//                                Com `ensaio`, só confere e conta, sem guardar nada.
//   guardando()                  false se o aparelho não está guardando (sem localStorage, bloqueado ou cheio):
//                                parte do progresso está só na memória e some ao fechar a página. Uma gravação que
//                                falhou fica na lista até entrar: outra que dê certo depois não apaga o aviso. A cada
//                                consulta (e no `reler`) as que faltam são tentadas de novo.
//   rodadaFechada(chave, dia)    true se a rodada com essa chave já foi fechada e guardada (por esta aba ou por outra)
//   reler()                      junta o que outra aba do mesmo aparelho gravou depois que esta abriu; true se mudou
//   historico()                  as rodadas fechadas guardadas no aparelho, em ordem, para leitura (cópias)
//
// Como não perde nada:
// - Toda gravação vai primeiro ao aparelho, na hora. O banco vem depois, em segundo plano.
// - Cada documento só é gravado depois de uma leitura confirmada dele (fromCache falso), feita logo
//   antes: `set` só se ele não existe, `update` só com o que falta lá. Um envio por vez.
// - O que vem do banco é sempre juntado (nunca copiado por cima) com as funções puras daqui:
//   juntar A com B é o mesmo que B com A, e juntar de novo não muda nada. Por isso reenvio,
//   gravação repetida e aviso atrasado não contam nada duas vezes.
(() => {
  const TV = globalThis.TV ??= {};

  const VERSAO = 1;
  const COPIA = "trilha-da-vaga/progresso"; // a marca do texto da cópia de segurança
  const CH_META = "tv:meta";
  const CH_DOC = "tv:d:";
  const CH_CURSO = "tv:curso";
  const GERAL = "jogo/geral";
  const PRAZO_LIGAR = 10000;
  const PRAZO_LEITURA = 20000;
  const PRAZO_ESCRITA = 150000; // o contrato diz que a recusa pode levar uns dois minutos
  const RECUO_MIN = 2000;
  const RECUO_MAX = 60000;
  const MAX_POR_MINUTO = 30; // freio: mais gravações que isso no mesmo documento é laço, não jogo
  const FATAIS = new Set(["revoked", "not_granted", "capability_disabled", "capability_removed"]);
  const DO_PEDIDO = new Set(["invalid_argument", "transform_error"]);
  const LEITURA = "leitura"; // leitura confirmada, feita antes de gravar
  const ESCUTA = "escuta"; // aviso confirmado da escuta
  const CACHE = "cache"; // aviso de cache ou com gravação própria ainda no ar: só junta

  const DIA = /^\d{4}-\d{2}-\d{2}$/;
  const SEGMENTO = /^[A-Za-z0-9_\-.~:@+]{1,200}$/;

  // ------------------------------------------------------------ miudezas

  const ehObj = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
  const numero = (x) => typeof x === "number" && Number.isFinite(x);
  const num = (x) => (numero(x) ? x : 0);
  const mapa = () => Object.create(null);
  const tem = (m, k) => Object.prototype.hasOwnProperty.call(m, k);
  const copia = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
  const chaveBoa = (k) => typeof k === "string" && k !== "" && k !== "__proto__";

  function analisa(texto) {
    if (typeof texto !== "string") return undefined;
    try { return JSON.parse(texto); } catch { return undefined; }
  }

  // Texto canônico: mesma coisa, mesmo texto, seja qual for a ordem das chaves.
  // Com `frouxo`, campo nulo e campo ausente são a mesma coisa.
  function canon(x, frouxo) {
    if (Array.isArray(x)) return "[" + x.map((y) => canon(y, frouxo)).join(",") + "]";
    if (ehObj(x)) {
      let s = "{";
      for (const k of Object.keys(x).sort()) {
        const v = x[k];
        if (v === undefined || (frouxo && v === null)) continue;
        s += JSON.stringify(k) + ":" + canon(v, frouxo) + ",";
      }
      return s + "}";
    }
    const j = JSON.stringify(x);
    return j === undefined ? "null" : j;
  }
  const igual = (a, b, frouxo) => canon(a, frouxo) === canon(b, frouxo);

  function instante(u) {
    const t = typeof u === "string" ? Date.parse(u) : NaN;
    return Number.isFinite(t) ? t : -Infinity;
  }

  // ------------------------------------------------------------ junção (funções puras)

  function normal(estado) {
    const r = copia(estado);
    if ("n" in r) r.n = num(r.n);
    return r;
  }

  const semN = (estado) => ({ ...estado, n: 0 });

  // Em cada carta vale a resposta mais nova (u maior); n é o maior dos dois.
  function juntarEstado(a, b) {
    const ta = ehObj(a);
    const tb = ehObj(b);
    if (!ta && !tb) return null;
    if (!ta) return normal(b);
    if (!tb) return normal(a);
    const ia = instante(a.u);
    const ib = instante(b.u);
    let vence;
    if (ia !== ib) vence = ia > ib ? a : b;
    else vence = canon(semN(a)) >= canon(semN(b)) ? a : b; // empate: desempate fixo, igual nos dois lados
    const r = copia(vence);
    if ("n" in a || "n" in b) r.n = Math.max(num(a.n), num(b.n));
    return r;
  }

  // A mesma rodada gravada duas vezes: vale a mais completa.
  function juntarRodada(a, b) {
    const ta = ehObj(a);
    const tb = ehObj(b);
    if (!ta && !tb) return null;
    if (!ta) return copia(b);
    if (!tb) return copia(a);
    const fa = num(a.feitas);
    const fb = num(b.feitas);
    if (fa !== fb) return copia(fa > fb ? a : b);
    // empate: o registro mais completo (o que traz, em `resp`, o prazo da ponte e as marcas); depois, desempate fixo
    const ra = riqueza(a);
    const rb = riqueza(b);
    if (ra !== rb) return copia(ra > rb ? a : b);
    return copia(canon(a) >= canon(b) ? a : b);
  }
  // Cada resposta de `resp` é [id, ok, certeza] e, desde a gamificação, pode trazer mais dois itens: os dias da ponte
  // (ou 0) e as marcas do que aconteceu. Registro antigo, sem eles, continua valendo, como "sem ponte e sem marca".
  function riqueza(r) {
    if (!Array.isArray(r.resp)) return 0;
    // conta o que o registro diz, e não o tamanho dele: uma ponte e cada marca valem um
    return r.resp.reduce((n, x) => n + (Array.isArray(x) ? (numero(x[3]) && x[3] > 0 ? 1 : 0) + (typeof x[4] === "string" ? x[4].length : 0) : 0), 0);
  }

  // O geral vira um mapa raso ("liberados/<tema>", "dias/<dia>", "v") para juntar chave a chave.
  function achatarGeral(g) {
    const m = mapa();
    if (!ehObj(g)) return m;
    for (const campo of Object.keys(g)) {
      if (!chaveBoa(campo) || campo.includes("/")) continue;
      const valor = g[campo];
      if (campo === "v") { if (numero(valor)) m.v = valor; continue; }
      const conhecido = campo === "liberados" || campo === "conquistas" || campo === "dias";
      if (ehObj(valor)) {
        for (const k of Object.keys(valor)) {
          if (!chaveBoa(k)) continue;
          const x = valor[k];
          const vale = campo === "dias" ? numero(x) && x >= 0
            : conhecido ? typeof x === "string" && DIA.test(x)
              : x !== null && x !== undefined;
          if (vale) m[campo + "/" + k] = copia(x);
        }
      } else if (!conhecido && valor !== null && valor !== undefined) {
        m[campo] = copia(valor); // campo de versão futura: guardado como veio
      }
    }
    return m;
  }

  function juntaGeral(k, a, b) {
    if (a === undefined) return b;
    if (b === undefined) return a;
    if (k === "v" || k.startsWith("dias/")) return Math.max(a, b);
    if (k.startsWith("liberados/") || k.startsWith("conquistas/")) return a <= b ? a : b; // o dia mais antigo
    return canon(a) >= canon(b) ? a : b;
  }

  function montarGeral(m, parcial) {
    const g = mapa();
    if (!parcial) { g.v = VERSAO; g.liberados = mapa(); g.conquistas = mapa(); g.dias = mapa(); }
    for (const k of Object.keys(m).sort()) {
      const i = k.indexOf("/");
      if (i < 0) { g[k] = m[k]; continue; }
      const campo = k.slice(0, i);
      if (!ehObj(g[campo])) g[campo] = mapa();
      g[campo][k.slice(i + 1)] = m[k];
    }
    return copia(g);
  }

  // conquistas ficam com o dia mais antigo; liberados somam; dias ficam com o maior.
  function juntarGeral(a, b) {
    const ma = achatarGeral(a);
    const mb = achatarGeral(b);
    for (const k of Object.keys(mb)) ma[k] = juntaGeral(k, tem(ma, k) ? ma[k] : undefined, mb[k]);
    return montarGeral(ma);
  }

  // ------------------------------------------------------------ os três tipos de documento

  function filtra(obj) {
    const m = mapa();
    if (!ehObj(obj)) return m;
    for (const k of Object.keys(obj)) if (chaveBoa(k) && ehObj(obj[k])) m[k] = copia(obj[k]);
    return m;
  }

  // achata: corpo do documento -> mapa raso; monta: o contrário; junta: por chave;
  // atras: o remoto está atrás de um jeito que uma gravação resolve com certeza;
  // importa: o que só existe no banco entra no aparelho.
  const TIPOS = {
    cartas: {
      achata: (corpo) => filtra(ehObj(corpo) ? corpo.c : null),
      monta: (m) => ({ c: m }),
      junta: (k, a, b) => juntarEstado(a, b),
      atras: (loc, rem) => instante(rem.u) < instante(loc.u) || num(rem.n) < num(loc.n),
      importa: true,
    },
    rodadas: {
      achata: (corpo) => filtra(ehObj(corpo) ? corpo.r : null),
      monta: (m) => ({ r: m }),
      junta: (k, a, b) => juntarRodada(a, b),
      atras: (loc, rem) => num(rem.feitas) < num(loc.feitas),
      importa: false, // o aparelho só guarda as rodadas que ele mesmo jogou
    },
    geral: {
      achata: achatarGeral,
      monta: (m, inteiro) => montarGeral(m, !inteiro),
      junta: juntaGeral,
      atras: (loc) => !ehObj(loc) && !Array.isArray(loc),
      importa: true,
    },
  };

  function tipoDe(caminho) {
    if (caminho === GERAL) return TIPOS.geral;
    const [col, id, resto] = String(caminho).split("/");
    if (resto !== undefined || !id || id === "." || id === ".." || !SEGMENTO.test(id)) return null;
    if (col === "cartas") return TIPOS.cartas;
    if (col === "rodadas" && /^\d{4}-\d{2}$/.test(id)) return TIPOS.rodadas;
    return null;
  }

  function segmento(texto) {
    const s = String(texto ?? "").replace(/[^A-Za-z0-9_\-.~:@+]/g, "_").slice(0, 120);
    return !s || s === "." || s === ".." ? "_" : s;
  }

  const limpa = (texto) => String(texto).replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 80);

  // ------------------------------------------------------------ o jogo guardado

  function criar(opcoes) {
    const { usar, guarda, agora, relogio, sorte } = opcoes ?? {};
    const T = relogio && typeof relogio.setTimeout === "function"
      ? relogio
      : { setTimeout: (f, ms) => setTimeout(f, ms), clearTimeout: (id) => clearTimeout(id) };
    const acaso = typeof sorte === "function" ? sorte : Math.random;

    function data() {
      try {
        const d = typeof agora === "function" ? agora() : new Date();
        if (d instanceof Date && Number.isFinite(d.getTime())) return d;
      } catch { /* cai no relógio do aparelho */ }
      return new Date();
    }
    const agoraMs = () => data().getTime();
    const dois = (n) => String(n).padStart(2, "0");
    function diaLocal() { const d = data(); return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`; }
    function horaLocal() { const d = data(); return dois(d.getHours()) + dois(d.getMinutes()) + dois(d.getSeconds()); }

    // ---------- aparelho (localStorage pode faltar ou lançar erro)

    // undefined: não deu para ler; null: não existe; texto: o que está lá
    function ler(chave) {
      try { return guarda ? guarda.getItem(chave) : undefined; } catch { return undefined; }
    }
    // As gravações no aparelho que falharam e ainda não entraram: chave -> como refazer. Uma gravação que dá certo só
    // tira da lista a própria chave: o aviso de "não está guardando" fica enquanto restar alguma.
    const faltaGuardar = new Map();
    function escrever(chave, texto, refazer) {
      try { if (guarda) { guarda.setItem(chave, texto); faltaGuardar.delete(chave); return true; } } catch { /* cheio ou bloqueado */ }
      if (guarda) faltaGuardar.set(chave, refazer ?? (() => escrever(chave, texto)));
      return false;
    }
    function apagar(chave) {
      faltaGuardar.delete(chave);
      try { if (guarda) guarda.removeItem(chave); } catch { /* fica */ }
    }
    function regravar() {
      for (const refazer of [...faltaGuardar.values()]) { try { refazer(); } catch { /* continua na lista */ } }
      return faltaGuardar.size === 0;
    }
    function guardando() { return !!guarda && (faltaGuardar.size === 0 || regravar()); }
    function chavesDaGuarda() {
      const lista = [];
      try {
        const n = guarda ? guarda.length : 0;
        for (let i = 0; i < n; i += 1) { const k = guarda.key(i); if (typeof k === "string") lista.push(k); }
      } catch { /* sem lista: vale o índice do meta */ }
      return lista;
    }

    let meta = { v: VERSAO, ap: "", docs: [] };
    function salvarMeta() { escrever(CH_META, JSON.stringify(meta), salvarMeta); }
    function lerMeta() {
      const x = analisa(ler(CH_META));
      if (ehObj(x)) {
        meta = {
          ...x,
          v: Math.max(num(x.v), VERSAO),
          ap: typeof x.ap === "string" && /^[a-z0-9]{2,12}$/.test(x.ap) ? x.ap : "",
          docs: Array.isArray(x.docs) ? x.docs.filter((c) => typeof c === "string") : [],
        };
      }
      if (!meta.ap) meta.ap = Math.random().toString(36).slice(2, 6).padEnd(4, "0");
      salvarMeta(); // mesmo sem mudança: é a prova, logo ao abrir, de que o aparelho guarda (ver `guardando`)
    }

    const docs = new Map(); // caminho -> documento em memória
    function pega(caminho) {
      let doc = docs.get(caminho);
      if (!doc) {
        doc = {
          caminho, tipo: tipoDe(caminho), m: mapa(), sujo: new Set(), durante: new Set(), voando: false,
          conferir: false, pausa: 0, recusas: 0, escritas: [], bruto: null, ver: VERSAO,
        };
        docs.set(caminho, doc);
      }
      return doc;
    }

    function interpretar(bruto, tipo) {
      const x = analisa(bruto);
      if (!ehObj(x)) return null;
      let m;
      try { m = tipo.achata(x.d); } catch { return null; }
      const s = new Set(Array.isArray(x.s) ? x.s.filter((k) => typeof k === "string" && tem(m, k)) : []);
      return { m, s, v: Math.max(num(x.v), VERSAO) };
    }

    // Outra aba do mesmo aparelho gravou este documento: o que ela pôs lá entra na memória, pelas regras da junção.
    // Devolve true se a memória mudou.
    function juntarDoAparelho(doc) {
      const la = ler(CH_DOC + doc.caminho);
      if (typeof la !== "string" || la === doc.bruto) return false;
      const outro = interpretar(la, doc.tipo);
      if (!outro) return false;
      let mudou = false;
      for (const k of Object.keys(outro.m)) {
        const meu = tem(doc.m, k) ? doc.m[k] : undefined;
        if (meu === undefined || !igual(meu, outro.m[k], true)) {
          const j = doc.tipo.junta(k, meu, outro.m[k]);
          if (meu === undefined || !igual(j, meu)) mudou = true;
          doc.m[k] = j;
        }
        if (outro.s.has(k) && igual(doc.m[k], outro.m[k], true)) doc.sujo.add(k);
      }
      doc.ver = Math.max(doc.ver, outro.v);
      return mudou;
    }

    function salvarDoc(doc) {
      juntarDoAparelho(doc); // antes de gravar por cima
      const texto = JSON.stringify({ v: doc.ver, d: doc.tipo.monta(doc.m, true), s: [...doc.sujo] });
      if (escrever(CH_DOC + doc.caminho, texto, () => salvarDoc(doc))) doc.bruto = texto;
      if (!meta.docs.includes(doc.caminho)) { meta.docs.push(doc.caminho); salvarMeta(); }
    }

    // Sem banco, duas abas do mesmo aparelho só se enxergam pelo que está guardado: ao voltar para uma aba, ela relê.
    // O documento que sumiu do aparelho com a página aberta (navegador limpo) é gravado de novo.
    function reler() {
      regravar();
      const caminhos = new Set(docs.keys());
      for (const k of chavesDaGuarda()) if (k.startsWith(CH_DOC)) caminhos.add(k.slice(CH_DOC.length));
      let mudou = false;
      for (const caminho of caminhos) {
        const tipo = tipoDe(caminho);
        if (!tipo) continue;
        const la = ler(CH_DOC + caminho);
        const meu = docs.get(caminho);
        if (la === undefined || (meu ? la === meu.bruto : !interpretar(la, tipo))) continue;
        const doc = pega(caminho);
        if (juntarDoAparelho(doc)) mudou = true;
        if (Object.keys(doc.m).length) salvarDoc(doc);
      }
      return mudou;
    }

    function carregar() {
      lerMeta();
      const caminhos = new Set(meta.docs);
      for (const k of chavesDaGuarda()) if (k.startsWith(CH_DOC)) caminhos.add(k.slice(CH_DOC.length));
      for (const caminho of caminhos) {
        const tipo = tipoDe(caminho);
        if (!tipo) continue;
        const bruto = ler(CH_DOC + caminho);
        const lido = interpretar(bruto, tipo); // dado estragado é ignorado: o banco devolve depois
        if (!lido) continue;
        const doc = pega(caminho);
        doc.m = lido.m;
        doc.sujo = lido.s;
        doc.ver = lido.v;
        doc.bruto = bruto;
      }
    }

    function atualDe(id) {
      let e = null;
      for (const doc of docs.values()) if (doc.tipo === TIPOS.cartas && tem(doc.m, id)) e = juntarEstado(e, doc.m[id]);
      return e;
    }

    function abrir() {
      const estados = {};
      let achou = false;
      for (const doc of docs.values()) {
        if (doc.tipo !== TIPOS.cartas) continue;
        for (const id of Object.keys(doc.m)) {
          estados[id] = juntarEstado(tem(estados, id) ? estados[id] : null, doc.m[id]);
          achou = true;
        }
      }
      const g = docs.get(GERAL);
      const geral = montarGeral(g ? g.m : mapa());
      if (g && Object.keys(g.m).some((k) => k !== "v")) achou = true;
      return { estados, geral, tem: achou };
    }

    function geralAtual() {
      const g = docs.get(GERAL);
      return montarGeral(g ? g.m : mapa());
    }

    // ---------- avisos

    let situ = "ligando";
    let ouvinte = null;
    const ouvintesPend = new Set();
    let ultimoAviso = "";

    function pendentes() {
      let n = 0;
      for (const doc of docs.values()) n += doc.sujo.size;
      return n;
    }
    function avisar() {
      const n = pendentes();
      const marca = n + "|" + situ;
      if (marca === ultimoAviso) return;
      ultimoAviso = marca;
      for (const fn of [...ouvintesPend]) { try { fn(n, situ); } catch { /* a tela que se vire */ } }
    }
    function aoPendente(fn) {
      if (typeof fn !== "function") return () => {};
      ouvintesPend.add(fn);
      return () => { ouvintesPend.delete(fn); };
    }
    function mudaSitu(s) { if (situ !== s) { situ = s; avisar(); } }
    function mudouLocal() {
      if (typeof ouvinte !== "function") return;
      try { ouvinte(abrir()); } catch { /* erro da tela não derruba os dados */ }
    }

    // ---------- temporizadores (todos param quando o banco é perdido)

    const vivos = new Set();
    function depois(fn, ms) {
      const id = T.setTimeout(() => { vivos.delete(id); fn(); }, ms);
      vivos.add(id);
      return id;
    }
    function cancela(id) { if (id !== null && id !== undefined) { vivos.delete(id); T.clearTimeout(id); } }
    function comPrazo(chamar, ms) {
      return new Promise((res, rej) => {
        const id = depois(() => rej({ code: "prazo" }), ms);
        let p;
        try { p = Promise.resolve(chamar()); } catch (e) { p = Promise.reject(e); }
        p.then((v) => { cancela(id); res(v); }, (e) => { cancela(id); rej(e); });
      });
    }

    // ---------- junção com o que vem do banco

    const enviados = new Map(); // caminho + chave -> o que já subiu nesta visita

    function precisa(doc, k, rem) {
      const loc = doc.m[k];
      if (rem === undefined) return true;
      if (igual(loc, rem, true)) return false;
      if (doc.tipo.atras(loc, rem)) return true;
      // diferença que uma gravação talvez não resolva: tenta uma vez só por visita
      return enviados.get(doc.caminho + "\n" + k) !== canon(loc);
    }

    // Junta o remoto no local. Devolve true se o local mudou.
    function absorver(doc, remoto, modo) {
      const { tipo } = doc;
      let mudou = false;
      if (remoto) {
        for (const k of Object.keys(remoto)) {
          const tenho = tem(doc.m, k);
          if (!tenho && !tipo.importa) continue;
          if (tenho && igual(doc.m[k], remoto[k], true)) continue;
          const j = tipo.junta(k, tenho ? doc.m[k] : undefined, remoto[k]);
          if (tenho && igual(j, doc.m[k])) continue;
          doc.m[k] = j;
          if (doc.voando) doc.durante.add(k);
          mudou = true;
        }
      }
      let sujoMudou = false;
      if (modo !== CACHE) {
        const falta = new Set();
        for (const k of Object.keys(doc.m)) {
          if (precisa(doc, k, remoto && tem(remoto, k) ? remoto[k] : undefined)) falta.add(k);
        }
        if (modo === LEITURA) {
          sujoMudou = falta.size !== doc.sujo.size || [...falta].some((k) => !doc.sujo.has(k));
          doc.sujo = falta;
        } else {
          for (const k of falta) if (!doc.sujo.has(k)) { doc.sujo.add(k); sujoMudou = true; }
        }
      }
      if (mudou || sujoMudou) salvarDoc(doc);
      return mudou;
    }

    // ---------- envio: um documento por vez, uma leitura confirmada antes de cada gravação

    let banco = null;
    let parado = false;
    let bombeando = false;
    let timerBomba = null;
    let falhas = 0;
    let cheio = false;

    function proximo() {
      const t = agoraMs();
      for (const doc of docs.values()) if ((doc.sujo.size || doc.conferir) && doc.pausa <= t) return doc;
      return null;
    }

    function agendar(ms) {
      if (!banco || parado || bombeando) return;
      cancela(timerBomba);
      timerBomba = depois(bombear, ms);
    }

    function pausar(doc, ms) {
      doc.pausa = agoraMs() + ms;
      depois(() => { if (timerBomba === null) agendar(0); }, ms + 1);
    }

    function recuo() {
      const base = Math.min(RECUO_MAX, RECUO_MIN * 2 ** Math.min(falhas - 1, 10));
      return Math.round(Math.max(cheio ? 30000 : 0, base) * (0.75 + acaso() / 2));
    }

    function falhou(doc, erro) {
      const code = erro && typeof erro.code === "string" ? erro.code : "";
      if (FATAIS.has(code)) { perder(); return "fim"; }
      if (code === "quota_exceeded") { doc.pausa = Infinity; return "pausa"; } // fica no aparelho até a próxima visita
      if (DO_PEDIDO.has(code)) {
        doc.recusas += 1;
        if (doc.recusas >= 3) doc.pausa = Infinity;
        else pausar(doc, 2000 * doc.recusas); // pode ser documento que sumiu: lê de novo
        return "pausa";
      }
      if (code === "resource_exhausted") cheio = true;
      return "falha"; // `unavailable`, prazo estourado e código desconhecido: tenta de novo, com espera
    }

    async function enviar(doc) {
      let ref;
      try { ref = banco.doc(doc.caminho); } catch { doc.pausa = Infinity; return "pausa"; }
      let foto;
      try { foto = await comPrazo(() => ref.get(), PRAZO_LEITURA); } catch (e) { return falhou(doc, e); }
      if (parado) return "fim";
      const m = foto && foto.metadata;
      if (!m || m.fromCache !== false || m.hasPendingWrites === true) return "falha"; // não confirmada: não grava
      const existe = foto.exists === true;
      let remoto = null;
      if (existe) { try { remoto = doc.tipo.achata(foto.data()); } catch { return "falha"; } }
      doc.conferir = false;
      mudaSitu("ligado");
      if (absorver(doc, remoto, LEITURA)) mudouLocal();
      if (!doc.sujo.size) return "ok";

      const chaves = existe ? [...doc.sujo] : Object.keys(doc.m);
      const parte = mapa();
      for (const k of chaves) parte[k] = doc.m[k];
      const corpo = copia(doc.tipo.monta(parte, !existe));
      doc.durante.clear();
      doc.voando = true;
      try {
        await comPrazo(() => (existe ? ref.update(corpo) : ref.set(corpo)), PRAZO_ESCRITA);
      } catch (e) {
        doc.voando = false;
        return falhou(doc, e);
      }
      doc.voando = false;
      for (const k of chaves) {
        enviados.set(doc.caminho + "\n" + k, canon(parte[k]));
        if (!doc.durante.has(k)) doc.sujo.delete(k); // mexida durante o envio continua na fila
      }
      doc.durante.clear();
      doc.recusas = 0;
      salvarDoc(doc);
      if (parado) return "fim";
      const t = agoraMs();
      doc.escritas = doc.escritas.filter((x) => t - x < 60000);
      doc.escritas.push(t);
      if (doc.escritas.length > MAX_POR_MINUTO) pausar(doc, 300000);
      // se outra cópia criou o mesmo documento no mesmo instante, um `set` cobre o outro: confere depois
      if (!existe) depois(() => { doc.conferir = true; if (timerBomba === null) agendar(0); }, 8000 + Math.round(acaso() * 4000));
      return "ok";
    }

    async function bombear() {
      timerBomba = null;
      if (bombeando || parado || !banco) return;
      bombeando = true;
      let falha = false;
      try {
        for (let voltas = 0; voltas < 500; voltas += 1) {
          const doc = proximo();
          if (!doc) break;
          const r = await enviar(doc);
          avisar();
          if (parado || r === "fim") return;
          if (r === "falha") { falha = true; break; }
        }
      } catch {
        falha = true;
      } finally {
        bombeando = false;
      }
      if (parado) return;
      if (falha) {
        falhas += 1;
        mudaSitu("fora");
        timerBomba = depois(bombear, recuo());
      } else {
        falhas = 0;
        cheio = false;
        if (proximo()) agendar(0);
      }
      avisar();
    }

    function tentar() {
      if (banco && !parado && !bombeando && proximo()) agendar(0);
    }

    // ---------- escutas: duas, uma na coleção das cartas e uma no geral

    const escutas = {
      cartas: { cancelar: null, ok: false, tent: 0, vez: 0 },
      geral: { cancelar: null, ok: false, tent: 0, vez: 0 },
    };
    let promessa = null;
    let resolver = null;
    let prazo = null;

    function resolve(valor) {
      if (!resolver) return;
      const r = resolver;
      resolver = null;
      cancela(prazo);
      prazo = null;
      r(valor);
    }

    function soltar(e) {
      e.vez += 1;
      if (e.cancelar) { try { e.cancelar(); } catch { /* já morta */ } }
      e.cancelar = null;
    }

    // Sem banco até a página ser aberta de novo: o jogo segue só com o aparelho.
    function perder() {
      if (parado) return;
      parado = true;
      soltar(escutas.cartas);
      soltar(escutas.geral);
      for (const id of vivos) T.clearTimeout(id);
      vivos.clear();
      timerBomba = null;
      prazo = null;
      mudaSitu("sem-conta");
      resolve("sem-conta");
    }

    function chegouCartas(foto, modo) {
      let mudou = false;
      const vistos = new Set();
      for (const d of Array.isArray(foto && foto.docs) ? foto.docs : []) {
        if (!d || d.exists === false || typeof d.id !== "string") continue;
        const caminho = "cartas/" + d.id;
        if (tipoDe(caminho) !== TIPOS.cartas) continue;
        let remoto;
        try { remoto = TIPOS.cartas.achata(d.data()); } catch { continue; }
        vistos.add(caminho);
        if (!docs.has(caminho) && !Object.keys(remoto).length) continue;
        if (absorver(pega(caminho), remoto, modo)) mudou = true;
      }
      if (modo === ESCUTA) {
        // confirmado que o documento não existe no banco: o que o aparelho tem precisa subir
        for (const doc of [...docs.values()]) {
          if (doc.tipo === TIPOS.cartas && !vistos.has(doc.caminho)) absorver(doc, null, modo);
        }
      }
      return mudou;
    }

    function chegouGeral(foto, modo) {
      const existe = !!foto && foto.exists === true;
      if (!existe && modo === CACHE) return false; // nada no cache não quer dizer nada no banco
      const remoto = existe ? TIPOS.geral.achata(foto.data()) : null;
      if (!docs.has(GERAL) && !(remoto && Object.keys(remoto).length)) return false;
      return absorver(pega(GERAL), remoto, modo);
    }

    function chegou(nome, foto) {
      const e = escutas[nome];
      const m = foto && foto.metadata;
      const respondeu = !!m && m.fromCache === false;
      const modo = respondeu && m.hasPendingWrites !== true ? ESCUTA : CACHE;
      let mudou = false;
      try { mudou = nome === "cartas" ? chegouCartas(foto, modo) : chegouGeral(foto, modo); } catch { /* aviso estranho: ignora */ }
      e.tent = 0;
      if (respondeu) {
        e.ok = true;
        if (falhas === 0) mudaSitu("ligado");
        if (escutas.cartas.ok && escutas.geral.ok) resolve("ligado");
      }
      if (mudou) mudouLocal();
      if ((modo === ESCUTA || timerBomba === null) && proximo()) agendar(0);
      avisar();
    }

    function morreu(nome, erro) {
      const e = escutas[nome];
      soltar(e);
      const code = erro && typeof erro.code === "string" ? erro.code : "";
      if (FATAIS.has(code)) { perder(); return; }
      if (DO_PEDIDO.has(code)) return; // refazer não resolve
      e.tent += 1;
      const base = (code === "resource_exhausted" ? 60000 : 3000) * 2 ** Math.min(e.tent - 1, 6);
      depois(() => escutar(nome), Math.round(Math.min(120000, base) * (0.75 + acaso() / 2)));
    }

    function escutar(nome) {
      if (parado || !banco) return;
      const e = escutas[nome];
      soltar(e);
      const vez = e.vez;
      try {
        const ref = nome === "cartas" ? banco.collection("cartas") : banco.doc(GERAL);
        const cancelar = ref.onSnapshot(
          (foto) => { if (e.vez === vez && !parado) chegou(nome, foto); },
          (erro) => { if (e.vez === vez && !parado) morreu(nome, erro); },
        );
        if (e.vez === vez) e.cancelar = typeof cancelar === "function" ? cancelar : null;
        else if (typeof cancelar === "function") { try { cancelar(); } catch { /* já morta */ } }
      } catch (erro) {
        if (e.vez === vez) morreu(nome, erro);
      }
    }

    function conectar() {
      if (typeof usar !== "function") { perder(); return; }
      let p;
      try { p = Promise.resolve(usar("db")); } catch { perder(); return; }
      p.then((db) => {
        if (parado) return;
        if (!db || typeof db.doc !== "function" || typeof db.collection !== "function") { perder(); return; }
        banco = db;
        // as rodadas não têm escuta: confere uma vez por visita se as já enviadas continuam lá
        for (const doc of docs.values()) if (doc.tipo === TIPOS.rodadas && Object.keys(doc.m).length) doc.conferir = true;
        escutar("cartas");
        escutar("geral");
        agendar(0);
      }, () => { perder(); });
    }

    function eventos() {
      try {
        if (typeof globalThis.addEventListener === "function") {
          globalThis.addEventListener("online", tentar);
          globalThis.addEventListener("pageshow", tentar);
        }
        const d = globalThis.document;
        if (d && typeof d.addEventListener === "function") {
          d.addEventListener("visibilitychange", () => { if (d.visibilityState === "visible") tentar(); });
        }
      } catch { /* sem eventos: os temporizadores bastam */ }
    }

    function ligar(aoMudar) {
      if (typeof aoMudar === "function") ouvinte = aoMudar;
      if (promessa) return promessa;
      promessa = new Promise((res) => { resolver = res; });
      prazo = depois(() => {
        prazo = null;
        if (situ === "ligando") mudaSitu("fora");
        resolve(situ === "sem-conta" ? "sem-conta" : "fora");
      }, PRAZO_LIGAR);
      eventos();
      conectar(); // não espera: `usar` pode levar mais de um minuto
      return promessa;
    }

    // ---------- gravações do jogo

    function marca(doc, k) {
      doc.sujo.add(k);
      if (doc.voando) doc.durante.add(k);
    }

    function gravou(doc) {
      salvarDoc(doc);
      agendar(0);
      avisar();
    }

    function gravarCarta(tema, id, estado) {
      if (!chaveBoa(id) || !ehObj(estado)) return null;
      const doc = pega("cartas/" + segmento(tema));
      const novo = copia(estado);
      const antes = atualDe(id);
      // A resposta dada agora vence a anterior, mesmo com o relógio deste aparelho atrasado.
      let t = instante(novo.u);
      const semU = t === -Infinity;
      if (semU) t = agoraMs();
      let empurrou = false;
      if (antes) {
        const ta = instante(antes.u);
        if (ta !== -Infinity && t <= ta && !igual(antes, novo)) { t = ta + 1; empurrou = true; }
        if ("n" in antes || "n" in novo) novo.n = Math.max(num(novo.n), num(antes.n));
      }
      if (semU || empurrou) novo.u = new Date(t).toISOString();
      if (tem(doc.m, id) && igual(doc.m[id], novo)) return copia(novo); // nada mudou: nada a enviar
      doc.m[id] = novo;
      marca(doc, id);
      gravou(doc);
      return copia(novo);
    }

    function gravarGeral(parte) {
      const raso = achatarGeral(parte);
      let doc = docs.get(GERAL);
      let mudou = false;
      for (const k of Object.keys(raso)) {
        doc ??= pega(GERAL);
        const tenho = tem(doc.m, k);
        const j = juntaGeral(k, tenho ? doc.m[k] : undefined, raso[k]);
        if (tenho && igual(j, doc.m[k])) continue;
        doc.m[k] = j;
        marca(doc, k);
        mudou = true;
      }
      if (mudou) {
        if (!tem(doc.m, "v")) { doc.m.v = VERSAO; marca(doc, "v"); }
        gravou(doc);
      }
      return geralAtual();
    }

    // Devolve a chave da rodada. A mesma rodada (mesma `chave`, ou mesmo dia e hora neste
    // aparelho) gravada de novo é a mesma entrada, nunca uma segunda.
    function gravarRodada(rodada) {
      if (!ehObj(rodada)) return null;
      const r = copia(rodada);
      const d = typeof r.d === "string" && DIA.test(r.d) ? r.d : diaLocal();
      r.d = d;
      let chave = typeof r.chave === "string" && r.chave ? limpa(r.chave) : "";
      delete r.chave;
      if (!chave) {
        const h = typeof r.h === "string" && r.h ? limpa(r.h).replace(/_/g, "") : horaLocal();
        chave = `${d}_${h}_${meta.ap}`;
      }
      const doc = pega("rodadas/" + d.slice(0, 7));
      const tenho = tem(doc.m, chave);
      const j = juntarRodada(tenho ? doc.m[chave] : undefined, r);
      if (tenho && igual(j, doc.m[chave])) return chave;
      doc.m[chave] = j;
      marca(doc, chave);
      gravou(doc);
      return chave;
    }

    // ---------- a rodada pela metade, só no aparelho

    let cursoNaMemoria = null;
    let cursoSoNaMemoria = false;

    function emCurso() {
      const bruto = ler(CH_CURSO);
      // a gravação desta aba falhou: o que está no aparelho é de antes, e vale a memória
      if (bruto === undefined || cursoSoNaMemoria) return copia(cursoNaMemoria) ?? null;
      const x = analisa(bruto);
      return ehObj(x) && ehObj(x.r) ? x.r : null;
    }

    function gravarEmCurso(rodada) {
      if (!ehObj(rodada)) {
        cursoNaMemoria = null;
        cursoSoNaMemoria = false;
        apagar(CH_CURSO);
        return;
      }
      cursoNaMemoria = copia(rodada);
      salvarCurso();
    }
    function salvarCurso() {
      if (!cursoNaMemoria) { faltaGuardar.delete(CH_CURSO); return; }
      cursoSoNaMemoria = !escrever(CH_CURSO, JSON.stringify({ v: VERSAO, r: cursoNaMemoria }), salvarCurso);
    }
    // A rodada já fechada fica no documento do mês dela, com a chave limpa (ver `gravarRodada`).
    function rodadaFechada(chave, d) {
      if (typeof chave !== "string" || !chave || typeof d !== "string" || !DIA.test(d)) return false;
      const doc = docs.get("rodadas/" + d.slice(0, 7));
      return !!doc && tem(doc.m, limpa(chave));
    }

    // As rodadas fechadas que o aparelho guarda, da mais antiga para a mais nova: cópias, com a `chave` de cada uma.
    // É o que o jogo lê para saber o que já aconteceu (pontes, nós, placas, a mira); nada daqui é gravado de volta.
    function historico() {
      const lista = [];
      for (const doc of docs.values()) {
        if (doc.tipo !== TIPOS.rodadas) continue;
        for (const chave of Object.keys(doc.m)) lista.push({ ...copia(doc.m[chave]), chave });
      }
      const quando = (r) => (typeof r.h === "string" ? r.h : typeof r.d === "string" ? r.d : "");
      return lista.sort((a, b) => (quando(a) < quando(b) ? -1 : quando(a) > quando(b) ? 1 : a.chave < b.chave ? -1 : a.chave > b.chave ? 1 : 0));
    }

    // ---------- cópia de segurança: o progresso inteiro num texto, e de volta

    function exportar() {
      const d = mapa();
      for (const caminho of [...docs.keys()].sort()) {
        const doc = docs.get(caminho);
        if (doc.tipo && Object.keys(doc.m).length) d[caminho] = doc.tipo.monta(doc.m, true);
      }
      // A rodada pela metade vai junto: sem ela, a cópia feita no meio da rodada perdia a fila e o fechamento.
      // Versão antiga do jogo ignora o campo.
      const curso = emCurso();
      return JSON.stringify({ copia: COPIA, v: VERSAO, feito: data().toISOString(), docs: d, fim: Object.keys(d).length,
        ...(ehObj(curso) && Array.isArray(curso.fila) ? { curso } : {}) });
    }

    const recusa = (erro) => ({ ok: false, erro });
    function importar(texto, opcoes) {
      const ensaio = !!(opcoes && opcoes.ensaio);
      if (typeof texto !== "string" || !texto.trim()) return recusa("Não há texto para restaurar.");
      const limpo = texto.replace(/^\uFEFF/, "").trim();
      let x = analisa(limpo);
      // E-mail e nota podem quebrar a linha no meio e trocar as aspas retas por curvas. A cópia não tem espaço nem
      // aspas dentro dos valores (só ids, dias e números): se não se lê como veio, tenta sem isso.
      if (x === undefined) x = analisa(limpo.replace(/[\u201C\u201D\u201E\u2033]/g, '"').replace(/[\s\u00A0\u200B-\u200D\u2060\uFEFF]+/g, ""));
      if (x === undefined) {
        return recusa(/^\{\s*"copia"\s*:/.test(limpo) // começa como uma cópia e não fecha: veio cortada
          ? "A cópia está incompleta: falta um pedaço do texto. Copie de novo, inteira."
          : "Este texto não é uma cópia do progresso.");
      }
      if (!ehObj(x) || x.copia !== COPIA || !ehObj(x.docs)) return recusa("Este texto não é uma cópia do progresso.");
      if (!numero(x.v) || x.v < 1) return recusa("Esta cópia está estragada: não diz a versão.");
      if (x.v > VERSAO) return recusa("Esta cópia foi feita por uma versão mais nova do jogo. Atualize a página e tente de novo.");
      if (numero(x.fim) && x.fim !== Object.keys(x.docs).length) return recusa("A cópia está incompleta: falta um pedaço do texto. Copie de novo, inteira.");
      // primeiro lê tudo; só depois guarda: texto com um documento ruim no meio não entra pela metade
      const lidos = [];
      let cartas = 0;
      let rodadas = 0;
      for (const caminho of Object.keys(x.docs)) {
        const tipo = tipoDe(caminho);
        if (!tipo) continue; // documento que esta versão não conhece: fica de fora
        let m;
        try { m = tipo.achata(x.docs[caminho]); } catch { return recusa("Esta cópia está estragada: um pedaço dela não se lê."); }
        const n = Object.keys(m).length;
        if (!n) continue;
        if (tipo === TIPOS.cartas) cartas += n;
        if (tipo === TIPOS.rodadas) rodadas += n;
        lidos.push({ caminho, tipo, m });
      }
      const curso = ehObj(x.curso) && Array.isArray(x.curso.fila) && typeof x.curso.chave === "string" && typeof x.curso.d === "string" && DIA.test(x.curso.d)
        ? copia(x.curso) : null;
      if (!lidos.length) return recusa("Esta cópia está vazia.");
      let mudou = 0;
      for (const { caminho, tipo, m } of lidos) {
        const doc = ensaio ? docs.get(caminho) : pega(caminho);
        let tocou = false;
        for (const k of Object.keys(m)) {
          const tenho = !!doc && tem(doc.m, k);
          if (tenho && igual(doc.m[k], m[k], true)) continue;
          const j = tipo.junta(k, tenho ? doc.m[k] : undefined, m[k]);
          if (tenho && igual(j, doc.m[k])) continue; // o que há aqui é mais novo: fica
          mudou += 1;
          if (ensaio) continue;
          doc.m[k] = j;
          marca(doc, k);
          tocou = true;
        }
        if (tocou) gravou(doc);
      }
      if (mudou && !ensaio) mudouLocal();
      return { ok: true, feito: typeof x.feito === "string" ? x.feito : null, cartas, rodadas, mudou, guardado: ensaio ? null : guardando(), curso };
    }

    carregar();
    ultimoAviso = pendentes() + "|" + situ;

    return {
      abrir, ligar, gravarCarta, gravarGeral, gravarRodada, emCurso, gravarEmCurso,
      pendentes, aoPendente, situacao: () => situ, tentar, fechar: perder, exportar, importar,
      guardando, reler, rodadaFechada, historico,
    };
  }

  TV.dados = { VERSAO, criar, juntarEstado, juntarGeral, juntarRodada };
})();
if (typeof module !== "undefined") module.exports = TV.dados;
