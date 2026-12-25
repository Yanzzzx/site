// Motor do conferidor. Regra de NCM igual a da calculadora oficial da Receita (NcmAplicavelService).
(function (g) {
  const INTEGRAL = '000001';
  // Insumo agropecuario e nutricao enteral: aparecem no detalhe, mas nao viram sugestao numa loja comum.
  const RARAS = new Set(['200033', '200038']);
  const limpa = n => String(n ?? '').replace(/\D/g, '');

  // Vinculo vale quando o NCM comeca pelo codigo da lei e nao cai em nenhuma excecao dele.
  const vale = (r, ncm) => ncm.startsWith(r.n) && !r.e.some(x => ncm.startsWith(x));

  function opcoes(ncm, dados) {
    const vistos = new Map();
    for (const r of dados.regras) {
      if (!vale(r, ncm)) continue;
      const k = r.c, o = vistos.get(k) || { classe: k, reducao: dados.classes[k].r, condicional: true, itens: [] };
      if (!r.q) o.condicional = false;
      o.itens.push(r);
      vistos.set(k, o);
    }
    const l = [...vistos.values()];
    for (const o of l) o.raro = RARAS.has(o.classe);
    return l.sort((a, b) => a.condicional - b.condicional || b.reducao - a.reducao);
  }

  // Imposto embutido no preco pago: tira o ICMS da base e separa CBS e IBS "por dentro".
  function imposto(receita, reducao, p) {
    const a = (p.cbs + p.ibs) / 100 * (1 - reducao / 100);
    return receita * (1 - p.icms / 100) / (1 + a) * a;
  }

  function confere(prod, dados, ncms, p) {
    let ncm = limpa(prod.ncm); const zero = ncm.length === 7 && ncms.has('0' + ncm); if (zero) ncm = '0' + ncm;
    const atual = limpa(prod.classe).padStart(6, '0');
    const classeAtual = atual === '000000' ? INTEGRAL : atual;
    const receita = prod.total ?? prod.preco * prod.vendas;
    const redAtual = dados.classes[classeAtual]?.r ?? 0;
    const pago = imposto(receita, redAtual, p);
    const r = { ...prod, ncm, zero, classe: classeAtual, receita, pago, situacao: 'ok', opcoes: [], diferenca: 0 };
    if (ncm.length !== 8 || !ncms.has(ncm)) { r.situacao = 'invalido'; return r; }
    r.opcoes = opcoes(ncm, dados);
    const conhecida = dados.classes[classeAtual];
    if (conhecida && redAtual > 0 && !r.opcoes.some(o => o.classe === classeAtual)) {
      r.situacao = 'risco';
      r.diferenca = pago - imposto(receita, 0, p);
      return r;
    }
    const melhor = r.opcoes.find(o => !o.raro && o.reducao > redAtual);
    if (melhor && redAtual === 0) {
      r.sugestao = melhor;
      r.alternativa = r.opcoes.find(o => !o.raro && o.reducao > melhor.reducao);
      r.situacao = melhor.condicional ? 'confirmar' : 'corrigir';
      r.diferenca = pago - imposto(receita, melhor.reducao, p);
    }
    return r;
  }

  const num = v => {
    let s = String(v ?? '').replace(/[^\d,.-]/g, '');
    if (s.lastIndexOf('.') > s.indexOf(',') && s.includes(',')) s = s.replace(/,/g, '');
    else if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    return parseFloat(s) || 0;
  };

  function lerCSV(txt) {
    txt = txt.replace(/^\uFEFF/, '');
    const cab = txt.slice(0, txt.search(/\r?\n|$/)), conta = d => cab.split(d).length;
    const d = [';', '\t', ','].sort((a, b) => conta(b) - conta(a))[0];
    const linhas = []; let l = [], c = '', q = false;
    for (let i = 0; i < txt.length; i++) {
      const x = txt[i];
      if (q) { if (x === '"' && txt[i + 1] === '"') { c += '"'; i++; } else if (x === '"') q = false; else c += x; }
      else if (x === '"') q = true;
      else if (x === d) { l.push(c); c = ''; }
      else if (x === '\n') { l.push(c); linhas.push(l); l = []; c = ''; }
      else if (x !== '\r') c += x;
    }
    if (c || l.length) { l.push(c); linhas.push(l); }
    const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    // O relatorio pode ter linhas de titulo antes do cabecalho.
    const k = linhas.slice(0, 10).findIndex(x => { const n = x.map(norm); return n.some(c => /^(descricao|nome|produto)/.test(c)) && n.some(c => /^(ncm|classificacao fiscal|quantidade|preco)/.test(c)); });
    const h = (linhas.splice(0, Math.max(k, 0) + 1).pop() || []).map(norm);
    const exato = (...ns) => { for (const n of ns) { const i = h.indexOf(n); if (i >= 0) return i; } return -1; };
    const acha = (...ns) => { const e = exato(...ns); if (e >= 0) return e; for (const n of ns) { const i = h.findIndex(x => x.startsWith(n)); if (i >= 0) return i; } return -1; };
    const cel = (x, i) => i < 0 ? '' : (x[i] ?? '').trim();
    const ix = {
      nome: acha('descricao', 'nome', 'produto'), ncm: acha('ncm', 'classificacao fiscal'),
      preco: exato('preco', 'preco de venda', 'preco venda', 'preco unitario', 'valor', 'valor de venda', 'valor unitario'),
      vendas: acha('vendas', 'quantidade vendida', 'qtd vendida'), classe: acha('cclasstrib', 'classificacao tributaria'),
      codigo: exato('codigo', 'codigo (sku)', 'sku', 'codigo do produto'), pai: exato('codigo pai'), situacao: exato('situacao'),
      qtd: exato('quantidade', 'quantidade vendida', 'qtd'), total: exato('valor total', 'valor total de venda', 'total')
    };
    // Relatorio de vendas do Bling (Curva ABC): tem codigo e quantidade, nao tem NCM.
    if (ix.ncm < 0 && ix.codigo >= 0 && ix.qtd >= 0) {
      const mapa = new Map();
      for (const x of linhas) {
        const c = cel(x, ix.codigo); if (!c) continue;
        const v = mapa.get(c) || { qtd: 0, total: ix.total < 0 ? null : 0 };
        v.qtd += num(x[ix.qtd]); if (ix.total >= 0) v.total += num(x[ix.total]);
        mapa.set(c, v);
      }
      return { tipo: 'vendas', mapa };
    }
    if (ix.nome < 0 || ix.ncm < 0 || ix.preco < 0) return { erro: 'Faltam colunas. Preciso de Descrição, NCM (ou Classificação fiscal) e Preço.' };
    let inativos = 0;
    const vivas = linhas.filter(x => {
      if (!cel(x, ix.nome)) return false;
      if (/^(inativ|exclu)/.test(norm(cel(x, ix.situacao)))) { inativos++; return false; }
      return true;
    });
    const nomes = new Map(vivas.map(x => [cel(x, ix.codigo), cel(x, ix.nome)]));
    const pais = new Set(vivas.map(x => cel(x, ix.pai)).filter(Boolean));
    const produtos = vivas.map(x => {
      const codigo = cel(x, ix.codigo), nome = cel(x, ix.nome), pai = nomes.get(cel(x, ix.pai));
      return { codigo, nome: cel(x, ix.pai) && pai && !nome.startsWith(pai) ? `${pai}, ${nome}` : nome, ncm: x[ix.ncm], preco: num(x[ix.preco]),
        vendas: ix.vendas < 0 ? 1 : num(x[ix.vendas]), classe: ix.classe < 0 ? INTEGRAL : x[ix.classe], pai: !!codigo && pais.has(codigo) };
    });
    return { tipo: 'produtos', semVendas: ix.vendas < 0, semClasse: ix.classe < 0, inativos, produtos };
  }

  // Junta produtos e vendas pelo codigo. O produto pai so conta se foi vendido com o proprio codigo.
  function junta(produtos, mapa) {
    if (!mapa) return { produtos: produtos.filter(p => !p.pai), fora: 0 };
    const usados = new Set();
    const l = produtos.map(p => {
      const v = p.codigo ? mapa.get(p.codigo) : null; if (v) usados.add(p.codigo);
      return { ...p, vendas: v ? v.qtd : 0, total: v && v.total != null ? v.total : undefined };
    }).filter(p => !p.pai || p.vendas > 0);
    return { produtos: l, fora: [...mapa.keys()].filter(c => !usados.has(c)).length };
  }

  g.Motor = { confere, opcoes, imposto, lerCSV, junta, vale, limpa };
})(typeof window === 'undefined' ? globalThis : window);
