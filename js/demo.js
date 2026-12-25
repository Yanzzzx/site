/* Demonstração do topo: troca entre hoje e depois do conserto. Sem script, mostra só o hoje. */
(function(){
  "use strict";
  var c=document.getElementById("demo");if(!c)return;
  var b=[].slice.call(c.querySelectorAll(".troca button"));
  b.forEach(function(x){x.addEventListener("click",function(){
    c.classList.toggle("ok",x.dataset.v==="depois");
    b.forEach(function(y){y.setAttribute("aria-pressed",String(y===x))});
  })});
})();
