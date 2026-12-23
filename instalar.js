// Liga o sw.js (abrir sem internet) e troca para a versão nova sem atrapalhar ninguém. Não depende do resto do jogo:
// se uma versão sair quebrada, é este arquivo que busca a seguinte. Teste: testes/sw.test.js.
(() => {
  if (!("serviceWorker" in navigator) || location.protocol !== "https:" && !location.search.includes("sw=1")) return;
  // Trocar de versão recarrega a página. Só no mapa parado: na carta, no fim da rodada, no cume e com a caixa de
  // restaurar aberta, a troca espera. E só se o jogo disser que pode (TV.podeTrocar, no jogo.js): com progresso que o
  // aparelho não guardou, recarregar o apagaria. Sem o jogo de pé (versão quebrada), nada impede a troca.
  const ocupada = () => !!document.querySelector(".jogo, .fim, .pico, #g-caixa:not([hidden])");
  const livre = () => { if (ocupada()) return false; try { return globalThis.TV?.podeTrocar?.() !== false; } catch { return true; } };
  const jaTinha = !!navigator.serviceWorker.controller; // na primeira visita, a página aberta já é a desta versão
  let trocando = false, devendo = false, reg = null;
  const assumir = sw => { if (sw && jaTinha && !trocando && livre()) { trocando = true; sw.postMessage("assumir"); } };
  // A versão nova assumiu. A página só recarrega se estiver livre agora: entre o pedido e a troca, a pessoa pode ter
  // começado uma rodada. Se não está, fica devendo, e a dívida é paga na próxima vez que o mapa aparecer.
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!jaTinha) return;
    if (livre()) location.reload(); else devendo = true;
  });
  // Chamado quando a página volta a ser vista e toda vez que o mapa aparece (o jogo.js avisa com o evento "tv:mapa"):
  // a versão que terminou de instalar no meio de uma rodada não fica esperando a pessoa trocar de aplicativo.
  const tentar = () => {
    if (devendo) { if (livre()) location.reload(); return; }
    assumir(reg?.waiting);
  };
  document.addEventListener("tv:mapa", tentar);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    reg?.update().catch(() => {});
    tentar();
  });
  navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(r => {
    reg = r;
    assumir(reg.waiting);
    reg.addEventListener("updatefound", () => {
      const sw = reg.installing;
      sw?.addEventListener("statechange", () => { if (sw.state === "installed") assumir(sw); });
    });
  }).catch(() => { /* sem isso, o jogo só não abre sem internet */ });
})();
