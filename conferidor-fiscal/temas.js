// regra: como criar a regra no sistema, conforme a ajuda oficial de cada um (lida em 27/12/2026).
// Um tema por aplicativo. Para atender outro sistema, copie um bloco e troque os valores.
window.TEMAS = {
  bling: {
    guia: 'reducao-cbs-ibs-no-bling/',
    app: 'Bling',
    produtos: 'Cadastros, Produtos. Filtre por Ativos, depois Mais ações, Exportar dados para planilha, em CSV. Se vierem vários arquivos, escolha todos',
    vendas: 'Vendas, Ver relatórios de vendas, Curva ABC. Clique em Visualizar e depois em Exportar, em CSV',
    regra: 'No Bling, a redução entra como regra na natureza de operação, por NCM ou por produto. O passo a passo está na página Como configurar.',
    aviso: 'Ferramenta independente, sem vínculo com o Bling.',
    cor: { marca: '#35ae60', acao: '#218548', acaoHover: '#1a6e3b', fundo: '#f8fafb', painel: '#ffffff', texto: '#1f2d3d', suave: '#566476', linha: '#dce3ea', tinta: '#edf8f1' },
    fonte: 'Inter, Arial, sans-serif', raio: '8px'
  },
  olist: {
    guia: 'reducao-cbs-ibs-no-olist/',
    app: 'Olist (Tiny)', nome: 'Conferidor fiscal para o Olist (Tiny)',
    produtos: 'Cadastros, Produtos, Mais ações, Exportar produtos para planilha. Se vier em .xls, abra no Excel e salve em .xlsx ou CSV',
    vendas: 'Relatório de vendas por produto em CSV ou .xlsx, com código e quantidade',
    regra: 'Configurações, aba tributação (RTC), Cadastro de Regras Tributárias. Informe a alíquota cheia e, no percentual de redução, 60 ou 100 em número inteiro. A regra só salva com uma natureza de operação escolhida. Evite o atalho de grupo (XXXX.??.??): quase todo grupo mistura produto com e sem redução.',
    aviso: 'Ferramenta independente, sem vínculo com a Olist.'
  },
  omie: {
    guia: 'reducao-cbs-ibs-na-omie/',
    app: 'Omie', nome: 'Conferidor fiscal para a Omie',
    produtos: 'Na lista de produtos, clique com o botão direito, Exportar, em .xlsx ou CSV. A lista precisa mostrar a coluna do NCM',
    vendas: 'Relatório de vendas por produto em CSV ou .xlsx, com código e quantidade',
    regra: 'Vendas e NF-e, Impostos, abra o cenário fiscal, IBS e CBS (Reforma Tributária), Adicionar exceção por NCM ou por Produto. É um NCM de cada vez.',
    aviso: 'Ferramenta independente, sem vínculo com a Omie.'
  },
  mercadolivre: {
    guia: 'reducao-cbs-ibs-no-mercado-livre/',
    app: 'Mercado Livre', nome: 'Conferidor fiscal para o Mercado Livre',
    produtos: 'Em Anúncios, Alterar pelo Excel, Dados fiscais. Abra a planilha que tem título, SKU e NCM',
    vendas: 'Relatório de vendas por SKU em CSV ou .xlsx, com código e quantidade',
    regra: 'Emissor de NF-e, Configurações fiscais, Regras tributárias, Criar regras em planilha. Crie uma regra por classificação, com a redução em número inteiro nas colunas da CBS e do IBS. Depois ligue os anúncios à regra em Anúncios, Editor em massa, Dados fiscais. As linhas abaixo já separam os SKUs de cada regra.',
    aviso: 'Ferramenta independente, sem vínculo com o Mercado Livre.'
  },
  neutro: {
    app: 'seu sistema',
    produtos: 'Exporte os produtos em CSV, com descrição, NCM, preço e código',
    vendas: 'Exporte as vendas por produto em CSV, com código e quantidade',
    regra: 'Crie uma regra para cada classificação abaixo, com o CST, o cClassTrib e o percentual de redução.',
    aviso: '',
    cor: { marca: '#3b6fd4', acao: '#2f5fbd', acaoHover: '#264e9c', fundo: '#f7f8fa', painel: '#ffffff', texto: '#1e2430', suave: '#5a6372', linha: '#dde1e8', tinta: '#eef3fc' },
    fonte: 'system-ui, Arial, sans-serif', raio: '6px'
  }
};
for (const t of ['olist', 'omie', 'mercadolivre']) TEMAS[t] = { ...TEMAS.neutro, emTeste: true, ...TEMAS[t] };
