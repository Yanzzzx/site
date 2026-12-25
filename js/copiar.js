(function(){var b=document.getElementById("copiar"),m=document.getElementById("modelo");b.addEventListener("click",function(){
  function sel(){var r=document.createRange();r.selectNodeContents(m);var s=getSelection();s.removeAllRanges();s.addRange(r);b.textContent="Texto selecionado, agora copie"}
  if(navigator.clipboard)navigator.clipboard.writeText(m.textContent).then(function(){b.textContent="Texto copiado"},sel);else sel()})})();
