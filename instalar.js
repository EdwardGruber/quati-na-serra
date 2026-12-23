// Liga o sw.js (abrir sem internet) e troca para a versão nova sem atrapalhar ninguém. Não depende do resto do jogo:
// se uma versão sair quebrada, é este arquivo que busca a seguinte. Teste: testes/sw.test.js.
(() => {
  if (!("serviceWorker" in navigator) || location.protocol !== "https:" && !location.search.includes("sw=1")) return;
  // Trocar de versão recarrega a página. Só no mapa parado: na carta, no fim da rodada, no cume e com a caixa de
  // restaurar aberta, a troca espera.
  const ocupada = () => !!document.querySelector(".jogo, .fim, .pico, #g-caixa:not([hidden])");
  const jaTinha = !!navigator.serviceWorker.controller; // na primeira visita, a página aberta já é a desta versão
  let trocando = false, devendo = false;
  const assumir = sw => { if (sw && jaTinha && !trocando && !ocupada()) { trocando = true; sw.postMessage("assumir"); } };
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!jaTinha) return;
    if (trocando || !ocupada()) location.reload(); else devendo = true; // outra aba trocou a versão no meio da rodada desta
  });
  navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(reg => {
    assumir(reg.waiting);
    reg.addEventListener("updatefound", () => {
      const sw = reg.installing;
      sw?.addEventListener("statechange", () => { if (sw.state === "installed") assumir(sw); });
    });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState !== "visible") return;
      if (devendo && !ocupada()) return location.reload();
      reg.update().catch(() => {});
      assumir(reg.waiting);
    });
  }).catch(() => { /* sem isso, o jogo só não abre sem internet */ });
})();
