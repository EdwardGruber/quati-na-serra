// Faz o jogo abrir sem internet. O publicar_jogo.py troca VERSAO e ARQUIVOS a cada publicação.
//
// Cada versão guarda todos os arquivos dela de uma vez (ou nenhum, se um falhar) e só serve os dela: nunca mistura
// jogo.js novo com regras.js velho. A versão nova espera; quem a põe para valer é o instalar.js, fora de uma rodada.
// Teste: testes/sw.test.js.
const VERSAO = "ed5409d06c";
const ARQUIVOS = ["./", "bichos.css", "bichos.js", "cartas.json", "cenario.css", "cenario.js", "dados.js", "estilo.css", "icone-180.png", "icone-192.png", "icone-512.png", "instalar.js", "jogo.js", "manifest.webmanifest", "quati.css", "quati.js", "regras.js"];
const CACHE = "trilha-" + VERSAO, LETRAS = "trilha-letras";
const SEM = { ignoreSearch: true, ignoreVary: true };

// O "?v=" dá a cada versão um endereço que o servidor nunca entregou antes: a cópia que ele guarda por uns minutos
// de uma versão anterior não entra na guarda desta.
self.addEventListener("install", e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(ARQUIVOS.map(a => new Request(a + "?v=" + VERSAO, { cache: "reload" }))))));

self.addEventListener("activate", e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("trilha-") && k !== CACHE && k !== LETRAS).map(k => caches.delete(k))))
    .then(() => self.clients.claim())));

self.addEventListener("message", e => { if (e.data === "assumir") self.skipWaiting(); });

// O que é do jogo sai da guarda desta versão. A página aberta por outro endereço (index.html, "?algo") é a mesma
// página guardada: buscá-la na rede traria a de outra versão para rodar com os arquivos desta.
async function doJogo(pedido) {
  const c = await caches.open(CACHE);
  return await c.match(pedido, SEM) || (pedido.mode === "navigate" && await c.match("./", SEM)) || fetch(pedido);
}
// As letras do Google ficam guardadas à parte, na primeira vez que chegam, e valem para todas as versões.
async function letra(pedido) {
  const c = await caches.open(LETRAS), tem = await c.match(pedido, { ignoreVary: true });
  if (tem) return tem;
  const r = await fetch(pedido);
  if (r.ok) await c.put(pedido, r.clone()).catch(() => {});
  return r;
}

self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  if (url.origin === location.origin && url.href.startsWith(self.registration.scope)) e.respondWith(doJogo(e.request));
  else if (/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) e.respondWith(letra(e.request));
});
