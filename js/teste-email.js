(function(root){
"use strict";
var FREE=["gmail.com","googlemail.com","hotmail.com","hotmail.com.br","outlook.com","outlook.com.br","live.com","msn.com","yahoo.com","yahoo.com.br","bol.com.br","uol.com.br","terra.com.br","ig.com.br","icloud.com","me.com","proton.me","protonmail.com","globo.com","globomail.com","zipmail.com.br","r7.com","oi.com.br"];
var SLD=/^(com|net|org|ind|adv|eng|med|gov|edu|art|blog|dev|app|tec|srv|inf|jus|leg|mil|coop|agr|arq|cnt|eco|emp|far|imb|jor|log|odo|psc|rec|tur|tv|vet|wiki|etc|esp|fm|am|g12|lel|not|ntr|ppg|pro|psi|radio|seg|slg|taxi|teo|tmp|trd|vlog|zlg|adm|bio|cim|cng|ecn|bmd|det|enf|fot|fst|geo|ggf|mat|mus|nom|flog|coz|des|bib|abc|b|bet|social|xyz|ong|ia|api|tc|qsl|ato|aju)$/;
function clean(s){
  s=String(s||"").trim().toLowerCase().replace(/^mailto:/,"").replace(/^[a-z]+:\/\//,"");
  if(s.indexOf("@")>-1) s=s.slice(s.lastIndexOf("@")+1);
  s=s.split(/[\/?#:\s]/)[0].replace(/^www\./,"").replace(/\.+$/,"");
  if(!s) return null;
  try{ s=new URL("http://"+s).hostname; }catch(e){ return null; }
  if(!/^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]$/.test(s)) return null;
  return s;
}
function orgDomain(d){
  var p=d.split("."),n=2;
  if(p[p.length-1]==="br"&&p.length>2&&SLD.test(p[p.length-2])) n=3;
  return p.slice(-n).join(".");
}
function txt(data){
  // os dois serviços devolvem TXT com ou sem aspas, às vezes em pedaços
  var s=String(data);
  if(s.charAt(0)!=='"') return s;
  var out="",m,re=/"((?:[^"\\]|\\.)*)"/g;
  while((m=re.exec(s))) out+=m[1].replace(/\\(.)/g,"$1");
  return out;
}
function makeResolver(fetchFn){
  var cache={};
  function ask(url){
    var ctl=typeof AbortController!=="undefined"?new AbortController():null;
    var t=ctl?setTimeout(function(){ctl.abort();},7000):null;
    return fetchFn(url,{headers:{accept:"application/dns-json"},signal:ctl?ctl.signal:undefined}).then(function(r){
      if(!r.ok) throw new Error("http "+r.status);
      return r.json();
    }).then(function(j){ if(t)clearTimeout(t); if(j.Status!==0&&j.Status!==3) throw new Error("dns "+j.Status); return j; },
            function(e){ if(t)clearTimeout(t); throw e; });
  }
  return function(name,type){
    var k=name+"|"+type; if(cache[k]) return cache[k];
    var q="name="+encodeURIComponent(name)+"&type="+type;
    cache[k]=ask("https://dns.google/resolve?"+q).catch(function(){ return ask("https://cloudflare-dns.com/dns-query?"+q); }).then(function(j){
      var T={TXT:16,MX:15,NS:2,SOA:6}[type];
      return {nx:j.Status===3,recs:(j.Answer||[]).filter(function(a){return a.type===T;}).map(function(a){return T===16?txt(a.data):String(a.data);})};
    });
    cache[k].catch(function(){ delete cache[k]; });
    return cache[k];
  };
}
function spfOf(recs){ return recs.filter(function(r){return /^v=spf1(\s|$)/i.test(r.trim());}); }
// conta as consultas de DNS do SPF (limite de 10 na RFC 7208, seção 4.6.4)
function countLookups(res,rec,seen,budget){
  var terms=rec.trim().split(/\s+/).slice(1),n=0,kids=[],hasAll=terms.some(function(t){return /^[+\-~?]?all$/i.test(t);});
  terms.forEach(function(t){
    t=t.replace(/^[+\-~?]/,"");
    var m;
    if((m=/^include:(.+)$/i.exec(t))){ n++; kids.push(m[1]); }
    else if((m=/^redirect=(.+)$/i.exec(t))){ if(!hasAll){ n++; kids.push(m[1]); } }
    else if(/^(a|mx|ptr)([:\/].*)?$/i.test(t)||/^exists:/i.test(t)) n++;
  });
  return kids.reduce(function(p,k){
    return p.then(function(acc){
      if(acc>10||k.indexOf("%")>-1||seen[k]||budget.n<=0) return acc;
      seen[k]=1; budget.n--;
      return res(k,"TXT").then(function(r){
        var s=spfOf(r.recs)[0]; if(!s) return acc;
        return countLookups(res,s,seen,budget).then(function(c){return acc+c;});
      });
    });
  },Promise.resolve(n));
}
function parseDmarc(r){
  var o={}; r.split(";").forEach(function(p){ var i=p.indexOf("="); if(i>0) o[p.slice(0,i).trim().toLowerCase()]=p.slice(i+1).trim(); }); return o;
}
function check(input,res){
  var d=clean(input);
  if(!d) return Promise.resolve({input:input,error:"invalid"});
  if(FREE.indexOf(d)>-1) return Promise.resolve({domain:d,error:"free"});
  var org=orgDomain(d),out={domain:d,org:org};
  return Promise.all([res(d,"MX"),res(d,"TXT"),res("_dmarc."+d,"TXT"),d!==org?res("_dmarc."+org,"TXT"):null]).then(function(a){
    if(a[0].nx&&a[1].nx){ out.error="nx"; return out; }
    var mx=a[0].recs.map(function(r){return r.replace(/^\d+\s+/,"").replace(/\.$/,"").toLowerCase();});
    out.mx=(mx.length===0||(mx.length===1&&mx[0]===""))?"none":"ok";
    // DMARC
    var dm=a[2].recs.filter(function(r){return /^v=DMARC1\s*(;|$)/i.test(r.trim());}),inherited=false;
    if(!dm.length&&a[3]){ dm=a[3].recs.filter(function(r){return /^v=DMARC1\s*(;|$)/i.test(r.trim());}); inherited=dm.length>0; }
    if(!dm.length) out.dmarc="none";
    else if(dm.length>1) out.dmarc="multi";
    else{
      var t=parseDmarc(dm[0]),p=((inherited&&t.sp)||t.p||"").toLowerCase(),pct=t.pct===undefined?100:parseInt(t.pct,10);
      out.dmarc=p==="reject"?"reject":p==="quarantine"?"quarantine":p==="none"?"monitor":"invalid";
      if((out.dmarc==="reject"||out.dmarc==="quarantine")&&((pct>=0&&pct<100)||(t.t||"").toLowerCase()==="y")) out.dmarc="partial";
      out.dmarcRaw=dm[0];
    }
    // SPF
    var sp=spfOf(a[1].recs);
    if(!sp.length){ out.spf="none"; return out; }
    if(sp.length>1){ out.spf="multi"; return out; }
    var rec=sp[0].trim(); out.spfRaw=rec;
    if(/(^|\s)[+\-~?]?(include|redirect|ip4|ip6|a|mx|exists)[:=](\s|$)/i.test(rec)){ out.spf="broken"; return out; }
    if(/(^|\s)\+?all(\s|$)/i.test(rec)){ out.spf="open"; return out; }
    out.spf="ok";
    return countLookups(res,rec,{},{n:30}).then(function(c){ out.lookups=c; if(c>10) out.spf="toomany"; return out; },function(){ return out; });
  }).then(function(o){ if(!o.error) o.level=level(o); return o; },function(){ return {domain:d,error:"net"}; });
}
function level(o){
  if(o.dmarc==="reject"||o.dmarc==="quarantine") return (o.spf==="ok"||(o.mx==="none"))?"ok":"warn";
  if(o.dmarc==="monitor"||o.dmarc==="partial") return "warn";
  return "bad";
}
root.TesteEmail={clean:clean,orgDomain:orgDomain,txt:txt,makeResolver:makeResolver,check:check,level:level};
})(typeof window!=="undefined"?window:globalThis);

(function(){
  var d=document,f=d.getElementById("f"),out=d.getElementById("out"),go=d.getElementById("go"),sw=d.getElementById("sw"),lab=d.getElementById("dl");
  var fld=d.getElementById("d"),many=false,run=0,res=TesteEmail.makeResolver(window.fetch.bind(window));
  var SEAL={ok:"Proteção ligada",warn:"Proteção incompleta",bad:"Sem a proteção"};
  var HEAD={ok:"tem a proteção principal ligada",warn:"está só com parte da proteção",bad:"não tem a proteção contra e-mail falso"};
  var DM={
    none:"Falta. Quem recebe um e-mail falso com o nome de vocês não tem instrução para recusar.",
    multi:"Está duplicado, e com duas instruções os provedores ignoram as duas.",
    invalid:"Existe, mas está escrito com erro e não vale.",
    monitor:"Existe, mas só observa. O e-mail falso é registrado e pode ser entregue mesmo assim.",
    partial:"Está ligado só para uma parte dos e-mails ou em modo de teste.",
    quarantine:"Ligado. E-mail falso deve ir para o spam.",
    reject:"Ligado no nível mais alto. E-mail falso deve ser recusado."};
  var SP={
    ok:"Publicada e sem erro visível.",
    none:"Falta. Os provedores não sabem quais serviços podem enviar por vocês, e até e-mail verdadeiro pode cair no spam.",
    multi:"Há mais de uma lista, e isso invalida as duas.",
    broken:"Tem um erro de escrita que impede a leitura correta.",
    open:"Autoriza qualquer um a enviar no nome da empresa.",
    toomany:"Passa do limite de consultas permitido, então pode ser ignorada."};
  var ERR={invalid:"Não reconheci esse endereço. Use o formato suaempresa.com.br.",
    free:"Esse é um endereço de provedor gratuito. O teste vale para endereço próprio, como contato@suaempresa.com.br.",
    nx:"Esse endereço não existe ou está sem configuração. Confira se digitou certo.",
    net:d.documentElement.dataset.previa?"Nesta prévia a consulta fica bloqueada. No site publicado ela funciona.":"A consulta não respondeu. Confira a internet e tente de novo; algumas redes de empresa bloqueiam esse tipo de consulta."};
  var SHORT={invalid:"Endereço não reconhecido",free:"Provedor gratuito, não se aplica",nx:"Não existe ou sem configuração",net:"Sem resposta, tente de novo"};
  function el(t,c,x){var e=d.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
  function row(ul,b,t){var l=el("li");l.appendChild(el("b",0,b));l.appendChild(d.createTextNode(t));ul.appendChild(l)}
  function link(cls,href,t){var a=el("a","btn "+cls);a.href=href;a.appendChild(el("span",0,t));return a}
  function busy(on){go.disabled=on;go.firstElementChild.textContent=on?"Consultando...":"Testar agora"}
  function share(dom){return location.origin==="null"||!/^http/.test(location.origin)?"https://yanreis.dev.br/teste-email/?d="+dom:location.origin+location.pathname+"?d="+encodeURIComponent(dom)}
  function one(r){
    out.textContent="";
    if(r.error){var p=el("p",0,(r.domain&&r.error!=="invalid"?r.domain+": ":"")+ERR[r.error]);out.appendChild(p);return}
    out.appendChild(el("span","lab "+r.level,SEAL[r.level]));
    var h=el("h2",0,r.domain+" "+(r.mx==="none"&&r.level==="ok"?"está protegido":HEAD[r.level]));h.tabIndex=-1;out.appendChild(h);
    if(r.level==="warn"&&(r.dmarc==="quarantine"||r.dmarc==="reject"))out.appendChild(el("p",0,"O aviso contra falsos está ligado, mas a lista de quem pode enviar precisa de correção."));
    if(r.mx==="none")out.appendChild(el("p",0,"Esse endereço não recebe e-mail. Mesmo assim, alguém pode tentar usar o nome dele para enviar."));
    var ul=el("ul","rows");row(ul,"O aviso contra falsos",DM[r.dmarc]);row(ul,"A lista de quem pode enviar",SP[r.spf]);out.appendChild(ul);
    var ac=el("div","actions");
    if(r.level!=="ok"){
      var msg="Oi, Yan. Fiz o teste de e-mail do "+r.domain+" e o resultado foi: "+SEAL[r.level]+". Quero saber sobre o ajuste.";
      ac.appendChild(link("btn-main","https://wa.me/5541991654004?text="+encodeURIComponent(msg),"Quero corrigir, por R$ 250"));
      ac.appendChild(link("","mailto:yan@yanreis.dev.br?subject="+encodeURIComponent("Ajuste de e-mail: "+r.domain)+"&body="+encodeURIComponent(msg),"Prefiro por e-mail"));
    }
    var c=el("button","btn btn-alt");c.type="button";c.appendChild(el("span",0,"Copiar link do resultado"));
    c.addEventListener("click",function(){var u=share(r.domain),s=c.firstElementChild;
      function done(){s.textContent="Link copiado"} function no(){window.prompt?s.textContent=u:0}
      if(navigator.clipboard)navigator.clipboard.writeText(u).then(done,no);else no()});
    ac.appendChild(c);out.appendChild(ac);
    if(r.level!=="ok")out.appendChild(el("p",0,"O botão abre o WhatsApp. Eu deixo as duas configurações prontas em até 5 dias úteis e ligo o bloqueio aos poucos, nas semanas seguintes. O valor é para os três primeiros clientes, por Pix, em troca de um depoimento."));
    var dt=el("details");dt.appendChild(el("summary",0,"Detalhes para quem cuida do domínio"));
    dt.appendChild(el("code",0,"DMARC: "+(r.dmarcRaw||(r.dmarc==="multi"?"mais de um registro":"nenhum registro em _dmarc."+r.domain))));
    dt.appendChild(el("code",0,"SPF: "+(r.spfRaw||(r.spf==="multi"?"mais de um registro":"nenhum registro"))+(r.lookups!=null?" ("+(r.lookups>10?"mais de 10":r.lookups)+" consultas, limite de 10)":"")));
    dt.appendChild(el("p","reply","O DKIM não aparece neste teste: não dá para conferir de fora sem saber o seletor."));
    out.appendChild(dt);h.focus({preventScroll:true});out.scrollIntoView({block:"start"});
  }
  function csv(rs){
    var L=[["Domínio","Resultado","Aviso contra falsos (DMARC)","Lista de quem pode enviar (SPF)"]].concat(rs.map(function(r){return r.error?[r.domain||r.input,ERR[r.error],"",""]:[r.domain,SEAL[r.level],DM[r.dmarc],SP[r.spf]]}));
    return "\ufeff"+L.map(function(l){return l.map(function(x){x=String(x);if(/^[=+\-@\t\r]/.test(x))x="'"+x;return '"'+x.replace(/"/g,'""')+'"'}).join(";")}).join("\r\n");
  }
  function list(vals,id){
    var cut=vals.length>50;vals=vals.slice(0,50);var rs=[],i=0,done=0;
    out.textContent="";var st=el("p",0,"Consultando 0 de "+vals.length);out.appendChild(st);
    function next(){if(i>=vals.length)return Promise.resolve();var k=i++;return TesteEmail.check(vals[k],res).then(function(r){rs[k]=r;done++;if(id===run)st.textContent="Consultando "+done+" de "+vals.length;return next()})}
    return Promise.all([next(),next(),next(),next()]).then(function(){
      if(id!==run)return;out.textContent="";
      var ok=rs.filter(function(r){return !r.error}),n=ok.filter(function(r){return r.level!=="ok"}).length;
      var h=el("h2",0,ok.length?n+" de "+ok.length+(n===1?" precisa":" precisam")+" de ajuste":"Nenhum endereço válido na lista");h.tabIndex=-1;h.style.marginTop=0;out.appendChild(h);
      if(cut)out.appendChild(el("p",0,"Testei os 50 primeiros. Para mais, rode outra lista."));
      var w=el("div","tbl"),t=el("table"),tr=el("tr");["Endereço","Resultado"].forEach(function(x){var c=el("th",0,x);c.scope="col";tr.appendChild(c)});var hd=el("thead");hd.appendChild(tr);t.appendChild(hd);
      var tb=el("tbody");rs.forEach(function(r){var l=el("tr");l.appendChild(el("td",0,r.domain||r.input));var c=el("td");if(r.error)c.textContent=SHORT[r.error];else c.appendChild(el("span","lab "+r.level,SEAL[r.level]));l.appendChild(c);tb.appendChild(l)});t.appendChild(tb);w.appendChild(t);out.appendChild(w);
      var ac=el("div","actions"),b=el("button","btn btn-alt");b.type="button";b.appendChild(el("span",0,"Baixar planilha (CSV)"));
      b.addEventListener("click",function(){var u=URL.createObjectURL(new Blob([csv(rs)],{type:"text/csv;charset=utf-8"})),a=el("a");a.href=u;a.download="teste-email.csv";d.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u)},2000)});
      ac.appendChild(b);
      if(n)ac.appendChild(link("btn-main","https://wa.me/5541991654004?text="+encodeURIComponent("Oi, Yan. Testei uma lista de "+ok.length+" empresas e "+n+" precisam de ajuste. Quero conversar."),"Falar sobre a lista"));
      out.appendChild(ac);h.focus({preventScroll:true});out.scrollIntoView({block:"start"});
    });
  }
  function mode(m,focus){
    if(m===many){if(focus)fld.focus();return}
    many=m;var n=el(m?"textarea":"input","fld");n.id="d";n.name="d";n.autocomplete="off";n.spellcheck=false;n.setAttribute("autocapitalize","none");
    if(m){n.placeholder="cliente1.com.br\ncliente2.com.br";n.rows=6}else{n.type="text";n.inputMode="url";n.placeholder="suaempresa.com.br"}
    fld.replaceWith(n);fld=n;f.className=m?"":"one";lab.textContent=m?"Um endereço por linha, até 50":"Site ou e-mail da empresa";
    sw.textContent=m?"Testar uma empresa só":"Tenho uma lista de empresas";if(focus)fld.focus();
  }
  function start(){
    var id=++run,v=fld.value.trim();if(!v){out.textContent="";out.appendChild(el("p",0,"Digite o endereço da empresa para testar."));fld.focus();return}
    var vals=v.split(/[\s,;]+/).filter(Boolean);
    if(many){var seen={};vals=vals.filter(function(x){var k=TesteEmail.clean(x)||x;if(seen[k])return false;return seen[k]=true})}
    busy(true);
    (many&&vals.length>1?list(vals,id):TesteEmail.check(vals[0],res).then(function(r){if(id===run)one(r)})).then(function(){if(id===run)busy(false)},function(){if(id===run){busy(false);one({error:"net"})}});
  }
  f.addEventListener("submit",function(e){e.preventDefault();start()});
  sw.addEventListener("click",function(){mode(!many,true)});
  d.getElementById("lista").addEventListener("click",function(){mode(true,true);f.scrollIntoView({block:"center"})});
  var q=new URLSearchParams(location.search).get("d");if(q){fld.value=q.slice(0,200);start()}
})();
