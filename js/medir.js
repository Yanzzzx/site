/* Conta cliques por tipo, sem guardar quem clicou nem o que foi digitado. */
(function(){
  "use strict";
  function conta(n){if(window.umami)umami.track(n,{pagina:location.pathname})}
  document.addEventListener("click",function(e){
    var a=e.target.closest("a,button");if(!a)return;var h=a.getAttribute("href")||"";
    if(h.indexOf("wa.me")>-1)conta("clique-whatsapp");
    else if(h.indexOf("mailto:")===0)conta("clique-email");
    else if(h.indexOf("dominuscyber")>-1)conta("clique-dominus");
    else if(a.id==="copiar")conta("copiou-folha");
  },true);
  document.addEventListener("submit",function(e){conta(e.target.id==="fc"?"consultou-camara":"fez-teste-email")},true);
})();
