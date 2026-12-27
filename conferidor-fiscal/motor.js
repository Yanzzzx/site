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

  // Contexto: o nome do produto ajuda onde a lei cita algo mais estreito que o NCM.
  // [classe, inicio do NCM, nome que combina, nome que nao combina, o que a lei cita]
  const PISTAS = [
    ['200003', /^0406(1090|2000|90[123]0)/, /mu[sc]+arela|mo[zs]+arela|minas|prato|coalho|ricota|requeij|provolone|parmes|frescal|reino/, /gorgonzola|brie|camembert|gruyere|emmental|gouda|cheddar|cream cheese|roquefort|vegano|vegetal/, 'mozarela, minas, prato, coalho, ricota, requeijão, provolone, parmesão, fresco não maturado e do reino'],
    ['200003', /^11029000/, /aveia/, /arroz|centeio|cevada|sorgo/, 'farinha de aveia'],
    ['200003', /^11062000/, /mandioca|aipim|macaxeira/, /sagu|batata|inhame/, 'farinha de mandioca'],
    ['200003', /^11041900/, /milho/, /arroz|cevada|trigo|centeio/, 'grãos de milho'],
    ['200003', /^19059090/, /pao (frances|de sal)|cacetinho/, /bolo|biscoito|bolacha|torrada|pizza|croissant|pao de queijo|ciabatta|baguete|brioche|australiano|fermentacao natural|panetone|salgad|wafer/, 'pão francês'],
    ['200003', /^21069090/, /formula infantil|fenilceton|\bpku\b/, /whey|creatina|suplement|vitamin|colageno|termogenic|bcaa|treino|energetic|proteina/, 'fórmulas infantis e fórmulas para erros inatos do metabolismo'],
    ['200003', /^2501/, /iodado|refinado|cozinha|marinho|rosa/, /piscina|gado|animal|epsom|banho/, 'sal para consumo humano'],
    ['200003', /^030[234]/, null, /salmao|atum|bacalhau|truta|hadoque/, 'peixes, exceto salmão, atum, bacalhau e outros'],
    ['200014', /^08(041020|042020|062000)/, null, /./, 'fruta fresca, refrigerada ou congelada, e este código é de fruta seca'],
    ['200014', /^08/, /fresc|congelad|in natura/, /\bsec[oa]s?\b|passas?\b|desidratad|cristalizad|em calda/, 'fruta fresca, refrigerada ou congelada sem açúcar'],
    ['200034', /^0802/, /castanha|pinhao|\bbaru\b|pequi/, /amendoa|avela|\bnoz(es)?\b|pistache|macadamia/, 'castanhas e frutos regionais'],
    ['200034', /^2009/, /integral|100%|natural|sem acucar/, /nectar|refresco|adocad|com acucar/, 'suco natural sem açúcar e sem conservante'],
    ['200034', /^22029900/, /lacte|leite ferm|iogurte/, /aveia|soja|amendoa|coco|refrigerante|\bcha\b|energetic|isotonic|cerveja/, 'bebidas e compostos lácteos'],
    ['200034', /^20029000/, /extrato/, /molho|polpa|pure|passata|pelad/, 'extrato de tomate'],
    ['200035', /^38089419/, /agua sanitaria/, /desinfetante|alcool|multiuso|inseticida|algicida/, 'água sanitária'],
    ['200035', /^34011900/, /barra/, /liquid|lenco|em po\b/, 'sabão em barra'],
    ['200013', /^96190000/, /absorvente|tampao|tampoes/, /fralda|lenco|cueiro/, 'absorventes e tampões higiênicos']
  ];
  const semAcento = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function pista(classe, ncm, nome) {
    const p = PISTAS.find(x => x[0] === classe && x[1].test(ncm)); if (!p) return null;
    const n = semAcento(nome), sim = !!p[2] && p[2].test(n), nao = p[3].test(n);
    return { cita: p[4], combina: sim && !nao ? true : nao && !sim ? false : null };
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
    for (const o of r.opcoes) if (o.condicional) o.pista = pista(o.classe, ncm, prod.nome);
    const conhecida = dados.classes[classeAtual];
    if (conhecida && redAtual > 0 && !r.opcoes.some(o => o.classe === classeAtual)) {
      r.situacao = 'risco';
      r.diferenca = pago - imposto(receita, 0, p);
      return r;
    }
    if (redAtual === 0) {
      const uteis = r.opcoes.filter(o => !o.raro && o.reducao > redAtual);
      const provaveis = uteis.filter(o => o.pista?.combina !== false);
      // Absorvente tem regra propria, de imposto zero, e o nome basta para separar da fralda.
      const absorvente = provaveis.find(o => o.classe === '200013' && o.pista?.combina);
      const melhor = absorvente || provaveis[0] || uteis[0];
      if (melhor) {
        r.sugestao = melhor;
        r.situacao = melhor.condicional && !absorvente ? 'confirmar' : 'corrigir';
        r.improvavel = !provaveis.length;
        r.diferenca = r.improvavel ? 0 : pago - imposto(receita, melhor.reducao, p);
      }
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
    const k = linhas.slice(0, 10).findIndex(x => { const n = x.map(norm); return n.some(c => /^(descricao|nome|produto|titulo)/.test(c)) && n.some(c => /^(ncm|codigo ncm|classificacao fiscal|quantidade|preco)/.test(c)); });
    const h = (linhas.splice(0, Math.max(k, 0) + 1).pop() || []).map(norm);
    const exato = (...ns) => { for (const n of ns) { const i = h.indexOf(n); if (i >= 0) return i; } return -1; };
    const acha = (...ns) => { const e = exato(...ns); if (e >= 0) return e; for (const n of ns) { const i = h.findIndex(x => x.startsWith(n)); if (i >= 0) return i; } return -1; };
    const cel = (x, i) => i < 0 ? '' : (x[i] ?? '').trim();
    const ix = {
      nome: acha('descricao', 'nome', 'produto', 'titulo'), ncm: acha('ncm', 'codigo ncm', 'classificacao fiscal'),
      preco: exato('preco', 'preco de venda', 'preco venda', 'preco unitario', 'preco unitario de venda', 'valor', 'valor de venda', 'valor unitario'),
      vendas: acha('vendas', 'quantidade vendida', 'qtd vendida'), classe: acha('cclasstrib', 'classificacao tributaria'),
      codigo: exato('codigo', 'codigo (sku)', 'sku', 'codigo do produto'), pai: exato('codigo pai', 'codigo do pai'), situacao: exato('situacao'),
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
    if (ix.nome < 0 || ix.ncm < 0) return { erro: 'Faltam colunas. Preciso de Descrição e NCM (ou Classificação fiscal).' };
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
      return { codigo, nome: cel(x, ix.pai) && pai && !nome.startsWith(pai) ? `${pai}, ${nome}` : nome, ncm: x[ix.ncm], preco: ix.preco < 0 ? 0 : num(x[ix.preco]),
        vendas: ix.vendas < 0 ? 1 : num(x[ix.vendas]), classe: ix.classe < 0 ? INTEGRAL : x[ix.classe], pai: !!codigo && pais.has(codigo) };
    });
    return { tipo: 'produtos', semPreco: ix.preco < 0, semVendas: ix.vendas < 0, semClasse: ix.classe < 0, inativos, produtos };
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

  // Junta os produtos em poucas regras. Regra por NCM so quando todos os produtos da loja com aquele
  // NCM pedem a mesma classificacao; se o NCM mistura casos, a regra tem que ser por produto.
  function regras(res) {
    const alvo = r => (r.situacao === 'corrigir' || r.situacao === 'confirmar') && !r.improvavel ? r.sugestao.classe : null;
    const porNcm = new Map();
    for (const r of res) { if (!porNcm.has(r.ncm)) porNcm.set(r.ncm, []); porNcm.get(r.ncm).push(r); }
    const saida = new Map();
    for (const [ncm, l] of porNcm) {
      const classes = new Set(l.map(alvo));
      for (const c of classes) {
        if (!c) continue;
        const r = saida.get(c) || { classe: c, cst: c.slice(0, 3), reducao: 0, ncms: [], produtos: [] };
        const meus = l.filter(x => alvo(x) === c), falta = meus.some(x => x.situacao === 'confirmar');
        r.reducao = meus[0].sugestao.reducao;
        if (classes.size === 1) r.ncms.push({ ncm, itens: meus, confirmar: falta, misto: meus.some(x => x.sugestao.condicional || x.opcoes.filter(o => !o.raro).length > 1) });
        else r.produtos.push(...meus.map(x => ({ item: x, confirmar: x.situacao === 'confirmar' })));
        saida.set(c, r);
      }
    }
    return [...saida.values()].sort((a, b) => a.classe.localeCompare(b.classe));
  }

  // Le .xlsx sem biblioteca: abre o zip, descomprime e devolve cada aba como CSV.
  async function lerXLSX(buf) {
    const v = new DataView(buf), u = new Uint8Array(buf), txt = new TextDecoder();
    let f = u.length - 22; while (f >= 0 && v.getUint32(f, true) !== 0x06054b50) f--;
    if (f < 0) throw new Error('zip');
    const arq = {}; let p = v.getUint32(f + 16, true);
    for (let i = v.getUint16(f + 10, true); i--;) {
      const metodo = v.getUint16(p + 10, true), tam = v.getUint32(p + 20, true), nn = v.getUint16(p + 28, true), ne = v.getUint16(p + 30, true), nc = v.getUint16(p + 32, true), ini = v.getUint32(p + 42, true);
      arq[txt.decode(u.subarray(p + 46, p + 46 + nn))] = { metodo, tam, ini }; p += 46 + nn + ne + nc;
    }
    const abre = async n => {
      const a = arq[n]; if (!a) return null;
      const d = a.ini + 30 + v.getUint16(a.ini + 26, true) + v.getUint16(a.ini + 28, true), b = u.subarray(d, d + a.tam);
      const s = a.metodo ? await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : txt.decode(b);
      return new DOMParser().parseFromString(s, 'application/xml');
    };
    const tag = (n, t) => [...n.getElementsByTagNameNS('*', t)];
    const texto = n => tag(n, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('');
    const ss = await abre('xl/sharedStrings.xml'), frases = ss ? tag(ss, 'si').map(texto) : [];
    const abas = Object.keys(arq).filter(n => /^xl\/worksheets\/[^/]+\.xml$/.test(n)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })), saida = [];
    for (const n of abas) {
      const linhas = tag(await abre(n), 'row').map(l => {
        const c = []; let k = 0;
        for (const x of tag(l, 'c')) {
          const ref = (x.getAttribute('r') || '').replace(/\d/g, ''); if (ref) k = [...ref].reduce((s, y) => s * 26 + y.charCodeAt(0) - 64, 0) - 1;
          const tipo = x.getAttribute('t'), val = tag(x, 'v')[0]?.textContent ?? '';
          c[k++] = tipo === 's' ? frases[+val] ?? '' : tipo === 'inlineStr' ? texto(x) : val;
        }
        return Array.from(c, y => '"' + String(y ?? '').replace(/\r?\n/g, ' ').replace(/"/g, '""') + '"').join(';');
      });
      saida.push(linhas.join('\n'));
    }
    return saida;
  }

  g.Motor = { regras, lerXLSX, confere, opcoes, imposto, lerCSV, junta, vale, limpa };
})(typeof window === 'undefined' ? globalThis : window);
