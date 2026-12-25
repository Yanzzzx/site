// Loja inventada: Empório Sabiá. Nomes, preços e vendas são fictícios.
window.CATALOGO = [
  ['Arroz integral 1 kg', '10062010', 9.90, 320], ['Café torrado em grãos 250 g', '09012100', 34.90, 410],
  ['Farinha de trigo 1 kg', '11010010', 6.50, 210], ['Espaguete 500 g', '19021900', 7.80, 380],
  ['Mel silvestre 500 g', '04090000', 38.00, 150], ['Sabonete de aveia em barra', '34011190', 8.90, 360],
  ['Creme dental sem flúor', '33061000', 18.90, 140], ['Escova de dentes de bambu', '96032100', 14.90, 160],
  ['Papel higiênico 12 rolos', '48181000', 24.90, 290], ['Iogurte natural 500 g', '04032000', 13.90, 330],
  ['Castanha de caju sem casca 200 g', '08013200', 27.90, 240], ['Pão de fermentação natural', '19059090', 22.00, 270],
  ['Creatina 300 g', '21069090', 89.90, 95], ['Absorvente 8 unidades', '96190000', 9.90, 130],
  ['Bebida de aveia 1 L', '22029900', 16.90, 180], ['Leite UHT integral 1 L', '04012010', 6.20, 520, '200003'],
  ['Azeite extravirgem 500 ml', '15092000', 58.90, 190], ['Chocolate 70% 100 g', '18063210', 19.90, 260],
  ['Granola 1 kg', '19042000', 29.90, 170], ['Vinho tinto 750 ml', '22042100', 64.90, 85],
  ['Xampu sólido 80 g', '33051000', 32.90, 75, '200035'], ['Lava-roupas líquido 1 L', '34022000', 21.90, 200],
  ['Vela aromática', '34060000', 45.00, 60], ['Caneca de cerâmica', '69120000', 49.90, 55]
].map(([nome, ncm, preco, vendas, classe = '000001']) => ({ nome, ncm, preco, vendas, classe }));
