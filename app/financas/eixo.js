// Marcas do eixo em valores redondos (1, 2 ou 5 vezes uma potência de dez), em centavos. O zero
// sempre aparece.
export function calcularMarcas(maior, menor = 0) {
  const topo = Math.max(maior, 0);
  const base = Math.min(menor, 0);
  const alcance = Math.max(topo - base, 100);
  const potencia = 10 ** Math.floor(Math.log10(alcance / 4));
  const passo = [1, 2, 5, 10].map((fator) => fator * potencia).find((valor) => alcance <= valor * 4);
  const primeira = Math.floor(base / passo);
  const ultima = Math.max(Math.ceil(topo / passo), primeira + 1);
  return Array.from({ length: ultima - primeira + 1 }, (_, i) => (primeira + i) * passo);
}
