/* Consulta das câmaras: lê camaras.json (dados abertos da Atricon, ciclo 2026) e mostra a situação de cada uma. */
(function(){
  "use strict";
  var d=document,$=function(i){return d.getElementById(i)},out=$("res"),campo=$("camara"),mos=$("mosaico"),D,atual=null;
  var ITEM=["Publicar a informação","Atualizar: dado de no máximo 30 dias, ou do período que a norma fixar","Manter também os 3 anos anteriores","Permitir baixar em planilha ou outro formato editável","Ter busca ou filtro na página"];
  var SIT={s:"Com selo",u:"Sem selo por um único item",v:"Sem selo por mais de um item",b:"Nota abaixo de 75%"};
  function sem(s){return s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim().replace(/^camara( municipal)?( d[eoa])? /,"")}
  function slug(s){return sem(s).replace(/[^a-z0-9]+/g,"-")}
  function el(t,c,x){var e=d.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
  function bits(b){var n=0;while(b){n+=b&1;b>>=1}return n}
  function ess(f){return D.e.indexOf(f[0])>-1}
  function sit(c){if(c[2])return"s";if(c[1]<75)return"b";return c[4].filter(ess).reduce(function(n,f){return n+bits(f[1])},0)===1?"u":"v"}
  function nota(n){return n.toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2})}
  function fazer(b){return b&1?ITEM[0]:ITEM.filter(function(x,i){return b>>i&1}).join(". ")}
  var GUIA={"3.1":"receitas/","4.1":"despesas/","4.2":"despesas/","4.3":"despesas/","11.5":"gestao-fiscal/"};
  function li(f){var l=el("li",0,D.p[f[0]][1]),g=GUIA[D.p[f[0]][0]];l.appendChild(el("em",0,fazer(f[1])+"."));if(g){var a=el("a","guia-item","O que a regra pede");a.href=g+(d.documentElement.dataset.previa?"index.html":"");l.appendChild(a)}return l}
  function lista(fs,c){var u=el("ul","falhas "+(c||""));fs.forEach(function(f){u.appendChild(li(f))});return u}
  function mostra(i,foco){
    var c=D.c[i],s=sit(c),g=c[4].filter(ess),o=c[4].filter(function(f){return!ess(f)});
    atual=i;out.textContent="";out.hidden=false;campo.value=c[0];
    [].forEach.call(mos.children,function(b,k){b.setAttribute("aria-pressed",String(k===i))});
    out.appendChild(el("span","lab "+(s==="s"?"ok":s==="b"?"bad":"warn"),c[2]?"Selo "+c[2]:SIT[s]));
    var h=el("h2",0,"Câmara de "+c[0]+": nota "+nota(c[1])+"%");h.tabIndex=-1;h.style.marginTop="12px";out.appendChild(h);
    var b=el("div","nota-barra"),w=el("i");w.style.width=c[1]+"%";b.appendChild(w);b.appendChild(el("span"));b.setAttribute("aria-hidden","true");out.appendChild(b);
    if(g.length){out.appendChild(el("h3",0,s==="b"?"Itens essenciais que faltaram":g.length===1&&bits(g[0][1])===1?"O item essencial que tirou o selo":"Os itens essenciais que tiraram o selo"));out.appendChild(lista(g,"grave"))}
    else if(s==="b")out.appendChild(el("p",0,"Os itens essenciais foram cumpridos. O que faltou foi nota."));
    if(o.length){
      out.appendChild(el("h3",0,o.length+(o.length===1?" outra pergunta ficou":" outras perguntas ficaram")+" com algo em aberto"));
      var G={},K=[];o.forEach(function(f){var k=D.p[f[0]][2];if(!G[k]){G[k]=[];K.push(k)}G[k].push(f)});
      K.forEach(function(k){var t=el("details","grupo");t.appendChild(el("summary",0,k+" ("+G[k].length+")"));t.appendChild(lista(G[k]));t.open=o.length<9;out.appendChild(t)});
    }else if(!g.length)out.appendChild(el("p",0,"Nenhum item ficou em aberto na avaliação."));
    out.appendChild(el("p","reply","É o retrato da avaliação de 2026. Parte pode ter sido corrigida depois. Quem define a nota e o selo é o Tribunal de Contas."));
    var a=el("div","actions"),m="Oi, Yan. Vi a consulta da Câmara de "+c[0]+" no seu site e quero saber como o portal está hoje.";
    var x=el("a","btn btn-main","Perguntar como está hoje");x.href="mailto:yan@yanreis.dev.br?subject="+encodeURIComponent("Portal da Câmara de "+c[0])+"&body="+encodeURIComponent(m);a.appendChild(x);
    var z=el("a","btn","Chamar no WhatsApp");z.href="https://wa.me/5541991654004?text="+encodeURIComponent(m);a.appendChild(z);
    if(/^https?:\/\//.test(c[3])){var y=el("a","btn","Abrir o site da câmara");y.href=c[3];y.rel="nofollow noopener";a.appendChild(y)}
    out.appendChild(a);out.appendChild(el("p","reply","Se o botão de e-mail não abrir, escreva para yan@yanreis.dev.br."));
    try{history.replaceState(null,"","#"+slug(c[0]))}catch(e){}
    if(foco){h.focus({preventScroll:true});out.scrollIntoView({block:"start"})}
  }
  function busca(v,foco){
    var k=sem(v);if(!k)return;
    var i=D.c.findIndex(function(c){return sem(c[0])===k});
    if(i<0){var p=D.c.map(function(c,j){return j}).filter(function(j){return sem(D.c[j][0]).indexOf(k)===0});if(p.length===1)i=p[0]}
    if(i>-1)return mostra(i,foco);
    out.hidden=false;out.textContent="";
    out.appendChild(el("p",0,k==="curitiba"?"A Câmara de Curitiba não faz parte desta consulta.":"Não achei uma câmara com esse nome entre as avaliadas no Paraná. Escolha uma da lista."));
  }
  function pronto(j){
    D=j;var dl=$("nomes"),n={s:0,u:0,v:0,b:0};
    D.c.forEach(function(c,i){
      var o=el("option");o.value=c[0];dl.appendChild(o);var s=sit(c);n[s]++;
      var b=el("button","q-"+s);b.type="button";b.title=c[0]+", "+nota(c[1]);b.setAttribute("aria-label",c[0]+": "+SIT[s]);b.setAttribute("aria-pressed","false");b.tabIndex=i?-1:0;
      b.addEventListener("click",function(){mostra(i,true)});mos.appendChild(b);
    });
    mos.addEventListener("keydown",function(e){
      var L=[].slice.call(mos.children),i=L.indexOf(d.activeElement);if(i<0)return;
      var col=L.filter(function(b){return b.offsetTop===L[0].offsetTop}).length,p={ArrowRight:1,ArrowLeft:-1,ArrowDown:col,ArrowUp:-col}[e.key];
      if(!p||!L[i+p])return;e.preventDefault();L[i].tabIndex=-1;L[i+p].tabIndex=0;L[i+p].focus();
    });
    $("fc").addEventListener("submit",function(e){e.preventDefault();busca(campo.value,true)});
    campo.addEventListener("change",function(){busca(campo.value,false)});
    var q=location.hash.slice(1);if(q){var i=D.c.findIndex(function(c){return slug(c[0])===q});if(i>-1)mostra(i,true)}
  }
  fetch("camaras.json").then(function(r){if(!r.ok)throw 0;return r.json()}).then(pronto).catch(function(){out.hidden=false;out.appendChild(el("p",0,"A lista não carregou. Atualize a página ou me peça por e-mail."))});
})();
